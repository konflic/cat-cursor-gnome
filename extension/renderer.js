import GObject from 'gi://GObject';
import Shell from 'gi://Shell';
import St from 'gi://St';
import {buildRig, canvas} from './rig.js';

const CatEffect = GObject.registerClass(
    {GTypeName: 'KonflicCatCursorEffect'},
    class CatCursorEffect extends Shell.GLSLEffect {
        _init(source) {
            this._source = source;
            super._init();
            this._bones = this.get_uniform_location('primitives');
            this._uniforms = this.get_uniform_location('uniforms');
        }
        vfunc_build_pipeline() {
            this.add_glsl_snippet(
                Shell.SnippetHook.FRAGMENT,
                this._source,
                `
            vec2 at = cogl_tex_coord_in[0].st * vec2(uniforms[0].x * 240.0, uniforms[0].y);
            vec4 cat = renderCat(at);
            // Shell.GLSLEffect uses straight-alpha blending.
            cogl_color_out = vec4(cat.a > 0.0 ? cat.rgb / cat.a : vec3(0.0), cat.a);
        `,
                true,
            );
        }
        update(frame) {
            this.set_uniform_float(this._bones, 4, frame.prims);
            this.set_uniform_float(this._uniforms, 4, frame.uniforms);
            this.queue_repaint();
        }
    },
);

export class Renderer {
    constructor(source) {
        this.actor = new St.Widget({
            name: 'cat-cursor-overlay',
            reactive: false,
            can_focus: false,
            style: 'background-color: white;',
            visible: false,
        });
        this.effect = new CatEffect(source);
        this.actor.add_effect(this.effect);
    }
    draw(follower, style) {
        const a = follower.anim,
            scale = follower.size;
        this.actor.set_size(canvas.width * scale, canvas.height * scale);
        this.actor.set_position(
            follower.pos.x - canvas.x * scale,
            -follower.pos.y - (canvas.height - canvas.y) * scale,
        );
        this.effect.update(buildRig(a.pose, style, a.heading + a.spin, a.eyes, a.time, scale));
        this.actor.show();
    }
    destroy() {
        this.actor.destroy();
    }
}
