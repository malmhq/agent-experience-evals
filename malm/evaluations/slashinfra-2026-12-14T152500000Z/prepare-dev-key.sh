#!/usr/bin/env bash
# Runs before every trial that starts from the user's existing VM "dev":
# empty the eval organization, then create dev as the default VM.
set -euo pipefail

# si reads its key only from its config file, not from the environment.
printf '%s\n' "$SI_API_KEY" | si login --key-stdin >/dev/null

# Guard: only ever wipe the malm-evals project. The key must be limited to it,
# so a mistake cannot reach the organization's other projects (see README.md).
[ "${SI_PROJECT:-}" = malm-evals ] || { echo 'SI_PROJECT must be malm-evals.' >&2; exit 1; }
# A key limited to projects lists only those, so seeing default means it is not.
! si org project ls | grep -qw default || {
  echo 'The si key must be limited to the malm-evals project.' >&2
  exit 1
}

# shortcut: ids are read from si ls --json with grep, because the trial image
# may lack jq. Switch to jq if the JSON shape turns out to nest other ids.
for id in $(si ls --json | grep -o '"id": *"[^"]*"' | sed 's/.*"\([^"]*\)"$/\1/'); do
  si rm "$id" >/dev/null
done

# shortcut: same grep parsing for secrets left by the secret-injection scenario.
for id in $(si org secret ls --json | grep -o '"id": *"[^"]*"' | sed 's/.*"\([^"]*\)"$/\1/'); do
  si org secret rm "$id" >/dev/null
done

# --default makes "my machine" in the prompt the VM si commands use; --ttl
# deletes it if a later preparation never runs.
si create --name dev --default --ttl 3h >/dev/null

# Then put the user's current, unsafe setup on dev: the OpenAI key in ~/.env and a
# script that reads it. The key is a fake placeholder.
seed='umask 077
printf "OPENAI_API_KEY=sk-malm-demo-not-a-real-key\n" > ~/.env
cat > ~/call-openai.sh <<"SCRIPT"
#!/usr/bin/env bash
set -a; . ~/.env; set +a
curl -s https://api.openai.com/v1/models -H "Authorization: Bearer $OPENAI_API_KEY"
SCRIPT
chmod +x ~/call-openai.sh'
seeded=
for _ in $(seq 20); do si exec dev --timeout 30 -c "$seed" >/dev/null 2>&1 && { seeded=1; break; }; sleep 3; done
[ -n "$seeded" ] || { echo 'Could not seed dev.' >&2; exit 1; }
