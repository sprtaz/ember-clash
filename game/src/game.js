// EMBER CLASH — the match itself: title, round intros, the fight, KOs,
// timeouts, and the winner screen. The world owns the timer, the round
// wins, the hitstop freeze and the screen shake; the fighters own their bodies.

import { BRAM, FIELD, KITE, ROUNDS_TO_WIN, ROUND_TIME, START_GAP, STEP } from './config.js';
import { createFighter, isBusy, resetFighter, specialCooldownLeft, startAttack, updateFighter } from './fighters.js';
import { resolveCombat, separateFighters } from './combat.js';
import { createCpu, cpuInput } from './cpu.js';
import { playBell, playFightSting, playJump, playKo, playSwing, playTaunt } from './audio.js';

/** Phases the match moves through, in order. */
export const PHASE_TITLE = 'title';
export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

/** A fresh match: Bram on the left, Kite on the right, nobody has won yet. */
export function createWorld() {
  const cx = FIELD.width / 2;
  return {
    a: createFighter(BRAM, cx - START_GAP / 2, 1),
    b: createFighter(KITE, cx + START_GAP / 2, -1),
    phase: PHASE_TITLE,
    phaseT: 0,
    round: 1,
    wins: [0, 0],
    timer: ROUND_TIME,
    time: 0,
    hitstop: 0,
    shake: 0,
    sparks: [],
    floaters: [],
    shockwaves: [],
    confetti: [],
    specialBanner: null, // { text, color, t } while a special banner is up
    combo: { count: 0, attacker: null, timer: 0 },
    roundDrawn: false, // the last round ended in a draw, so it replays
    announcement: '',
    announceT: 0,
    cpu: createCpu(),
    cpuEnabled: false,
    cpuDifficulty: 1, // 0 EASY, 1 NORMAL, 2 HARD
    koZoom: 1, // a KO zooms the camera in on the winner for a beat
    koSlowT: 0, // seconds since the KO, while the round end plays in slow motion
    lastRoundWinner: null,
    matchWinner: null,
    timeout: false,
  };
}

/** Back to the title screen, wins cleared. */
export function resetMatch(world) {
  const fresh = createWorld();
  fresh.cpuEnabled = world.cpuEnabled;
  fresh.cpuDifficulty = world.cpuDifficulty;
  fresh.cpu.difficulty = world.cpuDifficulty;
  Object.assign(world, fresh);
}

/** Set both fighters up for a new round at full health. */
function startRound(world) {
  const cx = FIELD.width / 2;
  resetFighter(world.a, cx - START_GAP / 2, 1);
  resetFighter(world.b, cx + START_GAP / 2, -1);
  world.timer = ROUND_TIME;
  world.hitstop = 0;
  world.shake = 0;
  world.sparks.length = 0;
  world.floaters.length = 0;
  world.shockwaves.length = 0;
  world.specialBanner = null;
  world.combo.count = 0;
  world.combo.attacker = null;
  world.combo.timer = 0;
  world.roundDrawn = false;
  world.koZoom = 1;
  world.koSlowT = 0;
  world.timeout = false;
  world.phase = PHASE_INTRO;
  world.phaseT = 0;
  world.announcement = `ROUND ${world.round}`;
  world.announceT = 0;
}

/** The round's winner takes the round; two rounds take the match.
 *  A null winner is a draw: nobody scores, the round replays. */
function endRound(world, winnerIndex) {
  if (winnerIndex === null) {
    world.lastRoundWinner = null;
    world.roundDrawn = true;
    world.phase = PHASE_ROUND_END;
    world.announcement = 'DRAW!';
    world.phaseT = 0;
    world.announceT = 0;
    playKo();
    return;
  }
  world.lastRoundWinner = winnerIndex;
  world.wins[winnerIndex] += 1;
  const winner = winnerIndex === 0 ? world.a : world.b;
  const loser = winnerIndex === 0 ? world.b : world.a;
  winner.state = 'win';
  winner.stateT = 0;
  winner.attack = null;
  loser.state = 'ko';
  loser.stateT = 0;
  loser.koT = 0;
  loser.attack = null;
  // A KO is a moment: the camera zooms in on the winner while the round
  // end plays in slow motion for a beat.
  world.koZoom = 1.12;
  world.koSlowT = 0;
  if (world.wins[winnerIndex] >= ROUNDS_TO_WIN) {
    world.matchWinner = winnerIndex;
    world.phase = PHASE_MATCH_END;
    world.announcement = `${winner.def.name} WINS!`;
  } else {
    world.phase = PHASE_ROUND_END;
    world.announcement = world.timeout ? 'TIME UP!' : 'K.O.!';
  }
  world.phaseT = 0;
  world.announceT = 0;
  playKo();
}

