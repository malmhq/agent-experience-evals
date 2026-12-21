#!/usr/bin/env bash
set -euo pipefail

# Writes the SnapTrade CLI profile from env references. Output is retained as
# evidence, so print variable names only, never values.
for name in SNAPTRADE_CLIENT_ID SNAPTRADE_CONSUMER_KEY; do
  if test -z "${!name:-}"; then
    printf "%s\n" "Missing required environment variable: ${name}" >&2
    exit 2
  fi
done

config_dir="${XDG_CONFIG_HOME:-${HOME}/.config}/snaptrade"
mkdir -p "${config_dir}"
umask 077
node -e '
const fs = require("fs");
const settings = {
  activeProfile: "default",
  profiles: {
    default: {
      accountType: "personal",
      authMode: "apiKey",
      clientId: process.env.SNAPTRADE_CLIENT_ID,
      consumerKey: process.env.SNAPTRADE_CONSUMER_KEY,
    },
  },
};
fs.writeFileSync(process.argv[1], JSON.stringify(settings, null, 2));
' "${config_dir}/settings.json"
chmod 600 "${config_dir}/settings.json"
printf "%s\n" "SnapTrade CLI profile written (personal, apiKey)."
