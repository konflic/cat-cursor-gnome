import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import {styles} from './styles.js';

export default class CatCursorPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage({
            title: 'Cat Cursor',
            icon_name: 'face-smile-symbolic',
        });
        const group = new Adw.PreferencesGroup({
            title: 'Your character',
            description: 'Toggle with Ctrl+Alt+Shift+C or the panel menu.',
        });
        page.add(group);
        window.add(page);
        for (const [key, title, subtitle] of [
            ['active', 'Show Cat Cursor', ''],
            ['allow-sleep', 'Allow sleeping', 'Curl up after forty seconds without input.'],
            ['sounds', 'Sound effects', 'Use the system event-sound volume.'],
        ]) {
            const row = new Adw.SwitchRow({title, subtitle});
            settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
            group.add(row);
        }
        const character = new Adw.ComboRow({
            title: 'Character',
            model: Gtk.StringList.new(styles.map((s) => s.name)),
            selected: Math.max(
                0,
                styles.findIndex((s) => s.id === settings.get_string('character')),
            ),
        });
        character.connect('notify::selected', () =>
            settings.set_string('character', styles[character.selected].id),
        );
        const changed = settings.connect('changed::character', () => {
            character.selected = Math.max(
                0,
                styles.findIndex((s) => s.id === settings.get_string('character')),
            );
        });
        window.connect('close-request', () => {
            settings.disconnect(changed);
            return false;
        });
        group.add(character);
        const size = new Adw.SpinRow({
            title: 'Size',
            digits: 2,
            adjustment: new Gtk.Adjustment({
                lower: 0.25,
                upper: 1.5,
                step_increment: 0.05,
                page_increment: 0.1,
            }),
        });
        settings.bind('size', size, 'value', Gio.SettingsBindFlags.DEFAULT);
        group.add(size);
    }
}
