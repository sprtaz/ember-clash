// EMBER CLASH — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Seconds in a round; the fighter with more health wins on time. */
export const ROUND_TIME = 60;

/** Round wins needed to take the match. */
export const ROUNDS_TO_WIN = 2;

/** Block chips this much damage through; a clean block takes no real hit. */
export const BLOCK_CHIP = 1;

/** How far apart the fighters stand when a round starts. */
export const START_GAP = 300;

/** Seconds of hitstop (both fighters frozen) after a hit lands. */
export const HITSTOP_LIGHT = 0.06;
export const HITSTOP_HEAVY = 0.11;
export const HITSTOP_SPECIAL = 0.25;

/** Pixels of screen shake on a heavy or special hit. */
export const SHAKE_HEAVY = 7;
export const SHAKE_SPECIAL = 12;

/** Dash: a short burst of speed. Double-tap a direction, or hold a
 *  direction and press Shift. No balance change to any existing move. */
export const DASH_SPEED = 900;
export const DASH_TIME = 0.16;
export const DASH_COOLDOWN = 0.5;
export const DASH_DOUBLE_TAP_MS = 280;

/** Bram the Anvil: a bulky grappler. Slow feet, long arms, hits like a forge. */
export const BRAM = {
  id: 'bram',
  name: 'BRAM',
  title: 'THE ANVIL',
  color: '#ff7a2f',
  dark: '#c24e12',
  accent: '#ffd23e',
  skin: '#e8b07d',
  width: 105,
  height: 200,
  walkSpeed: 240,
  jumpVel: 850,
  light: { damage: 6, range: 110, startup: 0.07, active: 0.06, recover: 0.16, push: 70 },
  heavy: { damage: 12, range: 146, startup: 0.16, active: 0.08, recover: 0.30, push: 260 },
  special: { damage: 18, range: 200, startup: 0.22, active: 0.10, recover: 0.38, push: 420, cooldown: 6, lunge: 520 },
};

/** Kite the Gale: a quick striker. Fast feet, fast hands, short reach. */
export const KITE = {
  id: 'kite',
  name: 'KITE',
  title: 'THE GALE',
  color: '#2fd8c8',
  dark: '#0f8f84',
  accent: '#b8fff2',
  skin: '#f0c49a',
  width: 76,
  height: 190,
  walkSpeed: 360,
  jumpVel: 920,
  light: { damage: 5, range: 90, startup: 0.05, active: 0.05, recover: 0.11, push: 65 },
  heavy: { damage: 9, range: 114, startup: 0.13, active: 0.07, recover: 0.24, push: 230 },
  special: { damage: 15, range: 162, startup: 0.12, active: 0.10, recover: 0.30, push: 380, cooldown: 5, lunge: 760 },
};

export const PALETTE = {
  skyTop: '#2b1d4e',
  skyMid: '#7a2e5d',
  skyLow: '#e8643c',
  sun: '#ffd23e',
  sunGlow: 'rgba(255, 210, 62, 0.35)',
  skylineFar: '#3a2350',
  skylineNear: '#241631',
  ground: '#4a2c1c',
  groundTop: '#6b4226',
  groundLine: '#8a5a30',
  torch: '#ffb347',
  panel: 'rgba(12, 8, 20, 0.78)',
  panelEdge: '#ffd23e',
  text: '#fff6e8',
  muted: '#c9b8a8',
  barBack: 'rgba(0, 0, 0, 0.55)',
  barEdge: '#fff6e8',
  spark: '#ffe066',
  sparkHot: '#ff9a3c',
  chip: '#ff5a4e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
