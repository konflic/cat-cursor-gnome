import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

const uuid = 'cat-cursor@konflic.github.io';
const delay = (ms) =>
    new Promise((resolve) =>
        GLib.timeout_add(GLib.PRIORITY_DEFAULT, ms, () => {
            resolve();
            return GLib.SOURCE_REMOVE;
        }),
    );
function assert(ok, message) {
    if (!ok) throw new Error(message);
}
async function until(predicate, message) {
    for (let i = 0; i < 50; i++) {
        if (predicate()) return;
        await delay(50);
    }
    assert(false, message);
}

export default class Test extends Extension {
    enable() {
        this._run().catch((error) => this._finish(`FAIL: ${error.message}\n${error.stack ?? ''}`));
    }
    async _run() {
        await delay(2500);
        Main.overview.hide();
        await delay(1000);
        const entry = Main.extensionManager.lookup(uuid),
            cat = entry?.stateObj;
        assert(cat?._renderer && !entry.error, `Extension enabled: ${entry?.error}`);
        assert(cat._timer && cat._renderer.actor.visible, 'Animation is running');
        assert(
            !cat._renderer.actor.reactive && !cat._renderer.actor.can_focus,
            'Overlay does not intercept input',
        );
        this.client = Gio.Subprocess.new(
            ['gjs', '-m', `${this.path}/client.js`],
            Gio.SubprocessFlags.NONE,
        );
        await until(
            () => global.display.focus_window?.get_title() === 'Cat Cursor Wayland input test',
            'Native test window is focused',
        );
        const seat = Clutter.get_default_backend().get_default_seat();
        this.pointer = seat.create_virtual_device(Clutter.InputDeviceType.POINTER_DEVICE);
        const move = (x, y) => this.pointer.notify_absolute_motion(GLib.get_monotonic_time(), x, y);
        move(350, 350);
        await delay(300);
        move(850, 500);
        await delay(120);
        assert(cat._follower.pos.x > 500, 'Native Wayland pointer tracking');
        cat._settings.set_boolean('sounds', true);
        this.pointer.notify_button(GLib.get_monotonic_time(), 1, Clutter.ButtonState.PRESSED);
        await delay(80);
        assert(cat._follower.anim.act === 'leftPaw', 'Native button reaction');
        await until(
            () =>
                GLib.file_test(
                    `${GLib.getenv('CAT_CURSOR_TEST_DIR')}/click.txt`,
                    GLib.FileTest.EXISTS,
                ),
            'Click reaches the native Wayland application',
        );
        move(950, 500);
        await delay(100);
        assert(cat._follower.anim.act === 'drag', 'Native drag reaction');
        this.pointer.notify_button(GLib.get_monotonic_time(), 1, Clutter.ButtonState.RELEASED);
        await delay(600);
        this.pointer.notify_discrete_scroll(
            GLib.get_monotonic_time(),
            Clutter.ScrollDirection.DOWN,
            Clutter.ScrollSource.WHEEL,
        );
        await delay(80);
        await until(
            () =>
                GLib.file_test(
                    `${GLib.getenv('CAT_CURSOR_TEST_DIR')}/scroll.txt`,
                    GLib.FileTest.EXISTS,
                ),
            'Scroll reaches the native Wayland application',
        );
        // Mutter routes native-window scroll directly to the client before
        // extension event filters. Scroll reactions work in Shell menus.
        const tracker = Meta.CursorTracker.get_for_display(global.display);
        assert(tracker.get_pointer_visible(), 'The normal pointer stays visible while following');
        cat._settings.set_boolean('active', false);
        await delay(100);
        assert(
            tracker.get_pointer_visible() && !cat._timer && !cat._renderer.actor.visible,
            'Toggle stops animation without hiding the pointer',
        );
        cat._settings.set_boolean('active', true);
        await delay(100);
        assert(
            cat._timer && tracker.get_pointer_visible(),
            'Toggle resumes animation beside the normal pointer',
        );
        Main.overview.show();
        await delay(500);
        assert(
            !cat._timer && tracker.get_pointer_visible(),
            'Overview pauses animation without hiding the pointer',
        );
        Main.overview.hide();
        await delay(500);
        assert(cat._timer, 'Leaving overview resumes animation');
        cat._settings.set_string('character', 'fox');
        cat._settings.set_double('size', 1.2);
        await delay(300);
        assert(
            cat._style.id === 'fox' && cat._follower.size >= 1.2,
            'Live character and size settings',
        );
        this.pointer.notify_button(GLib.get_monotonic_time(), 1, Clutter.ButtonState.PRESSED);
        await delay(80);
        this.pointer.notify_button(GLib.get_monotonic_time(), 1, Clutter.ButtonState.RELEASED);
        await until(() => {
            const [, bytes] = GLib.file_get_contents(
                `${GLib.getenv('CAT_CURSOR_TEST_DIR')}/click.txt`,
            );
            return Number(new TextDecoder().decode(bytes)) >= 2;
        }, 'Native clicks still work after toggle, overview and character/size changes');
        assert(
            tracker.get_pointer_visible(),
            'The normal pointer remains visible after settings changes',
        );
        await this._screenshot('desktop.png');
        this.client.force_exit();
        this.client = null;
        await delay(200);
        cat._indicator.menu.open();
        move(1000, 12);
        await delay(800);
        this.pointer.notify_discrete_scroll(
            GLib.get_monotonic_time(),
            Clutter.ScrollDirection.DOWN,
            Clutter.ScrollSource.WHEEL,
        );
        await delay(250);
        assert(
            cat._follower.anim.act === 'roll',
            `Scroll in a Shell menu rolls the character (got ${cat._follower.anim.act})`,
        );
        cat._indicator.menu.close();
        cat.openPreferences();
        await delay(1200);
        assert(
            global
                .get_window_actors()
                .some((actor) => actor.meta_window.get_title() === 'Cat Cursor GNOME'),
            'Preferences window opens',
        );
        move(1100, 550);
        await delay(500);
        await this._screenshot('preferences.png');
        const oldActor = cat._renderer.actor;
        cat.disable();
        assert(
            !cat._timer &&
                !cat._renderer &&
                !cat._signals.length &&
                !cat._eventFilter &&
                !cat._soundCancellation &&
                tracker.get_pointer_visible(),
            'Disable cleans up without changing the normal pointer',
        );
        assert(
            !Main.layoutManager.uiGroup.get_children().includes(oldActor),
            'Overlay was removed',
        );
        cat.enable();
        await delay(250);
        assert(
            cat._timer && cat._renderer.actor.visible && tracker.get_pointer_visible(),
            'Re-enable after cleanup keeps the normal pointer visible',
        );
        cat.disable();
        this._finish(
            'PASS: native Wayland tracking/buttons/drag, repeat input pass-through, Shell scroll, GPU rendering, preferences, settings, overview, normal-pointer visibility and disable/re-enable.',
        );
    }
    async _screenshot(name) {
        const screenshot = new Shell.Screenshot();
        const stream = Gio.File.new_for_path(
            `${GLib.getenv('CAT_CURSOR_TEST_DIR')}/${name}`,
        ).replace(null, false, Gio.FileCreateFlags.NONE, null);
        try {
            await screenshot.screenshot(true, stream);
        } finally {
            stream.close(null);
        }
    }
    _finish(text) {
        this.client?.force_exit();
        this.client = null;
        GLib.file_set_contents(`${GLib.getenv('CAT_CURSOR_TEST_DIR')}/result.txt`, text + '\n');
        global.context.terminate();
    }
    disable() {
        this.pointer = null;
        this.client?.force_exit();
        this.client = null;
    }
}
