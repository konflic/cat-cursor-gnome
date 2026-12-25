// Static shader source keeps synchronous file IO out of the Shell process.
export default `
uniform vec4 uniforms[16];
uniform vec4 primitives[400];
float edge(float a, float b, float x) {
    float t = clamp((x - a) / (b - a), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}
// GLSL port of brocketdesign/cat-cursor's windows/cat.hlsl.
// Original source and attribution are recorded in NOTICE.
struct Prim { vec4 a, b, sh, up, info; };
Prim primitive(int i) { int j = i * 5; return Prim(primitives[j], primitives[j+1], primitives[j+2], primitives[j+3], primitives[j+4]); }
#define u_view uniforms[0]
#define u_headC uniforms[1]
#define u_headF uniforms[2]
#define u_headL uniforms[3]
#define u_headU uniforms[4]
#define u_fur uniforms[5]
#define u_fur2 uniforms[6]
#define u_eye uniforms[7]
#define u_pupil uniforms[8]
#define u_outline uniforms[9]
#define u_lineC uniforms[10]
#define u_inner uniforms[11]
#define u_acc uniforms[12]
#define u_p1 uniforms[13]
#define u_p2 uniforms[14]
#define u_p3 uniforms[15]

float cross2(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
// Exact distance to a capsule whose ends have different radii.
float cone(vec2 p, vec2 a, vec2 b, float ra, float rb) {
    vec2 ba = b - a; float l2 = dot(ba, ba), dr = ra - rb;
    if (l2 <= dr * dr + 1e-4) return min(length(p - a) - ra, length(p - b) - rb);
    float l = sqrt(l2); vec2 d = ba / l, q = p - a; vec2 w = vec2(abs(cross2(d, q)), dot(d, q));
    float s = dr / l, c = sqrt(1 - s * s), k = dot(w, vec2(-s, c));
    if (k < 0) return length(w) - ra;
    if (k > c * l) return length(w - vec2(0, l)) - rb;
    return dot(w, vec2(c, s)) - ra;
}
float smin(float a, float b, float k) { if (k < .01) return min(a, b); float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * .25; }
float cover(float d, float aa) { return clamp(.5 - d / aa, 0.0, 1.0); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }

vec4 shade(vec2 at) {
    float s = u_view.x, aa = 1.3 / s;
    vec2 p = vec2(at.x, u_view.y - at.y) / s;
    int n = int(u_view.z);
    float D = 1e3, best = -1e4, nearest = 1e3, S = 1e3, dh = 1e3, headZ = -1e4, dl = 1e3, legZ = -1e4;
    float dEar = 1e3, dEar2 = 1e3, contact = 1e3; int win = 0, nearestIndex = 0; float wt = 0, nt = 0; vec3 nrm = vec3(0, 0, 1);
    for (int i = 0; i < n; i++) {
        Prim q = primitive(i);
        float d = cone(p, q.a.xy, q.b.xy, q.a.w, q.b.w);
        D = smin(D, d, q.up.w);
        vec2 ba = q.b.xy - q.a.xy; float t = clamp(dot(p - q.a.xy, ba) / max(dot(ba, ba), 1e-3), 0.0, 1.0);
        float r = mix(q.a.w, q.b.w, t), z = mix(q.a.z, q.b.z, t);
        int part = int(q.info.x);
        if (d < nearest) { nearest = d; nearestIndex = i; nt = t; }
        if (d < 0) {
            vec2 off = p - mix(q.a.xy, q.b.xy, t); float h = sqrt(max(r * r - dot(off, off), 0.0));
            float zz = z + h;
            if (zz > best) { best = zz; win = i; wt = t; nrm = vec3(off, h) / r; }
        }
        if (part == 2) { if (d < dh) { dh = d; headZ = z; } }
        if ((part == 4 || part == 6) && d > 0 && d < dl) { dl = d; legZ = z; }
        if (part == 8) { if (q.info.w > 0) dEar = min(dEar, d); else dEar2 = min(dEar2, d); }
        // The shadow lies on the ground, so it is as squashed as the ground is.
        vec2 gy = vec2(1, 2.1); float ds = cone(p * gy, q.sh.xy * gy, q.sh.zw * gy, q.a.w * .85, q.b.w * .85);
        S = smin(S, ds, 6); if (part == 7) contact = min(contact, ds);
    }
    if (best < -9e3) { win = nearestIndex; wt = nt; }
    Prim w = primitive(win);
    int part = int(w.info.x), pat = int(u_p1.x);
    float T = mix(w.info.y, w.info.z, wt), dorsal = dot(nrm, w.up.xyz);
    vec3 vF = u_headF.xyz, vL = u_headL.xyz, vU = u_headU.xyz;
    vec2 hq = (p - u_headC.xy) / u_headC.w; float hh = 1 - dot(hq, hq);
    vec3 hv = vec3(hq, sqrt(max(hh, 0.0)));
    float f = dot(hv, vF), l = dot(hv, vL), uu = dot(hv, vU);
    bool isHead = part == 2 || part == 12;

    vec3 col = u_fur.rgb; float m = 0;
    if (part <= 9 || part == 12) {
        if (pat == 1) {
            float wv = .04 * sin(dorsal * 5);
            if (part == 0 || part == 1) { float b = abs(fract((T + (part == 1 ? .1 : 0.0) + wv) * 3.4) - .5) * 2; m = edge(0.0, .12, b - mix(1.02, .60, clamp(dorsal * .75 + .55, 0.0, 1.0))); }
            else if (part == 9) { float b = abs(fract(T * 5.5) - .5) * 2; m = edge(.0, .15, b - .5); }
            else if (part >= 3 && part <= 6) { float b = abs(fract(T * 4 + .2) - .5) * 2; m = edge(.0, .15, b - .72) * step(.2, T); }
            else if (part == 2 && hh > 0) {
                float a = max(0.0, 1 - edge(.35, .95, uu));
                for (int k = -1; k <= 1; k++) { float len = k == 0 ? .30 : .42; m = max(m, (1 - edge(.03, .065, abs(l - k * .2))) * edge(len, len + .08, uu)); }
                if (abs(l) > .72) m = max(m, 1 - edge(.03, .06, min(abs(uu - .02), abs(uu + .24))));

            }
        } else if (pat == 2) {
            if (part == 0) m = edge(.12, .2, -dorsal - .1);
            if (part == 1) m = edge(.0, .1, -dorsal - .15);
            if (part == 7) m = 1;
            if (part == 4 || part == 6) m = edge(.72, .76, T);
            if (part == 9) m = edge(.74, .76, T);
            if (part == 2 && hh > 0 && f > 0) m = max(edge(.0, .06, .50 - length(vec2(l * .95, uu + .52))), edge(0.0, .03, .10 - abs(l) - max(0.0, uu) * .12) * step(uu, .7) * step(-.5, uu) * (u_p3.z == 1 ? 0.0 : 1.0));
            if (part == 12) m = step(dorsal, .25);
        } else if (pat == 3) {
            if (part == 0) m = step(.42, sin(T * 6.5 + 1.2) * .7 + dorsal * .75);
            if (part == 2 && hh > 0) m = step(.0, l * 1.1 + uu * .55 - .28 + .06 * sin(uu * 9));
            if (part == 8) m = w.info.w > 0 ? 1 : 0;
            if (part == 9) m = step(.35, T);
            if (part == 5) m = step(T, .3);
            if (u_p3.z == 4 && part == 8) m = 1;
        } else if (pat == 4) {
            if (part >= 7 && part <= 9) m = 1;
            if (part == 4 || part == 6) m = edge(.45, 1.0, T);
            if (part == 2 && hh > 0) m = 1 - edge(.45, .95, length(vec2(l, uu + .22)) + (f < 0 ? 1.0 : 0.0));
            if (part == 12) m = 1;
        } else if (pat == 5) {
            vec2 g = part == 2 ? vec2(l, uu) * 2.6 + 7 : vec2(T * 4 + part * 3.1, dorsal * 2.1 + 9);
            vec2 c = floor(g), o = fract(g) - .5; float r = hash(c);
            m = r > .3 ? 1 - edge(.2, .28, length(o - (r - .5) * .3)) : 0;
            if (part == 2 && f > .3 && uu < .25) m = 0;
            if (part == 7) m = 0;
        }
        col = mix(col, u_fur2.rgb, clamp(m, 0.0, 1.0));
        if (u_p3.z == 1 && part == 7) col = u_inner.rgb;                       // fox socks
        if (u_p3.z == 3 && part == 12) col = u_fur2.rgb;                       // bear muzzle
        if (part == 8 && u_p3.z != 4) {                                        // inside of the ear
            float d = w.info.w > 0 ? dEar : dEar2, low = u_p3.z == 3 ? 1.0 : edge(.12, .5, T);
            col = mix(col, u_inner.rgb, cover(d + 2.9, aa * 2) * edge(.15, .4, vF.z) * low);
        }
    } else if (part == 10) col = u_acc.rgb * mix(.86, 1.0, clamp(nrm.y + .7, 0.0, 1.0));
    else if (part == 11) col = vec3(.985, .98, .96) * mix(.9, 1.0, clamp(nrm.y + .8, 0.0, 1.0));
    if (part == 11 && u_p2.z < 5 && u_p3.w == 1) col = vec3(.95, .75, .25) * mix(.8, 1.05, clamp(nrm.y + .7, 0.0, 1.0));

    // Gently darker towards the ground, which gives light coats some volume
    col *= mix(vec3(.945, .925, .90), vec3(1), edge(-3.0, -.6, (p.y - u_headC.y) / u_headC.w));

    // Soft crease where the head or a leg overlaps the body
    if (!isHead && part != 8 && part < 10 && headZ > best && dh > 0) col = mix(col, u_lineC.rgb, cover(abs(dh - .5) - .3, aa) * .85 * edge(.12, .4, vF.z) * edge(-.35, .75, dot(normalize(p - u_headC.xy), normalize(vec2(-vF.x, -.45)))));
    if (part < 8 && !isHead && legZ + 2 > best && dl < 2) col = mix(col, u_lineC.rgb, cover(abs(dl - .4) - .25, aa) * .55);

    // Face
    if (isHead && hh > 0 && f > 0) {
        float es = .245 * u_p2.w, ex = .43;
        vec2 e = vec2(abs(l) - ex, uu - .03) / es; float fw = max(aa / u_headC.w / es * 1.1 / max(.3, abs(f)), .02);
        if (abs(l) < 1) {
            int mode = int(u_p1.z); float open = u_p1.w;
            if (mode == 0 && open < .25) mode = 2;
            if (mode == 0) {
                vec2 g = vec2(e.x, e.y / mix(.4, 1.0, open)); float r = length(g);
                col = mix(col, u_eye.rgb, cover(r - 1, fw));
                col = mix(col, u_pupil.rgb, cover(r - u_p3.y, fw));
                float gl = u_p3.y > .8 ? .24 : .15;                              // a glint, on the same side in both eyes
                col = mix(col, vec3(1), cover(length(g - vec2(-.24, .30)) - gl, fw));
            } else if (mode == 3) {
                float r = length(e), a = atan(e.y, e.x) / 6.28318 * (l > 0 ? 1 : -1);
                float sp = abs(fract(r * 2.1 - a - u_view.w * 1.5) - .5) * 2;
                col = mix(col, u_eye.rgb, cover(r - 1.05, fw) * edge(.35, .6, sp));
            } else {
                float sg = mode == 1 ? 1 : -1; vec2 g = vec2(e.x, (e.y * sg + .45));
                float arc = max(abs(length(g) - 1) - .17, -(g.y - .25));
                vec3 ec = dot(abs(u_eye.rgb - u_fur.rgb), vec3(1)) > .5 && u_p3.y < .8 ? u_eye.rgb : u_pupil.rgb;
                if (dot(abs(ec - u_fur.rgb), vec3(1)) < .3) ec = u_eye.rgb;
                col = mix(col, ec, cover(arc, fw));
            }
        }
        float fa = aa / u_headC.w * 1.2;
        if (u_p2.x > .03) {                                                     // open mouth
            float k = u_p2.x; vec2 g = vec2(l, uu + .42);
            float mth = max(length(g / vec2(.20, .30 * k)) - 1, (g.y - .12 * k) / .2) * .2;
            col = mix(col, vec3(.66, .13, .18), cover(mth, fa));
            col = mix(col, vec3(.95, .50, .52), cover(max(mth, (length((g + vec2(0, .22 * k)) / vec2(.13, .12)) - 1) * .12), fa));
            float tooth = max(abs(abs(l) - .09) - .035 * clamp((g.y + .02) / (.12 * k) , 0.0, 1.0), -g.y - .02);
            col = mix(col, vec3(1), cover(max(tooth, mth), fa) * step(.4, k));
        }
        if (u_p2.y >= 0) {                                                      // loading spinner on the forehead
            vec2 g = vec2(l, uu - .52); float r = length(g), a = atan(g.x, g.y) / 6.28318;
            float cell = floor(a * 8 + .5), ca = cell / 8 * 6.28318; vec2 c = vec2(sin(ca), cos(ca)) * .155;
            float on = fract(cell / 8 - u_p2.y);
            vec3 sc = dot(u_fur.rgb, vec3(.33)) > .5 ? vec3(.1) : vec3(1);
            col = mix(col, sc, cover(length(g - c) - .036, fa) * mix(.15, 1.0, on * on) * step(r, .3));
        }
    }
    if ((u_p2.z > 0 || u_p3.z == 1 || u_p3.z == 4) && isHead && vF.z > -.25) { // nose, sits on the muzzle tip
        float reach = u_p3.z == 1 ? 1.34 : (u_p3.z == 4 ? 1.36 : (u_p3.z == 3 ? 1.12 : .97));
        vec2 c = u_headC.xy + (vF.xy * reach - vU.xy * (reach > 1.05 ? .24 : .26)) * u_headC.w;
        vec2 g = (p - c) / u_headC.w; vec3 nc = reach > 1.05 ? vec3(.1, .07, .07) : vec3(.93, .50, .55);
        float w2 = (reach > 1.05 ? .15 : .085) * max(.55, abs(vF.z)), h2 = reach > 1.05 ? .11 : .06;
        col = mix(col, nc, cover((length(g / vec2(w2, h2)) - 1) * h2, aa / u_headC.w));
    }

    float inside = cover(D, aa), ow = u_p1.y, rim = cover(D - ow, aa);
    float shadow = u_p3.x * (.85 * edge(9.0, -12.0, S) + .75 * edge(8.0, -5.0, contact));
    float halo = .10 * edge(ow + 3.5, ow, D);                             // keeps the white edge readable on white pages
    vec4 c = vec4(0, 0, 0, max(shadow, halo));
    c = c * (1 - rim) + vec4(u_outline.rgb, 1) * rim;
    c = c * (1 - inside) + vec4(col, 1) * inside;
    return c;
}
// Coat markings have hard edges, so pixels where the colour changes are drawn from four samples.
vec4 renderCat(vec2 pos) {
    vec4 c = shade(pos.xy); vec3 e = fwidth(c.rgb);
    if (max(e.x, max(e.y, e.z)) < .06) return c;
    return (shade(pos.xy + vec2(-.125, -.375)) + shade(pos.xy + vec2(.375, -.125)) + shade(pos.xy + vec2(-.375, .125)) + shade(pos.xy + vec2(.125, .375))) * .25;
}
`;
