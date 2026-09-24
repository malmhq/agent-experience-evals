# Candidate sources

Read this when choosing or changing `source`, project build settings, or the
candidate connection. For CLI and stdio MCP, declare one source to install the
candidate. HTTP MCP uses an already-running endpoint and needs no source.

The [generated schema](eval-config.schema.json) defines exact fields and validation.
This guide explains preparation behavior and limits; schema validity alone does
not prove a candidate can build or run. Local paths are absolute or relative to
the directory containing `eval.json`, not the repository root.

## npm archives and registry packages

Use `npm-archive` for a local npm `.tgz`, or `npm-package` for a public npm
package at an exact version. The interface command must be installed by the package.

## Public Python packages

Use `python-package` with an exact version. Python requires wheels compatible with
Python 3.11/Linux; source builds, extras and private indexes are unsupported.
Set Python `source.executable` to the installed console command and use that same
command in the interface.

## Local and downloaded native executables

Native executable sources are already-compiled Linux programs, not packages or
archives. Supply a raw ARM64/AMD64 ELF matching the runtime architecture, either
statically linked or compatible with Debian Bookworm's glibc and installed libraries.
Local `source.path` is relative to eval.json unless absolute; downloads require a
public HTTPS `source.url` and the publisher's actual `source.sha256`. Intermesh
installs the file under the interface's single command name; choose a name that
does not replace a runtime command. macOS/Windows programs, scripts, archives,
custom loaders and extra system-library installation are not supported here.

## Public Go packages and Rust crates

Go uses an exact module version (including the `v` prefix) and a command package
inside that module. Rust uses an exact crate version and a published binary name;
the release must publish Cargo.lock. `source.executable` must match the interface
command. The pinned builders are Go 1.24.6 and Rust 1.85.1 on Debian Bookworm;
Go builds disable CGO. Newer-toolchain requirements and extra system libraries
are not installed automatically. Names already used by the runtime are rejected.

## Local projects and public Git repositories

Local/Git projects require `source.include`: explicit relative file/directory
names, not globs. Directories are recursive; review their contents for secrets.
Symlinks are rejected. Common credential files, dependency folders and generated
storage are excluded and listed in project-snapshot.json. Explicitly selecting
an excluded path fails preparation. Only this snapshot enters the Docker build.
Git requires a public HTTPS URL and full 40-character commit; optional `directory`
selects its project root before include paths are resolved. Private access,
submodules and LFS are not supported.

Both project sources share `build`: Node requires its npm/pnpm lockfile and may
name a build script; Go/Rust use explicit command/argument arrays plus the relative
output executable; Python installs the selected project into an isolated Python
environment and requires only its console executable name. Do not treat a Python
console script as a standalone file. Build commands execute inside Docker and can
download public dependencies; never put secrets into commands or selected files.
Local wheel inputs and private registries remain unsupported. Read the generated
schema for exact fields rather than inventing build settings.

## Streamable HTTP MCP

HTTP MCP connects to an already-running endpoint and needs no source;
preparation does not deploy its server.

HTTP URLs must be reachable from Docker; for a server on the Docker Desktop host,
use `host.docker.internal` instead of container-local `localhost`.

## Complete configuration examples

Choose the relevant schema-validated example and replace its illustrative values:
[CLI archive](examples/cli-archive.json),
[Python CLI](examples/python-cli.json),
[stdio MCP archive](examples/mcp-stdio-archive.json), or
[HTTP MCP](examples/mcp-http.json).
These are authoring examples, not installed candidates or proven task requirements.

## Preparation and recovery

Project runs use the prepared snapshot, not a live mount of the host project.
Changed local files, include lists, build settings or pinned source identities
require setup again; run readiness does not fetch or rebuild them. Inspect the
linked preparation build log when installation fails. After correcting the source,
run `inter eval setup <name>` again before starting an evaluation.
