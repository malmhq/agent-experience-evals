#!/usr/bin/env python3
"""Apply the FOUND-62 attempt-binding overlay to the disposable controller build.

This edits only the untracked build copy named by `daemon/api-build-path`. It
never touches tracked source or `.local/api-artifact`; the artifact is rebuilt
from the overlay build copy exactly as the FOUND-47 pin already is.

    rtk proxy python3 .local/factory/found62/daemon/attempt-binding/apply.py
    rtk proxy python3 .local/factory/found62/daemon/attempt-binding/apply.py --check

The overlay adds, for the isolated rehearsal only:

- `CONTROLLER_REHEARSAL_ATTEMPT_BINDINGS` and `CONTROLLER_REHEARSAL_GUARD_LEDGER`;
- one synthetic credential per controller-owned execution/trial/attempt,
  derived from the verified pinned Connection secret;
- a guard ledger outside every trial pod that the controller publishes to,
  with retry rotation and predecessor revocation;
- an explicit refusal for a shared runtime that would deliver one credential to
  several attempts.

The pinned Connection resolution and its `rehearsalConnectionPermitted` check
are unchanged. The translation is fixture-only and is described in
`attempt-binding-handoff.md`.
"""

import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DAEMON = HERE.parent
CONTROLLER = "apps/api/src/evals/executions/controller"
MARKER = "rehearsalAttemptPaths"

CONFIG_FIELDS = """    CONTROLLER_REHEARSAL_CONNECTION_ID: z.uuid().optional(),
    CONTROLLER_REHEARSAL_ATTEMPT_BINDINGS: absolute.optional(),
    CONTROLLER_REHEARSAL_GUARD_LEDGER: absolute.optional(),
"""

CONFIG_PIN_REFINEMENT = """    if (config.CONTROLLER_REHEARSAL_CONNECTION_ID && config.CONTROLLER_REHEARSAL !== '1') {
      context.addIssue({
        code: 'custom',
        path: ['CONTROLLER_REHEARSAL_CONNECTION_ID'],
        message: 'The fixture Connection pin is only valid for the isolated rehearsal.',
      });
    }
    if (
      Boolean(config.CONTROLLER_REHEARSAL_ATTEMPT_BINDINGS) !==
        Boolean(config.CONTROLLER_REHEARSAL_GUARD_LEDGER) ||
      (config.CONTROLLER_REHEARSAL_ATTEMPT_BINDINGS &&
        (config.CONTROLLER_REHEARSAL !== '1' || !config.CONTROLLER_REHEARSAL_CONNECTION_ID))
    ) {
      context.addIssue({
        code: 'custom',
        path: ['CONTROLLER_REHEARSAL_ATTEMPT_BINDINGS'],
        message:
          'Attempt bindings require both fixture files and the pinned isolated rehearsal Connection.',
      });
    }
"""

SCHEMA_IMPORT = """import { secretBindingSchema } from '../../../secrets/policy.schema.ts';
"""

SCHEMA_ADDITION = """import { secretBindingSchema } from '../../../secrets/policy.schema.ts';

/**
 * Fixture-only attempt bindings: one synthetic assignment per controller-owned
 * trial, with the exact attempts the controller may deliver.
 */
export const rehearsalAttemptBindingsSchema = z
  .object({
    protocol: z.literal('found62_attempt_bindings_v1'),
    scope: z.string().min(1).max(200),
    org_id: z.uuid(),
    evaluation_id: z.uuid(),
    execution_id: z.uuid(),
    trials: z
      .array(
        z
          .object({
            trial_id: z.string().min(1).max(200),
            trial_ordinal: z.number().int().nonnegative().max(63),
            issue_id: z.string().min(1).max(200),
            expected_title: z.string().min(1).max(1024),
            attempts: z.array(z.number().int().positive().max(32)).min(1).max(32),
          })
          .strict(),
      )
      .min(1)
      .max(64),
    retry: z
      .object({
        trial_id: z.string().min(1).max(200),
        attempt_no: z.number().int().min(2).max(32),
        issue_id: z.string().min(1).max(200),
        expected_title: z.string().min(1).max(1024),
        rotated_from_attempt: z.number().int().positive().max(31),
      })
      .strict()
      .optional(),
  })
  .strict();

/** The guard ledger lives outside every trial and holds only credential hashes. */
export const rehearsalAttemptLedgerSchema = z
  .object({
    protocol: z.literal('found62_attempt_ledger_v1'),
    connection: z
      .object({
        id: z.uuid(),
        version: z.number().int().positive(),
        token_sha256: sha256Schema,
      })
      .strict()
      .nullable(),
    assignments: z.record(
      z.string().regex(/^assign-[a-f0-9]{48}$/u),
      z
        .object({
          assignment_id: z.string().regex(/^assign-[a-f0-9]{48}$/u),
          credential_sha256: sha256Schema,
          execution_id: z.uuid(),
          trial_id: z.string().min(1).max(200),
          trial_ordinal: z.number().int().nonnegative().max(63),
          attempt_no: z.number().int().positive().max(32),
          issue_id: z.string().min(1).max(200),
          title: z.string().min(1).max(1024),
          issued_at: z.iso.datetime(),
          expires_at: z.iso.datetime(),
          revoked_at: z.iso.datetime().nullable(),
          revoked_reason: z.string().min(1).max(64).nullable(),
        })
        .strict(),
    ),
  })
  .strict();
"""

