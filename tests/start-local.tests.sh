#!/usr/bin/env bash
set -Eeuo pipefail

test_root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
fixture=$(mktemp -d "$test_root/.start-local-test.XXXXXX")
fake_bin="$fixture/fake-bin"
minimal_bin="$fixture/minimal-bin"
mkdir -p "$fake_bin" "$minimal_bin"
dependency_listener_pid=''
service_pid=''

cleanup() {
    if [[ -n $service_pid ]]; then
        kill "$service_pid" 2>/dev/null || true
        wait "$service_pid" 2>/dev/null || true
    fi
    if [[ -n $dependency_listener_pid ]]; then
        kill "$dependency_listener_pid" 2>/dev/null || true
        wait "$dependency_listener_pid" 2>/dev/null || true
    fi
    rm -rf -- "$fixture"
}
trap cleanup EXIT

fail() {
    printf 'FAIL: %s\n' "$1" >&2
    exit 1
}

assert_contains() {
    local output=$1 expected=$2 description=$3
    [[ $output == *"$expected"* ]] || fail "$description; no se encontró '$expected' en: $output"
}

mkdir -p "$fixture/DtosCompartidos" "$fixture/backend" "$fixture/bff" \
    "$fixture/frontend/node_modules/@angular/cli/bin"
cp "$test_root/start-local.sh" "$fixture/start-local.sh"
chmod +x "$fixture/start-local.sh"
touch "$fixture/DtosCompartidos/pom.xml" "$fixture/backend/pom.xml" \
    "$fixture/bff/pom.xml" "$fixture/frontend/package.json" \
    "$fixture/frontend/node_modules/@angular/cli/bin/ng.js"

cat > "$fixture/service-server.py" <<'PY'
import socket
import sys

server = socket.socket()
server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
server.bind(("0.0.0.0", int(sys.argv[1])))
server.listen()
while True:
    connection, _ = server.accept()
    connection.close()
PY

for command_name in java node pnpm; do
    cat > "$fake_bin/$command_name" <<'SH'
#!/usr/bin/env bash
exit 0
SH
    chmod +x "$fake_bin/$command_name"
done

cat > "$fake_bin/mvn" <<'SH'
#!/usr/bin/env bash
printf 'url=%s args=%s\n' "${MS_CONECTOR_URL-}" "$*" >> "$TEST_MVN_MARKER"
if [[ $* == *spring-boot:run* ]]; then
    if [[ ${TEST_SERVICE_MODE:-listener} == exit ]]; then exit 0; fi
    exec python3 "$TEST_SERVICE_SERVER" "${TEST_SERVICE_PORT:-9003}"
fi
exit "${FAKE_MVN_EXIT:-0}"
SH
chmod +x "$fake_bin/mvn"

for command_name in mvn java node; do
    ln -s "$fake_bin/$command_name" "$minimal_bin/$command_name"
done
for command_name in bash cat date dirname mkdir nohup tee timeout; do
    command_path=$(command -v "$command_name") || fail "falta el comando de prueba $command_name"
    ln -s "$command_path" "$minimal_bin/$command_name"
done

ports_file="$fixture/dependency-ports"
python3 - "$ports_file" <<'PY' &
import socket
import sys
import threading
import time

sockets = []
for _ in range(2):
    server = socket.socket()
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    server.bind(("0.0.0.0", 0))
    server.listen()
    sockets.append(server)

with open(sys.argv[1], "w", encoding="utf-8") as ports:
    ports.write(f"{sockets[0].getsockname()[1]} {sockets[1].getsockname()[1]}\n")

def accept_connections(server):
    while True:
        connection, _ = server.accept()
        connection.close()

for server in sockets:
    threading.Thread(target=accept_connections, args=(server,), daemon=True).start()
while True:
    time.sleep(60)
PY
dependency_listener_pid=$!
for _ in {1..50}; do
    [[ -s $ports_file ]] && break
    sleep 0.1
done
[[ -s $ports_file ]] || fail 'no se pudieron abrir los listeners TCP sintéticos.'
read -r postgres_port keycloak_port < "$ports_file"

run_launcher() {
    env PATH="$fake_bin:$PATH" \
        TEST_MVN_MARKER="$fixture/maven-calls" \
        TEST_SERVICE_SERVER="$fixture/service-server.py" \
        "$fixture/start-local.sh" --repo-root "$fixture" \
        --postgres-host 127.0.0.1 --postgres-port "$postgres_port" \
        --keycloak-host 127.0.0.1 --keycloak-port "$keycloak_port" "$@"
}

