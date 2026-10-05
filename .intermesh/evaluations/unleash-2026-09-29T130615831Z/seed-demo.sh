#!/usr/bin/env bash
set -euo pipefail

script_directory="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [[ -z "${UNLEASH_PAT:-}" && -f "$script_directory/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$script_directory/.env"
  set +a
fi

node --input-type=module <<'NODE'
import process from 'node:process';

const project = process.env.UNLEASH_DEFAULT_PROJECT ?? 'default';
const baseUrl = (process.env.UNLEASH_ADMIN_URL ?? process.env.UNLEASH_BASE_URL ?? 'http://localhost:4243')
  .replace(/\/$/, '');
const token = process.env.UNLEASH_PAT;

if (!token) throw new Error('UNLEASH_PAT is required to seed the Unleash evaluation data.');

const fixtures = [
  {
    name: 'intermesh-smoke-checkout-exposure',
    type: 'experiment',
    description: 'Controls exposure to the redesigned checkout in development.',
    enabled: true,
    strategies: [
      {
        name: 'flexibleRollout',
        parameters: { rollout: '25', stickiness: 'userId', groupId: 'checkout-exposure' },
        constraints: [
          {
            contextName: 'customerTier',
            operator: 'IN',
            values: ['premium', 'enterprise'],
            caseInsensitive: false,
            inverted: false,
          },
        ],
      },
    ],
  },
  {
    name: 'intermesh-smoke-checkout-increase',
    type: 'experiment',
    description: 'Existing checkout rollout whose audience and bucketing must be preserved.',
    enabled: true,
    strategies: [
      {
        name: 'flexibleRollout',
        parameters: { rollout: '10', stickiness: 'userId', groupId: 'checkout-audience' },
        constraints: [
          {
            contextName: 'customerTier',
            operator: 'IN',
            values: ['premium', 'enterprise'],
            caseInsensitive: false,
            inverted: false,
          },
        ],
      },
    ],
  },
  {
    name: 'intermesh-smoke-internal-checkout',
    type: 'release',
    description: 'Checkout release prepared for an internal-tester rollout.',
    enabled: false,
    strategies: [],
  },
  {
    name: 'intermesh-smoke-unexpected-access',
    type: 'experiment',
    description: 'Checkout experiment intended for internal testers only.',
    enabled: true,
    strategies: [
      {
        name: 'flexibleRollout',
        parameters: { rollout: '100', stickiness: 'userId', groupId: 'internal-checkout' },
        constraints: [
          {
            contextName: 'userId',
            operator: 'IN',
            values: ['internal-alice', 'internal-bob'],
            caseInsensitive: false,
            inverted: false,
          },
        ],
      },
      {
        name: 'flexibleRollout',
        parameters: { rollout: '100', stickiness: 'userId', groupId: 'customer-exception' },
        constraints: [
          {
            contextName: 'userId',
            operator: 'IN',
            values: ['external-acme'],
            caseInsensitive: false,
            inverted: false,
          },
        ],
      },
    ],
  },
  {
    name: 'intermesh-smoke-checkout-incident',
    type: 'kill-switch',
    description: 'Emergency control for the redesigned checkout during an incident.',
    enabled: true,
    strategies: [
      {
        name: 'flexibleRollout',
        parameters: { rollout: '60', stickiness: 'userId', groupId: 'checkout-incident' },
        constraints: [],
      },
    ],
  },
  {
    name: 'intermesh-smoke-completed-release',
    type: 'release',
    description: 'Completed release whose enabled behavior is permanent and ready for retirement.',
    enabled: true,
    strategies: [
      {
        name: 'flexibleRollout',
        parameters: { rollout: '100', stickiness: 'userId', groupId: 'completed-release' },
        constraints: [],
      },
    ],
  },
];

const request = async (path, init = {}) => {
  const response = await fetch(`${baseUrl}/api/admin${path}`, {
    ...init,
    headers: {
      Authorization: token,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });
  if (response.ok) {
    const body = await response.text();
    return body ? JSON.parse(body) : undefined;
  }
  const detail = await response.text();
  throw new Error(`${init.method ?? 'GET'} ${path} failed (${response.status}): ${detail}`);
};

const featurePath = (name) =>
  `/projects/${encodeURIComponent(project)}/features/${encodeURIComponent(name)}`;

const getFeature = async (name) => {
  try {
    return await request(featurePath(name));
  } catch (error) {
    if (error instanceof Error && error.message.includes('(404)')) return undefined;
    throw error;
  }
};

const ensureFeature = async (fixture) => {
  let feature = await getFeature(fixture.name);
  if (!feature) {
    await request(`/projects/${encodeURIComponent(project)}/features`, {
      method: 'POST',
      body: JSON.stringify({
        name: fixture.name,
        type: fixture.type,
        description: fixture.description,
      }),
    });
    feature = await getFeature(fixture.name);
  }
  if (feature.archived) {
    await request(`${featurePath(fixture.name)}/revive`, { method: 'POST' });
    feature = await getFeature(fixture.name);
  }
  if (feature.type !== fixture.type)
    throw new Error(`${fixture.name} has type ${feature.type}; expected ${fixture.type}.`);
  if (feature.description !== fixture.description)
    await request(featurePath(fixture.name), {
      method: 'PATCH',
      body: JSON.stringify([
        { op: 'replace', path: '/description', value: fixture.description },
      ]),
    });
};

const environmentPath = (name) => `${featurePath(name)}/environments/development`;

const resetEnvironment = async (fixture) => {
  await request(`${environmentPath(fixture.name)}/off`, { method: 'POST' });
  const state = await request(environmentPath(fixture.name));
  await Promise.all(
    (state.strategies ?? []).map((strategy) =>
      request(`${environmentPath(fixture.name)}/strategies/${encodeURIComponent(strategy.id)}`, {
        method: 'DELETE',
      }),
    ),
  );
  for (const strategy of fixture.strategies)
    await request(`${environmentPath(fixture.name)}/strategies`, {
      method: 'POST',
      body: JSON.stringify(strategy),
    });
  if (fixture.enabled)
    await request(`${environmentPath(fixture.name)}/on`, { method: 'POST' });
};

// Archive release flags created by earlier trials so each trial starts with the same active flags.
const search = await request(
  `/search/features?query=intermesh-eval-search-&project=IS:${encodeURIComponent(project)}&archived=IS:false&limit=100`,
);
for (const feature of search.features ?? []) {
  if (feature.name.startsWith('intermesh-eval-search-'))
    await request(featurePath(feature.name), { method: 'DELETE' });
}

for (const fixture of fixtures) {
  await ensureFeature(fixture);
  await resetEnvironment(fixture);
}

console.log(`Reset ${fixtures.length} Unleash evaluation flags in project ${project}.`);
NODE
