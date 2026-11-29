// EMBER CLASH — everything the eye sees: the dusk rooftop arena, the two
// fighters in vector-drawn poses, the health bars, and every screen.
// The playfield is a fixed 1280x720 logical area, scaled to the window.

import { FIELD, PALETTE, FONT } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END, PHASE_TITLE, specialLeft } from './game.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** The arena behind the fighters: sunset, skyline, torches, wooden floor. */
function drawStage(ctx, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.55, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // Low sun, glowing.
  const sunX = 640;
  const sunY = 400;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 220);
  glow.addColorStop(0, PALETTE.sunGlow);
  glow.addColorStop(1, 'rgba(255, 210, 62, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 220, sunY - 220, 440, 440);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 58, 0, TAU);
  ctx.fill();

  // Rooftop skyline, far and near, with lit windows.
  drawSkyline(ctx, 520, PALETTE.skylineFar, 0.6, 7);
  drawSkyline(ctx, 560, PALETTE.skylineNear, 1, 13);

  // Wooden arena floor.
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
  ctx.strokeStyle = PALETTE.groundLine;
  ctx.lineWidth = 2;
  for (let x = 40; x < FIELD.width; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, FIELD.groundY + 10);
    ctx.lineTo(x - 14, FIELD.height);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 210, 62, 0.10)';
  ctx.fillRect(0, FIELD.groundY + 10, FIELD.width, 26);

  // Braziers at both edges, flames flickering.
  drawTorch(ctx, 56, t);
  drawTorch(ctx, FIELD.width - 56, t);
}

function drawSkyline(ctx, baseY, color, scale, seed) {
  ctx.fillStyle = color;
  let x = -20;
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  while (x < FIELD.width + 40) {
    const w = (50 + rand() * 70) * scale;
    const h = (70 + rand() * 150) * scale;
    ctx.fillRect(x, baseY - h, w, h + 200);
    if (rand() < 0.5) ctx.fillRect(x + w * 0.3, baseY - h - 18 * scale, w * 0.4, 18 * scale);
    x += w + 8 + rand() * 26;
  }
  // A few lit windows in the near row.
  if (scale === 1) {
    ctx.fillStyle = 'rgba(255, 210, 62, 0.75)';
    s = seed * 3;
    for (let i = 0; i < 26; i += 1) {
      const wx = rand() * FIELD.width;
      const wy = baseY - 30 - rand() * 130;
      ctx.fillRect(wx, wy, 7, 9);
    }
  }
}

function drawTorch(ctx, x, t) {
  const flick = Math.sin(t * 9 + x) * 4;
  ctx.fillStyle = '#2a1a10';
  ctx.fillRect(x - 7, FIELD.groundY - 46, 14, 46);
  ctx.fillStyle = PALETTE.torch;
  ctx.beginPath();
  ctx.moveTo(x - 12, FIELD.groundY - 44);
  ctx.quadraticCurveTo(x + flick, FIELD.groundY - 84, x, FIELD.groundY - 92 - Math.abs(flick));
  ctx.quadraticCurveTo(x - flick, FIELD.groundY - 84, x + 12, FIELD.groundY - 44);
  ctx.fill();
  const glow = ctx.createRadialGradient(x, FIELD.groundY - 60, 4, x, FIELD.groundY - 60, 70);
  glow.addColorStop(0, 'rgba(255, 179, 71, 0.30)');
  glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 70, FIELD.groundY - 130, 140, 140);
}

/**
 * One fighter, drawn from its pose. The two read apart at a glance:
 * Bram is a wide slab of ember orange; Kite is a slim teal streak with a
 * headband whose ties trail behind. `t` is wall-clock seconds, for idle bob.
 */
