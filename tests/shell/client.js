import Gtk from 'gi://Gtk?version=4.0';
import GLib from 'gi://GLib';
const app = new Gtk.Application({application_id: 'local.catcursor.TestClient'});
app.connect('activate', () => {
    const window = new Gtk.ApplicationWindow({
        application: app,
        title: 'Cat Cursor Wayland input test',
    });
    window.set_child(new Gtk.Label({label: 'Native Wayland window — clicks pass through the cat'}));
    const click = new Gtk.GestureClick();
    let clicks = 0;
    click.connect('pressed', () =>
        GLib.file_set_contents(`${GLib.getenv('CAT_CURSOR_TEST_DIR')}/click.txt`, `${++clicks}\n`),
    );
    window.add_controller(click);
    const scroll = new Gtk.EventControllerScroll({flags: Gtk.EventControllerScrollFlags.VERTICAL});
    scroll.connect('scroll', () => {
        GLib.file_set_contents(`${GLib.getenv('CAT_CURSOR_TEST_DIR')}/scroll.txt`, 'PASS\n');
        return false;
    });
    window.add_controller(scroll);
    window.fullscreen();
    window.present();
});
app.run([]);
