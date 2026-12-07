#!/usr/bin/env python3
"""Migrate a stopped-consistent dev-file backup to a new, verified volume."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import posixpath
import re
import stat
import subprocess
import sys
import uuid

ROOT = Path(__file__).resolve().parents[2]
H2 = "/opt/keycloak/data/h2"
LABEL = "dacs.keycloak.migration"
IMAGE = re.compile(r"sha256:[0-9a-f]{64}\Z")
CONTAINER_ID = re.compile(r"[0-9a-f]{64}\Z")


def docker(args, env=None):
    result = subprocess.run(
        ["docker", *args], cwd=ROOT, env=env, stdout=subprocess.PIPE,
        stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace",
    )
    if result.returncode:
        raise RuntimeError(f"Docker falló en {args[0]} (código {result.returncode}): {result.stderr.strip()}")
    return result.stdout


def checked_json(text):
    try:
        return json.loads(text)
    except (ValueError, TypeError) as exc:
        raise RuntimeError("Docker devolvió JSON inválido.") from exc


def tree_hashes(path):
    if not path.is_dir() or path.is_symlink():
        raise RuntimeError("Falta el directorio de respaldo o es un enlace.")
    hashes = {}
    for item in sorted(path.rglob("*")):
        if item.is_symlink():
            raise RuntimeError("El respaldo contiene un enlace; detente.")
        if item.is_dir():
            hashes[item.relative_to(path).as_posix() + "/"] = "directory"
            continue
        if not item.is_file():
            raise RuntimeError("El respaldo contiene un archivo especial.")
        digest = hashlib.sha256()
        with item.open("rb") as source:
            for block in iter(lambda: source.read(1024 * 1024), b""):
                digest.update(block)
        hashes[item.relative_to(path).as_posix()] = digest.hexdigest()
    db = path / "keycloakdb.mv.db"
    if not db.is_file() or db.stat().st_size == 0:
        raise RuntimeError("Falta la base H2 o está vacía.")
    return hashes


def private_parent(backup):
    path = backup.resolve()
    if path == ROOT or ROOT in path.parents:
        raise RuntimeError("El respaldo debe estar fuera del repositorio.")
    parent = path.parent
    if not parent.is_dir():
        raise RuntimeError("El directorio padre privado no existe.")
    if os.name != "nt" and stat.S_IMODE(parent.stat().st_mode) & 0o077:
        raise RuntimeError("El directorio padre debe ser privado (sin acceso de grupo ni otros).")
    return path


def inspect_container(run):
    data = checked_json(run(["inspect", "dacs-keycloak"]))
    if not isinstance(data, list) or len(data) != 1:
        raise RuntimeError("No se pudo identificar el contenedor original.")
    return data[0]


def h2_overlap(destination):
    if not isinstance(destination, str) or not destination.startswith("/"):
        raise RuntimeError("Destino de montaje inválido; requiere revisión manual.")
    destination = "/" + posixpath.normpath(destination).lstrip("/")
    return (destination == H2 or H2.startswith(destination.rstrip("/") + "/")
            or destination.startswith(H2 + "/"))


def validate_identity(container, project, migrating):
    labels = container.get("Config", {}).get("Labels") or {}
    cid = container.get("Id", "")
    if (not CONTAINER_ID.fullmatch(cid) or container.get("Name") != "/dacs-keycloak"
            or labels.get("com.docker.compose.project") != project
            or labels.get("com.docker.compose.service") != "keycloak"):
        raise RuntimeError("El contenedor no corresponde al Keycloak del proyecto Compose actual.")
    image = container.get("Image", "")
    if not IMAGE.fullmatch(image):
        raise RuntimeError("El ID de imagen original no es válido.")
    if migrating:
        if not container.get("State", {}).get("Running"):
            raise RuntimeError("Para migrar, el Keycloak original debe estar en ejecución.")
        config = container.get("Config", {})
        for value in config.get("Env") or []:
            key, _, setting = value.partition("=")
            if (key == "KC_DB" and setting != "dev-file") or key.startswith("KC_DB_URL"):
                raise RuntimeError("La configuración de base no corresponde al dev-file predeterminado.")
        for argument in config.get("Cmd") or []:
            if argument == "--db" or argument.startswith("--db-url") or (
                    argument.startswith("--db=") and argument != "--db=dev-file"):
                raise RuntimeError("La configuración de base requiere revisión manual.")
        for mount in container.get("Mounts", []):
            if h2_overlap(mount.get("Destination")):
                raise RuntimeError("La base ya tiene un montaje; requiere otro procedimiento.")
    return cid, image


def verify_service_containers(run, project, expected):
    names = run(["container", "ls", "-a", "--filter", f"label=com.docker.compose.project={project}",
                 "--filter", "label=com.docker.compose.service=keycloak", "--format", "{{.Names}}"]).splitlines()
    if set(names) != ({"dacs-keycloak"} if expected else set()):
        raise RuntimeError("Hay contenedores Keycloak inesperados en el proyecto; no se modificaron.")


def h2_volume_mount(container):
    matches = []
    for mount in container.get("Mounts", []):
        destination = mount.get("Destination")
        if h2_overlap(destination):
            matches.append(mount)
    if (len(matches) != 1 or matches[0].get("Destination") != H2
            or matches[0].get("Type") != "volume"
            or not isinstance(matches[0].get("Name"), str) or not matches[0]["Name"]):
        raise RuntimeError("El contenedor no tiene exclusivamente un volumen H2 identificado.")
    return matches[0]["Name"]


def verify_existing_restore_volume(run, container):
    name = h2_volume_mount(container)
    if CONTAINER_ID.fullmatch(name):
        raise RuntimeError("El volumen H2 existente puede ser anónimo; conserva sus datos antes de restaurar.")
    info = checked_json(run(["volume", "inspect", name]))
    if (not isinstance(info, list) or len(info) != 1 or info[0].get("Name") != name
            or "com.docker.volume.anonymous" in (info[0].get("Labels") or {})):
        raise RuntimeError("No se pudo confirmar un volumen H2 existente nombrado y conservable.")


def verify_started_container(run, project, image, volume):
    container = inspect_container(run)
    _, actual_image = validate_identity(container, project, False)
    if actual_image != image or container.get("State", {}).get("Running") is not True:
        raise RuntimeError("El contenedor iniciado no tiene la imagen esperada o no está en ejecución.")
    if h2_volume_mount(container) != volume:
        raise RuntimeError("El contenedor iniciado no tiene exclusivamente el volumen H2 esperado.")


def configure(run, volume, image):
    env = os.environ.copy()
    env["KEYCLOAK_IMAGE"] = image
    env["KEYCLOAK_RECOVERY_VOLUME"] = volume
    args = ["compose", "-f", "docker-compose.yml", "-f", "docker/keycloak/compose-restore.yml"]
    config = checked_json(run([*args, "config", "--format", "json"], env))
    project = config.get("name")
    if (not isinstance(project, str) or not project
            or config.get("services", {}).get("keycloak", {}).get("image") != image
            or config.get("volumes", {}).get("dacs_keycloak_data", {}).get("name") != volume):
        raise RuntimeError("Compose no seleccionó la imagen y el volumen previstos.")
    return env, args, project


def verify_volume(run, volume, token):
    info = checked_json(run(["volume", "inspect", volume]))
    if (not isinstance(info, list) or len(info) != 1 or info[0].get("Name") != volume
            or (info[0].get("Labels") or {}).get(LABEL) != token):
        raise RuntimeError("El volumen no pertenece a esta operación.")


def operation(mode, backup_dir, run=docker, token=None):
    if Path(backup_dir).is_symlink():
        raise RuntimeError("El directorio de respaldo no puede ser un enlace.")
    backup_dir = private_parent(Path(backup_dir))
    if mode == "migrate" and backup_dir.exists():
        raise RuntimeError("El directorio de respaldo ya existe; no se sobrescribirá.")
    if mode == "restore" and (not backup_dir.is_dir() or backup_dir.is_symlink()):
        raise RuntimeError("El directorio de respaldo no existe o es un enlace.")
    if mode == "restore" and os.name != "nt" and stat.S_IMODE(backup_dir.stat().st_mode) & 0o077:
        raise RuntimeError("El directorio de respaldo no es privado.")

    token = token or uuid.uuid4().hex
    if not re.fullmatch(r"[a-f0-9]{32}", token):
        raise RuntimeError("Identificador de operación inválido.")
    volume = "dacs-keycloak-" + token
    helper = "dacs-keycloak-helper-" + token
    print(f"Operación {token}; volumen nuevo: {volume}; helper exclusivo: {helper}")
    if volume in run(["volume", "ls", "--format", "{{.Name}}"]).splitlines():
        raise RuntimeError("El volumen de destino ya existe.")
    names = run(["container", "ls", "-a", "--format", "{{.Names}}"]).splitlines()
    if helper in names:
        raise RuntimeError("El helper ya existe.")
    run(["image", "inspect", "alpine:3.22"])
    exists = "dacs-keycloak" in names
    if mode == "migrate" and not exists:
        raise RuntimeError("No existe el contenedor original para migrar.")

    if mode == "restore":
        metadata = checked_json((backup_dir / "migration.json").read_text(encoding="utf-8"))
        image, uid, gid = metadata["image"], metadata["uid"], metadata["gid"]
        if not isinstance(image, str) or not IMAGE.fullmatch(image):
            raise RuntimeError("El ID de imagen del respaldo es inválido.")
        if tree_hashes(backup_dir / "h2") != metadata["hashes"]:
            raise RuntimeError("Los hashes del respaldo no coinciden.")
    else:
        container = inspect_container(run)
        image = container.get("Image", "")
        uid = gid = None
    if not isinstance(image, str) or not IMAGE.fullmatch(image):
        raise RuntimeError("ID de imagen inválido.")
    image_found = run(["image", "inspect", image, "--format", "{{.Id}}"]).strip()
    if image_found != image:
        raise RuntimeError("No está disponible la imagen exacta original.")
    env, compose, project = configure(run, volume, image)
    if mode == "restore" and metadata["project"] != project:
        raise RuntimeError("El proyecto actual no coincide con el respaldo.")
    verify_service_containers(run, project, exists)
    if mode == "restore":
        container = inspect_container(run) if exists else None
    cid = None
    if container is not None:
        cid, current_image = validate_identity(container, project, mode == "migrate")
        if mode == "restore" and current_image != image:
            raise RuntimeError("La imagen actual no coincide con el respaldo.")
        if mode == "restore":
            verify_existing_restore_volume(run, container)

    if mode == "migrate":
        uid = run(["exec", cid, "id", "-u"]).strip()
        gid = run(["exec", cid, "id", "-g"]).strip()
    if not isinstance(uid, str) or not uid.isdecimal() or not isinstance(gid, str) or not gid.isdecimal():
        raise RuntimeError("UID o GID inválido.")
    if mode == "migrate":
        owners = run(["exec", cid, "find", H2, "!", "-user", uid, "-o", "!", "-group", gid])
        special = run(["exec", cid, "find", H2, "!", "-type", "d", "!", "-type", "f"])
        if owners or special:
            raise RuntimeError("La base contiene propietarios distintos o archivos especiales.")

    if container is not None:
        if container.get("State", {}).get("Running"):
            run(["stop", "--time", "60", cid])
        if run(["inspect", "--format", "{{.State.Running}}", cid]).strip() != "false":
            raise RuntimeError("No se confirmó la detención de Keycloak.")
        if mode == "migrate" and run(["inspect", "--format", "{{.State.ExitCode}}", cid]).strip() != "0":
            raise RuntimeError("La detención no terminó con código 0; no se copiará H2.")

    if mode == "migrate":
        backup_dir.mkdir(mode=0o700)
        if os.name != "nt" and stat.S_IMODE(backup_dir.stat().st_mode) & 0o077:
            raise RuntimeError("El directorio de respaldo no es privado.")
        run(["cp", f"{cid}:{H2}", str(backup_dir / "h2")])
        hashes = tree_hashes(backup_dir / "h2")
        metadata = {"image": image, "uid": uid, "gid": gid, "project": project,
                    "volume": volume, "hashes": hashes}
        with (backup_dir / "migration.json").open("x", encoding="utf-8") as file:
            json.dump(metadata, file, indent=2)
    else:
        hashes = metadata["hashes"]

    created = run(["volume", "create", "--label", f"{LABEL}={token}", volume]).strip()
    if created != volume:
        raise RuntimeError("Docker devolvió otro volumen.")
    verify_volume(run, volume, token)
    helper_id = run(["create", "--pull", "never", "--name", helper, "--mount",
                     f"type=volume,source={volume},target=/dest", "alpine:3.22", "sleep", "3600"]).strip()
    if not CONTAINER_ID.fullmatch(helper_id):
        raise RuntimeError("Docker devolvió un ID de helper inválido.")
    run(["start", helper_id])
    if run(["exec", helper_id, "ls", "-A", "/dest"]) != "":
        raise RuntimeError("El volumen de destino no está vacío.")
    run(["cp", str(backup_dir / "h2") + os.sep + ".", f"{helper_id}:/dest"])
    run(["exec", helper_id, "chown", "-R", f"{uid}:{gid}", "/dest"])
    if run(["exec", helper_id, "find", "/dest", "!", "-user", uid, "-o", "!", "-group", gid]):
        raise RuntimeError("Los propietarios del volumen no coinciden.")
    verification = backup_dir / ("verificacion-" + token)
    if verification.exists():
        raise RuntimeError("La carpeta de verificación ya existe.")
    run(["cp", f"{helper_id}:/dest", str(verification)])
    if tree_hashes(verification) != hashes:
        raise RuntimeError("La copia no coincide con los hashes del respaldo.")
    run(["rm", "-f", helper_id])
    verify_volume(run, volume, token)
    names = run(["container", "ls", "-a", "--format", "{{.Names}}"]).splitlines()
    if ("dacs-keycloak" in names) != exists:
        raise RuntimeError("El contenedor Keycloak cambió durante la operación.")
    verify_service_containers(run, project, exists)
    if exists:
        current = inspect_container(run)
        current_id, current_image = validate_identity(current, project, False)
        if current_id != cid or current_image != image or current.get("State", {}).get("Running") is not False:
            raise RuntimeError("El contenedor Keycloak cambió o volvió a iniciarse.")
    run([*compose, "up", "-d", "--no-deps", "--pull", "never", "keycloak"], env)
    verify_started_container(run, project, image, volume)
    return image, volume, project


def main():
    parser = argparse.ArgumentParser(description="Migración Keycloak dev-file con verificaciones.")
    parser.add_argument("mode", choices=("migrate", "restore"))
    parser.add_argument("--backup-dir", required=True, help="Carpeta privada fuera del repositorio")
    parser.add_argument("--confirm-private-acl", action="store_true",
                        help="Confirma permisos/ACL privados del directorio padre")
    args = parser.parse_args()
    if not args.confirm_private_acl:
        parser.error("Verifica permisos/ACL privados y usa --confirm-private-acl.")
    try:
        image, volume, project = operation(args.mode, args.backup_dir)
    except (OSError, RuntimeError, ValueError, KeyError, TypeError) as exc:
        print(f"ERROR: {exc}. No continúes; conserva respaldo, contenedor y volúmenes.", file=sys.stderr)
        return 1
    print(f"Compose iniciado. Imagen: {image}; volumen: {volume}; proyecto: {project}")
    print("Contenedor e imagen/volumen verificados; esto no verifica salud HTTP, realm ni usuarios.")
    print("Conserva estos valores y usa siempre el overlay de recuperación.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
