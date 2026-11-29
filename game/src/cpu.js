// EMBER CLASH — a simple CPU opponent for player two, so one person can
// watch a full match. It walks into range, swings when close, blocks when
// the foe winds up, and jumps out of trouble now and then. Nothing here
// reads the future: it reacts to what is on screen, like a player would.

/**
 * CPU difficulty levels. Same brain, different nerves: EASY thinks slowly,
 * swings rarely and barely blocks; HARD thinks fast, presses and blocks
 * most wind-ups. Only parameters change — the behaviour tree is the same.
 */
export const CPU_LEVELS = [
  { name: 'EASY', thinkMin: 0.4, thinkVar: 0.25, attack: 0.35, block: 0.25, lightShare: 0.7, heavyShare: 0.25, specialShare: 0.05, stepBack: 0.35, jump: 0.1 },
  { name: 'NORMAL', thinkMin: 0.22, thinkVar: 0.15, attack: 0.62, block: 0.55, lightShare: 0.55, heavyShare: 0.3, specialShare: 0.15, stepBack: 0.25, jump: 0.25 },
  { name: 'HARD', thinkMin: 0.12, thinkVar: 0.1, attack: 0.8, block: 0.75, lightShare: 0.45, heavyShare: 0.25, specialShare: 0.3, stepBack: 0.1, jump: 0.4 },
];

/** The name of the difficulty a CPU brain is playing at. */
export function cpuDifficultyName(cpu) {
  return CPU_LEVELS[cpu.difficulty ?? 1].name;
}

/** One CPU brain: a little memory and a reaction timer. */
export function createCpu() {
  return {
    thinkAt: 0,
    plan: null, // { move: -1|0|1, hold: seconds, attack: 'light'|'heavy'|'special'|null }
    blockUntil: 0,
    difficulty: 1, // 0 EASY, 1 NORMAL, 2 HARD
  };
}

function blankInput() {
  return {
    left: false, right: false, jump: false, block: false,
    light: false, heavy: false, special: false,
    pressedLight: false, pressedHeavy: false, pressedSpecial: false, pressedJump: false,
    pressedDash: 0, pressedDashKey: false, pressedTaunt: false,
  };
}

/**
 * Decide this frame's input for `me` against `foe`. `now` is match time in
 * seconds; `dt` is the fixed step. Returns a snapshot like the keyboard's.
 */
export function cpuInput(cpu, me, foe, now, dt) {
  const out = blankInput();
  if (me.state === 'ko' || me.state === 'win') return out;
  const level = CPU_LEVELS[cpu.difficulty ?? 1];

  const gap = Math.abs(foe.x - me.x);
  const dir = foe.x > me.x ? 1 : -1;
  const reach = me.def.light.range;

  // A foe mid-swing is the cue to block, if the CPU is watching.
  if (foe.attack && foe.attack.t < foe.attack.def.startup && gap < foe.attack.def.range + 40 && Math.random() < level.block) {
    cpu.blockUntil = now + 0.3;
  }
  if (now < cpu.blockUntil) {
    out.block = true;
    return out;
  }

  // Rethink the plan every so often, or when the old one runs out.
  if (!cpu.plan || now >= cpu.thinkAt) {
    cpu.thinkAt = now + level.thinkMin + Math.random() * level.thinkVar;
    if (gap > reach + 30) {
      cpu.plan = { move: dir, attack: null };
    } else if (Math.random() < level.attack) {
      const roll = Math.random();
      cpu.plan = {
        move: 0,
        attack: roll < level.lightShare ? 'light' : roll < level.lightShare + level.heavyShare ? 'heavy' : 'special',
      };
    } else if (Math.random() < level.stepBack) {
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
  if (Math.random() < dt * level.jump && !me.airborne && gap > 160) out.pressedJump = true;
  cpu.plan.attack = null;
  return out;
}
