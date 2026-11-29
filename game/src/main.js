// EMBER CLASH — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// The game moves between title, intro, fight, round end, match end and pause.
//
// ?shot=title|fight|special|winner stages that scene instead of running the
// loop, paints it twice and sets window.__shotReady for a screenshot.

import { STEP } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END, PHASE_TITLE, beginMatch, createWorld, resetMatch, stepWorld } from './game.js';
import { createInput } from './input.js';
import { ensureAudio, playClick, startMusic, toggleMute } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const cpuParam = params.get('cpu') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
world.cpuEnabled = cpuParam;
const renderer = createRenderer(canvas);

// A handle for the automated playtest (and nothing else): the live world.
window.__world = world;

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let paused = false;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    ensureAudio();
    playClick();
    startMusic();
    window.__musicStarted = true; // test hook: the loop was asked to start
    resetMatch(world);
    beginMatch(world);
    screen = SCREEN_PLAY;
    announce('Fight! Bram versus Kite. First to two rounds.');
  }

  function handleActions(snap) {
    if (snap.mute) {
      ensureAudio();
      const muted = toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (snap.cpu && screen === SCREEN_TITLE) {
      // C cycles the CPU opponent: OFF -> EASY -> NORMAL -> HARD -> OFF.
      if (!world.cpuEnabled) {
        world.cpuEnabled = true;
        world.cpuDifficulty = 0;
      } else if (world.cpuDifficulty < 2) {
        world.cpuDifficulty += 1;
      } else {
        world.cpuEnabled = false;
      }
      world.cpu.difficulty = world.cpuDifficulty;
      playClick();
      announce(world.cpuEnabled
        ? `CPU opponent: ${['EASY', 'NORMAL', 'HARD'][world.cpuDifficulty]}.`
        : 'CPU opponent off. Two players.');
    }
    if (snap.confirm && screen === SCREEN_TITLE) startMatch();
    else if ((snap.confirm || snap.rematch) && screen === SCREEN_OVER) startMatch();
    else if (snap.pause && screen === SCREEN_PLAY) {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Playing.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const snap = input.poll();
    handleActions(snap);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (!paused && (world.phase === PHASE_TITLE || world.phase === PHASE_INTRO || world.phase === PHASE_FIGHT || world.phase === PHASE_ROUND_END || world.phase === PHASE_MATCH_END)) {
      while (accumulator >= STEP) {
        stepWorld(world, snap, STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    if (world.phase === PHASE_MATCH_END) screen = SCREEN_OVER;
    else if (world.phase !== PHASE_TITLE && screen === SCREEN_TITLE) screen = SCREEN_PLAY;
    window.__paused = paused;
    renderer.draw(world, paused ? SCREEN_PAUSED : screen, now / 1000);
  }

  // Leaving the tab pauses a running fight rather than letting it run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY && world.phase === PHASE_FIGHT) paused = true;
  });

  announce('Ember Clash. Press Enter or click to fight. P pauses, M mutes, C cycles CPU difficulty.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
