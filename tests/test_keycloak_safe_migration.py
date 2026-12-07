import importlib.util
import json
import os
from pathlib import Path
import shutil
import unittest
from unittest import mock
import uuid

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("safe_migration", ROOT / "docker" / "keycloak" / "safe_migration.py")
migration = importlib.util.module_from_spec(spec)
spec.loader.exec_module(migration)

TOKEN = "1" * 32
CID = "a" * 64
HELPER = "b" * 64
IMAGE = "sha256:" + "c" * 64
EXISTING_MOUNT = {"Destination": migration.H2, "Type": "volume", "Name": "existing-named-volume"}


class FakeDocker:
    def __init__(self, fail_at=None, volume_exists=False, helper_exists=False, corrupt=False,
                 exit_code="0", dest_not_empty=False, owner_mismatch=False, bad_volume_label=False,
                 container_absent=False, mounts=None, foreign_service=False, bad_post_mount=False,
                 bad_post_image=False, bad_post_running=False, anonymous_volume=False):
        self.calls = []
        self.fail_at = fail_at
        self.volume_exists = volume_exists
        self.helper_exists = helper_exists
        self.corrupt = corrupt
        self.exit_code = exit_code
        self.dest_not_empty = dest_not_empty
        self.owner_mismatch = owner_mismatch
        self.bad_volume_label = bad_volume_label
        self.container_present = not container_absent
        self.running = self.container_present
        self.mounts = mounts or []
        self.foreign_service = foreign_service
        self.bad_post_mount = bad_post_mount
        self.bad_post_image = bad_post_image
        self.bad_post_running = bad_post_running
        self.anonymous_volume = anonymous_volume
        self.image = IMAGE
        self.volume = "dacs-keycloak-" + TOKEN
        self.label = TOKEN

    def __call__(self, args, env=None):
        self.calls.append(args)
        if len(self.calls) == self.fail_at:
            raise RuntimeError("fallo inyectado")
        if args[:2] == ["volume", "ls"]:
            return self.volume + "\n" if self.volume_exists else ""
        if args[:2] == ["container", "ls"]:
            names = []
            if self.container_present:
                names.append("dacs-keycloak")
            if self.foreign_service:
                names.append("other-keycloak")
            if self.helper_exists and "--filter" not in args:
                names.append("dacs-keycloak-helper-" + TOKEN)
            return "".join(name + "\n" for name in names)
        if args[:2] == ["image", "inspect"]:
            return IMAGE if "--format" in args else "[]"
        if args[:2] == ["volume", "create"]:
            self.volume = args[-1]
            self.label = args[-2].split("=", 1)[1]
            return self.volume
        if args[:2] == ["volume", "inspect"]:
            if args[2] == EXISTING_MOUNT["Name"]:
                labels = {"com.docker.volume.anonymous": ""} if self.anonymous_volume else {}
                return json.dumps([{"Name": args[2], "Labels": labels}])
            return json.dumps([{"Name": self.volume, "Labels": {
                migration.LABEL: "other" if self.bad_volume_label else self.label}}])
        if args[0] == "inspect" and "--format" not in args:
            if not self.container_present:
                raise RuntimeError("no existe el contenedor")
            return json.dumps([{
                "Id": CID, "Name": "/dacs-keycloak", "Image": self.image, "Mounts": self.mounts,
                "State": {"Running": self.running},
                "Config": {"Labels": {"com.docker.compose.project": "test-project",
                                       "com.docker.compose.service": "keycloak"}},
            }])
        if args[0] == "inspect":
            return str(self.running).lower() if "Running" in args[2] else self.exit_code
        if args[0] == "stop":
            self.running = False
        if args[0] == "exec":
            if args[2:4] == ["id", "-u"]:
                return "1000"
            if args[2:4] == ["id", "-g"]:
                return "0"
            if args[1] == HELPER and args[2] == "ls" and self.dest_not_empty:
                return "existing\n"
            if args[1] == HELPER and args[2] == "find" and self.owner_mismatch:
                return "/dest/keycloakdb.mv.db\n"
            return ""
        if args[0] == "cp" and args[1].startswith(CID + ":"):
            path = Path(args[2])
            path.mkdir()
            (path / "keycloakdb.mv.db").write_bytes(b"synthetic")
            (path / "nested").mkdir()
            (path / "nested" / "data").write_bytes(b"extra")
        elif args[0] == "cp" and args[1].startswith(HELPER + ":"):
            path = Path(args[2])
            path.mkdir()
            (path / "keycloakdb.mv.db").write_bytes(b"corrupt" if self.corrupt else b"synthetic")
            (path / "nested").mkdir()
            (path / "nested" / "data").write_bytes(b"extra")
        if args[0] == "create":
            return HELPER
        if args[0] == "compose" and "config" in args:
            return json.dumps({"name": "test-project", "services": {"keycloak": {"image": env["KEYCLOAK_IMAGE"]}},
                               "volumes": {"dacs_keycloak_data": {"name": env["KEYCLOAK_RECOVERY_VOLUME"]}}})
        if args[0] == "compose" and "up" in args:
            self.container_present = True
            self.running = not self.bad_post_running
            if self.bad_post_image:
                self.image = "sha256:" + "d" * 64
            self.mounts = [{"Type": "volume", "Name": "wrong" if self.bad_post_mount else self.volume,
                            "Destination": migration.H2}]
        return ""


