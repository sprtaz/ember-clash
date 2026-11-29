// EMBER CLASH — keyboard input for two players on one keyboard, plus the
// menu actions. Movement keys are held; attacks and jumps fire on the press.

import { DASH_DOUBLE_TAP_MS } from './config.js';

const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  block: 'KeyS',
  light: 'KeyF',
  heavy: 'KeyG',
  special: 'KeyH',
  dashKey: 'ShiftLeft',
  taunt: 'KeyT',
};

const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  block: 'ArrowDown',
  light: 'Comma',
  heavy: 'Period',
  special: 'Slash',
  dashKey: 'ShiftRight',
  taunt: 'KeyL',
};

/** One player's held and just-pressed state, read fresh every frame. */
function blankPlayer() {
  return {
    left: false, right: false, jump: false, block: false,
    light: false, heavy: false, special: false,
    pressedLight: false, pressedHeavy: false, pressedSpecial: false, pressedJump: false,
    pressedDash: 0, // -1 / +1 on a double-tap of a direction key
    pressedDashKey: false, // Shift pressed this frame
    pressedTaunt: false,
  };
}

/**
 * Tracks the keyboard and hands the game a clean per-frame snapshot.
 * `canvas` is only for mouse clicks (menus); the keys listen on the window.
 */
export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let clicked = false;
  // Double-tap dash: the last press time of each direction key, per player,
  // and the dash edge waiting to be read (cleared after every poll).
  const lastTap = { p1: { left: 0, right: 0 }, p2: { left: 0, right: 0 } };
  const dashEdge = { p1: 0, p2: 0 };

  function codeOf(event) {
    return event.code;
  }

  // A second tap of the same direction key within the window is a dash.
  function noteTap(player, dir, now) {
    if (now - lastTap[player][dir] < DASH_DOUBLE_TAP_MS) dashEdge[player] = dir === 'left' ? -1 : 1;
    lastTap[player][dir] = now;
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (!event.repeat) {
      pressed.add(codeOf(event));
      const now = performance.now();
      if (event.code === P1_KEYS.left) noteTap('p1', 'left', now);
      else if (event.code === P1_KEYS.right) noteTap('p1', 'right', now);
      else if (event.code === P2_KEYS.left) noteTap('p2', 'left', now);
      else if (event.code === P2_KEYS.right) noteTap('p2', 'right', now);
    }
    held.add(codeOf(event));
  });
  window.addEventListener('keyup', (event) => held.delete(codeOf(event)));
  window.addEventListener('blur', () => {
    held.clear();
    pressed.clear();
  });
  canvas.addEventListener('mousedown', () => {
    clicked = true;
  });

  function readPlayer(keys, player) {
    const out = blankPlayer();
    out.left = held.has(keys.left);
    out.right = held.has(keys.right);
    out.jump = held.has(keys.jump);
    out.block = held.has(keys.block);
    out.light = held.has(keys.light);
    out.heavy = held.has(keys.heavy);
    out.special = held.has(keys.special);
    out.pressedLight = pressed.has(keys.light);
    out.pressedHeavy = pressed.has(keys.heavy);
    out.pressedSpecial = pressed.has(keys.special);
    out.pressedJump = pressed.has(keys.jump);
    out.pressedDash = dashEdge[player];
    out.pressedDashKey = pressed.has(keys.dashKey);
    out.pressedTaunt = pressed.has(keys.taunt);
    return out;
  }

  return {
    /** Snapshot for this frame; edge presses clear after the read. */
    poll() {
      const snap = {
        p1: readPlayer(P1_KEYS, 'p1'),
        p2: readPlayer(P2_KEYS, 'p2'),
        confirm: pressed.has('Enter') || pressed.has('Space') || clicked,
        pause: pressed.has('KeyP'),
        mute: pressed.has('KeyM'),
        rematch: pressed.has('KeyR'),
        cpu: pressed.has('KeyC'),
      };
      pressed.clear();
      clicked = false;
      dashEdge.p1 = 0;
      dashEdge.p2 = 0;
      return snap;
    },
  };
}
