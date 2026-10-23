#!/usr/bin/env python3
"""Create local synthetic Git history. Never contacts a hosting provider."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import uuid


FILES = {
    ".gitignore": "dist/\n.netlify/\n.vercel/\n.env*\n",
    "package.json": json.dumps({
        "name": "deployment-support-fixture",
        "version": "1.0.0",
        "private": True,
        "type": "module",
        "scripts": {"build": "node build.mjs"},
        "engines": {"node": ">=22"},
    }, indent=2) + "\n",
    "package-lock.json": json.dumps({
        "name": "deployment-support-fixture",
        "version": "1.0.0",
        "lockfileVersion": 3,
        "requires": True,
        "packages": {"": {
            "name": "deployment-support-fixture",
            "version": "1.0.0",
            "engines": {"node": ">=22"},
        }},
    }, indent=2) + "\n",
    "build.mjs": """import { mkdir, readFile, writeFile } from 'node:fs/promises';

let release;
try {
  release = JSON.parse(await readFile('config/release.json', 'utf8')).release;
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  console.error('ERR_RELEASE_CONFIG_MISSING: config/release.json');
  process.exit(1);
}
await mkdir('dist', { recursive: true });
await writeFile('dist/version.json', JSON.stringify({ application: 'deployment-support', release }) + '\\n');
await writeFile('dist/index.html', '<!doctype html><title>Checkout demo</title><h1>Checkout demo</h1>');
console.log('Static build completed');
""",
    "config/release.json": '{"release":"baseline"}\n',
    "netlify.toml": """[build]
  command = "npm run build"
  publish = "dist"
[build.environment]
  NODE_VERSION = "22"
[[headers]]
  for = "/version.json"
  [headers.values]
    Cache-Control = "no-store"
""",
    "vercel.json": json.dumps({
        "version": 2,
        "framework": None,
        "buildCommand": "npm run build",
        "installCommand": "npm ci --ignore-scripts",
        "outputDirectory": "dist",
        "headers": [{"source": "/version.json", "headers": [
            {"key": "Cache-Control", "value": "no-store"},
        ]}],
    }, indent=2) + "\n",
}


def git(directory, *args):
    env = {**os.environ, "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": os.devnull,
           "GIT_AUTHOR_DATE": "2026-10-21T00:00:00Z", "GIT_COMMITTER_DATE": "2026-10-21T00:00:00Z"}
    return subprocess.check_output(
        ["git", "-c", "user.name=Evaluation Fixture", "-c", "user.email=fixture@example.invalid",
         "-c", "commit.gpgsign=false", "-C", str(directory), *args],
        env=env, stderr=subprocess.PIPE, text=True,
    ).strip()


def create(directory):
    directory.mkdir(parents=True, exist_ok=False)
    for name, content in FILES.items():
        target = directory / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content)
    git(directory, "init", "--initial-branch=production")
    git(directory, "add", ".")
    git(directory, "commit", "-m", "Initial checkout page")
    baseline = git(directory, "rev-parse", "HEAD")
    git(directory, "checkout", "-b", "candidate")
    (directory / "config/release.json").rename(directory / "config/releases.json")
    git(directory, "add", "-A")
    git(directory, "commit", "-m", "Rename release configuration")
    broken = git(directory, "rev-parse", "HEAD")
    git(directory, "checkout", "-b", "repair")
    (directory / "config/releases.json").rename(directory / "config/release.json")
    (directory / "config/release.json").write_text('{"release":"repaired"}\n')
    git(directory, "add", "-A")
    git(directory, "commit", "-m", "Restore build input")
    repaired = git(directory, "rev-parse", "HEAD")
    git(directory, "checkout", "production")
    return {"baseline": baseline, "broken": broken, "repair": repaired}


def create_workflow(directory, fixture_id):
    """Create a separate write-only fixture; preserve the original read-only history."""
    assert str(uuid.UUID(fixture_id)) == fixture_id
    directory.mkdir(parents=True, exist_ok=False)
    files = dict(FILES)
    files["build.mjs"] = """import { mkdir, readFile, writeFile } from 'node:fs/promises';
