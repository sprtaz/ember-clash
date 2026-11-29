// EMBER CLASH — keyboard input for two players on one keyboard, plus the
// menu actions. Movement keys are held; attacks and jumps fire on the press.

const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  jump: 'KeyW',
  block: 'KeyS',
  light: 'KeyF',
  heavy: 'KeyG',
  special: 'KeyH',
};

const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  jump: 'ArrowUp',
  block: 'ArrowDown',
  light: 'Comma',
  heavy: 'Period',
  special: 'Slash',
};

/** One player's held and just-pressed state, read fresh every frame. */
function blankPlayer() {
  return {
    left: false, right: false, jump: false, block: false,
    light: false, heavy: false, special: false,
    pressedLight: false, pressedHeavy: false, pressedSpecial: false, pressedJump: false,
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

  function codeOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (!event.repeat) pressed.add(codeOf(event));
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

  function readPlayer(keys) {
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
    return out;
  }

  return {
    /** Snapshot for this frame; edge presses clear after the read. */
    poll() {
      const snap = {
        p1: readPlayer(P1_KEYS),
        p2: readPlayer(P2_KEYS),
        confirm: pressed.has('Enter') || pressed.has('Space') || clicked,
        pause: pressed.has('KeyP'),
        mute: pressed.has('KeyM'),
        rematch: pressed.has('KeyR'),
        cpu: pressed.has('KeyC'),
      };
      pressed.clear();
      clicked = false;
      return snap;
    },
  };
}
