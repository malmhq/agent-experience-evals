#!/usr/bin/env bash
# Headless install of the disposable local Matomo started by compose.yaml.
# Drives the web installer with curl, then activates and configures McpServer.
# Reads MATOMO_SUPERUSER_PASSWORD from the environment; never prints it.
set -euo pipefail
cd "$(dirname "$0")"
BASE=${MATOMO_BASE:-http://localhost:18080}
: "${MATOMO_SUPERUSER_PASSWORD:?set MATOMO_SUPERUSER_PASSWORD}"
JAR=$(mktemp)
trap 'rm -f "$JAR"' EXIT
c() { curl -sS -b "$JAR" -c "$JAR" -o /dev/null -w '%{http_code} ' "$@"; }

c "$BASE/index.php?action=systemCheck"
c "$BASE/index.php?action=databaseSetup"
c -X POST "$BASE/index.php?action=databaseSetup" \
  --data-urlencode type=InnoDB --data-urlencode host=mariadb \
  --data-urlencode username=matomo --data-urlencode password=matomo \
  --data-urlencode dbname=matomo --data-urlencode tables_prefix=matomo_ \
  --data-urlencode adapter=PDO\\MYSQL
c "$BASE/index.php?action=tablesCreation&module=Installation"
c "$BASE/index.php?action=setupSuperUser&module=Installation"
c -X POST "$BASE/index.php?action=setupSuperUser&module=Installation" \
  --data-urlencode login=superuser \
  --data-urlencode "password=$MATOMO_SUPERUSER_PASSWORD" \
  --data-urlencode "password_bis=$MATOMO_SUPERUSER_PASSWORD" \
  --data-urlencode email=superuser@example.test \
  --data-urlencode subscribe_newsletter_piwikorg=0 \
  --data-urlencode subscribe_newsletter_professionalservices=0
c "$BASE/index.php?action=firstWebsiteSetup&module=Installation"
c -X POST "$BASE/index.php?action=firstWebsiteSetup&module=Installation" \
  --data-urlencode "siteName=Northwind Outdoor Shop" \
  --data-urlencode url=https://shop.northwind.test \
  --data-urlencode timezone=UTC --data-urlencode ecommerce=0
c "$BASE/index.php?action=trackingCode&module=Installation&site_idSite=1&site_name=x"
c "$BASE/index.php?action=finished&module=Installation&site_idSite=1&site_name=x"
c -X POST "$BASE/index.php?action=finished&module=Installation&site_idSite=1&site_name=x" \
  --data-urlencode do_not_track=1 --data-urlencode anonymise_ip=0 --data-urlencode submit=Continue
echo

docker compose exec -T matomo ./console config:set \
  'General.trusted_hosts[]="localhost:18080"' \
  'General.trusted_hosts[]="host.docker.internal:18080"' \
  'General.trusted_hosts[]="localhost"' \
  'General.trusted_hosts[]="host.docker.internal"'
docker compose exec -T matomo ./console plugin:activate McpServer
docker compose exec -T matomo ./console plugin:list 2>/dev/null | grep -iE "McpServer|PagePerformance|MultiSites|Live|SegmentEditor|Goals|Referrers" || true
