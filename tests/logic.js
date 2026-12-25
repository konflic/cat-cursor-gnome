import {Follower} from '../extension/follower.js';
import {Animator, acts} from '../extension/pose.js';
import {buildRig, MAX_PRIMS} from '../extension/rig.js';
import {styles} from '../extension/styles.js';

function assert(ok, message) {
    if (!ok) throw new Error(message);
}
function finite(value) {
    if (typeof value === 'number') return Number.isFinite(value);
    return Object.values(value).every(finite);
}
const mouse = (x = 400, y = 400, extra = {}) => ({p: {x, y}, ...extra});
const f = new Follower();
f.jump({x: 400, y: 400});
for (let i = 0; i < 180; i++) f.step(1 / 60, mouse());
assert(f.anim.act === 'idle', 'The cat settles after following the pointer');
for (let i = 0; i < 60; i++) f.step(1 / 60, mouse(400 + i * 12));
assert(f.anim.act === 'run', 'Fast pointer movement starts running');
assert(f.pos.x > 950, 'The cat follows the pointer across the screen');
f.step(1 / 60, mouse(1108, 400, {left: true, leftClicks: 1}));
assert(f.anim.act === 'leftPaw', 'Left click taps the left paw');
for (let i = 0; i < 100; i++) f.step(1 / 60, mouse(1108, 400, {left: true}));
assert(f.anim.act === 'leftPaw' && f.anim.t < 0.2, 'Holding a button holds the paw down');
f.step(1 / 60, mouse(1130, 400, {left: true}));
assert(f.anim.act === 'drag', 'Dragging switches to the pulling pose');
f.step(1 / 60, mouse(1130, 400, {right: true, rightClicks: 1}));
assert(f.anim.act === 'rightPaw', 'Right click taps the right paw');
f.step(1 / 60, mouse(1130, 400, {other: true, otherClicks: 1}));
assert(f.anim.act === 'bothPaws', 'Middle click taps both paws');
for (let i = 0; i < 180; i++) f.step(1 / 60, mouse(1130));
f.step(1 / 60, mouse(1130, 400, {scroll: -2}));
assert(
    f.anim.act === 'roll' && f.anim.rollSpeed > 0,
    'Scrolling rolls the cat in the right direction',
);
for (let i = 0; i < 3000; i++) f.step(1 / 60, mouse(1130));
assert(f.anim.act === 'sleep' && f.anim.eyes === 2, 'Long idle curls up and closes the eyes');
f.step(1 / 60, mouse(1150));
assert(f.anim.act === 'wake', 'Small pointer movement wakes the sleeping cat');
const awake = new Follower();
awake.allowSleep = false;
for (let i = 0; i < 3000; i++) awake.step(1 / 60, mouse());
assert(awake.anim.act !== 'sleep', 'Sleep can be disabled');

for (const [step, expected] of [
    [5, 'purr'],
    [30, 'fall'],
]) {
    const shake = new Follower();
    let x = 400,
        found = false;
    for (let run = 0; run < 8; run++) {
        for (let i = 0; i < 5; i++) {
            x += (run % 2 ? -1 : 1) * step;
            shake.step(1 / 60, mouse(x));
            found ||= shake.cue === expected;
        }
    }
    assert(found, `Reversals produce ${expected}`);
}

let frames = 0;
for (const style of styles)
    for (const act of acts)
        for (const heading of [-2.3, 0.8, 2.7]) {
            const a = new Animator();
            a.heading = heading;
            a.play(act);
            for (let i = 0; i < 150; i++) {
                a.step(1 / 60);
                assert(finite(a.pose), `Finite pose: ${style.id}/${act}`);
                if (i % 15 !== 0) continue;
                const frame = buildRig(a.pose, style, a.heading + a.spin, a.eyes, a.time);
                assert(finite(frame), `Finite shader data: ${style.id}/${act}`);
                assert(
                    frame.count > 0 &&
                        frame.count <= MAX_PRIMS &&
                        frame.prims.length === frame.count * 20,
                    'Shader primitive ABI',
                );
                assert(frame.uniforms.length === 64, 'Shader uniform ABI');
                for (let j = 0; j < frame.prims.length; j += 20)
                    assert(frame.prims[j + 3] > 0 && frame.prims[j + 7] > 0, 'Positive bone radii');
                frames++;
            }
        }
for (const dt of [0, 2, 0.00001]) {
    f.step(dt, mouse(-1500, -900));
    assert(
        finite(f.anim.pose) && finite(f.pos),
        'Zero delta, stalls and negative monitor coordinates remain finite',
    );
}
console.log(
    `PASS: reactions, idle/wake, dragging, shaking and ${frames} rig frames (${styles.length} characters, ${acts.length} moves).`,
);
