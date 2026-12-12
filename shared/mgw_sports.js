// What the three sports views (mg/w_freethrow.js, mg/w_rally.js, mg/w_lap.js) share, pure: the facing's yaw, a camera pitch that starts above level and then belongs to the player, and an easing step.
export const yawOf = face => Math.atan2(-face[0] + 0, -face[1] + 0);          // the page's convention: yaw 0 looks down -z, positive turns left
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// move `cur` toward `target` by at most `rate` x dt (a camera glide that never overshoots)
export const approach = (cur, target, rate, dt) => cur + clamp(target - cur, -rate * dt, rate * dt);
// The runner gives a view the head's pitch in `look.pitch` and starts it at exactly 0 while the camera boards; it keeps what the board ended on as the player's own head. A view that wants the
// eyes to start a little above level returns `base` for the zero (so the board ends there and P.pitch becomes `base`) and, from the first frame the head is anywhere else, the head's own pitch.
export function pitchLatch(base) {
  let latched = false;
  return look => { if (look !== 0) { latched = true; return look; } return latched ? 0 : base; };
}
