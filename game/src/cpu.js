// EMBER CLASH — a simple CPU opponent for player two, so one person can
// watch a full match. It walks into range, swings when close, blocks when
// the foe winds up, and jumps out of trouble now and then. Nothing here
// reads the future: it reacts to what is on screen, like a player would.

/** One CPU brain: a little memory and a reaction timer. */
export function createCpu() {
  return {
    thinkAt: 0,
    plan: null, // { move: -1|0|1, hold: seconds, attack: 'light'|'heavy'|'special'|null }
    blockUntil: 0,
  };
}

function blankInput() {
  return {
    left: false, right: false, jump: false, block: false,
    light: false, heavy: false, special: false,
    pressedLight: false, pressedHeavy: false, pressedSpecial: false, pressedJump: false,
  };
}

/**
 * Decide this frame's input for `me` against `foe`. `now` is match time in
 * seconds; `dt` is the fixed step. Returns a snapshot like the keyboard's.
 */
export function cpuInput(cpu, me, foe, now, dt) {
  const out = blankInput();
  if (me.state === 'ko' || me.state === 'win') return out;

  const gap = Math.abs(foe.x - me.x);
  const dir = foe.x > me.x ? 1 : -1;
  const reach = me.def.light.range;

  // A foe mid-swing is the cue to block, if the CPU is watching.
  if (foe.attack && foe.attack.t < foe.attack.def.startup && gap < foe.attack.def.range + 40 && Math.random() < 0.55) {
    cpu.blockUntil = now + 0.3;
  }
  if (now < cpu.blockUntil) {
    out.block = true;
    return out;
  }

  // Rethink the plan every quarter second, or when the old one runs out.
  if (!cpu.plan || now >= cpu.thinkAt) {
    cpu.thinkAt = now + 0.22 + Math.random() * 0.15;
    if (gap > reach + 30) {
      cpu.plan = { move: dir, attack: null };
    } else if (Math.random() < 0.62) {
      const roll = Math.random();
      cpu.plan = {
        move: 0,
        attack: roll < 0.55 ? 'light' : roll < 0.85 ? 'heavy' : 'special',
      };
    } else if (Math.random() < 0.25) {
      cpu.plan = { move: -dir, attack: null }; // step back, breathe
    } else {
      cpu.plan = { move: 0, attack: null };
    }
  }

  const plan = cpu.plan;
  // Left and right are screen directions: toward the foe is toward the foe.
  if (plan.move === 1) out.right = true;
  if (plan.move === -1) out.left = true;
  if (plan.attack === 'light') out.pressedLight = true;
  if (plan.attack === 'heavy') out.pressedHeavy = true;
  if (plan.attack === 'special') out.pressedSpecial = true;
  if (Math.random() < dt * 0.25 && !me.airborne && gap > 160) out.pressedJump = true;
  cpu.plan.attack = null;
  return out;
}
