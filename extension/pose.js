// JavaScript port of windows/Pose.cs. All coordinates remain in cat space.
import {
    v,
    add,
    sin,
    cos,
    abs,
    min,
    max,
    PI,
    clamp,
    frac,
    smooth,
    random,
    wrapAngle,
} from './math.js';

export const durations = {
    leftPaw: 0.42,
    rightPaw: 0.42,
    bothPaws: 0.5,
    fall: 2.6,
    purr: 2,
    stretch: 1.3,
    wake: 0.9,
    meow: 1.1,
};
export const acts = [
    'idle',
    'walk',
    'run',
    'sit',
    'loading',
    'sleep',
    'wake',
    'leftPaw',
    'rightPaw',
    'bothPaws',
    'drag',
    'fall',
    'purr',
    'stretch',
    'meow',
    'roll',
];

function rest() {
    return {
        hip: v(-17, 0, 33),
        chest: v(11, 0, 34),
        head: v(23, 0, 58),
        fl: v(13, 7, 5),
        fr: v(13, -7, 5),
        hl: v(-20, 7.5, 5),
        hr: v(-20, -7.5, 5),
        tailBase: v(-11, 0, 7),
        headYaw: 0,
        headPitch: 0.24,
        headRoll: 0,
        earBack: 0,
        tailUp: 0.98,
        tailCurl: 0.135,
        tailSide: 0,
        tailSideCurl: 0,
        rollX: 0,
        rollY: 0,
        lift: 0,
        hipR: 14.5,
        chestR: 13.5,
        eyeOpen: 1,
        mouth: 0,
        tuck: 0,
        squash: 0,
        tailWave: 0.1,
    };
}
const speed = {
    hip: 1,
    chest: 1,
    head: 0.82,
    fl: 1.5,
    fr: 1.5,
    hl: 1.5,
    hr: 1.5,
    tailBase: 1,
    headYaw: 0.8,
    headPitch: 0.8,
    headRoll: 0.7,
    earBack: 0.95,
    tailUp: 0.55,
    tailCurl: 0.42,
    tailSide: 0.5,
    tailSideCurl: 0.4,
    rollX: 0.8,
    rollY: 0.8,
    lift: 1,
    hipR: 1,
    chestR: 1,
    eyeOpen: 2,
    mouth: 1.4,
    tuck: 1.2,
    squash: 0.9,
    tailWave: 0.6,
};
const calm = {
    hip: 0.68,
    chest: 0.68,
    head: 0.55,
    fl: 1,
    fr: 1,
    hl: 1,
    hr: 1,
    tailBase: 1,
    headYaw: 0.6,
    headPitch: 0.5,
    headRoll: 0.5,
    earBack: 0.35,
    tailUp: 0.75,
    tailCurl: 0.7,
    tailSide: 0.5,
    tailSideCurl: 0.55,
    rollX: 0.8,
    rollY: 1,
    lift: 0.8,
    hipR: 0.6,
    chestR: 0.6,
    eyeOpen: 1,
    mouth: 0.7,
    tuck: 1,
    squash: 0.34,
    tailWave: 1,
};

