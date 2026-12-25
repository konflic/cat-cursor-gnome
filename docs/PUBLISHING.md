# Publishing on GNOME Extensions

## Release identity

- **Name:** Cat Cursor GNOME
- **UUID:** `cat-cursor@konflic.github.io`
- **Source and support:** https://github.com/konflic/cat-cursor-gnome
- **Original project:** https://github.com/brocketdesign/cat-cursor
- **License:** MIT (`LICENSE` is included in every ZIP), with original-project credits in `NOTICE`.
- **Supported Shell version:** 46 only; add versions after validation.

The standalone repository contains all runtime inputs. No original macOS or Windows checkout is needed to build, install or review it. Readable GLSL is maintained as a static string in `extension/shader.js`, avoiding synchronous file reads in Shell.

## Release checks

```sh
npm ci --ignore-scripts
npm run lint
npm run format:check
gjs -m tests/logic.js
python3 tests/package.py
python3 build.py
python3 tests/shell-test.py
```

Run the same pinned Shexli analyzer used by CI on the exact upload ZIP:

```sh
python3 -m venv .venv-review
.venv-review/bin/python -m pip install shexli==0.2.1
.venv-review/bin/shexli build/cat-cursor@konflic.github.io.shell-extension.zip
```

Resolve warnings and manual-review findings before uploading. CI requires zero
Shexli findings and includes the JSON report beside the ZIP in its artifact.
Static analysis supplements the integration test and GNOME's human review.

The upload file is `build/cat-cursor@konflic.github.io.shell-extension.zip`. Its root contains `metadata.json` and `extension.js`; it includes the runtime modules, shader, schema XML, five WAV files, license and attribution. GNOME compiles the schema at installation; the ZIP excludes compiled schemas, tests, build scripts, npm dependencies and listing screenshots.

The headless test installs the exact ZIP with `gnome-extensions install` in an isolated profile, verifies install-time schema compilation, and prints a directory under `~/tmp/sessions/` containing `result.txt`, `shell.log`, `desktop.png` and `preferences.png`. Inspect the screenshots and logs. Keep `docs/preferences.png` current with the release being submitted. Verify audible sounds and any newly claimed hardware/monitor layouts manually.

## Listing materials

- Use the exact name, description and URL in `extension/metadata.json`.
- Upload `docs/preferences.png` as the listing screenshot. It shows the real GNOME preferences window and rendered character.
- Use [reviewer notes](reviewer-notes.md) for the source/provenance and implementation summary.
- `version` is intentionally omitted: extensions.gnome.org assigns it.
- Keep the UUID unchanged for subsequent releases.

## Submit

1. Sign in at https://extensions.gnome.org/accounts/login/.
2. Visit https://extensions.gnome.org/upload/ and upload the verified ZIP.
3. Check the imported metadata, upload the screenshot, and supply reviewer notes through the available review UI.
4. Record the extension and review URLs. Submission enters review; it does not mean approval or public availability.
5. Address reviewer feedback and upload revised ZIPs using the same UUID.

The maintainer is responsible for understanding and explaining the submitted code. Development used AI assistance; the implementation is readable source with documented provenance and reproducible tests.

Requirements: https://gjs.guide/extensions/review-guidelines/review-guidelines.html
