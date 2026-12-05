import hashlib
import json
from pathlib import Path
import shutil
import tempfile
import unittest
from zipfile import ZipFile

from tools.package import build, ROOT, EXTENSION_FILES


class PackageTests(unittest.TestCase):
    def test_artifact_matches_public_sources_on_lf_and_crlf_checkouts(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            shutil.copytree(ROOT / "extension", root / "extension")
            for name in ("LICENSE", "PRIVACY.md", "NOTICES.md"):
                shutil.copyfile(ROOT / name, root / name)
            (root / "extension" / "private-settings.json").write_text("{}")
            package, digest = build(root)
            with ZipFile(package) as archive:
                self.assertIsNone(archive.testzip())
                self.assertEqual(set(archive.namelist()), {*EXTENSION_FILES, "LICENSE", "PRIVACY.md", "NOTICES.md"})
                manifest = json.loads(archive.read("manifest.json"))
                self.assertIn(manifest["version"], package.name)
                for name in archive.namelist():
                    source = (root / name) if name in ("LICENSE", "PRIVACY.md", "NOTICES.md") else root / "extension" / name
                    data = source.read_bytes()
                    if source.suffix != ".png":
                        data = data.replace(b"\r\n", b"\n")
                        source.write_bytes(data.replace(b"\n", b"\r\n"))
                    self.assertEqual(data, archive.read(name))
            self.assertEqual(build(root)[1], digest)
            self.assertEqual(hashlib.sha256(package.read_bytes()).hexdigest(), digest)
            self.assertEqual((package.parent / "SHA256SUMS.txt").read_text().split(), [digest, package.name])
