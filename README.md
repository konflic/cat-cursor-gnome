# Cat Cursor GNOME

A little animated cat—or fox, bunny, bear or puppy—that follows your pointer on **GNOME Shell 46 / Wayland**.

**Based on the original [Cat Cursor by brocketdesign](https://github.com/brocketdesign/cat-cursor).** This is an independent GNOME port of that project's animation, character designs, renderer and sound effects. Full attribution and source provenance are in [NOTICE](extension/NOTICE).

![Cat Cursor GNOME preferences and character](docs/preferences.png)

## Features

- Eleven original characters, with their coat markings, expressions and accessories.
- Walking, running, clicking, dragging, sitting, stretching and sleeping; shake the pointer for purring or a dizzy fall.
- GPU rendering and a click-through overlay, including over native Wayland fullscreen applications.
- Panel menu, character/size settings, optional reaction sounds, and **Ctrl+Alt+Shift+C** to toggle visibility.
- The character follows alongside the normal pointer. The extension never hides or replaces it.
- No network access, telemetry, runtime downloads, root access or `/dev/input` access.

## Install from source

Requires a GNOME Shell **46** Wayland session. Building needs Python 3 and `glib-compile-schemas`. On Ubuntu 24.04, install any missing tools with:

```sh
sudo apt install python3 libglib2.0-bin gnome-shell-extension-prefs
```

From this repository:

```sh
python3 build.py
gnome-extensions install build/cat-cursor@konflic.github.io.shell-extension.zip
```

Log out and back in so GNOME discovers the extension, then:

```sh
gnome-extensions enable cat-cursor@konflic.github.io
gnome-extensions prefs cat-cursor@konflic.github.io
```

The smile icon in the top panel opens the character menu and settings. Enabling the extension persists across logins. Use **Ctrl+Alt+Shift+C** to show or hide the character.

To update, rebuild and install with `gnome-extensions install --force` using the same ZIP, then log out and back in to load the updated JavaScript.

### Migrating from the initial local port

This standalone release uses a permanent UUID, `cat-cursor@konflic.github.io`. If you installed the earlier `cat-cursor@cat-cursor.local` build, disable that extension before enabling this one:

```sh
gnome-extensions disable cat-cursor@cat-cursor.local
```

Character/size settings use the same schema path. The default shortcut is unchanged.

## Limitations

- GNOME **46 on Wayland** is the tested target. KDE Plasma, Sway, Hyprland, X11 and other GNOME versions are not validated targets.
- Native-window buttons are sampled once per animation frame; very short presses can be missed.
- Mutter forwards native-window scrolling before extension event filters run. Application scrolling works normally, but roll reactions work only for Shell-delivered scroll events, such as in an open panel menu.
- The original custom-character editor, emoji/photo characters, speech/volume reactions, busy-pointer detection, yarn and superhero powers are not included.
- Reaction sounds use GNOME's system event-sound settings. There is no separate sound-volume control.
- Animation pauses in the overview. The extension is inactive on the lock screen.

## Stop or remove

```sh
gnome-extensions disable cat-cursor@konflic.github.io
gnome-extensions uninstall cat-cursor@konflic.github.io
```

Disabling removes the timer, input filter, signal connections, shortcut, panel menu and overlay, and cancels sound playback. The normal pointer is controlled by GNOME throughout.

## Development

This repository is standalone: it contains the readable GLSL shader and the five required reaction WAV files. Building does **not** require the original macOS/Windows checkout, a shader translator, npm, or an external download.

```sh
gjs -m tests/logic.js
python3 tests/package.py
python3 build.py
python3 tests/shell-test.py
```

The logic suite covers reactions and 5,280 rig frames across eleven characters and sixteen animation states. Packaging validates the GSettings schema and excludes compiled schemas, stale files, tests and developer dependencies from the upload ZIP. GNOME compiles the schema XML during installation.

The integration test requires GNOME Shell 46, GTK 4, GNOME extension preferences, GJS, `dbus-run-session` and `timeout`. It launches a separate headless Wayland compositor with a virtual monitor, temporary HOME/XDG directories, isolated settings and a private D-Bus session. It exercises a real native GTK window, repeated input pass-through, preferences, overview suspension, normal-pointer visibility and disable/re-enable. Test results, logs and screenshots go under `~/tmp/sessions/cat-cursor-wayland-*/`. It does not modify the current desktop. Audible sound output and physical mixed-DPI layouts need manual checking.

For developer lint/format checks only, use Node.js 22+:

```sh
npm ci --ignore-scripts
npm run lint
npm run format:check
```

CI runs the lint, formatting, logic, archive and Shexli review checks and builds an installable ZIP. The headless integration check installs the exact ZIP in an isolated profile and runs separately on a GNOME 46 host. See [publishing instructions](docs/PUBLISHING.md) for the Shexli command and GNOME Extensions submission materials.

## Credits and license

The original project is **[brocketdesign/cat-cursor](https://github.com/brocketdesign/cat-cursor)**. The animation, pointer-following behaviour, character parameters and rounded-bone rig were ported from its Windows implementation; the GLSL shader was adapted from its HLSL shader; the reaction WAV files come from its `Sounds/` directory. The original README credits the “Cat cursor” concept by [bitan paul (@bitan_builds)](https://x.com/bitan_builds/status/2136065279038029899).

This GNOME integration is maintained independently at [konflic/cat-cursor-gnome](https://github.com/konflic/cat-cursor-gnome). It is not an official release of the original project.

Distributed under the [MIT license](LICENSE), with attribution retained in [NOTICE](extension/NOTICE).