CREDENTIALS_IMPORT = """import {
  controllerBindingsSchema,
  controllerTargetCredentialsSchema,
} from './credentials.schema.ts';
"""

CREDENTIALS_IMPORT_PLUS = """import {
  controllerBindingsSchema,
  controllerTargetCredentialsSchema,
} from './credentials.schema.ts';
import {
  publishRehearsalAssignment,
  readRehearsalBinding,
  rehearsalAttemptCredential,
  rehearsalAttemptPaths,
  requireRehearsalAssignment,
} from './rehearsal-attempt.ts';
"""

PICK = """    | 'CONTROLLER_REHEARSAL'
    | 'CONTROLLER_REHEARSAL_CONNECTION_ID'
"""

PICK_PLUS = """    | 'CONTROLLER_REHEARSAL'
    | 'CONTROLLER_REHEARSAL_CONNECTION_ID'
    | 'CONTROLLER_REHEARSAL_ATTEMPT_BINDINGS'
    | 'CONTROLLER_REHEARSAL_GUARD_LEDGER'
"""

PATHS_DECLARATION = """  const connected = configured.filter(
    ([, value]) => typeof value === 'object' && 'connection' in value,
  );
"""

PATHS_DECLARATION_PLUS = """  const connected = configured.filter(
    ([, value]) => typeof value === 'object' && 'connection' in value,
  );
  const attempt = rehearsalAttemptPaths(config);
"""

EXISTING_RETURN = """    for (const policy of existing.policy) {
      await approvedSecretBinding(pool, { ...policy, org_id: scope.org_id });
    }
    return existing;
"""

EXISTING_RETURN_PLUS = """    for (const policy of existing.policy) {
      await approvedSecretBinding(pool, { ...policy, org_id: scope.org_id });
    }
    if (attempt && 'trial_id' in scope && connected.length) {
      const delivered = existing.environment[connected[0]![0]];
      if (!delivered) {
        throw new Error('The original rehearsal attempt credential is unavailable.');
      }
      await requireRehearsalAssignment(attempt, scope, delivered);
    }
    return existing;
"""

DELIVERY = """      environment[name] = secret;
      secrets.push(...connectionRedactionValues([secret]));
"""

DELIVERY_PLUS = """      let delivered = secret;
      if (attempt && 'trial_id' in scope) {
        const { binding } = await readRehearsalBinding(attempt, scope);
        delivered = rehearsalAttemptCredential(secret, scope);
        await publishRehearsalAssignment({
          paths: attempt,
          scope,
          binding,
          credential: delivered,
          token: secret,
          connection: { id: row.id, version: row.version },
        });
      }
      environment[name] = delivered;
      secrets.push(...connectionRedactionValues([delivered]));
      if (delivered !== secret) {
        secrets.push(...connectionRedactionValues([secret]));
      }
"""

LOOP_END = """    origins.add(binding.destination);
  }
  if (
    evaluation.interface.kind === 'mcp' &&
"""

LOOP_END_PLUS = """    origins.add(binding.destination);
  }
  if (attempt && 'trial_id' in scope && !connected.length) {
    throw new Error('Rehearsal attempt bindings require the pinned Connection credential.');
  }
  if (
    evaluation.interface.kind === 'mcp' &&
"""

RUNTIME_SCOPE = """  const scope = scopes[0];
  if (!scope) {
    throw new Error('An owned runtime requires at least one trial.');
  }
"""

RUNTIME_SCOPE_PLUS = """  const scope = scopes[0];
  if (!scope) {
    throw new Error('An owned runtime requires at least one trial.');
  }
  if (config.CONTROLLER_REHEARSAL_ATTEMPT_BINDINGS && scopes.length > 1) {
    throw new Error('Rehearsal attempt bindings require one attempt per runtime.');
  }
"""


class OverlayError(RuntimeError):
    pass


def substitute(text: str, old: str, new: str, path: Path) -> str:
    count = text.count(old)
    if count != 1:
        raise OverlayError(f"FOUND62_OVERLAY: {path} matched {count} times, expected 1.")
    return text.replace(old, new, 1)