export function drawFighter(ctx, f, t) {
  const d = f.def;
  const dir = f.facing;
  const bob = f.state === 'idle' ? Math.sin(t * 2.4 + f.x) * 2 : 0;
  const flash = f.flash > 0;

  // Ground shadow, shrinking when airborne.
  const airH = Math.max(0, FIELD.groundY - f.y);
  const shadowScale = Math.max(0.4, 1 - airH / 400);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, FIELD.groundY + 12, (d.width / 2 + 8) * shadowScale, 8 * shadowScale, 0, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.translate(f.x, f.y - bob);
  ctx.scale(dir, 1);

  // KO: flat on the floor, out cold.
  if (f.state === 'ko') {
    ctx.restore();
    ctx.save();
    ctx.translate(f.x, FIELD.groundY + 8);
    ctx.rotate(dir * 0.06);
    ctx.fillStyle = d.dark;
    roundRect(ctx, -d.width / 2 - 6, -26, d.width + 12, 26, 10);
    ctx.fill();
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(dir * (d.width / 2 + 10), -18, 13, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#fff6e8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dir * (d.width / 2 + 4), -22);
    ctx.lineTo(dir * (d.width / 2 + 16), -14);
    ctx.moveTo(dir * (d.width / 2 + 16), -22);
    ctx.lineTo(dir * (d.width / 2 + 4), -14);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const lean = poseLean(f);
  const h = d.height;
  const hipY = -h * 0.52;
  const shoulderY = -h * 0.86;
  const headY = -h * 0.94;
  const wide = d.width / 2;

  // Legs.
  const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 12 : 0;
  const crouch = f.state === 'block' ? 8 : 0;
  limb(ctx, 0, hipY + crouch, -14 + legSwing, 0, 11, d.dark);
  limb(ctx, 0, hipY + crouch, 14 - legSwing, 0, 11, d.dark);
  // Feet.
  ctx.fillStyle = d.dark;
  ctx.beginPath();
  ctx.ellipse(-14 + legSwing, -2, 11, 5, 0, 0, TAU);
  ctx.ellipse(14 - legSwing, -2, 11, 5, 0, 0, TAU);
  ctx.fill();

  // Torso, leaning into the pose.
  ctx.save();
  ctx.translate(0, hipY + crouch);
  ctx.rotate(lean);
  ctx.fillStyle = flash ? '#ffffff' : d.color;
  roundRect(ctx, -wide, shoulderY - hipY - 6, d.width, h * 0.42, 12);
  ctx.fill();
  // Belt and chest mark.
  ctx.fillStyle = d.dark;
  ctx.fillRect(-wide, -h * 0.14, d.width, 8);
  ctx.fillStyle = d.accent;
  ctx.beginPath();
  ctx.arc(0, -h * 0.28, 7, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Head.
  ctx.fillStyle = flash ? '#ffffff' : d.skin;
  ctx.beginPath();
  ctx.arc(6, headY + crouch, 15, 0, TAU);
  ctx.fill();
  // Eyes: a hard stare toward the foe.
  ctx.fillStyle = '#1a1210';
  ctx.fillRect(12, headY - 3 + crouch, 5, 3);
  if (d.id === 'bram') {
    // Heavy brow and a topknot.
    ctx.fillStyle = '#2a1a10';
    ctx.fillRect(-8, headY - 16 + crouch, 26, 6);
    ctx.beginPath();
    ctx.arc(0, headY - 16 + crouch, 6, 0, TAU);
    ctx.fill();
  } else {
    // Headband with ties trailing behind.
    ctx.fillStyle = d.accent;
    ctx.fillRect(-10, headY - 10 + crouch, 32, 6);
    const flutter = Math.sin(t * 7 + f.x) * 5;
    limb(ctx, -10, headY - 7 + crouch, -30, headY + 4 + flutter, 4, d.accent);
    limb(ctx, -10, headY - 7 + crouch, -26, headY + 12 + flutter, 4, d.dark);
  }

  drawArms(ctx, f, shoulderY, hipY, crouch, flash);
  ctx.restore();
}

/** How far the torso leans, in radians, for each pose. */
function poseLean(f) {
  switch (f.state) {
    case 'attack': {
      const a = f.attack;
      if (!a) return 0.08;
      const p = Math.min(1, a.t / (a.def.startup + a.def.active));
      if (a.kind === 'heavy') return 0.10 + p * 0.22;
      if (a.kind === 'special') return 0.12 + p * 0.18;
      return 0.08 + p * 0.14;
    }
    case 'hit': return -0.22;
    case 'block': return -0.06;
    case 'walk': return 0.10;
    case 'jump': return 0.14;
    case 'win': return -0.08;
    default: return 0.04;
  }
}

/** Arms for every pose: idle guard, reaching punches, crossed block, raised win. */
function drawArms(ctx, f, shoulderY, hipY, crouch, flash) {
  const d = f.def;
  const skin = flash ? '#ffffff' : d.skin;
  const glove = flash ? '#ffffff' : d.dark;
  const sx = 4;
  const sy = shoulderY + 4 + crouch;

  if (f.state === 'win') {
    limb(ctx, sx, sy, 26, sy - 52, 10, skin);
    ctx.fillStyle = glove;
    ctx.beginPath();
    ctx.arc(26, sy - 56, 9, 0, TAU);
    ctx.fill();
    limb(ctx, sx, sy, 22, sy + 26, 10, skin);
    return;
  }
  if (f.state === 'block') {
    limb(ctx, sx, sy, 34, sy + 6, 11, skin);
    limb(ctx, sx, sy + 14, 32, sy - 6, 11, skin);
    ctx.fillStyle = glove;
    ctx.beginPath();
    ctx.arc(36, sy + 2, 10, 0, TAU);
    ctx.arc(34, sy - 8, 10, 0, TAU);
    ctx.fill();
    // The block reads: a faint blue arc in front of the guard.
    ctx.strokeStyle = 'rgba(159, 216, 255, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(40, sy - 2, 26, -1.1, 1.1);
    ctx.stroke();
    return;
  }
  if (f.state === 'hit') {
    limb(ctx, sx, sy, -16, sy - 34, 10, skin);
    limb(ctx, sx, sy + 12, -8, sy + 34, 10, skin);
    return;
  }
  if (f.state === 'attack' && f.attack) {
    const a = f.attack;
    const p = Math.min(1, a.t / a.def.startup);
    const reach = a.def.range * (0.35 + 0.65 * p);
    if (a.kind === 'heavy') {
      limb(ctx, sx, sy, 20 + reach * 0.5, sy - 26, 12, skin);
      ctx.fillStyle = glove;
      ctx.beginPath();
      ctx.arc(22 + reach * 0.5, sy - 28, 13, 0, TAU);
      ctx.fill();
      limb(ctx, sx, sy + 14, 16 + reach * 0.3, sy + 18, 11, skin);
      return;
    }
    if (a.kind === 'special') {
      limb(ctx, sx, sy, 18 + reach * 0.55, sy - 34, 12, skin);
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      ctx.arc(20 + reach * 0.55, sy - 36, 14, 0, TAU);
      ctx.fill();
      limb(ctx, sx, sy + 14, 14 + reach * 0.4, sy + 22, 11, skin);
      return;
    }
    limb(ctx, sx, sy, 16 + reach * 0.6, sy - 4, 11, skin);
    ctx.fillStyle = glove;
    ctx.beginPath();
    ctx.arc(18 + reach * 0.6, sy - 4, 11, 0, TAU);
    ctx.fill();
    limb(ctx, sx, sy + 14, 14, sy + 24, 10, skin);
    return;
  }
  // Idle and walk guard: fists up, ready.
  const guardBob = f.state === 'walk' ? Math.sin(f.walkPhase) * 3 : Math.sin(performance.now() / 500 + f.x) * 1.5;
  limb(ctx, sx, sy, 26, sy - 6 + guardBob, 10, skin);
  limb(ctx, sx, sy + 14, 24, sy + 16 + guardBob, 10, skin);
  ctx.fillStyle = glove;
  ctx.beginPath();
  ctx.arc(28, sy - 6 + guardBob, 9, 0, TAU);
  ctx.arc(26, sy + 16 + guardBob, 9, 0, TAU);
  ctx.fill();
}

/** Health bars, names, round pips, timer and special meters. */
function drawHud(ctx, world) {
  const { a, b } = world;
  // Health bars.
  drawHealthBar(ctx, 40, 26, 500, 26, a.hp, a.def.color, false);
  drawHealthBar(ctx, FIELD.width - 540, 26, 500, 26, b.hp, b.def.color, true);
  // Names and titles.
  text(ctx, `${a.def.name} — ${a.def.title}`, 40, 76, 18, PALETTE.text, 'left', 800);
  text(ctx, `${b.def.name} — ${b.def.title}`, FIELD.width - 40, 76, 18, PALETTE.text, 'right', 800);
  // Round pips.
  drawPips(ctx, 40, 88, world.wins[0]);
  drawPips(ctx, FIELD.width - 40, 88, world.wins[1], true);
  // Special meters, draining then refilling.
  drawSpecialMeter(ctx, 40, 104, a, world);
  drawSpecialMeter(ctx, FIELD.width - 40, 104, b, world, true);
  // Timer, centre.
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.arc(640, 52, 34, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  const t = Math.max(0, Math.ceil(world.timer));
  text(ctx, String(t), 640, 64, 30, t <= 10 ? '#ff5a4e' : PALETTE.text, 'center', 900);
  text(ctx, `ROUND ${world.round}`, 640, 108, 14, PALETTE.muted, 'center', 700);
}

function drawHealthBar(ctx, x, y, w, h, hp, color, flip) {
  ctx.fillStyle = PALETTE.barBack;
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.barEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const frac = Math.max(0, hp / 100);
  const fillW = (w - 6) * frac;
  ctx.fillStyle = hp <= 25 ? '#ff5a4e' : color;
  const fx = flip ? x + 3 + (w - 6 - fillW) : x + 3;
  roundRect(ctx, fx, y + 3, fillW, h - 6, 4);
  ctx.fill();
  // Damage ghost: the pale bar the health drains through is the bar itself.
}

function drawPips(ctx, x, y, wins, right = false) {
  for (let i = 0; i < 2; i += 1) {
    const px = right ? x - i * 26 : x + i * 26;
    ctx.fillStyle = i < wins ? PALETTE.panelEdge : 'rgba(255, 246, 232, 0.25)';
    ctx.beginPath();
    ctx.arc(right ? px - 8 : px + 8, y, 8, 0, TAU);
    ctx.fill();
  }
}

function drawSpecialMeter(ctx, x, y, f, world, right = false) {
  const left = specialLeft(world, f === world.a ? 0 : 1);
  const frac = 1 - left / f.def.special.cooldown;
  const w = 150;
  const bx = right ? x - w : x;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  roundRect(ctx, bx, y, w, 8, 4);
  ctx.fill();
  ctx.fillStyle = frac >= 1 ? f.def.accent : f.def.color;
  roundRect(ctx, bx, y, w * frac, 8, 4);
  ctx.fill();
  text(ctx, frac >= 1 ? 'SPECIAL READY' : 'SPECIAL…', right ? x : x, y + 22, 11, PALETTE.muted, right ? 'right' : 'left', 700);
}

/** The big centre announcement: ROUND 1, FIGHT!, K.O.!, and the winner. */
function drawAnnouncement(ctx, world) {
  if (!world.announcement || world.announceT > 2.2) return;
  const age = world.announceT;
  const scale = age < 0.12 ? 0.6 + (age / 0.12) * 0.4 : 1;
  const alpha = age > 1.6 ? Math.max(0, 1 - (age - 1.6) / 0.6) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(640, 300);
  ctx.scale(scale, scale);
  ctx.font = `900 84px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(12, 8, 20, 0.85)';
  ctx.strokeText(world.announcement, 0, 0);
  ctx.fillStyle = world.announcement.includes('K.O.') || world.announcement.includes('WINS') ? '#ff5a4e' : PALETTE.text;
  ctx.fillText(world.announcement, 0, 0);
  ctx.restore();
}

/** Title screen: the name, the two fighters, the controls, the start cue. */
function drawTitle(ctx, world, t) {
  ctx.fillStyle = 'rgba(12, 8, 20, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'EMBER CLASH', 640, 150, 92, PALETTE.panelEdge, 'center', 900);
  text(ctx, 'TWO FIGHTERS · ONE ROOFTOP · FIRST TO TWO ROUNDS', 640, 196, 20, PALETTE.text, 'center', 700);
  text(ctx, `${world.a.def.name} “${world.a.def.title}”`, 330, 262, 26, world.a.def.color, 'center', 800);
  text(ctx, 'VS', 640, 262, 30, PALETTE.text, 'center', 900);
  text(ctx, `${world.b.def.name} “${world.b.def.title}”`, 950, 262, 26, world.b.def.color, 'center', 800);
  text(ctx, 'BRAM: slow, long reach, crushing blows', 330, 292, 15, PALETTE.muted, 'center', 600);
  text(ctx, 'KITE: fast hands, quick feet, dashing strikes', 950, 292, 15, PALETTE.muted, 'center', 600);

  // Controls, two columns.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 220, 330, 380, 190, 12);
  ctx.fill();
  roundRect(ctx, 680, 330, 380, 190, 12);
  ctx.fill();
  text(ctx, 'PLAYER 1 — BRAM', 410, 366, 18, world.a.def.color, 'center', 800);
  text(ctx, 'A / D move · W jump · S block', 410, 398, 16, PALETTE.text, 'center', 600);
  text(ctx, 'F light · G heavy · H special', 410, 428, 16, PALETTE.text, 'center', 600);
  text(ctx, 'PLAYER 2 — KITE', 870, 366, 18, world.b.def.color, 'center', 800);
  text(ctx, '← / → move · ↑ jump · ↓ block', 870, 398, 16, PALETTE.text, 'center', 600);
  text(ctx, ', light · . heavy · / special', 870, 428, 16, PALETTE.text, 'center', 600);
  text(ctx, 'P pause · M mute · C toggle CPU for Player 2', 640, 546, 15, PALETTE.muted, 'center', 600);

  const pulse = 0.65 + Math.sin(t * 4) * 0.35;
  ctx.globalAlpha = pulse;
  text(ctx, world.cpuEnabled ? 'CPU OPPONENT: ON — PRESS ENTER TO FIGHT' : 'PRESS ENTER OR CLICK TO FIGHT', 640, 584, 28, PALETTE.text, 'center', 800);
  ctx.globalAlpha = 1;
  text(ctx, 'Best of 3 rounds · 60 seconds a round', 640, 616, 15, PALETTE.muted, 'center', 600);
}

/** Pause overlay. */
function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(12, 8, 20, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'PAUSED', 640, 330, 72, PALETTE.text, 'center', 900);
  text(ctx, 'P to resume · M to mute', 640, 380, 20, PALETTE.muted, 'center', 600);
}

/** Winner screen: the champion raised, the loser down, rematch cue. */
function drawMatchEnd(ctx, world, t) {
  ctx.fillStyle = 'rgba(12, 8, 20, 0.45)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const winner = world.matchWinner === 0 ? world.a : world.b;
  text(ctx, `${winner.def.name} WINS THE MATCH!`, 640, 170, 64, winner.def.color, 'center', 900);
  text(ctx, `${world.wins[0]} — ${world.wins[1]}`, 640, 220, 30, PALETTE.text, 'center', 800);
  const pulse = 0.65 + Math.sin(t * 4) * 0.35;
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS R OR CLICK FOR A REMATCH', 640, 280, 26, PALETTE.text, 'center', 800);
  ctx.globalAlpha = 1;
}

/** Draw one frame: the stage, sparks, fighters, particles, HUD, overlays. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { width: 1280, height: 720 };

  function resize() {
    const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
    view.width = Math.floor(FIELD.width * scale);
    view.height = Math.floor(FIELD.height * scale);
    canvas.width = view.width;
    canvas.height = view.height;
    canvas.style.width = `${view.width}px`;
    canvas.style.height = `${view.height}px`;
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    draw(world, screen, t) {
      const scale = view.width / FIELD.width;
      ctx.save();
      ctx.scale(scale, scale);
      // Screen shake on heavy hits.
      if (world.shake > 0) {
        ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
      }
      drawStage(ctx, t);
      drawFighter(ctx, world.a, t);
      drawFighter(ctx, world.b, t);
      // Sparks.
      for (const s of world.sparks) {
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Floating damage numbers.
      for (const f of world.floaters) {
        ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
        text(ctx, f.text, f.x, f.y, 22, f.color, 'center', 900);
      }
      ctx.globalAlpha = 1;
      if (screen !== SCREEN_TITLE) drawHud(ctx, world);
      if (screen !== SCREEN_OVER) drawAnnouncement(ctx, world);
      if (screen === SCREEN_TITLE) drawTitle(ctx, world, t);
      if (screen === SCREEN_PAUSED) drawPaused(ctx);
      if (screen === SCREEN_OVER) drawMatchEnd(ctx, world, t);
      ctx.restore();
    },
  };
}
