# Cat Cursor GNOME — reviewer notes

Source/support: https://github.com/konflic/cat-cursor-gnome

An independent GNOME port **based on Cat Cursor by brocketdesign**:
https://github.com/brocketdesign/cat-cursor

## Licensing and provenance

The release is distributed under MIT, compatible with GNOME's GPL-compatible distribution requirement. The ZIP includes `LICENSE` and `NOTICE`.

`NOTICE` identifies the original project and source revision, credits the animation/rig/character implementations, and identifies the original shader and five reaction sound effects. The GNOME integration and standalone packaging are maintained separately. This is not an official upstream release.

## Implementation and lifecycle

- GNOME Shell 46 ES-module extension, tested on Wayland.
- Uses native `global.get_pointer()` sampling and a non-consuming Clutter event filter. No keyboard events, clipboard data or network data are read.
- `Shell.GLSLEffect` renders readable GLSL on a non-reactive top-chrome actor. The shader is a source adaptation of upstream `windows/cat.hlsl`, included as a static string module (`shader.js`); no synchronous file reads, transpilation or downloads occur at runtime.
- The character is a companion to the normal pointer. The extension never changes cursor visibility or replaces the cursor.
- A 16 ms timeout advances animation while active; it stops when paused. Animation pauses in the overview; no lock-screen session mode is requested.
- `disable()` removes the timeout, event filter, signal connections, shortcut, panel menu and overlay, releases references, and cancels outstanding sound playback. An animation exception also pauses the animation and sound playback.
- Static initialization defines only JavaScript data/classes. Shell objects are constructed in `enable()` and destroyed in `disable()`.
- GTK/libadwaita are used only by the preferences process. Shell runtime dependencies are provided by GNOME.
- No telemetry, runtime subprocesses, privilege escalation, downloaded dependencies, executable binaries or monkey patches. The Python packager and npm developer tooling are not shipped in the ZIP.

## Verification

Commands are in `README.md` and `docs/PUBLISHING.md`. ESLint, formatting and Shexli 0.2.1 checks accompany the GJS logic suite, which covers reactions and 5,280 finite rig frames. Archive tests verify metadata, license/attribution, schema packaging and stale-file exclusion. Only schema XML is shipped; the headless test installs the exact ZIP using GNOME's installer and verifies schema compilation before startup.

The isolated GNOME 46 headless Wayland test exercises native pointer/button/drag tracking, repeated input pass-through to a real GTK window, Shell-menu scroll reactions, rendering, preferences, live settings, overview suspension, normal-pointer visibility and disable/re-enable. Listing screenshots are taken from this compositor.

## Known limitations

- Native button presses entirely between samples may be missed.
- Native-window scroll events are consumed by Mutter before extension filters. Scrolling still reaches the application; roll reactions work for Shell-delivered events only.
- No custom-character editor, emoji/photo characters, speech, busy-pointer detection, yarn or superhero powers.
- GNOME versions other than 46, X11 and other compositors are not claimed as supported. Audible sound output and physical mixed-DPI layouts need manual validation.

AI assisted development. The submitted source is readable, provenance is documented, and the maintainer must be able to explain and support it during review.
