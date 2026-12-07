#!/usr/bin/env bash
set -euo pipefail

id="$(date +%s)-$$-$RANDOM"
source_name="dacs-bash-source-$id"
helper_name="dacs-bash-helper-$id"
volumes=("dacs-bash-migration-$id" "dacs-bash-recovery-$id")
fixture="tests/.migration-bash-$id"
source_created=0
helper_created=0
fixture_created=0
created_volumes=()

cleanup() {
  if (( helper_created )); then docker rm -f "$helper_name" >/dev/null; fi
  if (( source_created )); then docker rm -f "$source_name" >/dev/null; fi
  for volume in "${created_volumes[@]}"; do docker volume rm "$volume" >/dev/null; done
  if (( fixture_created )); then rm -rf -- "$fixture"; fi
}
trap cleanup EXIT

# Git Bash invokes a Windows Docker client; macOS/Linux do not need conversion.
docker_path() {
  if command -v cygpath >/dev/null 2>&1; then cygpath -w "$1"; else printf '%s\n' "$1"; fi
}
export MSYS_NO_PATHCONV=1

docker image inspect alpine:3.22 --format '{{.Id}}' >/dev/null
umask 077
mkdir "$fixture"
fixture_created=1
backupDir="$(cd "$fixture" && pwd)"
docker create --name "$source_name" alpine:3.22 sh -c 'mkdir -p /opt/keycloak/data/h2; echo synthetic-db > /opt/keycloak/data/h2/keycloakdb.mv.db' >/dev/null
source_created=1
docker start -a "$source_name" >/dev/null
docker cp "$source_name:/opt/keycloak/data/h2" "$(docker_path "$backupDir/h2")"
test -s "$backupDir/h2/keycloakdb.mv.db"

for volumeName in "${volumes[@]}"; do
  if docker volume inspect "$volumeName" >/dev/null 2>&1; then
    echo "Volumen existente: DETENTE" >&2
    exit 1
  fi
  docker volume create "$volumeName" >/dev/null
  created_volumes+=("$volumeName")
  docker create --name "$helper_name" --mount "type=volume,source=$volumeName,target=/dest" alpine:3.22 sleep 3600 >/dev/null
  helper_created=1
  docker start "$helper_name" >/dev/null
  [[ -z "$(docker exec "$helper_name" ls -A /dest)" ]]
  if command -v cygpath >/dev/null 2>&1; then
    copy_source="$(docker_path "$backupDir/h2")\\."
  else
    copy_source="$backupDir/h2/."
  fi
  docker cp "$copy_source" "$helper_name:/dest"
  docker exec "$helper_name" chown -R 1000:0 /dest
  checkFile="$backupDir/$volumeName.mv.db"
  test ! -e "$checkFile"
  docker cp "$helper_name:/dest/keycloakdb.mv.db" "$(docker_path "$checkFile")"
  cmp "$backupDir/h2/keycloakdb.mv.db" "$checkFile"
  [[ "$(docker exec "$helper_name" stat -c '%u:%g' /dest/keycloakdb.mv.db)" == "1000:0" ]]
  docker rm -f "$helper_name" >/dev/null
  helper_created=0
done
echo 'OK: migración y restauración Bash con datos sintéticos.'
