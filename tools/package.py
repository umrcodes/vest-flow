"""Create a portable unpacked-extension ZIP from the public files."""
import hashlib
import json
import re
import tempfile
from pathlib import Path
from zipfile import ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
EXTENSION_FILES = (
    "README.md", "background.js", "chart.js", "config.js", "content.js",
    "engine.js", "icon-192.png", "icon-32.png", "icon.png", "manifest.json",
    "market.js", "markets.js", "popup.html", "popup.js", "session.js", "store.js", "vest-mark.svg",
)


def build(root=ROOT):
    extension = root / "extension"
    sources = {name: extension / name for name in EXTENSION_FILES}
    sources.update({name: root / name for name in ("LICENSE", "PRIVACY.md", "NOTICES.md")})
    manifest = json.loads(sources["manifest.json"].read_text(encoding="utf-8"))
    version = manifest["version"]
    if manifest["manifest_version"] != 3 or not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("Expected a versioned Manifest V3 extension")

    output = root / "dist"
    output.mkdir(exist_ok=True)
    destination = output / f"vest-flow-by-umr-{version}-chrome.zip"
    with tempfile.TemporaryDirectory(dir=output) as temporary:
        stage = Path(temporary) / destination.name
        with ZipFile(stage, "w") as archive:
            for name, source in sorted(sources.items()):
                payload = source.read_bytes()
                if source.suffix != ".png":
                    payload = payload.replace(b"\r\n", b"\n")
                # Stored entries avoid compressor and platform version differences.
                entry = ZipInfo(name, date_time=(2020, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, payload)
        checksum = hashlib.sha256(stage.read_bytes()).hexdigest()
        sums = Path(temporary) / "SHA256SUMS.txt"
        sums.write_text(f"{checksum}  {destination.name}\n", encoding="ascii", newline="\n")
        stage.replace(destination)
        sums.replace(output / sums.name)
    return destination, checksum


if __name__ == "__main__":
    package, digest = build()
    print(f"{digest}  {package.name}")
