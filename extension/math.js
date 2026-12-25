// Cat-space coordinates and projection follow windows/Maths.cs and Rig.cs.
export const {sin, cos, abs, min, max, PI, hypot, exp, atan2} = Math;
export const clamp = (x, a, b) => max(a, min(b, x));
export const frac = (x) => x - Math.floor(x);
export const smooth = (x) => {
    const t = clamp(x, 0, 1);
    return t * t * (3 - 2 * t);
};
export const random = (a, b) => a + (b - a) * Math.random();
export function wrapAngle(a) {
    const x = a % (2 * PI);
    return x > PI ? x - 2 * PI : x < -PI ? x + 2 * PI : x;
}
export const v = (x = 0, y = 0, z = 0) => ({x, y, z});
export const add = (a, b) => v(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a, b) => v(a.x - b.x, a.y - b.y, a.z - b.z);
export const mul = (a, k) => v(a.x * k, a.y * k, a.z * k);
export const mix = (a, b, t) => add(a, mul(sub(b, a), t));
export const unit = (a) => mul(a, 1 / hypot(a.x, a.y, a.z));
export const cross = (a, b) =>
    v(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
