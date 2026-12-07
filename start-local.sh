#!/usr/bin/env bash
set -Eeuo pipefail

usage() {
    cat <<'EOF'
Uso: ./start-local.sh [opciones]

Opciones:
  --service NOMBRE              Inicia solo backend, bff o frontend.
  --repo-root RUTA              Usa una raíz de repositorio alternativa.
  --postgres-host HOST          Host de PostgreSQL (predeterminado: localhost).
  --postgres-port PUERTO        Puerto de PostgreSQL (predeterminado: 5432).
  --keycloak-host HOST          Host de Keycloak (predeterminado: localhost).
  --keycloak-port PUERTO        Puerto de Keycloak (predeterminado: 8080).
  --nginx-host HOST             Comprueba opcionalmente Nginx externo.
  --nginx-port PUERTO           Puerto de Nginx (predeterminado: 443).
  --readiness-timeout SEGUNDOS   Espera de listeners TCP (1-600; predeterminado: 60).
  --validate-only               Ejecuta el preflight sin instalar DTOs ni iniciar servicios.
  -h, --help                    Muestra esta ayuda.
EOF
}

error() {
    local message=$1
    printf 'ERROR: %s\n' "$message" >&2
    if [[ -n ${launcher_log:-} ]]; then
        printf '[%s] ERROR: %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$message" >> "$launcher_log" 2>/dev/null || true
    fi
    exit 1
}

log() {
    local message=$1
    printf '[%s] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$message" | tee -a "$launcher_log"
}

require_value() {
    if (($# < 2)) || [[ -z $2 || $2 == --* ]]; then
        error "falta el valor para $1."
    fi
}

validate_port() {
    local option=$1 value=$2
    if [[ ! $value =~ ^[0-9]+$ ]] || ((value < 1 || value > 65535)); then
        error "$option debe ser un puerto entre 1 y 65535; se recibió '$value'."
    fi
}

service=''
repo_root=''
postgres_host='localhost'
postgres_port=5432
keycloak_host='localhost'
keycloak_port=8080
nginx_host=''
nginx_port=443
readiness_timeout=60
validate_only=false

while (($#)); do
    case $1 in
        --service)
            require_value "$1" "${2-}"
            service=$2
            shift 2
            ;;
        --repo-root)
            require_value "$1" "${2-}"
            repo_root=$2
            shift 2
            ;;
        --postgres-host)
            require_value "$1" "${2-}"
            postgres_host=$2
            shift 2
            ;;
        --postgres-port)
            require_value "$1" "${2-}"
            validate_port "$1" "$2"
            postgres_port=$2
            shift 2
            ;;
        --keycloak-host)
            require_value "$1" "${2-}"
            keycloak_host=$2
            shift 2
            ;;
        --keycloak-port)
            require_value "$1" "${2-}"
            validate_port "$1" "$2"
            keycloak_port=$2
            shift 2
            ;;
        --nginx-host)
            require_value "$1" "${2-}"
            nginx_host=$2
            shift 2
            ;;
        --nginx-port)
            require_value "$1" "${2-}"
            validate_port "$1" "$2"
            nginx_port=$2
            shift 2
            ;;
        --readiness-timeout)
            require_value "$1" "${2-}"
            if [[ ! $2 =~ ^[0-9]+$ ]] || (($2 < 1 || $2 > 600)); then
                error '--readiness-timeout debe estar entre 1 y 600 segundos.'
            fi
            readiness_timeout=$2
            shift 2
            ;;
        --validate-only)
            validate_only=true
            shift
            ;;
        -h|--help)
            usage
            exit 0
            ;;
        *)
            error "opción desconocida: $1. Usa --help para ver las opciones."
            ;;
    esac
done

if [[ -n $service && ! $service =~ ^(backend|bff|frontend)$ ]]; then
    error "servicio desconocido '$service'; los valores admitidos son backend, bff y frontend."
fi

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P) || error 'no se pudo resolver la ruta del lanzador.'
if [[ -n $repo_root ]]; then
    [[ -d $repo_root ]] || error "la raíz indicada no existe: $repo_root"
    root=$(cd -- "$repo_root" && pwd -P) || error "no se pudo resolver la raíz indicada: $repo_root"
