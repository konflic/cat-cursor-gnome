#!/usr/bin/env python3
"""Build a self-contained GNOME Extensions ZIP from this repository alone."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "extension"
UUID = json.loads((SOURCE / "metadata.json").read_text())["uuid"]


def build(output):
    output = Path(output)
    output.mkdir(parents=True, exist_ok=True)
    target = output / UUID
    target.mkdir(exist_ok=True)
    files = []

    def copy(source, relative):
        destination = target / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, destination)
        files.append(destination)

    for path in sorted(SOURCE.glob("*.js")):
        copy(path, path.name)
    for name in ["metadata.json", "shader.glsl", "NOTICE"]:
        copy(SOURCE / name, name)
    copy(ROOT / "LICENSE", "LICENSE")
    for path in sorted((SOURCE / "sounds").glob("*.wav")):
        copy(path, Path("sounds") / path.name)

    # Compile only this checkout's schemas, not stale output from older builds.
    with tempfile.TemporaryDirectory(prefix=".schemas-", dir=output) as directory:
        schemas = Path(directory)
        for path in sorted((SOURCE / "schemas").glob("*.gschema.xml")):
            shutil.copy2(path, schemas / path.name)
            copy(path, Path("schemas") / path.name)
        subprocess.run(["glib-compile-schemas", "--strict", str(schemas)], check=True)
        copy(schemas / "gschemas.compiled", Path("schemas/gschemas.compiled"))

    archive = output / f"{UUID}.shell-extension.zip"
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
        # Explicit inputs keep tests, developer tools and stale files out of uploads.
        for path in sorted(files):
            z.write(path, path.relative_to(target))
    return archive


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "build")
    args = parser.parse_args()
    print(build(args.output.resolve()))
