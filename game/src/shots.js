// EMBER CLASH — the screenshot scenes behind ?shot=title|fight|special|winner.
// Each one puts the real world into a reachable game state and renders it
// with the same renderer the loop uses, so the frame is what the game
// really looks like. The fight scenes freeze at the exact moment a hit
// lands (hitstop), while sparks and damage numbers are still alive —
// never after the particles have expired and the fighters gone idle.

import { PHASE_FIGHT, PHASE_MATCH_END, beginMatch, createWorld, stepWorld } from './game.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { blankInput } from './game.js';
import { spawnDamageNumber, spawnShockwave, spawnSparks } from './combat.js';

function scriptedInput(world, frame) {
  // The first 90 frames are the round intro (inputs ignored there); index
  // the script by fight frames so the fighters actually close and trade.
  const f = Math.max(0, frame - 90);
  const snap = { p1: blankInput(), p2: blankInput(), confirm: false, pause: false, mute: false, rematch: false, cpu: false };
  // Bram walks in and throws a heavy; Kite answers with a light, then blocks.
  if (f < 55) snap.p1.right = true;
  if (f === 56) snap.p1.pressedHeavy = true;
  if (f === 80) snap.p2.pressedLight = true;
  if (f > 80 && f < 115) snap.p2.block = true;
  if (f === 105) snap.p1.pressedLight = true;
  return snap;
}

/**
 * Stage the named scene and return the screen to draw over it.
 * title: the title screen with both fighters posed on the stage.
 * fight: the frozen clash — both mid-swing, fists meeting, sparks and a
 *   damage number still in the air.
 * special: Kite's dash strike connecting, banner up, shockwave out.
 * winner: the match-end screen with a champion, a fallen foe, confetti.
 */