export class Animator {
    constructor() {
        this.act = 'idle';
        this.t = 0;
        this.time = 0;
        this.pose = rest();
        this.motion = Object.fromEntries(
            Object.entries(this.pose).map(([k, x]) => [k, typeof x === 'number' ? 0 : v()]),
        );
        this.turnRate = 0;
        this.push = 0;
        this.heading = -2.3;
        this.phase = 0;
        this.gait = 1.3;
        this.held = false;
        this.rollAngle = 0;
        this.rollSpeed = 5;
        this.blinkAt = 2;
        this.twitchAt = 3;
    }
    get finished() {
        return this.t >= durations[this.act];
    }
    play(a, restart = false) {
        if (a === this.act && !restart) return;
        if ((this.act === 'run' && ['idle', 'walk'].includes(a)) || this.act === 'roll')
            this.motion.squash -= 2.6;
        else if (a === 'run') this.motion.squash -= 1.6;
        else if (['sit', 'sleep'].includes(a)) this.motion.squash -= 1.4;
        else if (['meow', 'purr'].includes(a)) this.motion.squash += 1.8;
        else if (a === 'bothPaws') this.motion.squash += 2.4;
        else if (['stretch', 'wake'].includes(a)) this.motion.squash += 1;
        this.act = a;
        this.t = 0;
        if (a === 'roll') this.rollAngle = 0;
    }
    step(dt) {
        this.time += dt;
        if (this.held && ['leftPaw', 'rightPaw', 'bothPaws'].includes(this.act) && this.t > 0.16)
            this.t = 0.16;
        else this.t += dt;
        if (durations[this.act]) this.t = min(this.t, durations[this.act]);
        this.phase = frac(this.phase + this.gait * dt);
        if (this.act === 'roll') this.rollAngle += this.rollSpeed * dt;
        if (this.time > this.blinkAt + 0.16) this.blinkAt = this.time + random(1.8, 4.5);
        if (this.time > this.twitchAt + 0.25) this.twitchAt = this.time + random(2.5, 6);
        let rate = 19;
        if (['leftPaw', 'rightPaw', 'bothPaws'].includes(this.act)) rate = 46;
        else if (['walk', 'run', 'drag', 'roll'].includes(this.act)) rate = 34;
        else if (['sleep', 'sit', 'loading'].includes(this.act)) rate = 11;
        if (this.act !== 'roll' && abs(this.pose.rollY) > PI) {
            this.pose.rollY = wrapAngle(this.pose.rollY);
            this.motion.rollY = 0;
        }
        const goal = this.target();
        const steps = max(1, Math.ceil(min(dt, 0.05) * 240)),
            h = min(dt, 0.05) / steps;
        for (const key of Object.keys(goal)) {
            const w = rate * speed[key],
                c = calm[key];
            const spring = (x, u, g) => {
                for (let n = 0; n < steps; n++) {
                    u = (u + w * w * h * (g - x)) / (1 + 2 * c * w * h);
                    x += u * h;
                }
                return [x, u];
            };
            if (typeof goal[key] === 'number')
                [this.pose[key], this.motion[key]] = spring(
                    this.pose[key],
                    this.motion[key],
                    goal[key],
                );
            else
                for (const axis of ['x', 'y', 'z'])
                    [this.pose[key][axis], this.motion[key][axis]] = spring(
                        this.pose[key][axis],
                        this.motion[key][axis],
                        goal[key][axis],
                    );
        }
        const p = this.pose;
        if (this.act === 'roll') {
            p.rollY = goal.rollY;
            this.motion.rollY = 0;
        }
        p.squash = clamp(p.squash, -0.22, 0.2);
        p.eyeOpen = clamp(p.eyeOpen, 0, 1);
        p.mouth = max(0, p.mouth);
        p.tuck = clamp(p.tuck, 0, 1);
        p.earBack = clamp(p.earBack, -0.15, 1);
        if (this.act !== 'roll') {
            p.tailUp = max(-0.35, p.tailUp);
            p.tailCurl = max(-0.12, p.tailCurl);
        }
    }
    get eyes() {
        if (this.act === 'sleep') return this.t > 0.8 ? 2 : 0;
        if (['purr', 'meow'].includes(this.act)) return 1;
        if (this.act === 'fall') return 3;
        if (this.act === 'wake') return this.t < 0.55 ? 2 : 0;
        if (this.act === 'stretch') return this.t > 0.35 && this.t < 0.95 ? 2 : 0;
        return 0;
    }
    get spin() {
        return this.act === 'purr'
            ? smooth(this.t / 2) * 2 * PI
            : this.act === 'fall'
              ? smooth(this.t / 0.8) * 4 * PI
              : 0;
    }
    get viewSide() {
        return cos(this.heading) <= 0 ? 1 : -1;
    }
    foot(p, amp, lift) {
        p = frac(p);
        if (p < 0.55) return v(amp * (1 - (2 * p) / 0.55), 0, 0);
        const q = (p - 0.55) / 0.45;
        return v(amp * (-1 + 2 * smooth(q)), 0, lift * sin(PI * q));
    }
    target() {
        const p = rest(),
            {time, t, phase, act} = this,
            breathe = sin(time * 2.4);
        switch (act) {
            case 'idle':
            case 'purr':
            case 'meow':
            case 'leftPaw':
            case 'rightPaw':
            case 'bothPaws':
                p.head.z += breathe * 0.7;
                p.chest.z += breathe * 0.4;
                p.tailUp += sin(time * 1.7) * 0.14;
                p.tailCurl += sin(time * 1.7 - 0.9) * 0.1;
                p.tailSide = sin(time * 1.1) * 0.3;
                break;
            case 'walk':
                this.walk(p);
                break;
            case 'run':
                this.run(p);
                break;
            case 'sit':
                this.sit(p);
                break;
            case 'loading':
                this.sit(p);
                p.headRoll = sin(time * 2.6) * 0.2;
                p.head.y = -sin(time * 2.6) * 2.5;
                break;
            case 'sleep':
                if (t < 0.45) this.sit(p);
                else this.loaf(p);
                break;
            case 'wake':
                if (t < 0.12) this.loaf(p);
                else if (t < 0.65) this.bow(p);
                break;
            case 'stretch':
                if (t < 1.1) {
                    this.bow(p);
                    p.tailUp += sin(time * 6) * 0.1;
                }
                break;
            case 'drag': {
                this.walk(p);
                const {hl, hr} = p;
                this.bow(p);
                p.hl = hl;
                p.hr = hr;
                p.hip = v(-13, 0, 35);
                p.chest = v(15, 0, 24);
                p.head = v(25, 0, 41);
                p.fl = v(32, 5, 7);
                p.fr = v(32, -5, 7);
                break;
            }
            case 'roll':
                p.hip = v(-6, 0, 21);
                p.chest = v(6, 0, 23);
                p.head = v(9, 0, 27);
                p.hipR = 18.5;
                p.chestR = 18;
                p.fl = v(12, 5, 11);
                p.fr = v(12, -5, 11);
                p.hl = v(3, 7, 7);
                p.hr = v(3, -7, 7);
                p.headPitch = -0.7;
                p.earBack = 0.8;
                p.tuck = 1;
                p.tailBase = v(-13, 0, -4);
                p.tailUp = -1.2;
                p.tailCurl = 0.62;
                p.tailWave = 0;
                p.rollY = this.rollAngle;
                break;
            case 'fall':
                p.tailUp = 0.5;
                if (t < 0.8) {
                    this.run(p);
                    p.head.z += 4;
                } else if (t < 2.15) {
                    const k = sin(time * 9) * 1.5;
                    p.rollX = PI * 0.9;
                    p.lift = 2;
                    p.hip = v(-16, 0, 33);
                    p.chest = v(12, 0, 34);
                    p.head = v(34, 0, 37);
                    p.headPitch = -0.85;
                    p.headYaw = 0.35 * this.viewSide;
                    p.fl = v(14 + k, 8, 1);
                    p.fr = v(10 - k, -8, 1);
                    p.hl = v(-20 - k, 8, 1);
                    p.hr = v(-16 + k, -8, 1);
                    p.tailUp = 0;
                    p.tailCurl = 0.02;
                } else {
                    this.loaf(p);
                    p.head.z += 8;
                }
                break;
        }
        switch (act) {
            case 'leftPaw':
            case 'rightPaw':
            case 'bothPaws': {
                const both = act === 'bothPaws';
                if (t < 0.07) {
                    const up = v(25, 0, 32);
                    p.squash = 0.07;
                    if (both) {
                        p.lift = 9;
                        p.fl = add(up, v(4, 6, -6));
                        p.fr = add(up, v(4, -6, -6));
                        p.chest.z += 6;
                        p.head.z += 5;
                    } else {
                        p.chest.z += 4;
                        p.head = add(p.head, v(-2, 0, 4));
                        if (act === 'leftPaw') p.fl = add(up, v(0, 7, 0));
                        else p.fr = add(up, v(0, -7, 0));
                    }
                } else if (t < 0.3) {
                    p.chest = v(16, 0, 26);
                    p.head = v(28, 0, 45);
                    p.headPitch = 0.05;
                    if (both || act === 'leftPaw') p.fl = v(32, 4, 5);
                    if (both || act === 'rightPaw') p.fr = v(32, -4, 5);
                    p.tailUp = 1.5;
                    p.squash = both ? -0.12 : -0.07;
                }
                break;
            }
            case 'meow': {
                const k = smooth(t / 0.12) * (1 - smooth((t - 0.8) / 0.25));
                p.squash = 0.07 * k;
                p.headPitch = 0.24 + 0.3 * k;
                p.head.z += 3 * k;
                p.mouth = k;
                p.earBack = 0.35 * k;
                break;
            }
            case 'purr':
                p.head.y = sin(time * 40) * 0.5;
                p.hip.y = -sin(time * 40) * 0.5;
                p.headPitch = 0.22;
                p.fl = add(p.fl, this.foot(phase, 3, 4));
                p.hr = add(p.hr, this.foot(phase, 3, 4));
                p.fr = add(p.fr, this.foot(phase + 0.5, 3, 4));
                p.hl = add(p.hl, this.foot(phase + 0.5, 3, 4));
                break;
        }
        const look = wrapAngle(-PI / 2 - this.heading);
        if (['sit', 'loading', 'sleep'].includes(act)) {
            p.headYaw = clamp(look, -0.5, 0.5);
            p.tailSide *= this.viewSide;
            p.tailSideCurl *= this.viewSide;
        } else if (act === 'idle') p.headYaw = clamp(look, -0.25, 0.25);
        if (['idle', 'walk', 'run'].includes(act)) {
            const lean = this.push * 6,
                bend = clamp(this.turnRate * 0.09, -1, 1);
            p.chest.x -= lean * 0.4;
            p.head.x -= lean;
            p.head.z -= abs(lean) * 0.3;
            p.hip.z -= max(0, -lean) * 0.6;
            p.earBack += max(0, this.push) * 0.5;
            p.tailUp -= this.push * 0.12;
            p.tailSide -= bend * 0.8;
            p.tailSideCurl -= bend * 0.05;
            p.headYaw += bend * 0.35;
            p.headRoll -= bend * 0.16;
            p.head.y += bend * 3;
            p.hip.y -= bend * 2;
        }
        if (['idle', 'sit', 'walk', 'loading'].includes(act)) {
            if (time > this.blinkAt) p.eyeOpen = 0;
            if (time > this.twitchAt) p.earBack += 0.3;
        }
        return p;
    }
    walk(p) {
        const w = this.phase * 2 * PI,
            f = this.phase;
        p.fl = add(p.fl, this.foot(f, 11, 8));
        p.hr = add(p.hr, this.foot(f + 0.08, 11, 7));
        p.fr = add(p.fr, this.foot(f + 0.5, 11, 8));
        p.hl = add(p.hl, this.foot(f + 0.58, 11, 7));
        const bob = sin(w * 2) * 1.6;
        p.hip.z += bob;
        p.chest.z -= bob * 0.6;
        p.head.z -= bob * 0.5;
        p.head.x += sin(w * 2 + 0.6) * 0.9;
        p.hip.y = sin(w) * 1.2;
        p.chest.y = -sin(w);
        p.tailUp = 0.95 + sin(w * 2) * 0.07;
        p.tailSide = sin(w) * 0.32;
        p.tailCurl = 0.15;
        p.tailWave = 0.14;
        p.squash = sin(w * 2 + 0.5) * 0.022;
        p.headRoll = sin(w) * 0.045;
    }
    run(p) {
        const w = this.phase * 2 * PI,
            s = sin(w),
            c = cos(w);
        p.hip = v(-18 - s * 4, 0, 29 + c * 4);
        p.chest = v(12 + s * 4, 0, 30 - c * 3);
        p.head = v(27 + s * 3, 0, 50 - c * 2.5);
        p.lift = max(0, s) * 7;
        p.fl = v(14 + s * 20, 6, 5 + max(0, c) * 9);
        p.fr = v(14 + sin(w - 0.5) * 20, -6, 5 + max(0, cos(w - 0.5)) * 9);
        p.hl = v(-17 - s * 19, 6.5, 5 + max(0, -c) * 7);
        p.hr = v(-17 - sin(w - 0.4) * 19, -6.5, 5 + max(0, -cos(w - 0.4)) * 7);
        p.squash = s * 0.05;
        p.tailUp = 0.6 + c * 0.2;
        p.tailCurl = 0.07 + s * 0.05;
        p.tailWave = 0.16;
        p.earBack = 0.35;
        p.hipR = 13.5;
        p.chestR = 12.5;
    }
    sit(p) {
        const b = sin(this.time * 2.1);
        p.hip = v(-8, 0, 17);
        p.chest = v(4, 0, 38 + b * 0.5);
        p.head = v(9, 0, 63 + b * 0.8);
        p.hipR = 18.5 + b * 0.2;
        p.chestR = 14.5;
        p.fl = v(12, 5, 5);
        p.fr = v(12, -5, 5);
        p.hl = v(5, 11, 5);
        p.hr = v(5, -11, 5);
        p.tailBase = v(-13, 0, -10);
        p.tailUp = -0.1;
        p.tailCurl = 0.07 + max(0, sin(this.time * 1.3)) * 0.09;
        p.tailSide = 0.85 + sin(this.time * 0.9) * 0.12;
        p.tailSideCurl = 0.25 + sin(this.time * 0.9 - 0.8) * 0.07;
        p.tailWave = 0;
    }
    loaf(p) {
        const b = sin(this.time * 1.6);
        p.hip = v(-12, 0, 15 + b * 0.5);
        p.chest = v(6, 0, 14);
        p.head = v(17, 3, 20 + b * 0.5);
        p.hipR = 16 + b * 0.5;
        p.chestR = 14;
        p.fl = v(14, 7, 5);
        p.fr = v(14, -7, 5);
        p.hl = v(-6, 11, 5);
        p.hr = v(-6, -11, 5);
        p.headPitch = 0.1;
        p.headRoll = 0.13;
        p.tailBase = v(-13, 0, -9);
        p.tailUp = 0;
        p.tailCurl = 0;
        p.tailSide = 1;
        p.tailSideCurl = 0.42;
        p.tailWave = 0;
    }
    bow(p) {
        p.hip = v(-14, 0, 37);
        p.chest = v(15, 0, 19);
        p.head = v(24, 0, 34);
        p.headPitch = 0.2;
        p.fl = v(35, 6, 5);
        p.fr = v(35, -6, 5);
        p.tailUp = 1.2;
        p.tailCurl = 0.1;
    }
}