class MigrationTests(unittest.TestCase):
    def setUp(self):
        self.fixture = ROOT / "tests" / (".safe-migration-unit-" + uuid.uuid4().hex)
        self.fixture.mkdir(mode=0o700)
        self.actual_private_parent = migration.private_parent
        self.patch = mock.patch.object(migration, "private_parent", side_effect=lambda path: path)
        self.patch.start()
        self.print_patch = mock.patch("builtins.print")
        self.print_patch.start()

    def tearDown(self):
        self.patch.stop()
        self.print_patch.stop()
        shutil.rmtree(self.fixture)

    def backup(self, name="backup"):
        return self.fixture / name

    def test_backup_cannot_be_inside_repository(self):
        with self.assertRaisesRegex(RuntimeError, "fuera del repositorio"):
            self.actual_private_parent(self.backup())

    def test_success_and_restoration(self):
        backup = self.backup()
        first = FakeDocker()
        self.assertEqual(migration.operation("migrate", backup, first, TOKEN), (IMAGE, first.volume, "test-project"))
        self.assertTrue(any("up" in call for call in first.calls))
        restored = FakeDocker(mounts=[EXISTING_MOUNT])
        self.assertEqual(migration.operation("restore", backup, restored, "2" * 32)[0], IMAGE)
        self.assertTrue(any("up" in call for call in restored.calls))

    def test_restore_with_original_container_absent(self):
        backup = self.backup()
        migration.operation("migrate", backup, FakeDocker(), TOKEN)
        fake = FakeDocker(container_absent=True)
        migration.operation("restore", backup, fake, "2" * 32)
        up_index = next(i for i, args in enumerate(fake.calls) if "up" in args)
        self.assertFalse(any(args[0] in ("stop", "inspect") and args[0] != "image"
                             for args in fake.calls[:up_index]))
        self.assertEqual(fake.calls[-1][:2], ["inspect", "dacs-keycloak"])

    def test_restore_with_failed_stopped_container_preserves_existing_volume(self):
        backup = self.backup()
        migration.operation("migrate", backup, FakeDocker(), TOKEN)
        fake = FakeDocker(mounts=[EXISTING_MOUNT], exit_code="1")
        fake.running = False
        migration.operation("restore", backup, fake, "2" * 32)
        self.assertFalse(any(args[0] == "stop" for args in fake.calls))
        self.assertFalse(any(args[:2] == ["volume", "rm"] for args in fake.calls))

    def test_restore_rejects_existing_unprotected_h2(self):
        backup = self.backup()
        migration.operation("migrate", backup, FakeDocker(), TOKEN)
        for mounts in ([], [{"Destination": migration.H2, "Type": "bind"}],
                       [EXISTING_MOUNT, {"Destination": migration.H2 + "/nested"}]):
            with self.subTest(mounts=mounts):
                fake = FakeDocker(mounts=mounts)
                with self.assertRaises(RuntimeError):
                    migration.operation("restore", backup, fake, uuid.uuid4().hex)
                self.assertFalse(any(args[0] == "stop" or "up" in args for args in fake.calls))

    def test_restore_rejects_anonymous_existing_volume(self):
        backup = self.backup()
        migration.operation("migrate", backup, FakeDocker(), TOKEN)
        fake = FakeDocker(mounts=[EXISTING_MOUNT], anonymous_volume=True)
        with self.assertRaisesRegex(RuntimeError, "volumen"):
            migration.operation("restore", backup, fake, "2" * 32)
        self.assertFalse(any(args[0] == "stop" or "up" in args for args in fake.calls))

    def test_restore_stops_if_container_appears_before_up(self):
        class AppearingContainer(FakeDocker):
            def __call__(self, args, env=None):
                result = super().__call__(args, env)
                if args[0] == "rm":
                    self.container_present = True
                return result

        backup = self.backup()
        migration.operation("migrate", backup, FakeDocker(), TOKEN)
        fake = AppearingContainer(container_absent=True)
        with self.assertRaisesRegex(RuntimeError, "cambió"):
            migration.operation("restore", backup, fake, "2" * 32)
        self.assertFalse(any("up" in args for args in fake.calls))

    def test_h2_mount_boundaries(self):
        conflicting = ["/opt/keycloak/data/h2", "/opt/keycloak/data", "/",
                       "/opt/keycloak/data/h2/subdir", "/opt/keycloak/data/h2/subdir/deeper",
                       "/opt/keycloak/data/../data/h2/child", "//opt/keycloak/data/h2/child"]
        allowed = ["/opt/keycloak/data/h2-other", "/opt/keycloak/data/h20", "/opt/keycloak/data/import"]
        for mount in conflicting:
            with self.subTest(mount=mount):
                fake = FakeDocker(mounts=[{"Destination": mount}])
                with self.assertRaisesRegex(RuntimeError, "montaje"):
                    migration.operation("migrate", self.backup(uuid.uuid4().hex), fake, TOKEN)
                self.assertFalse(any(args[0] in ("stop", "cp") or "up" in args for args in fake.calls))
        for mount in allowed:
            with self.subTest(mount=mount):
                fake = FakeDocker(mounts=[{"Destination": mount}])
                migration.operation("migrate", self.backup(uuid.uuid4().hex), fake, TOKEN)

    def test_restore_rejects_unexpected_compose_service(self):
        backup = self.backup()
        migration.operation("migrate", backup, FakeDocker(), TOKEN)
        fake = FakeDocker(container_absent=True, foreign_service=True)
        with self.assertRaises(RuntimeError):
            migration.operation("restore", backup, fake, "2" * 32)
        self.assertFalse(any("up" in args or args[0] == "stop" for args in fake.calls))

    def test_rejects_unexpected_volume_after_up(self):
        fake = FakeDocker(bad_post_mount=True)
        with self.assertRaisesRegex(RuntimeError, "volumen"):
            migration.operation("migrate", self.backup(), fake, TOKEN)
        self.assertTrue(any("up" in args for args in fake.calls))

    def test_rejects_wrong_image_or_stopped_container_after_up(self):
        for flag in ("bad_post_image", "bad_post_running"):
            with self.subTest(flag=flag):
                fake = FakeDocker(**{flag: True})
                with self.assertRaisesRegex(RuntimeError, "imagen esperada|ejecución"):
                    migration.operation("migrate", self.backup(flag), fake, TOKEN)
                self.assertTrue(any("up" in args for args in fake.calls))

    def test_every_docker_failure_stops_immediately(self):
        reference = FakeDocker()
        migration.operation("migrate", self.backup("reference"), reference, TOKEN)
        up_call = next(i for i, command in enumerate(reference.calls, 1) if "up" in command)
        for index in range(1, len(reference.calls) + 1):
            with self.subTest(command=index):
                fake = FakeDocker(fail_at=index)
                with self.assertRaises(RuntimeError):
                    migration.operation("migrate", self.backup(f"failure-{index}"), fake, TOKEN)
                self.assertEqual(len(fake.calls), index)
                if index <= up_call:
                    self.assertFalse(any("up" in command for command in fake.calls[:-1]))
                else:
                    self.assertTrue(any("up" in command for command in fake.calls[:-1]))

    def test_existing_resources_and_bad_hash_stop_before_up(self):
        for key in ("volume_exists", "helper_exists", "corrupt", "dest_not_empty", "owner_mismatch", "bad_volume_label"):
            with self.subTest(key=key):
                fake = FakeDocker(**{key: True})
                with self.assertRaises(RuntimeError):
                    migration.operation("migrate", self.backup(key), fake, TOKEN)
                self.assertFalse(any("up" in command for command in fake.calls))
                if key in ("volume_exists", "helper_exists"):
                    self.assertFalse(any(command[0] == "stop" for command in fake.calls))

    def test_tampered_backup_never_stops_keycloak(self):
        backup = self.backup()
        migration.operation("migrate", backup, FakeDocker(), TOKEN)
        (backup / "h2" / "nested" / "data").write_bytes(b"tampered")
        fake = FakeDocker(mounts=[EXISTING_MOUNT])
        with self.assertRaisesRegex(RuntimeError, "hashes"):
            migration.operation("restore", backup, fake, "2" * 32)
        self.assertFalse(any(command[0] == "stop" or "up" in command for command in fake.calls))

    def test_unclean_shutdown_never_copies_h2(self):
        fake = FakeDocker(exit_code="137")
        with self.assertRaisesRegex(RuntimeError, "código 0"):
            migration.operation("migrate", self.backup(), fake, TOKEN)
        self.assertFalse(any(command[0] == "cp" or "up" in command for command in fake.calls))

    def test_every_restore_docker_failure_stops_immediately(self):
        backup = self.backup()
        migration.operation("migrate", backup, FakeDocker(), TOKEN)
        reference = FakeDocker(mounts=[EXISTING_MOUNT])
        migration.operation("restore", backup, reference, "2" * 32)
        up_call = next(i for i, command in enumerate(reference.calls, 1) if "up" in command)
        for index in range(1, len(reference.calls) + 1):
            with self.subTest(command=index):
                fake = FakeDocker(fail_at=index, mounts=[EXISTING_MOUNT])
                with self.assertRaises(RuntimeError):
                    migration.operation("restore", backup, fake, f"{index + 100:032x}")
                self.assertEqual(len(fake.calls), index)
                if index <= up_call:
                    self.assertFalse(any("up" in command for command in fake.calls[:-1]))
                else:
                    self.assertTrue(any("up" in command for command in fake.calls[:-1]))

    @unittest.skipUnless(os.environ.get("DACS_SAFE_MIGRATION_DOCKER_SMOKE") == "1", "Docker smoke opcional")
    def test_isolated_real_helper_and_volume(self):
        class RealHelperDocker(FakeDocker):
            def __init__(self, **kwargs):
                super().__init__(**kwargs)
                self.created_volume = None
                self.created_helper = None

            def __call__(self, args, env=None):
                actual = (
                    args[:2] in (["volume", "create"], ["volume", "inspect"])
                    or args[:3] == ["image", "inspect", "alpine:3.22"]
                    or args[0] in ("create", "start", "rm")
                    or (args[0] == "exec" and args[1] == self.created_helper)
                    or (args[0] == "cp" and (args[1].startswith((self.created_helper or "never") + ":")
                                             or args[2].startswith((self.created_helper or "never") + ":")))
                )
                if not actual:
                    return super().__call__(args, env)
                result = migration.docker(args, env)
                if args[:2] == ["volume", "create"]:
                    volume_info = json.loads(migration.docker(["volume", "inspect", result.strip()]))
                    expected = args[-2].split("=", 1)[1]
                    if len(volume_info) != 1 or (volume_info[0].get("Labels") or {}).get(migration.LABEL) != expected:
                        raise RuntimeError("El volumen de prueba no pertenece a esta operación.")
                    self.created_volume = result.strip()
                    self.volume = self.created_volume
                if args[0] == "create":
                    self.created_helper = result.strip()
                if args[0] == "rm":
                    self.created_helper = None
                return result

        fakes = [RealHelperDocker(), RealHelperDocker(container_absent=True)]
        try:
            backup = self.backup()
            image, volume, project = migration.operation("migrate", backup, fakes[0])
            self.assertEqual((image, volume, project), (IMAGE, fakes[0].created_volume, "test-project"))
            image, volume, project = migration.operation("restore", backup, fakes[1])
            self.assertEqual((image, volume, project), (IMAGE, fakes[1].created_volume, "test-project"))
        finally:
            for fake in fakes:
                if fake.created_helper:
                    migration.docker(["rm", "-f", fake.created_helper])
                if fake.created_volume:
                    migration.docker(["volume", "rm", fake.created_volume])

    @unittest.skipUnless(os.environ.get("DACS_SAFE_MIGRATION_DOCKER_SMOKE") == "1", "Docker smoke opcional")
    def test_started_container_inspection_with_isolated_docker(self):
        ident = uuid.uuid4().hex
        volume = "dacs-verify-volume-" + ident
        name = "dacs-verify-container-" + ident
        project = "dacs-verify-project-" + ident
        container_id = None
        volume_created = False
        try:
            image = migration.docker(["image", "inspect", "alpine:3.22", "--format", "{{.Id}}"]).strip()
            if volume in migration.docker(["volume", "ls", "--format", "{{.Name}}"]).splitlines():
                raise RuntimeError("El volumen de prueba ya existe.")
            migration.docker(["volume", "create", "--label", f"{migration.LABEL}={ident}", volume])
            info = json.loads(migration.docker(["volume", "inspect", volume]))
            if len(info) != 1 or (info[0].get("Labels") or {}).get(migration.LABEL) != ident:
                raise RuntimeError("El volumen de prueba no pertenece a esta operación.")
            volume_created = True
            container_id = migration.docker(["create", "--pull", "never", "--name", name,
                "--network", "none", "--label", f"com.docker.compose.project={project}",
                "--label", "com.docker.compose.service=keycloak",
                "--mount", f"type=volume,source={volume},target={migration.H2}",
                image, "sleep", "3600"]).strip()
            migration.docker(["start", container_id])

            def inspect_synthetic(args):
                self.assertEqual(args, ["inspect", "dacs-keycloak"])
                data = json.loads(migration.docker(["inspect", container_id]))
                data[0]["Name"] = "/dacs-keycloak"
                return json.dumps(data)

            migration.verify_started_container(inspect_synthetic, project, image, volume)
            with self.assertRaisesRegex(RuntimeError, "volumen"):
                migration.verify_started_container(inspect_synthetic, project, image, "otro-volumen")
        finally:
            if container_id:
                migration.docker(["rm", "-f", container_id])
            if volume_created:
                migration.docker(["volume", "rm", volume])


if __name__ == "__main__":
    unittest.main()