else
    root=$script_dir
fi

log_directory="$root/logs/dev-start"
mkdir -p -- "$log_directory" || error "no se pudo crear el directorio de logs: logs/dev-start"
launcher_log="$log_directory/launcher.log"
log "Inicio del lanzador local (raíz: $root)."

missing_commands=()
for command_name in java mvn node pnpm timeout nohup; do
    if ! command -v "$command_name" >/dev/null 2>&1; then
        missing_commands+=("$command_name")
    fi
done
if ((${#missing_commands[@]})); then
    error "faltan dependencias en PATH: ${missing_commands[*]}. Instala cada ejecutable antes de iniciar."
fi
log 'Preflight: Java, Maven, Node.js y pnpm están disponibles; no se verifican sus versiones.'

frontend_cli="$root/frontend/node_modules/@angular/cli/bin/ng.js"
if [[ ! -f $frontend_cli ]]; then
    error 'faltan dependencias del frontend. Ejecuta pnpm install en frontend antes de iniciar.'
fi

required_files=(
    'DtosCompartidos/pom.xml'
    'backend/pom.xml'
    'bff/pom.xml'
    'frontend/package.json'
)
for relative_path in "${required_files[@]}"; do
    if [[ ! -f $root/$relative_path ]]; then
        error "no se encontró el archivo requerido $relative_path en la raíz del repositorio."
    fi
done

test_tcp_port() {
    local host=$1 port=$2
    timeout 1 bash -c 'exec 3<>"/dev/tcp/$1/$2"' _ "$host" "$port" >/dev/null 2>&1
}

log "Precondiciones de servicios externos (solo lectura) en $root:"
missing_dependencies=()
for dependency in 'PostgreSQL|'"$postgres_host"'|'"$postgres_port" 'Keycloak|'"$keycloak_host"'|'"$keycloak_port"; do
    IFS='|' read -r dependency_name dependency_host dependency_port <<< "$dependency"
    if test_tcp_port "$dependency_host" "$dependency_port"; then
        log "OK: $dependency_name responde en $dependency_host:$dependency_port."
    else
        log "ERROR: no responde la dependencia obligatoria $dependency_name en $dependency_host:$dependency_port. Iníciala manualmente antes de volver a ejecutar."
        missing_dependencies+=("$dependency_name")
    fi
done
if ((${#missing_dependencies[@]})); then
    error "preflight bloqueado; falta(n) dependencia(s) obligatoria(s): ${missing_dependencies[*]}. No se iniciará ningún servicio."
fi

if [[ -n $nginx_host ]]; then
    if test_tcp_port "$nginx_host" "$nginx_port"; then
        log "OK: hay un servicio TCP en $nginx_host:$nginx_port (sin comprobar ni controlar rutas Nginx)."
    else
        log "AVISO: no se detecta Nginx/servicio TCP en $nginx_host:$nginx_port. Comprueba tu configuración externa."
    fi
else
    log 'Nginx externo no comprobado: indica --nginx-host y, si aplica, --nginx-port. El lanzador no gestiona Nginx.'
fi

if [[ -n ${MS_CONECTOR_URL:-} ]]; then
    log 'MS_CONECTOR_URL está definida y será heredada por Backend y BFF.'
else
    export MS_CONECTOR_URL='http://localhost:9002/conector'
    log 'MS_CONECTOR_URL configurada localmente en http://localhost:9002/conector para Backend y BFF.'
fi

if test_tcp_port localhost 9002; then
    log 'OK: Conector responde en localhost:9002.'
else
    log 'AVISO: conector no disponible en localhost:9002. Inícialo con Compose respetando la configuración de Keycloak de tu instalación.'
fi

service_names=(backend bff frontend)
service_ports=(9003 9001 4200)
selected_names=()
selected_ports=()
if [[ -n $service ]]; then
    case $service in
        backend) selected_names=(backend); selected_ports=(9003) ;;
        bff) selected_names=(bff); selected_ports=(9001) ;;
        frontend) selected_names=(frontend); selected_ports=(4200) ;;
    esac
else
    selected_names=("${service_names[@]}")
    selected_ports=("${service_ports[@]}")
fi

check_application_ports() {
    local occupied=()
    local index
    for index in "${!selected_names[@]}"; do
        if test_tcp_port localhost "${selected_ports[$index]}"; then
            occupied+=("${selected_names[$index]}:${selected_ports[$index]}")
        fi
    done
    if ((${#occupied[@]})); then
        error "puertos de aplicación ocupados: ${occupied[*]}. No se iniciará ningún servicio."
    fi
}

check_application_ports
if [[ $validate_only == true ]]; then
    log 'Validación completada: no se instalaron DTOs ni se inició ningún servicio.'
    exit 0
fi

log 'Instalando los DTOs compartidos desde las fuentes con la configuración Maven actual...'
set +e
(cd -- "$root" && mvn -f "$root/DtosCompartidos/pom.xml" clean install -DskipTests) 2>&1 | tee -a "$launcher_log"
maven_status=${PIPESTATUS[0]}
set -e
if ((maven_status != 0)); then
    error "Maven no pudo instalar DtosCompartidos (código $maven_status). No se iniciarán servicios."
fi
log 'OK: Maven instaló DtosCompartidos y su POM.'

# Maven puede tardar; no inicies duplicados si algún puerto se ocupó mientras se instalaban los DTOs.
check_application_ports

service_pids=()
for index in "${!selected_names[@]}"; do
    service_name=${selected_names[$index]}
    service_log="$log_directory/$service_name.log"
    case $service_name in
        backend) service_directory="$root/backend"; service_command=(mvn spring-boot:run) ;;
        bff) service_directory="$root/bff"; service_command=(mvn spring-boot:run) ;;
        frontend)
            service_directory="$root/frontend"
            service_command=(pnpm exec ng serve --host 0.0.0.0 --port 4200)
            ;;
    esac

    printf '\n===== Inicio de %s - %s =====\n' "$service_name" "$(date '+%Y-%m-%d %H:%M:%S')" >> "$service_log"
    nohup bash -c 'cd -- "$1" || exit 1; shift; exec "$@"' start-local-service "$service_directory" "${service_command[@]}" >> "$service_log" 2>&1 </dev/null &
    service_pid=$!
    printf '%s\n' "$service_pid" > "$log_directory/$service_name.pid"
    service_pids+=("$service_pid")
    log "Servicio $service_name iniciado (PID $service_pid); listener esperado en localhost:${selected_ports[$index]}. Log: logs/dev-start/$service_name.log"
done

pending_indexes=()
for index in "${!selected_names[@]}"; do pending_indexes+=("$index"); done
deadline=$((SECONDS + readiness_timeout))
while ((${#pending_indexes[@]})) && ((SECONDS < deadline)); do
    remaining_indexes=()
    for index in "${pending_indexes[@]}"; do
        service_name=${selected_names[$index]}
        service_port=${selected_ports[$index]}
        if test_tcp_port localhost "$service_port"; then
            log "LISTO (TCP): $service_name acepta conexiones en localhost:$service_port. Esto no sustituye un health check ni garantiza dependencias funcionales."
        else
            remaining_indexes+=("$index")
        fi
    done
    pending_indexes=("${remaining_indexes[@]}")
    if ((${#pending_indexes[@]})) && ((SECONDS < deadline)); then sleep 1; fi
done

for index in "${pending_indexes[@]}"; do
    service_name=${selected_names[$index]}
    service_port=${selected_ports[$index]}
    log "TIMEOUT: no se detectó listener TCP para $service_name en localhost:$service_port dentro de $readiness_timeout s. Revisa logs/dev-start/$service_name.log."
done

if ((${#pending_indexes[@]})); then
    error 'inicio local incompleto; uno o más servicios no abrieron su listener TCP.'
fi

log "Inicio local completado para ${selected_names[*]}. Esto confirma listeners de red, no salud HTTP ni integración completa."