unset MS_CONECTOR_URL || true
if output=$(run_launcher --validate-only 2>&1); then
    :
else
    fail "falló --validate-only con dependencias simuladas: $output"
fi
assert_contains "$output" 'Validación completada' '--validate-only debe completar el preflight'
assert_contains "$output" 'http://localhost:9002/conector' 'debe configurar el valor local predeterminado'
[[ ! -e $fixture/maven-calls ]] || fail '--validate-only ejecutó Maven'
[[ -f $fixture/logs/dev-start/launcher.log ]] || fail 'no se creó el log del lanzador'

export MS_CONECTOR_URL='http://conector-personal:9002/conector'
if output=$(run_launcher --validate-only 2>&1); then
    :
else
    fail "falló --validate-only con MS_CONECTOR_URL existente: $output"
fi
assert_contains "$output" 'MS_CONECTOR_URL está definida' 'debe conservar MS_CONECTOR_URL'

if output=$(FAKE_MVN_EXIT=23 run_launcher --service bff 2>&1); then
    fail 'el fallo de Maven no bloqueó el inicio individual.'
fi
assert_contains "$output" 'Maven no pudo instalar DtosCompartidos (código 23)' 'debe explicar el fallo de Maven'
[[ ! -f $fixture/logs/dev-start/bff.pid ]] || fail 'se intentó iniciar BFF después del fallo de Maven'

if output=$(TEST_SERVICE_MODE=exit run_launcher --service bff --readiness-timeout 1 2>&1); then
    fail 'el lanzador reportó listo un servicio sin listener TCP.'
fi
assert_contains "$output" 'TIMEOUT' 'debe informar timeout si el listener no aparece'
assert_contains "$output" 'inicio local incompleto' 'no debe reportar un inicio completo tras timeout'

if output=$(run_launcher --service backend --readiness-timeout 5 2>&1); then
    :
else
    fail "falló el inicio individual backend simulado: $output"
fi
assert_contains "$output" 'LISTO (TCP): backend' 'debe esperar el listener del servicio individual'
[[ -f $fixture/logs/dev-start/backend.log ]] || fail 'no se creó el log del backend'
service_pid=$(<"$fixture/logs/dev-start/backend.pid")
grep -Fq 'args=spring-boot:run' "$fixture/maven-calls" || fail 'no se invocó el servicio backend'
grep -Fq 'url=http://conector-personal:9002/conector args=spring-boot:run' "$fixture/maven-calls" || fail 'Backend no heredó el MS_CONECTOR_URL preexistente'
! grep -Fq 'ng serve' "$fixture/maven-calls" || fail 'se intentó iniciar frontend junto al backend'

if output=$(run_launcher --validate-only 2>&1); then
    fail 'no se detectó el puerto ocupado por el servicio backend simulado.'
fi
assert_contains "$output" 'backend:9003' 'debe identificar el puerto ocupado'
kill "$service_pid" 2>/dev/null || true
wait "$service_pid" 2>/dev/null || true
service_pid=''

if output=$(PATH="$minimal_bin" "$fixture/start-local.sh" --repo-root "$fixture" --validate-only 2>&1); then
    fail 'se aceptó el preflight sin pnpm.'
fi
assert_contains "$output" 'faltan dependencias en PATH: pnpm' 'debe identificar la dependencia ausente'

rm "$fixture/frontend/node_modules/@angular/cli/bin/ng.js"
if output=$(run_launcher --validate-only 2>&1); then
    fail 'se aceptó el preflight sin las dependencias del frontend.'
fi
assert_contains "$output" 'faltan dependencias del frontend' 'debe explicar la dependencia frontend ausente'

help_output=$(PATH="$minimal_bin" "$fixture/start-local.sh" --help)
assert_contains "$help_output" '--validate-only' '--help debe listar las opciones'
if output=$(PATH="$minimal_bin" "$fixture/start-local.sh" --service desconocido 2>&1); then
    fail 'se aceptó un servicio individual inválido.'
fi
assert_contains "$output" 'servicio desconocido' 'debe validar el servicio solicitado'

printf 'OK: preflight, validate-only, configuración, dependencias, servicio individual, timeout y errores.\n'
