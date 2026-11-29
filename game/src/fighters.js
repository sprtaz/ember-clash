// EMBER CLASH — one fighter: its body, its pose, and how it moves.
// Combat resolution (who hits whom, for how much) lives in combat.js.

import { FIELD } from './config.js';

/** A fighter's pose: idle, walk, jump, attack, block, hit, ko, win, intro. */
export function createFighter(def, x, facing) {
  return {
    def,
    x,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing, // 1 faces right, -1 faces left
    hp: 100,
    hpShown: 100, // the health bar's trailing ghost drains toward hp
    state: 'idle',
    stateT: 0,
    attack: null, // { kind, t, def, hasHit } while swinging
    attackBuffer: null, // an attack pressed just before the last one ended
    specialReadyAt: 0,
    specialUsed: false,
    blockStun: 0,
    hitStun: 0,
    airborne: false,
    walkPhase: 0,
    flash: 0, // frames of white hit-flash left
    koT: 0,
  };
}

/** Put a fighter back at its start spot for a new round, health full. */
export function resetFighter(f, x, facing) {
  f.x = x;
  f.y = FIELD.groundY;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.hp = 100;
  f.hpShown = 100;
  f.state = 'intro';
  f.stateT = 0;
  f.attack = null;
  f.attackBuffer = null;
  f.specialReadyAt = 0;
  f.specialUsed = false;
  f.blockStun = 0;
  f.hitStun = 0;
  f.airborne = false;
  f.flash = 0;
  f.koT = 0;
}

/** Seconds left before the special can be used again (0 = ready). */
export function specialCooldownLeft(f, now) {
  return Math.max(0, f.specialReadyAt - now);
}

/** Begin a swing; returns false when the fighter cannot attack right now. */
export function startAttack(f, kind, now) {
  if (f.state === 'ko' || f.state === 'win') return false;
  if (f.attack || f.hitStun > 0 || f.blockStun > 0) {
    // Cancel: a light swing can chain straight into a heavy once its fist
    // is out, so light-light-heavy is a real string instead of a whiff.
    if (f.attack && f.attack.kind === 'light' && kind === 'heavy' && f.attack.t >= f.attack.def.startup) {
      const def = f.def[kind];
      f.attack = { kind, t: 0, def, hasHit: false };
      f.state = 'attack';
      f.stateT = 0;
      f.vx = 0;
      return true;
    }
    if (f.attack && f.attack.t > f.attack.def.startup + f.attack.def.active) f.attackBuffer = kind;
    return false;
  }
  if (kind === 'special') {
    if (specialCooldownLeft(f, now) > 0) return false;
    f.specialReadyAt = now + f.def.special.cooldown;
    f.specialUsed = true;
  }
  const def = f.def[kind];
  f.attack = { kind, t: 0, def, hasHit: false };
  f.state = 'attack';
  f.stateT = 0;
  f.vx = 0;
  if (kind === 'special') f.vx = f.facing * def.lunge;
  return true;
}

/** A fighter is busy while swinging, reeling, or stunned. */
export function isBusy(f) {
  return f.attack !== null || f.hitStun > 0 || f.blockStun > 0 || f.state === 'ko';
}

/** Advance one fighter one fixed step from its input snapshot. */
export function updateFighter(f, input, dt, now) {
  f.stateT += dt;
  if (f.flash > 0) f.flash -= 1;

  if (f.state === 'ko') {
    f.koT += dt;
    f.vx = 0;
    return;
  }
  if (f.state === 'win') {
    f.vx = 0;
    return;
  }
  if (f.hitStun > 0) {
    f.hitStun -= dt;
    f.state = 'hit';
    f.vx *= 0.8;
    f.x += f.vx * dt;
    clampToField(f);
    return;
  }
  if (f.blockStun > 0) {
    f.blockStun -= dt;
    f.state = 'block';
    f.vx = 0;
    return;
  }

  // An attack runs its own clock; the swing ends, then a buffered press fires.
  if (f.attack) {
    const a = f.attack;
    a.t += dt;
    const total = a.def.startup + a.def.active + a.def.recover;
    if (a.kind === 'special') f.x += f.vx * dt;
    if (a.t >= total) {
      f.attack = null;
      f.state = 'idle';
      f.stateT = 0;
      const buffered = f.attackBuffer;
      f.attackBuffer = null;
      if (buffered) startAttack(f, buffered, now);
    }
    clampToField(f);
    return;
  }

  // Blocking: planted, facing the foe, arms up. No walking while blocking.
  if (input.block && !f.airborne) {
    f.state = 'block';
    f.vx = 0;
    return;
  }

  // Walking.
  let move = 0;
  if (input.left) move -= 1;
  if (input.right) move += 1;
  if (move !== 0) {
    f.vx = move * f.def.walkSpeed;
    f.x += f.vx * dt;
    f.walkPhase += dt * 10;
    f.state = 'walk';
  } else {
    f.vx = 0;
    if (f.state !== 'jump') f.state = 'idle';
  }

  // Jumping: a press, not a hold, and only from the ground.
  if (input.pressedJump && !f.airborne) {
    f.vy = -f.def.jumpVel;
    f.airborne = true;
    f.state = 'jump';
  }

  // Gravity and landing.
  if (f.airborne) {
    f.vy += 2400 * dt;
    f.y += f.vy * dt;
    if (f.y >= FIELD.groundY) {
      f.y = FIELD.groundY;
      f.vy = 0;
      f.airborne = false;
      f.state = 'idle';
      f.stateT = 0;
    }
  }

  clampToField(f);
}

/** Keep a fighter inside the arena and off the far wall. */
function clampToField(f) {
  const half = f.def.width / 2;
  f.x = Math.max(half + 8, Math.min(FIELD.width - half - 8, f.x));
}
