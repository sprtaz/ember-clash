// EMBER CLASH — one fighter: its body, its pose, and how it moves.
// Combat resolution (who hits whom, for how much) lives in combat.js.

import { DASH_COOLDOWN, DASH_SPEED, DASH_TIME, FIELD } from './config.js';

/** A fighter's pose: idle, walk, jump, attack, block, hit, ko, win, intro, dash, taunt. */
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
    dashT: 0, // seconds of dash burst left
    dashDir: 0, // -1 / +1 while dashing
    dashReadyAt: 0, // match time when the next dash is allowed
    dashGhostT: 0, // time since the last dash afterimage was dropped
    ghosts: [], // fading afterimages left behind by a dash
    tauntT: 0, // seconds of taunt pose left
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
  f.dashT = 0;
  f.dashDir = 0;
  f.dashReadyAt = 0;
  f.dashGhostT = 0;
  f.ghosts.length = 0;
  f.tauntT = 0;
}

/** Seconds left before the special can be used again (0 = ready). */
export function specialCooldownLeft(f, now) {
  return Math.max(0, f.specialReadyAt - now);
}

/** Begin a swing; returns false when the fighter cannot attack right now. */
export function startAttack(f, kind, now) {
  if (f.state === 'ko' || f.state === 'win' || f.state === 'taunt') return false;
  if (f.dashT > 0) return false; // no swinging mid-dash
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

/** A fighter is busy while swinging, reeling, stunned, dashing or taunting. */
export function isBusy(f) {
  return f.attack !== null || f.hitStun > 0 || f.blockStun > 0 || f.state === 'ko' || f.dashT > 0 || f.state === 'taunt';
}

/** Advance one fighter one fixed step from its input snapshot. */
export function updateFighter(f, input, dt, now) {
  f.stateT += dt;
  if (f.flash > 0) f.flash -= 1;
  // Dash afterimages fade whatever the fighter is doing.
  for (let i = f.ghosts.length - 1; i >= 0; i -= 1) {
    f.ghosts[i].life -= dt;
    if (f.ghosts[i].life <= 0) f.ghosts.splice(i, 1);
  }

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

  // A taunt holds the pose for its duration, then releases.
  if (f.state === 'taunt') {
    f.tauntT -= dt;
    f.vx = 0;
    if (f.tauntT <= 0) {
      f.state = 'idle';
      f.stateT = 0;
    }
    return;
  }

  // Dash: a short burst of speed on a double-tap or Shift, ground only,
  // with a cooldown and fading afterimages. No walking or jumping mid-dash.
  if (f.dashT > 0) {
    f.dashT -= dt;
    f.vx = f.dashDir * DASH_SPEED;
    f.x += f.vx * dt;
    f.dashGhostT += dt;
    if (f.dashGhostT >= 0.04) {
      f.dashGhostT = 0;
      f.ghosts.push({ x: f.x, y: f.y, life: 0.25, maxLife: 0.25 });
    }
    if (f.dashT <= 0) {
      f.vx = 0;
      f.state = 'idle';
      f.stateT = 0;
    }
    clampToField(f);
    return;
  }
  if (!f.airborne && !input.block && now >= f.dashReadyAt) {
    let dir = 0;
    if (input.pressedDash !== 0) dir = input.pressedDash;
    else if (input.pressedDashKey) dir = input.left ? -1 : input.right ? 1 : f.facing;
    if (dir !== 0) {
      f.dashT = DASH_TIME;
      f.dashDir = dir;
      f.dashReadyAt = now + DASH_COOLDOWN;
      f.dashGhostT = 0;
      f.state = 'dash';
      f.stateT = 0;
      f.ghosts.push({ x: f.x, y: f.y, life: 0.25, maxLife: 0.25 });
      f.vx = dir * DASH_SPEED;
      f.x += f.vx * dt;
      clampToField(f);
      return;
    }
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
