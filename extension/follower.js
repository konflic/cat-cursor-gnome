import {Animator, durations} from './pose.js';
import {hypot, exp, atan2, cos, sin, abs, min, max, PI, clamp, random, wrapAngle} from './math.js';

// Samples use y-up coordinates, just like windows/Follower.cs.
export class Follower {
    constructor() {
        this.anim = new Animator();
        this.pos = {x: 400, y: 400};
        this.size = 1;
        this.allowSleep = true;
        this.idle = 0;
        this.gap = 0;
        this.velocity = 0;
        this.scrollIdle = 9;
        this.dirX = 0;
        this.runX = 0;
        this.runStart = 0;
        this.clock = 0;
        this.cooldown = 0;
        this.nextStretch = 14;
        this.wanted = -2.3;
        this.dragging = false;
        this.reversals = [];
    }
    jump(p) {
        this.pos = {...p};
        this.last = {...p};
        this.trail = null;
    }
    step(dt, m) {
        // Shell stalls and resume must not inject infinities into the springs.
        dt = clamp(dt, 0.001, 0.05);
        this.clock += dt;
        this.cooldown -= dt;
        this.cue = null;
        const from = this.last ?? m.p;
        this.last = {...m.p};
        const dx = m.p.x - from.x,
            moved = hypot(dx, m.p.y - from.y),
            wasIdle = this.idle;
        const leftClicks = m.leftClicks ?? 0,
            rightClicks = m.rightClicks ?? 0,
            otherClicks = m.otherClicks ?? 0,
            scroll = m.scroll ?? 0;
        if (moved > 0.5 || leftClicks + rightClicks + otherClicks > 0 || scroll !== 0)
            this.idle = 0;
        else this.idle += dt;
        if (this.idle < wasIdle) this.nextStretch = random(12, 17);
        const k = this.size,
            a = this.anim,
            act = a.act;
        if (dx !== 0) {
            if (dx * this.dirX < 0) {
                if (abs(this.runX) > 14 && this.clock - this.runStart < 0.6)
                    this.reversals.push({
                        at: this.clock,
                        speed: abs(this.runX) / max(0.01, this.clock - this.runStart),
                    });
                this.runX = 0;
                this.runStart = this.clock;
            }
            if (this.runX === 0) this.runStart = this.clock - dt;
            this.runX += dx;
            this.dirX = dx;
        }
        this.reversals = this.reversals.filter((r) => this.clock - r.at <= 1.3);
        let shake = null;
        if (this.reversals.length >= 5 && this.cooldown <= 0 && !m.left) {
            shake =
                this.reversals.reduce((sum, r) => sum + r.speed, 0) / this.reversals.length > 1100
                    ? 'fall'
                    : 'purr';
            this.reversals = [];
            this.cooldown = 3;
        }
        const dist = hypot(m.p.x - this.pos.x, m.p.y - this.pos.y);
        const tail = this.trail ?? m.p,
            px = m.p.x - tail.x,
            py = m.p.y - tail.y,
            leash = hypot(px, py),
            reach = 12 * k;
        this.trail = {...tail};
        if (leash > reach) {
            this.trail = {x: m.p.x - (px / leash) * reach, y: m.p.y - (py / leash) * reach};
            this.wanted = atan2(py / 0.62, px);
        } else if (this.idle > 0.35 && !m.left && act !== 'fall' && act !== 'purr')
            this.wanted = cos(this.wanted) <= 0 ? -2.35 : -0.8;
        const locked = ['fall', 'purr'].includes(act) && !a.finished;
        if (!locked) {
            let turn = wrapAngle(this.wanted - a.heading);
            if (abs(turn) > 2.2 && sin(this.wanted) < 0.4 && sin(a.heading + turn / 2) > 0.1)
                turn -= turn > 0 ? 2 * PI : -2 * PI;
            const now = clamp(turn * (1 - exp(-18 * dt)), -dt * 15, dt * 15);
            a.heading = wrapAngle(a.heading + now);
            a.turnRate += (now / dt - a.turnRate) * (1 - exp(-20 * dt));
        } else a.turnRate = 0;
        const ex = m.p.x - cos(a.heading) * 33 * k - this.pos.x,
            ey = m.p.y - (sin(a.heading) * 33 * 0.42 * k - 1) - this.pos.y;
        const err = hypot(ex, ey);
        let speed = 0;
        this.gap = dist;
        if (!locked || dist > 260) {
            const f = 1 - exp(-(m.left ? 22 : 11) * dt);
            this.pos.x += ex * f;
            this.pos.y += ey * f;
            speed = (err * f) / dt;
        }
        const unit = speed / k,
            push = (unit - this.velocity) * (1 - exp(-9 * dt));
        this.velocity += push;
        a.push = clamp(push / dt / 2200, -1, 1);
        a.held = Boolean(m.left || m.right || m.other);
        if (leftClicks > 0) this.downAt = {...m.p};
        if (!m.left) {
            this.downAt = null;
            this.dragging = false;
        } else if (this.downAt && hypot(m.p.x - this.downAt.x, m.p.y - this.downAt.y) > 6)
            this.dragging = true;
        this.scrollIdle = scroll !== 0 ? 0 : this.scrollIdle + dt;
        const moving = unit > 26 || err > 9 * k;
        const hit = (move) => {
            a.play(move, true);
            this.cue = move;
        };
        if (shake) {
            if (shake === 'fall') {
                a.heading = cos(a.heading) <= 0 ? -2.75 : -0.4;
                this.wanted = a.heading;
            }
            hit(shake);
        } else if (leftClicks > 0) hit('leftPaw');
        else if (rightClicks > 0) hit('rightPaw');
        else if (otherClicks > 0) hit('bothPaws');
        else if (this.dragging) a.play('drag');
        else if (
            durations[act] &&
            !a.finished &&
            !(moving && ['stretch', 'wake'].includes(act) && dist > 70 * k)
        ) {
            /* Finish the current reaction. */
        } else if (this.scrollIdle < 0.32 && (scroll !== 0 || act === 'roll')) {
            if (act !== 'roll') this.cue = 'roll';
            a.play('roll');
        } else if (moving) {
            if (act === 'sleep' && a.t > 3 && dist < 90 * k) a.play('wake');
            else a.play(unit > (act === 'run' ? 190 : 260) ? 'run' : 'walk');
        } else if (act === 'sleep' && this.idle < 0.1) a.play('wake');
        else if (this.idle > 40 && this.allowSleep) a.play('sleep');
        else if (this.idle > 6) {
            if (this.idle > this.nextStretch) {
                this.nextStretch = this.idle + random(14, 24);
                a.play('stretch', true);
            } else a.play('sit');
        } else a.play('idle');
        a.gait = a.act === 'run' ? min(3.4, max(2, unit / 120)) : min(2.6, max(1.1, unit / 55));
        if (scroll !== 0) a.rollSpeed = clamp(abs(scroll) * 1.1 + 4, 4, 16) * (scroll > 0 ? -1 : 1);
        a.step(dt);
    }
}