def apply(build: Path) -> dict:
    root = build / CONTROLLER
    paths = {
        name: root / name
        for name in (
            "config.schema.ts",
            "credentials.schema.ts",
            "credentials.ts",
            "runtime.ts",
        )
    }
    for path in paths.values():
        if not path.is_file():
            raise OverlayError(f"FOUND62_OVERLAY: {path} is missing.")
    text = {name: path.read_text() for name, path in paths.items()}
    applied = MARKER in text["credentials.ts"]
    if applied and "CONTROLLER_REHEARSAL_ATTEMPT_BINDINGS" not in text["config.schema.ts"]:
        raise OverlayError("FOUND62_OVERLAY: the build has a partial attempt-binding overlay.")
    if "rehearsalConnectionPermitted" not in text["credentials.ts"]:
        raise OverlayError(
            "FOUND62_OVERLAY: apply found47-pin.patch to this build copy first; "
            "the pinned Connection check is the base of this overlay."
        )

    if not applied:
        text["credentials.schema.ts"] = substitute(
            text["credentials.schema.ts"], SCHEMA_IMPORT, SCHEMA_ADDITION, paths["credentials.schema.ts"]
        )
        text["config.schema.ts"] = substitute(
            text["config.schema.ts"],
            "    CONTROLLER_REHEARSAL_CONNECTION_ID: z.uuid().optional(),\n",
            CONFIG_FIELDS,
            paths["config.schema.ts"],
        )
        text["config.schema.ts"] = substitute(
            text["config.schema.ts"],
            """    if (config.CONTROLLER_REHEARSAL_CONNECTION_ID && config.CONTROLLER_REHEARSAL !== '1') {
      context.addIssue({
        code: 'custom',
        path: ['CONTROLLER_REHEARSAL_CONNECTION_ID'],
        message: 'The fixture Connection pin is only valid for the isolated rehearsal.',
      });
    }
""",
            CONFIG_PIN_REFINEMENT,
            paths["config.schema.ts"],
        )
        credentials = text["credentials.ts"]
        for old, new in (
            (CREDENTIALS_IMPORT, CREDENTIALS_IMPORT_PLUS),
            (PICK, PICK_PLUS),
            (PATHS_DECLARATION, PATHS_DECLARATION_PLUS),
            (EXISTING_RETURN, EXISTING_RETURN_PLUS),
            (DELIVERY, DELIVERY_PLUS),
            (LOOP_END, LOOP_END_PLUS),
        ):
            credentials = substitute(credentials, old, new, paths["credentials.ts"])
        text["credentials.ts"] = credentials
        text["runtime.ts"] = substitute(
            text["runtime.ts"], RUNTIME_SCOPE, RUNTIME_SCOPE_PLUS, paths["runtime.ts"]
        )

    module = root / "rehearsal-attempt.ts"
    expected = (HERE / "rehearsal-attempt.ts").read_text()
    if module.exists() and module.read_text() != expected:
        raise OverlayError(
            "FOUND62_OVERLAY: the build's rehearsal-attempt.ts differs from this overlay."
        )
    for name, content in text.items():
        paths[name].write_text(content)
    module.write_text(expected)
    return {
        "build": str(build),
        "applied": True,
        "already_applied": applied,
        "files": sorted([*(str(path) for path in paths.values()), str(module)]),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--build", default="", help="Controller build copy to overlay.")
    parser.add_argument("--check", action="store_true", help="Verify only; write nothing.")
    arguments = parser.parse_args()
    build = (
        Path(arguments.build).resolve()
        if arguments.build
        else Path((DAEMON / "api-build-path").read_text().strip()).resolve()
    )
    if arguments.check:
        root = build / CONTROLLER
        missing = [
            name
            for name in (
                "config.schema.ts",
                "credentials.schema.ts",
                "credentials.ts",
                "runtime.ts",
                "rehearsal-attempt.ts",
            )
            if not (root / name).is_file()
        ]
        if missing:
            raise OverlayError(f"FOUND62_OVERLAY: the overlay is incomplete: {missing}")
        for name in ("config.schema.ts", "credentials.ts", "runtime.ts"):
            if "CONTROLLER_REHEARSAL_ATTEMPT_BINDINGS" not in (root / name).read_text():
                raise OverlayError(f"FOUND62_OVERLAY: {name} has no attempt-binding overlay.")
        print(json.dumps({"action": "attempt-binding-check", "build": str(build)}, indent=2))
        return
    print(json.dumps({"action": "attempt-binding-apply", **apply(build)}, indent=2))


if __name__ == "__main__":
    try:
        main()
    except OverlayError as error:
        print(str(error), file=sys.stderr)
        sys.exit(2)
