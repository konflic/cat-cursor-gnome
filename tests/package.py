#!/usr/bin/env python3
"""Check the release archive's contents and protection against stale build files."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("build", ROOT / "build.py")
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)


class PackageTest(unittest.TestCase):
    def test_release_archive(self):
        base = Path.home() / "tmp/sessions"
        base.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(prefix="cat-cursor-package-", dir=base) as directory:
            output = Path(directory)
            target = output / build.UUID
            (target / "schemas").mkdir(parents=True)
            (target / "stale-secret.txt").write_text("not a release input")
            (target / "schemas/stale.gschema.xml").write_text("not valid XML")
            archive = build.build(output)
            with zipfile.ZipFile(archive) as z:
                self.assertIsNone(z.testzip())
                names = set(z.namelist())
                expected = {p.name for p in (ROOT / "extension").glob("*.js")}
                expected.update({"metadata.json", "shader.glsl", "NOTICE", "LICENSE",
                                 "schemas/gschemas.compiled",
                                 "schemas/org.gnome.shell.extensions.cat-cursor.gschema.xml"})
                expected.update(f"sounds/{name}.wav" for name in ["tap", "tap2", "fall", "purr", "roll"])
                self.assertEqual(names, expected)
                metadata = json.loads(z.read("metadata.json"))
                self.assertEqual(metadata["uuid"], "cat-cursor@konflic.github.io")
                self.assertEqual(metadata["url"], "https://github.com/konflic/cat-cursor-gnome")
                self.assertEqual(metadata["shell-version"], ["46"])
                self.assertNotIn("version", metadata)
                self.assertEqual(z.read("LICENSE"), (ROOT / "LICENSE").read_bytes())
                self.assertIn(b"https://github.com/brocketdesign/cat-cursor", z.read("NOTICE"))
                self.assertIn(b"renderCat", z.read("shader.glsl"))
                for name in names:
                    if name.endswith(".wav"):
                        self.assertTrue(z.read(name).startswith(b"RIFF"))


if __name__ == "__main__":
    unittest.main()