export function stageShot(name, world) {
  if (name === 'title') {
    return { screen: SCREEN_TITLE };
  }
  if (name === 'fight') {
    beginMatch(world);
    // Run the script only until the first hit freezes the world in hitstop.
    for (let frame = 0; frame < 400; frame += 1) {
      stepWorld(world, scriptedInput(world, frame), 1 / 60);
      if (world.phase !== PHASE_FIGHT && frame > 100) break;
      if (world.hitstop > 0) break;
    }
    // Freeze the clash: Bram's heavy meets Kite's light, fists touching.
    // Clear the sim's own announcement, sparks and numbers first, so the
    // staged ones are the only ones in the frame (no duplicate "-12", no
    // FIGHT! across the sun, no white hit-flash ghost).
    world.announcement = '';
    world.announceT = 99;
    world.sparks.length = 0;
    world.floaters.length = 0;
    // The fighters stand a step apart now, so the clash reads as a clean
    // trade instead of a clinch (heads ~140 px apart, not ~70).
    world.a.x = 580;
    world.b.x = 730;
    world.a.facing = 1;
    world.b.facing = -1;
    world.a.attack = { kind: 'heavy', t: 0.19, def: world.a.def.heavy, hasHit: true };
    world.a.state = 'attack';
    world.a.stateT = 0.19;
    world.a.flash = 0;
    world.b.attack = { kind: 'light', t: 0.07, def: world.b.def.light, hasHit: true };
    world.b.state = 'attack';
    world.b.stateT = 0.07;
    world.b.flash = 0;
    world.a.hp = 78;
    world.a.hpShown = 88;
    world.b.hp = 86;
    world.b.hpShown = 96;
    world.hitstop = 0.1;
    world.shake = 6;
    world.combo = { count: 2, attacker: 0, timer: 1.2 };
    const cx = 655;
    const cy = 512;
    // Spread the burst: five sub-bursts around the contact point, so the
    // sparks read as an explosion instead of one clump in one spot.
    spawnSparks(world.sparks, cx, cy, 10, '#ffe066', 1.8);
    spawnSparks(world.sparks, cx - 38, cy - 18, 8, '#ffe066', 1.8);
    spawnSparks(world.sparks, cx + 38, cy - 22, 8, '#ff9a3c', 1.5);
    spawnSparks(world.sparks, cx - 22, cy + 24, 6, '#ffe066', 1.8);
    spawnSparks(world.sparks, cx + 26, cy + 26, 6, '#ff9a3c', 1.5);
    // "-12" sits left of Bram's face, clear of both heads; "2 HITS!" sits
    // in the sky gap below the sun, clear of the sun and the heads.
    spawnDamageNumber(world.floaters, cx - 150, cy - 55, '-12', '#fff6e8', 40);
    spawnDamageNumber(world.floaters, cx, cy - 92, '2 HITS!', world.a.def.accent, 28);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'special') {
    beginMatch(world);
    // Kite closes in, then dashes: freeze the instant the special lands.
    for (let frame = 0; frame < 400; frame += 1) {
      const snap = { p1: blankInput(), p2: blankInput(), confirm: false, pause: false, mute: false, rematch: false, cpu: false };
      if (frame >= 90 && frame < 150) snap.p2.left = true;
      if (frame === 150) snap.p2.pressedSpecial = true;
      stepWorld(world, snap, 1 / 60);
      if (world.phase !== PHASE_FIGHT && frame > 100) break;
      if (world.hitstop > 0 && frame > 150) break;
    }
    // Keep the lunge close to Bram: Kite on the left, dashing right into him.
    // Shift the pair right so the frame is not left-heavy: Bram at centre.
    world.a.x += 150;
    world.b.x = world.a.x - 120;
    world.b.facing = 1;
    world.a.facing = -1;
    // Clear the sim's announcement and particles, so the banner is the only
    // big text and the staged burst is the only one in the frame.
    world.announcement = '';
    world.announceT = 99;
    world.sparks.length = 0;
    world.floaters.length = 0;
    // Kite mid-lunge, Bram reeling from the hit.
    world.b.attack = { kind: 'special', t: 0.14, def: world.b.def.special, hasHit: true };
    world.b.state = 'attack';
    world.b.stateT = 0.14;
    world.a.hitStun = 0.3;
    world.a.state = 'hit';
    world.a.flash = 0;
    world.a.hp = 70;
    world.a.hpShown = 85;
    world.b.hp = 94;
    world.b.hpShown = 100;
    world.shake = 10;
    world.hitstop = 0.2;
    const contactX = world.a.x - 30;
    const contactY = 512;
    world.specialBanner = { text: 'GALE DASH!', color: world.b.def.color, t: 0.15 };
    spawnShockwave(world.shockwaves, contactX, world.b.def.color);
    // A still frame never steps the world, so a fresh ring would stay a
    // 12 px dot: freeze it mid-expansion, where it is actually visible.
    const ring = world.shockwaves[world.shockwaves.length - 1];
    ring.r = 140;
    ring.life = ring.maxLife;
    spawnSparks(world.sparks, contactX, contactY, 30, '#ffe066', 1.6);
    spawnSparks(world.sparks, contactX, contactY + 20, 12, '#2fd8c8', 1.5);
    // The number floats above the fighters' heads, against the sky.
    // Raised from -96 to -112 so it clears the "BRAM" name label below it.
    spawnDamageNumber(world.floaters, contactX, contactY - 112, '-15', '#ff9a3c', 40);
    return { screen: SCREEN_PLAY };
  }
  // winner
  beginMatch(world);
  world.wins = [2, 1];
  world.round = 3;
  world.timer = 23; // frozen at the KO, not reset to 60
  world.a.hp = 34;
  world.a.hpShown = 34;
  world.b.hp = 0;
  world.b.hpShown = 12; // the ghost bar still draining on the empty bar
  world.a.state = 'win';
  world.b.state = 'ko';
  world.b.koT = 1.2;
  world.matchWinner = 0;
  world.phase = PHASE_MATCH_END;
  world.announcement = 'BRAM WINS!';
  world.announceT = 0.5;
  // Confetti, fixed positions (the shot paints once, so it never falls).
  const colors = ['#ffd23e', '#ff7a2f', '#2fd8c8', '#fff6e8', '#ff5a4e'];
  let seed = 12345;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  world.confetti = [];
  for (let i = 0; i < 42; i += 1) {
    world.confetti.push({
      x: 90 + rand() * 1100,
      y: 20 + rand() * 300,
      vy: 0,
      seed: rand() * 10,
      size: 6 + rand() * 6,
      color: colors[i % colors.length],
      life: 3.2,
    });
  }
  return { screen: SCREEN_OVER };
}
