// Cat-space coordinates and projection follow windows/Maths.cs and Rig.cs.
export const {sin, cos, abs, min, max, PI, hypot, exp, atan2} = Math;
export const clamp = (value, lower, upper) => max(lower, min(upper, value));
export const frac = (value) => value - Math.floor(value);
export const smooth = (value) => {
    const clamped = clamp(value, 0, 1);
    return clamped * clamped * (3 - 2 * clamped);
};
export const random = (lower, upper) => lower + (upper - lower) * Math.random();
export function wrapAngle(angle) {
    const wrapped = angle % (2 * PI);
    return wrapped > PI ? wrapped - 2 * PI : wrapped < -PI ? wrapped + 2 * PI : wrapped;
}
export const v = (xCoord = 0, yCoord = 0, zCoord = 0) => ({x: xCoord, y: yCoord, z: zCoord});
export const add = (left, right) => v(left.x + right.x, left.y + right.y, left.z + right.z);
export const sub = (left, right) => v(left.x - right.x, left.y - right.y, left.z - right.z);
export const mul = (vector, scalar) => v(vector.x * scalar, vector.y * scalar, vector.z * scalar);
export const mix = (start, end, amount) => add(start, mul(sub(end, start), amount));
export const unit = (vector) => mul(vector, 1 / hypot(vector.x, vector.y, vector.z));
export const cross = (left, right) =>
    v(
        left.y * right.z - left.z * right.y,
        left.z * right.x - left.x * right.z,
        left.x * right.y - left.y * right.x,
    );
