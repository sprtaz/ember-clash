// EMBER CLASH — the screenshot scenes behind ?shot=title|fight|special|winner.
// Each one puts the real world into a reachable game state and renders it
// with the same renderer the loop uses, so the frame is what the game
// really looks like. The play scene is driven by scripted inputs for a
// fixed number of steps, so the same seed always gives the same frame.

import { PHASE_FIGHT, PHASE_MATCH_END, beginMatch, createWorld, stepWorld } from './game.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { blankInput } from './game.js';
import { spawnSparks } from './combat.js';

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
 * fight: mid-fight, both fighters close, a spark burst in the air.
 * special: Kite's dash strike connecting, embers everywhere.
 * winner: the match-end screen with a champion and a fallen foe.
 */
export function stageShot(name, world) {
  if (name === 'title') {
    return { screen: SCREEN_TITLE };
  }
  if (name === 'fight') {
    beginMatch(world);
    for (let frame = 0; frame < 230; frame += 1) {
      stepWorld(world, scriptedInput(world, frame), 1 / 60);
      if (world.phase !== PHASE_FIGHT && frame > 100) break;
    }
    // Make sure both fighters are visibly close and mid-action.
    world.a.hp = 78;
    world.b.hp = 86;
    spawnSparks(world.sparks, 640, 480, 12, '#ffe066');
    return { screen: SCREEN_PLAY };
  }
  if (name === 'special') {
    beginMatch(world);
    for (let frame = 0; frame < 130; frame += 1) {
      const snap = { p1: blankInput(), p2: blankInput(), confirm: false, pause: false, mute: false, rematch: false, cpu: false };
      if (frame >= 90 && frame < 120) snap.p2.left = true;
      stepWorld(world, snap, 1 / 60);
    }
    // Kite dashes in and the special lands: force the pose and the burst.
    // No hit-flash here: in a still frame it reads as a white ghost.
    world.b.x = world.a.x + 130;
    world.b.facing = -1;
    world.a.facing = 1;
    world.b.attack = { kind: 'special', t: 0.12, def: world.b.def.special, hasHit: true };
    world.b.state = 'attack';
    world.b.stateT = 0.12;
    world.a.hp = 61;
    world.b.hp = 94;
    world.a.flash = 0;
    world.a.hitStun = 0.3;
    world.a.state = 'hit';
    world.shake = 8;
    world.announcement = '';
    spawnSparks(world.sparks, world.a.x + 20, 480, 26, '#ffe066');
    spawnSparks(world.sparks, world.a.x - 10, 500, 10, '#ff9a3c');
    return { screen: SCREEN_PLAY };
  }
  // winner
  beginMatch(world);
  world.wins = [2, 1];
  world.round = 3;
  world.a.hp = 34;
  world.b.hp = 0;
  world.a.state = 'win';
  world.b.state = 'ko';
  world.b.koT = 1.2;
  world.matchWinner = 0;
  world.phase = PHASE_MATCH_END;
  world.announcement = 'BRAM WINS!';
  world.announceT = 0.5;
  return { screen: SCREEN_OVER };
}
