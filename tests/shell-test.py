#!/usr/bin/env python3
"""Run GNOME Shell headlessly with isolated settings, data, runtime and D-Bus."""
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("build", ROOT / "build.py")
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)
base = Path.home() / "tmp/sessions"
base.mkdir(parents=True, exist_ok=True)
work = Path(tempfile.mkdtemp(prefix="cat-cursor-wayland-", dir=base))
print(f"Test artifacts: {work}", flush=True)
archive = build.build(work / "package")
data = work / "data"
extensions = data / "gnome-shell/extensions"
extensions.mkdir(parents=True)
test_uuid = "cat-cursor-test@cat-cursor.local"
shutil.copytree(ROOT / "tests/shell", extensions / test_uuid)
modes = data / "gnome-shell/modes"
modes.mkdir()
(modes / "cat-cursor-test.json").write_text(json.dumps({
    "parentMode": "user", "enabledExtensions": [build.UUID, test_uuid],
}))
for directory in ["home", "config", "cache", "runtime", "user-data/gnome-shell"]:
    (work / directory).mkdir(parents=True)
(work / "runtime").chmod(0o700)
(work / "user-data/gnome-shell/update-check-46").touch()
env = dict(os.environ, HOME=str(work / "home"), XDG_CONFIG_HOME=str(work / "config"),
           XDG_CACHE_HOME=str(work / "cache"), XDG_RUNTIME_DIR=str(work / "runtime"),
           XDG_DATA_HOME=str(work / "user-data"), XDG_DATA_DIRS=f"{data}:/usr/local/share:/usr/share",
           XDG_CURRENT_DESKTOP="GNOME", GSETTINGS_BACKEND="keyfile", LIBGL_ALWAYS_SOFTWARE="1",
           CAT_CURSOR_TEST_DIR=str(work), GNOME_SHELL_SESSION_MODE="cat-cursor-test")
for key in ["DISPLAY", "WAYLAND_DISPLAY", "DBUS_SESSION_BUS_ADDRESS", "SESSION_MANAGER"]:
    env.pop(key, None)
# Exercise the exact upload ZIP and GNOME's install-time schema compilation.
subprocess.run(["gnome-extensions", "install", str(archive)], env=env, check=True)
installed = work / "user-data/gnome-shell/extensions" / build.UUID
if not (installed / "schemas/gschemas.compiled").is_file():
    raise RuntimeError("GNOME did not compile the installed settings schema")
with (work / "shell.log").open("w") as log:
    result = subprocess.run(["timeout", "--kill-after=5", "45", "dbus-run-session", "--", "gnome-shell",
                             "--wayland", "--headless", "--no-x11", "--virtual-monitor=1280x720",
                             "--mode=cat-cursor-test"], env=env, stdout=log, stderr=subprocess.STDOUT)
report = work / "result.txt"
text = report.read_text() if report.exists() else f"FAIL: Shell exited {result.returncode} without a result. See {work / 'shell.log'}\n"
print(text, end="")
logs = (work / "shell.log").read_text()
shader_error = any(word in logs.lower() for word in ["shader compilation failed", "shader compile error", "failed to link program"])
if shader_error:
    print("FAIL: GPU shader compilation; see shell.log")
raise SystemExit(0 if result.returncode == 0 and text.startswith("PASS:") and not shader_error else 1)
