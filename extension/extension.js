import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {Follower} from './follower.js';
import {Renderer} from './renderer.js';
import {styles} from './styles.js';

const sounds = {
    leftPaw: 'tap',
    rightPaw: 'tap2',
    bothPaws: 'tap2',
    fall: 'fall',
    purr: 'purr',
    roll: 'roll',
};

export default class CatCursor extends Extension {
    enable() {
        this._signals = [];
        try {
            this._settings = this.getSettings();
            const [, bytes] = this.dir.get_child('shader.glsl').load_contents(null);
            this._renderer = new Renderer(new TextDecoder().decode(bytes));
            this._follower = new Follower();
            Main.layoutManager.addTopChrome(this._renderer.actor, {
                affectsInputRegion: false,
                trackFullscreen: false,
            });
            this._buttons = [false, false, false];
            this._presses = [0, 0, 0];
            this._scroll = 0;
            this._indicator = new PanelMenu.Button(0.0, 'Cat Cursor');
            this._indicator.add_child(
                new St.Icon({icon_name: 'face-smile-symbolic', style_class: 'system-status-icon'}),
            );
            this._toggle = new PopupMenu.PopupSwitchMenuItem(
                'Show Cat Cursor',
                this._settings.get_boolean('active'),
            );
            this._toggle.connect('toggled', (_item, state) =>
                this._settings.set_boolean('active', state),
            );
            this._indicator.menu.addMenuItem(this._toggle);
            const characters = new PopupMenu.PopupSubMenuMenuItem('Character');
            for (const style of styles)
                characters.menu.addAction(style.name, () =>
                    this._settings.set_string('character', style.id),
                );
            this._indicator.menu.addMenuItem(characters);
            this._indicator.menu.addAction('Settings…', () => this.openPreferences());
            Main.panel.addToStatusArea(this.uuid, this._indicator);
            Main.wm.addKeybinding(
                'toggle-cat-cursor',
                this._settings,
                Meta.KeyBindingFlags.NONE,
                Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW,
                () => this._settings.set_boolean('active', !this._settings.get_boolean('active')),
            );
            this._keybinding = true;
            this._connect(this._settings, 'changed', () => this._refresh());
            this._connect(Main.overview, 'showing', () => this._pause());
            this._connect(Main.overview, 'hidden', () => this._refresh());
            this._connect(Main.sessionMode, 'updated', () => this._refresh());
            this._connect(Main.layoutManager, 'monitors-changed', () => this._resetPosition());
            this._connect(St.ThemeContext.get_for_stage(global.stage), 'notify::scale-factor', () =>
                this._refresh(),
            );
            // A null stage also handles device events with no associated actor.
            // Mutter consumes native-window events before this filter; button
            // state polling below supplies clicks and drags for those windows.
            this._eventFilter = Clutter.event_add_filter(null, (event) => {
                // Never consume an event: windows and Shell controls keep their normal input.
                if (event.type() === Clutter.EventType.BUTTON_PRESS) {
                    const button = event.get_button(),
                        index = button === 1 ? 0 : button === 3 ? 1 : button === 2 ? 2 : -1;
                    if (index >= 0) this._presses[index]++;
                } else if (event.type() === Clutter.EventType.SCROLL) {
                    const direction = event.get_scroll_direction();
                    if (direction === Clutter.ScrollDirection.SMOOTH)
                        this._scroll -= event.get_scroll_delta()[1];
                    else if (direction === Clutter.ScrollDirection.UP) this._scroll++;
                    else if (direction === Clutter.ScrollDirection.DOWN) this._scroll--;
                }
                return Clutter.EVENT_PROPAGATE;
            });
            this._refresh();
        } catch (error) {
            this.disable();
            throw error;
        }
    }
    _connect(object, signal, callback) {
        this._signals.push([object, object.connect(signal, callback)]);
    }
    _resetPosition() {
        const [x, y, mask] = global.get_pointer();
        this._follower.jump({x, y: -y});
        this._buttons = this._held(mask);
        this._presses = [0, 0, 0];
        this._scroll = 0;
        this._lastFrame = GLib.get_monotonic_time();
    }
    _held(mask) {
        return [
            Clutter.ModifierType.BUTTON1_MASK,
            Clutter.ModifierType.BUTTON3_MASK,
            Clutter.ModifierType.BUTTON2_MASK,
        ].map((flag) => Boolean(mask & flag));
    }
    _refresh() {
        this._toggle.setToggleState(this._settings.get_boolean('active'));
        this._style =
            styles.find((s) => s.id === this._settings.get_string('character')) ?? styles[0];
        this._follower.size =
            this._settings.get_double('size') *
            St.ThemeContext.get_for_stage(global.stage).scale_factor;
        this._follower.allowSleep = this._settings.get_boolean('allow-sleep');
        if (!this._settings.get_boolean('sounds')) this._stopSounds();
        if (
            !this._settings.get_boolean('active') ||
            Main.overview.visible ||
            Main.sessionMode.isLocked ||
            Main.sessionMode.isGreeter
        ) {
            this._pause();
            return;
        }
        if (!this._timer) {
            this._resetPosition();
            this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 16, () => {
                try {
                    this._frame();
                } catch (error) {
                    // Stop the overlay and sounds if animation ever fails.
                    console.error(`Cat Cursor: ${error.message}\n${error.stack ?? ''}`);
                    this._timer = 0;
                    this._pause();
                    return GLib.SOURCE_REMOVE;
                }
                return GLib.SOURCE_CONTINUE;
            });
        }
    }
    _frame() {
        const [x, y, mask] = global.get_pointer(),
            held = this._held(mask);
        const presses = held.map((down, i) =>
            Math.max(this._presses[i], down && !this._buttons[i] ? 1 : 0),
        );
        const now = GLib.get_monotonic_time(),
            dt = (now - this._lastFrame) / 1000000;
        this._lastFrame = now;
        this._follower.step(dt, {
            p: {x, y: -y},
            left: held[0],
            right: held[1],
            other: held[2],
            leftClicks: presses[0],
            rightClicks: presses[1],
            otherClicks: presses[2],
            scroll: this._scroll,
        });
        this._buttons = held;
        this._presses = [0, 0, 0];
        this._scroll = 0;
        this._renderer.draw(this._follower, this._style);
        const sound = sounds[this._follower.cue];
        if (sound && this._settings.get_boolean('sounds')) {
            this._soundCancellation ??= new Gio.Cancellable();
            global.display
                .get_sound_player()
                .play_from_file(
                    this.dir.get_child(`sounds/${sound}.wav`),
                    'Cat Cursor',
                    this._soundCancellation,
                );
        }
    }
    _pause() {
        if (this._timer) {
            GLib.Source.remove(this._timer);
            this._timer = 0;
        }
        this._renderer?.actor.hide();
        this._stopSounds();
    }
    _stopSounds() {
        this._soundCancellation?.cancel();
        this._soundCancellation = null;
    }
    disable() {
        this._pause();
        if (this._eventFilter) {
            Clutter.event_remove_filter(this._eventFilter);
            this._eventFilter = 0;
        }
        for (const [object, id] of this._signals ?? []) object.disconnect(id);
        this._signals = [];
        if (this._keybinding) {
            Main.wm.removeKeybinding('toggle-cat-cursor');
            this._keybinding = false;
        }
        this._indicator?.destroy();
        this._indicator = null;
        this._toggle = null;
        if (this._renderer) {
            Main.layoutManager.removeChrome(this._renderer.actor);
            this._renderer.destroy();
            this._renderer = null;
        }
        this._settings = null;
        this._follower = null;
        this._style = null;
        this._buttons = null;
        this._presses = null;
        this._scroll = 0;
    }
}