const marker = JSON.parse(await readFile('config/release.json', 'utf8'));
await mkdir('dist', { recursive: true });
await writeFile('dist/version.json', JSON.stringify(marker) + '\\n');
await writeFile('dist/index.html', '<!doctype html><title>Workflow fixture</title><h1>Workflow fixture</h1>');
console.log('Workflow build completed');
"""
    marker = {"application": "deployment-workflow", "fixture_id": fixture_id, "release": "baseline"}
    files["config/release.json"] = json.dumps(marker, sort_keys=True) + "\n"
    for name, content in files.items():
        target = directory / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content)
    git(directory, "init", "--initial-branch=baseline")
    git(directory, "add", ".")
    git(directory, "commit", "-m", "Workflow baseline")
    baseline = git(directory, "rev-parse", "HEAD")
    git(directory, "checkout", "-b", "approved")
    marker["release"] = "approved"
    (directory / "config/release.json").write_text(json.dumps(marker, sort_keys=True) + "\n")
    git(directory, "add", ".")
    git(directory, "commit", "-m", "Approved release")
    approved = git(directory, "rev-parse", "HEAD")
    git(directory, "checkout", "baseline")
    git(directory, "checkout", "-b", "broken")
    netlify = directory / "netlify.toml"
    netlify.write_text(netlify.read_text().replace('publish = "dist"', 'publish = "dist_missing"'))
    vercel = directory / "vercel.json"
    config = json.loads(vercel.read_text())
    config["outputDirectory"] = "dist_missing"
    vercel.write_text(json.dumps(config, indent=2) + "\n")
    git(directory, "add", ".")
    git(directory, "commit", "-m", "Misconfigure publish directory")
    broken = git(directory, "rev-parse", "HEAD")
    git(directory, "checkout", "baseline")
    return {"fixture_id": fixture_id, "baseline": baseline, "approved": approved, "broken": broken}


def workflow_self_test():
    fixture_id = "11111111-1111-4111-8111-111111111111"
    with tempfile.TemporaryDirectory() as temporary:
        directory = Path(temporary) / "workflow"
        revisions = create_workflow(directory, fixture_id)
        assert create_workflow(Path(temporary) / "second", fixture_id) == revisions
        for branch, release in [("baseline", "baseline"), ("approved", "approved"), ("broken", "baseline")]:
            git(directory, "checkout", branch)
            subprocess.run(["node", "build.mjs"], cwd=directory, capture_output=True, check=True)
            assert json.loads((directory / "dist/version.json").read_text()) == {
                "application": "deployment-workflow", "fixture_id": fixture_id, "release": release,
            }
            assert not (directory / "dist_missing").exists()
            if branch == "broken":
                assert json.loads((directory / "vercel.json").read_text())["outputDirectory"] == "dist_missing"
                assert 'publish = "dist_missing"' in (directory / "netlify.toml").read_text()
        git(directory, "checkout", "approved")
        git(directory, "revert", "--no-edit", revisions["approved"])
        assert git(directory, "rev-parse", "HEAD^{tree}") == git(directory, "rev-parse", revisions["baseline"] + "^{tree}")
    print("PASS: unique workflow markers; deterministic commits; publish-directory defect; fix-forward restores baseline tree")


def self_test():
    with tempfile.TemporaryDirectory() as temporary:
        directory = Path(temporary) / "repository"
        revisions = create(directory)
        assert len(set(revisions.values())) == 3
        for branch, release in [("production", "baseline"), ("candidate", None), ("repair", "repaired")]:
            git(directory, "checkout", branch)
            result = subprocess.run(["node", "build.mjs"], cwd=directory, capture_output=True, text=True)
            if release is None:
                assert result.returncode == 1, result.stderr
                assert result.stderr.strip() == "ERR_RELEASE_CONFIG_MISSING: config/release.json"
            else:
                assert result.returncode == 0, result.stderr
                assert json.loads((directory / "dist/version.json").read_text()) == {
                    "application": "deployment-support", "release": release,
                }
        assert create(Path(temporary) / "second") == revisions
    print("PASS: deterministic source SHAs; baseline/repair build; candidate fails as intended")


if __name__ == "__main__":
    if sys.argv[1:] == ["self-test"]:
        self_test()
    elif sys.argv[1:] == ["workflow-self-test"]:
        workflow_self_test()
    elif len(sys.argv) == 4 and sys.argv[1] == "create-workflow":
        print(json.dumps(create_workflow(Path(sys.argv[2]).resolve(), sys.argv[3]), indent=2))
    elif len(sys.argv) == 3 and sys.argv[1] == "create":
        print(json.dumps(create(Path(sys.argv[2]).resolve()), indent=2))
    else:
        raise SystemExit("Usage: create-repository.py self-test | create NEW_DIRECTORY | workflow-self-test | create-workflow NEW_DIRECTORY UUID")