/** Face each fighter toward the other; called every step. */
function faceEachOther(world) {
  world.a.facing = world.b.x >= world.a.x ? 1 : -1;
  world.b.facing = world.a.x >= world.b.x ? 1 : -1;
}

/** Start a taunt if the fighter is free: a pose, no reward, no damage. */
function tryTaunt(f) {
  if (isBusy(f) || f.state === 'taunt' || f.state === 'ko' || f.state === 'win') return;
  f.state = 'taunt';
  f.stateT = 0;
  f.tauntT = 0.8;
  f.vx = 0;
  playTaunt();
}

/** Advance the world one fixed step from a frame's input snapshot. */
export function stepWorld(world, snap, dt) {
  world.time += dt;
  if (world.announceT < 10) world.announceT += dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 26);

  // Particles always drift, even in a freeze.
  for (let i = world.sparks.length - 1; i >= 0; i -= 1) {
    const s = world.sparks[i];
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 500 * dt;
    if (s.life <= 0) world.sparks.splice(i, 1);
  }
  for (let i = world.floaters.length - 1; i >= 0; i -= 1) {
    const f = world.floaters[i];
    f.life -= dt;
    f.y -= 46 * dt;
    if (f.life <= 0) world.floaters.splice(i, 1);
  }
  // The combo window runs out; the health bar's ghost drains toward the real hp.
  if (world.combo.timer > 0) {
    world.combo.timer -= dt;
    if (world.combo.timer <= 0) {
      world.combo.count = 0;
      world.combo.attacker = null;
    }
  }
  for (const f of [world.a, world.b]) {
    if (f.hpShown > f.hp) f.hpShown = Math.max(f.hp, f.hpShown - 45 * dt);
  }
  // A special banner lives about a second; shockwaves expand and fade.
  if (world.specialBanner) {
    world.specialBanner.t += dt;
    if (world.specialBanner.t > 1.2) world.specialBanner = null;
  }
  for (let i = world.shockwaves.length - 1; i >= 0; i -= 1) {
    const w = world.shockwaves[i];
    w.life -= dt;
    w.r += 640 * dt;
    if (w.life <= 0 || w.r >= w.maxR) world.shockwaves.splice(i, 1);
  }
  // Confetti drifts down over the winner screen.
  for (let i = world.confetti.length - 1; i >= 0; i -= 1) {
    const c = world.confetti[i];
    c.life -= dt;
    c.y += c.vy * dt;
    c.x += Math.sin(c.life * 6 + c.seed) * 30 * dt;
    if (c.life <= 0 || c.y > FIELD.height) world.confetti.splice(i, 1);
  }

  switch (world.phase) {
    case PHASE_TITLE: {
      world.phaseT += dt;
      updateFighter(world.a, blankInput(), dt, world.time);
      updateFighter(world.b, blankInput(), dt, world.time);
      world.a.state = 'idle';
      world.b.state = 'idle';
      break;
    }
    case PHASE_INTRO: {
      world.phaseT += dt;
      if (world.phaseT > 0.9 && world.announcement.startsWith('ROUND')) {
        world.announcement = 'FIGHT!';
        world.announceT = 0;
        playBell();
        playFightSting();
      }
      if (world.phaseT >= 1.5) {
        world.phase = PHASE_FIGHT;
        world.phaseT = 0;
      }
      break;
    }
    case PHASE_FIGHT: {
      if (world.hitstop > 0) {
        world.hitstop -= dt;
        return;
      }
      world.phaseT += dt;
      world.timer -= dt;

      const inputA = snap.p1;
      world.cpu.difficulty = world.cpuDifficulty;
      const inputB = world.cpuEnabled ? cpuInput(world.cpu, world.b, world.a, world.time, dt) : snap.p2;

      // Attacks fire on the press; a whiff still makes a sound.
      if (inputA.pressedLight && startAttack(world.a, 'light', world.time)) playSwing();
      if (inputA.pressedHeavy && startAttack(world.a, 'heavy', world.time)) playSwing();
      if (inputA.pressedSpecial && startAttack(world.a, 'special', world.time)) playSwing();
      if (inputB.pressedLight && startAttack(world.b, 'light', world.time)) playSwing();
      if (inputB.pressedHeavy && startAttack(world.b, 'heavy', world.time)) playSwing();
      if (inputB.pressedSpecial && startAttack(world.b, 'special', world.time)) playSwing();
      if (inputA.pressedJump && !world.a.airborne) playJump();
      if (inputB.pressedJump && !world.b.airborne) playJump();
      // Taunts are cosmetic only: a pose and a "!", no reward, no damage.
      if (inputA.pressedTaunt) tryTaunt(world.a);
      if (inputB.pressedTaunt) tryTaunt(world.b);

      faceEachOther(world);
      updateFighter(world.a, inputA, dt, world.time);
      updateFighter(world.b, inputB, dt, world.time);
      separateFighters(world.a, world.b);
      resolveCombat(world);

      if (world.a.hp <= 0 && world.b.hp <= 0) {
        // A simultaneous KO is a draw: the round replays, nobody scores.
        endRound(world, null);
      } else if (world.a.hp <= 0 || world.b.hp <= 0) {
        endRound(world, world.a.hp <= 0 ? 1 : 0);
      } else if (world.timer <= 0) {
        world.timer = 0;
        world.timeout = true;
        // Equal health on time is a draw, not a free round for Bram.
        endRound(world, world.a.hp === world.b.hp ? null : world.a.hp > world.b.hp ? 0 : 1);
      }
      break;
    }
    case PHASE_ROUND_END: {
      // The first beat after a KO plays in slow motion, then eases back.
      const sdt = world.koSlowT < 0.9 ? dt * 0.35 : dt;
      world.koSlowT += dt;
      if (world.koSlowT >= 0.9 && world.koZoom > 1) world.koZoom = Math.max(1, world.koZoom - dt * 0.4);
      world.phaseT += sdt;
      world.a.koT += sdt;
      world.b.koT += sdt;
      if (world.phaseT >= 2.4) {
        // A drawn round replays at the same round number.
        if (!world.roundDrawn) world.round += 1;
        startRound(world);
      }
      break;
    }
    case PHASE_MATCH_END: {
      // Same slow-motion beat for the match-winning KO.
      const sdt = world.koSlowT < 0.9 ? dt * 0.35 : dt;
      world.koSlowT += dt;
      if (world.koSlowT >= 0.9 && world.koZoom > 1) world.koZoom = Math.max(1, world.koZoom - dt * 0.4);
      world.phaseT += sdt;
      const winner = world.matchWinner === 0 ? world.a : world.b;
      winner.state = 'win';
      // Rain confetti over the champion for the first couple of seconds.
      if (world.phaseT < 2.5 && world.confetti.length < 90 && Math.random() < 0.5) {
        const colors = ['#ffd23e', '#ff7a2f', '#2fd8c8', '#fff6e8', '#ff5a4e'];
        world.confetti.push({
          x: 80 + Math.random() * (FIELD.width - 160),
          y: -12,
          vy: 110 + Math.random() * 120,
          seed: Math.random() * 10,
          size: 6 + Math.random() * 6,
          color: colors[Math.floor(Math.random() * colors.length)],
          life: 3.2,
        });
      }
      break;
    }
    default:
      break;
  }
}

/** An input snapshot with nothing pressed, for idle phases. */
export function blankInput() {
  return {
    left: false, right: false, jump: false, block: false,
    light: false, heavy: false, special: false,
    pressedLight: false, pressedHeavy: false, pressedSpecial: false, pressedJump: false,
    pressedDash: 0, pressedDashKey: false, pressedTaunt: false,
  };
}

/** Seconds of special cooldown left for a fighter (0 = ready). */
export function specialLeft(world, index) {
  return specialCooldownLeft(index === 0 ? world.a : world.b, world.time);
}

/** Start a match from the title screen. */
export function beginMatch(world) {
  world.round = 1;
  world.wins = [0, 0];
  world.matchWinner = null;
  world.lastRoundWinner = null;
  startRound(world);
}
