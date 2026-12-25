// Rounded bones and the shader ABI match windows/Rig.cs.
import {v, add, sub, mul, mix, unit, cross, sin, cos, abs, min, max, PI} from './math.js';
import {color} from './styles.js';

export const canvas = {width: 240, height: 220, x: 120, y: 58};
export const MAX_PRIMS = 80;
const camS = 0.42,
    camC = 0.9075;
const part = {
    body: 0,
    neck: 1,
    head: 2,
    foreleg: 3,
    forelow: 4,
    hindleg: 5,
    hindlow: 6,
    paw: 7,
    ear: 8,
    tail: 9,
    acc: 10,
    white: 11,
    muzzle: 12,
};
const pack = (a, w) => [a.x, a.y, a.z, w];

export function buildRig(pose, s, heading, eyes, time, scale = 1) {
    const prims = [];
    const ch = cos(heading),
        sh = sin(heading),
        cx = cos(pose.rollX),
        sx = sin(pose.rollX),
        cy = cos(pose.rollY),
        sy = sin(pose.rollY);
    const rolling = abs(pose.rollX) > 0.01 || abs(pose.rollY) > 0.01;
    function rot(q) {
        if (!rolling) return q;
        const a = v(q.x * cy + q.z * sy, q.y, -q.x * sy + q.z * cy);
        return v(a.x, a.y * cx - a.z * sx, a.y * sx + a.z * cx);
    }
    function world(q) {
        q = rot(v(q.x, q.y, q.z - 23));
        q.z += 23;
        q.x *= 1 - pose.squash * 0.5;
        q.y *= 1 - pose.squash * 0.5;
        q.z = q.z * (1 + pose.squash) + pose.lift;
        return v(q.x * ch - q.y * sh, q.x * sh + q.y * ch, q.z);
    }
    function viewDir(d) {
        const q = rot(d),
            w = v(q.x * ch - q.y * sh, q.x * sh + q.y * ch, q.z);
        return v(w.x, w.y * camS + w.z * camC, -w.y * camC + w.z * camS);
    }
    const proj = (w) =>
        v(w.x + canvas.x, w.y * camS + w.z * camC + canvas.y, -w.y * camC + w.z * camS);
    const ground = (w) => [w.x + w.z * 0.24 + canvas.x, (w.y - w.z * 0.02) * camS + canvas.y - 1];
    function bone(a, ra, b, rb, kind, softness, up = v(0, 0, 1), t0 = 0, t1 = 1, side = 0) {
        const wa = world(a),
            wb = world(b);
        prims.push(
            ...pack(proj(wa), ra),
            ...pack(proj(wb), rb),
            ...ground(wa),
            ...ground(wb),
            ...pack(viewDir(up), softness),
            kind,
            t0,
            t1,
            side,
        );
    }
    function leg(root, paw, front) {
        const knee = add(mix(root, paw, 0.52), v(front ? -2 : 4, 0, 0)),
            foot = add(paw, v(3.2, 0, 0));
        bone(
            root,
            front ? 8 : 9.4,
            knee,
            6.7,
            front ? part.foreleg : part.hindleg,
            6,
            undefined,
            0,
            0.5,
        );
        bone(knee, 6.7, paw, 6, front ? part.forelow : part.hindlow, 4, undefined, 0.5, 1);
        bone(paw, 6.2, foot, 6, part.paw, 2);
    }
    const axis = unit(sub(pose.chest, pose.hip)),
        dorsal = unit(v(-axis.z, 0, axis.x + 0.001));
    const hr = pose.hipR * s.chub,
        cr = pose.chestR * s.chub;
    bone(pose.hip, hr, pose.chest, cr, part.body, 0, dorsal);
    const cyaw = cos(pose.headYaw),
        syaw = sin(pose.headYaw),
        cp = cos(pose.headPitch),
        sp = sin(pose.headPitch),
        cr2 = cos(pose.headRoll),
        sr = sin(pose.headRoll);
    const F = v(cyaw * cp, syaw * cp, sp),
        L0 = v(-syaw, cyaw, 0),
        U0 = cross(F, L0);
    const L = add(mul(L0, cr2), mul(U0, sr)),
        U = sub(mul(U0, cr2), mul(L0, sr)),
        hs = s.head * 1.1;
    const H = (f, l, u) => add(pose.head, mul(add(add(mul(F, f), mul(L, l)), mul(U, u)), hs));
    bone(pose.chest, cr * 0.92, mix(pose.chest, pose.head, 0.6), 13 * hs, part.neck, 9, dorsal);
    bone(H(-1.5, 0, 2), 18 * hs, H(3, 0, -3), 16 * hs, part.head, 8, U);
    const fox = s.animal === 1;
    if (fox || s.animal === 4)
        bone(
            H(8, 0, -6),
            10 * hs,
            H(fox ? 23 : 19, 0, -7),
            (fox ? 3.2 : 7) * hs,
            part.muzzle,
            5,
            U,
        );
    if (s.animal === 3) bone(H(8, 0, -6), 9 * hs, H(15, 0, -6), 7 * hs, part.muzzle, 3, U);
    const e = s.ears,
        back = pose.earBack;
    for (const side of [1, -1]) {
        if (s.animal === 2) {
            const flop = 0.12 + back * 0.7,
                mid = H(-3 - 18 * flop, side * 9, 12 + 22 * e),
                tip = H(-4 - 46 * flop, side * (11 + 6 * flop), 10 + 46 * e * (1 - flop * 0.5));
            bone(H(-1, side * 7, 11), 6, mid, 7.2, part.ear, 5, F, 0, 0.5, side);
            bone(mid, 7.2, tip, 3.6, part.ear, 3, F, 0.5, 1, side);
        } else if (s.animal === 3)
            bone(
                H(-2, side * 12, 12),
                7 * e,
                H(-3 - 4 * back, side * 14, 17),
                7 * e,
                part.ear,
                2,
                F,
                0,
                1,
                side,
            );
        else if (s.animal === 4) {
            bone(
                H(-2, side * 13, 12),
                6,
                H(-3 - 6 * back, side * 20, 6),
                7.5 * e,
                part.ear,
                3,
                F,
                0,
                0.5,
                side,
            );
            bone(
                H(-3 - 6 * back, side * 20, 6),
                7.5 * e,
                H(-2 - 12 * back, side * 21, 6 - 15 * e),
                6 * e,
                part.ear,
                2,
                F,
                0.5,
                1,
                side,
            );
        } else {
            const tall = (24 - 6 * back) * e * (1 - pose.tuck * 0.55),
                mid = H(-2.5 - 4 * back, side * (11 + 2 * back), 9 + tall * 0.5),
                tip = H(-4 - 11 * back, side * (13 + 6 * back), 9 + tall);
            bone(H(-2, side * 9, 7), 10.5, mid, 6.9, part.ear, 6, F, 0, 0.5, side);
            bone(mid, 6.9, tip, 1.5 + pose.tuck * 3, part.ear, 5, F, 0.5, 1, side);
        }
    }
    leg(add(pose.chest, v(0, 6, -3)), pose.fl, true);
    leg(add(pose.chest, v(0, -6, -3)), pose.fr, true);
    leg(add(pose.hip, v(-1, 7, -3)), pose.hl, false);
    leg(add(pose.hip, v(-1, -7, -3)), pose.hr, false);
    let tp = add(pose.hip, pose.tailBase),
        el = pose.tailUp,
        sd = pose.tailSide;
    if (s.animal === 2 || s.animal === 3) {
        const n = add(pose.hip, v(-hr * 0.95, 0, 4));
        bone(
            n,
            7 * s.tail,
            add(n, v(-1, 0, 1)),
            7 * s.tail,
            s.animal === 2 ? part.white : part.tail,
            1,
        );
    } else {
        const n = 18,
            seg = (60 * s.tail * (1 - pose.tuck * 0.55)) / n;
        const rad = (t) =>
            5.2 -
            2.2 * t +
            (s.fluff - 1) * 4.2 * sin(PI * min(1, 0.12 + t * 0.86)) +
            (t === 0 ? 0.8 : 0);
        for (let i = 0; i < n; i++) {
            const q = add(tp, mul(v(-cos(el) * cos(sd), cos(el) * sin(sd), sin(el)), seg));
            if (!rolling) q.z = max(q.z, 4.5);
            const t0 = i / n,
                t1 = (i + 1) / n;
            bone(tp, rad(t0), q, rad(t1), part.tail, i === 0 ? 7 : 1.5, v(-1, 0, 0), t0, t1);
            tp = q;
            const w = i / (n - 1),
                share = (7 / n) * (0.55 + 0.9 * w);
            el += pose.tailCurl * 1.16 * share;
            sd += (pose.tailSideCurl + pose.tailWave * sin(time * 3.2 - w * 3.4)) * share;
        }
    }
    if (['collar', 'bow'].includes(s.accessory)) {
        const n = mix(pose.chest, pose.head, 0.42),
            f = unit(sub(pose.head, pose.chest)),
            fw = unit(v(f.z + 0.001, 0, -f.x));
        const r = 12.6 * max(s.chub, hs);
        let prev = add(n, mul(fw, r * 0.9));
        for (let i = 1; i <= 10; i++) {
            const a = (i / 10) * 2 * PI,
                q = add(n, mul(add(mul(fw, cos(a) * 0.9), v(0, sin(a), 0)), r));
            bone(prev, 2.6, q, 2.6, part.acc, 0);
            prev = q;
        }
        const c = sub(add(n, mul(fw, r + 2.5)), f);
        if (s.accessory === 'collar')
            bone(sub(c, mul(f, 2.5)), 4, sub(c, mul(f, 3)), 4, part.white, 0);
        else {
            for (const y of [1, -1])
                bone(
                    add(c, v(0, y, 0)),
                    1.6,
                    add(add(c, v(0, y * 8.5, 0)), mul(f, 0.5)),
                    5,
                    part.acc,
                    0,
                );
            bone(add(c, mul(fw, 2)), 2.6, add(c, mul(fw, 2)), 2.5, part.white, 0);
        }
    } else if (s.accessory === 'santa') {
        const tilt = sin(time * 2) * 2;
        let prev = H(1, 12.5, 14.5);
        for (let i = 1; i <= 10; i++) {
            const a = (i / 10) * 2 * PI,
                q = H(1 - 10 * sin(a), 12.5 * cos(a), 14.5);
            bone(prev, 3.6, q, 3.6, part.white, 0);
            prev = q;
        }
        bone(H(0, 0, 17), 11.5, H(-5, 4, 33), 5.5, part.acc, 0);
        bone(H(-5, 4, 33), 5.5, H(-12, 14 + tilt, 34), 2.6, part.acc, 1);
        bone(H(-13, 18 + tilt, 30), 4.8, H(-13, 18 + tilt, 30.1), 4.8, part.white, 0);
    }
    const fur = color(s.fur),
        lum = fur[0] * 0.3 + fur[1] * 0.59 + fur[2] * 0.11;
    const line = fur.slice(0, 3).map((x) => (lum < 0.25 ? x + (1 - x) * 0.26 : x * 0.72));
    const count = prims.length / 20;
    if (count > MAX_PRIMS) throw new Error('Cat rig exceeds the shader bone limit');
    const uniforms = [
        scale,
        canvas.height * scale,
        count,
        time,
        ...pack(proj(world(H(1.2, 0, 0))), 19 * hs),
        ...pack(viewDir(F), 0),
        ...pack(viewDir(L), 0),
        ...pack(viewDir(U), 0),
        ...fur,
        ...color(s.fur2),
        ...color(s.eye),
        ...color(s.pupil),
        ...color(s.outline),
        ...line,
        1,
        ...color(s.inner),
        ...color(s.accessoryColor),
        s.pattern,
        3.4 * s.outlineWidth,
        eyes,
        pose.eyeOpen,
        pose.mouth,
        -1,
        s.nose ? 1 : 0,
        s.eyeSize,
        0.17,
        s.pupilSize,
        s.animal,
        0,
    ];
    return {prims, uniforms, count};
}
