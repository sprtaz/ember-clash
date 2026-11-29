// EMBER CLASH — everything the eye sees: the dusk rooftop arena, the two
// fighters in vector-drawn poses, the health bars, and every screen.
// The playfield is a fixed 1280x720 logical area, scaled to the window.

import { FIELD, PALETTE, FONT } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END, PHASE_TITLE, specialLeft } from './game.js';
import { CPU_LEVELS } from './cpu.js';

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

  // Low sun, glowing — high enough to clear the skyline, never cut by it.
  drawSun(ctx);

  // Rooftop skyline, far and near, with lit windows. Both rows sit on the
  // ground line, so no building ever swallows the sun.
  drawSkyline(ctx, 600, PALETTE.skylineFar, 0.6, 7);
  drawSkyline(ctx, FIELD.groundY, PALETTE.skylineNear, 1, 13);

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

/** The sun and its glow, drawn bright wherever it is needed. */
function drawSun(ctx) {
  const sunX = 640;
  const sunY = 335;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 220);
  glow.addColorStop(0, PALETTE.sunGlow);
  glow.addColorStop(1, 'rgba(255, 210, 62, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 220, sunY - 220, 440, 440);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 58, 0, TAU);
  ctx.fill();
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
 * Bram is a wide slab of ember orange with shoulder pads and a topknot;
 * Kite is a slim teal streak with a long headband whose ties trail behind.
 * `t` is wall-clock seconds, for idle bob. `u` scales the v1 drawing (made
 * for 148 px tall) up to the fighter's real height.
 */
export function drawFighter(ctx, f, t) {
  const d = f.def;
  const dir = f.facing;
  const bob = f.state === 'idle' ? Math.sin(t * 2.4 + f.x) * 2 : 0;
  const flash = f.flash > 0;
  const u = d.height / 148;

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

  // KO: flat on the floor, out cold — tilted, with stars circling the head.
  if (f.state === 'ko') {
    ctx.restore();
    ctx.save();
    ctx.translate(f.x, FIELD.groundY + 8);
    ctx.rotate(dir * 0.25);
    ctx.fillStyle = d.dark;
    roundRect(ctx, -d.width / 2 - 6, -26 * u, d.width + 12, 26 * u, 10 * u);
    ctx.fill();
    // A bent knee in the fighter's own colour, so the body is a fallen
    // fighter with a folded leg, not a capsule.
    ctx.fillStyle = d.color;
    ctx.save();
    ctx.translate(-d.width / 4, -26 * u);
    ctx.rotate(-0.7);
    roundRect(ctx, -6 * u, -22 * u, 12 * u, 24 * u, 5 * u);
    ctx.fill();
    ctx.restore();
    // One arm flung up, clearly bent and clearly not part of the body.
    limb(ctx, d.width / 4, -22 * u, d.width / 4 + dir * 16 * u, -52 * u, 9 * u, d.skin);
    ctx.fillStyle = d.dark;
    ctx.beginPath();
    ctx.arc(d.width / 4 + dir * 16 * u, -54 * u, 8 * u, 0, TAU);
    ctx.fill();
    ctx.fillStyle = d.skin;
    ctx.beginPath();
    ctx.arc(dir * (d.width / 2 + 10), -18 * u, 13 * u, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#fff6e8';
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.moveTo(dir * (d.width / 2 + 4), -22 * u);
    ctx.lineTo(dir * (d.width / 2 + 16), -14 * u);
    ctx.moveTo(dir * (d.width / 2 + 16), -22 * u);
    ctx.lineTo(dir * (d.width / 2 + 4), -14 * u);
    ctx.stroke();
    // Dizzy stars above the head: bigger, and always yellow.
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3 * u;
    const starY = -48 * u;
    for (const sx of [-16, 2, 18]) {
      const x = dir * (d.width / 2 + 10) + sx * u;
      const y = starY + (sx % 2 === 0 ? 0 : -7 * u);
      ctx.beginPath();
      ctx.moveTo(x - 7 * u, y);
      ctx.lineTo(x + 7 * u, y);
      ctx.moveTo(x, y - 7 * u);
      ctx.lineTo(x, y + 7 * u);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  const lean = poseLean(f);
  const h = d.height;
  const hipY = -h * 0.52;
  const shoulderY = -h * 0.86;
  const headY = -h * 0.94;
  const wide = d.width / 2;
  // Kite's torso is slimmer than his hurtbox; Bram fills his whole width.
  const torsoW = d.id === 'kite' ? d.width * 0.82 : d.width;
  const torsoX = -torsoW / 2;

  // Legs.
  const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 12 * u : 0;
  const crouch = f.state === 'block' ? 8 * u : 0;
  limb(ctx, 0, hipY + crouch, -14 * u + legSwing, 0, 11 * u, d.dark);
  limb(ctx, 0, hipY + crouch, 14 * u - legSwing, 0, 11 * u, d.dark);
  // Feet.
  ctx.fillStyle = d.dark;
  ctx.beginPath();
  ctx.ellipse(-14 * u + legSwing, -2, 11 * u, 5 * u, 0, 0, TAU);
  ctx.ellipse(14 * u - legSwing, -2, 11 * u, 5 * u, 0, 0, TAU);
  ctx.fill();

  // Torso, leaning into the pose.
  ctx.save();
  ctx.translate(0, hipY + crouch);
  ctx.rotate(lean);
  ctx.fillStyle = flash ? '#ffffff' : d.color;
  roundRect(ctx, torsoX, shoulderY - hipY - 6 * u, torsoW, h * 0.42, 12 * u);
  ctx.fill();
  if (d.id === 'bram') {
    // Shoulder pads: the grappler's slab silhouette.
    ctx.fillStyle = flash ? '#ffffff' : d.dark;
    roundRect(ctx, torsoX - 4 * u, shoulderY - hipY - 12 * u, 22 * u, 16 * u, 7 * u);
    ctx.fill();
    roundRect(ctx, -torsoX - 18 * u, shoulderY - hipY - 12 * u, 22 * u, 16 * u, 7 * u);
    ctx.fill();
  }
  // Belt and chest mark.
  ctx.fillStyle = d.dark;
  ctx.fillRect(torsoX, -h * 0.14, torsoW, (d.id === 'bram' ? 10 : 7) * u);
  ctx.fillStyle = d.accent;
  ctx.beginPath();
  ctx.arc(0, -h * 0.28, 7 * u, 0, TAU);
  ctx.fill();
  ctx.restore();

  // Head.
  ctx.fillStyle = flash ? '#ffffff' : d.skin;
  ctx.beginPath();
  ctx.arc(6 * u, headY + crouch, 15 * u, 0, TAU);
  ctx.fill();
  // Eyes: a hard stare toward the foe.
  ctx.fillStyle = '#1a1210';
  ctx.fillRect(12 * u, headY - 3 * u + crouch, 5 * u, 3 * u);
  if (d.id === 'bram') {
    // Heavy brow and a big topknot.
    ctx.fillStyle = '#2a1a10';
    ctx.fillRect(-8 * u, headY - 16 * u + crouch, 26 * u, 6 * u);
    ctx.beginPath();
    ctx.arc(0, headY - 16 * u + crouch, 8 * u, 0, TAU);
    ctx.fill();
  } else {
    // Headband with long ties trailing behind.
    ctx.fillStyle = d.accent;
    ctx.fillRect(-10 * u, headY - 10 * u + crouch, 32 * u, 6 * u);
    const flutter = Math.sin(t * 7 + f.x) * 5 * u;
    limb(ctx, -10 * u, headY - 7 * u + crouch, -46 * u, headY + 4 * u + flutter, 4 * u, d.accent);
    limb(ctx, -10 * u, headY - 7 * u + crouch, -40 * u, headY + 14 * u + flutter, 4 * u, d.dark);
  }

  drawArms(ctx, f, shoulderY, hipY, crouch, flash, u);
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
    case 'dash': return 0.18;
    case 'taunt': return -0.06;
    case 'win': return -0.08;
    default: return 0.04;
  }
}

/** Arms for every pose: idle guard, reaching punches, crossed block, raised win. */
function drawArms(ctx, f, shoulderY, hipY, crouch, flash, u) {
  const d = f.def;
  const skin = flash ? '#ffffff' : d.skin;
  const glove = flash ? '#ffffff' : d.dark;
  // Kite's arms are slimmer; Bram's are thicker.
  const lw = d.id === 'kite' ? 0.85 : 1.05;
  const sx = 4 * u;
  const sy = shoulderY + 4 * u + crouch;

  if (f.state === 'win') {
    limb(ctx, sx, sy, 26 * u, sy - 52 * u, 10 * u * lw, skin);
    ctx.fillStyle = glove;
    ctx.beginPath();
    ctx.arc(26 * u, sy - 56 * u, 9 * u, 0, TAU);
    ctx.fill();
    limb(ctx, sx, sy, 22 * u, sy + 26 * u, 10 * u * lw, skin);
    return;
  }
  if (f.state === 'taunt') {
    // One arm raised, waving; the other hand on the hip. Pure mockery.
    limb(ctx, sx, sy, 30 * u, sy - 48 * u, 10 * u * lw, skin);
    ctx.fillStyle = glove;
    ctx.beginPath();
    ctx.arc(30 * u, sy - 52 * u, 9 * u, 0, TAU);
    ctx.fill();
    limb(ctx, sx, sy + 14 * u, 26 * u, sy + 30 * u, 10 * u * lw, skin);
    return;
  }
  if (f.state === 'block') {
    limb(ctx, sx, sy, 34 * u, sy + 6 * u, 11 * u * lw, skin);
    limb(ctx, sx, sy + 14 * u, 32 * u, sy - 6 * u, 11 * u * lw, skin);
    ctx.fillStyle = glove;
    ctx.beginPath();
    ctx.arc(36 * u, sy + 2 * u, 10 * u, 0, TAU);
    ctx.arc(34 * u, sy - 8 * u, 10 * u, 0, TAU);
    ctx.fill();
    // The block reads: a faint blue arc in front of the guard.
    ctx.strokeStyle = 'rgba(159, 216, 255, 0.7)';
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.arc(40 * u, sy - 2 * u, 26 * u, -1.1, 1.1);
    ctx.stroke();
    return;
  }
  if (f.state === 'hit') {
    limb(ctx, sx, sy, -16 * u, sy - 34 * u, 10 * u * lw, skin);
    limb(ctx, sx, sy + 12 * u, -8 * u, sy + 34 * u, 10 * u * lw, skin);
    return;
  }
  if (f.state === 'attack' && f.attack) {
    const a = f.attack;
    const p = Math.min(1, a.t / a.def.startup);
    const reach = a.def.range * (0.35 + 0.65 * p);
    if (a.kind === 'heavy') {
      limb(ctx, sx, sy, 20 * u + reach * 0.5, sy - 26 * u, 12 * u * lw, skin);
      ctx.fillStyle = glove;
      ctx.beginPath();
      ctx.arc(22 * u + reach * 0.5, sy - 28 * u, 13 * u, 0, TAU);
      ctx.fill();
      limb(ctx, sx, sy + 14 * u, 16 * u + reach * 0.3, sy + 18 * u, 11 * u * lw, skin);
      return;
    }
    if (a.kind === 'special') {
      limb(ctx, sx, sy, 18 * u + reach * 0.55, sy - 34 * u, 12 * u * lw, skin);
      ctx.fillStyle = d.accent;
      ctx.beginPath();
      ctx.arc(20 * u + reach * 0.55, sy - 36 * u, 14 * u, 0, TAU);
      ctx.fill();
      limb(ctx, sx, sy + 14 * u, 14 * u + reach * 0.4, sy + 22 * u, 11 * u * lw, skin);
      return;
    }
    limb(ctx, sx, sy, 16 * u + reach * 0.6, sy - 4 * u, 11 * u * lw, skin);
    ctx.fillStyle = glove;
    ctx.beginPath();
    ctx.arc(18 * u + reach * 0.6, sy - 4 * u, 11 * u, 0, TAU);
    ctx.fill();
    limb(ctx, sx, sy + 14 * u, 14 * u, sy + 24 * u, 10 * u * lw, skin);
    return;
  }
  // Idle and walk guard: fists up, ready.
  const guardBob = f.state === 'walk' ? Math.sin(f.walkPhase) * 3 * u : Math.sin(performance.now() / 500 + f.x) * 1.5 * u;
  limb(ctx, sx, sy, 26 * u, sy - 6 * u + guardBob, 10 * u * lw, skin);
  limb(ctx, sx, sy + 14 * u, 24 * u, sy + 16 * u + guardBob, 10 * u * lw, skin);
  ctx.fillStyle = glove;
  ctx.beginPath();
  ctx.arc(28 * u, sy - 6 * u + guardBob, 9 * u, 0, TAU);
  ctx.arc(26 * u, sy + 16 * u + guardBob, 9 * u, 0, TAU);
  ctx.fill();
}

/** Health bars, names, round pips, timer and special meters. */
function drawHud(ctx, world) {
  const { a, b } = world;
  // Portraits at the outer ends, then the health bars between them.
  drawPortrait(ctx, a, 62, 39, 20);
  drawPortrait(ctx, b, FIELD.width - 62, 39, 20);
  drawHealthBar(ctx, 90, 26, 450, 26, a.hp, a.hpShown, a.def.color, false);
  drawHealthBar(ctx, FIELD.width - 540, 26, 450, 26, b.hp, b.hpShown, b.def.color, true);
  // Names and titles.
  text(ctx, `${a.def.name} — ${a.def.title}`, 90, 76, 18, PALETTE.text, 'left', 800);
  text(ctx, `${b.def.name} — ${b.def.title}`, FIELD.width - 90, 76, 18, PALETTE.text, 'right', 800);
  // A CPU badge when Player 2 is computer-controlled, under the right meter.
  if (world.cpuEnabled) {
    const levelName = CPU_LEVELS[world.cpuDifficulty ?? 1].name;
    const label = `CPU: ${levelName}`;
    ctx.fillStyle = '#ffd23e';
    roundRect(ctx, FIELD.width - 90 - 96, 132, 96, 18, 9);
    ctx.fill();
    text(ctx, label, FIELD.width - 90 - 48, 145, 11, '#241631', 'center', 900);
  }
  // Combo counter, parked beside the attacker's health bar while the combo
  // is alive — the floater fades in 0.8 s, this one stays for the whole string.
  if (world.combo.count >= 2 && world.combo.timer > 0) {
    const attacker = world.combo.attacker === 0 ? a : b;
    const comboText = `x${world.combo.count}`;
    ctx.font = `900 20px ${FONT}`;
    ctx.textAlign = world.combo.attacker === 0 ? 'left' : 'right';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(12, 8, 20, 0.9)';
    const cx = world.combo.attacker === 0 ? 552 : FIELD.width - 552;
    ctx.strokeText(comboText, cx, 48);
    ctx.fillStyle = attacker.def.accent;
    ctx.fillText(comboText, cx, 48);
    world.__comboBadgeDrawn = true; // test hook: the badge was painted
  }
  // Round pips.
  drawPips(ctx, 90, 88, world.wins[0]);
  drawPips(ctx, FIELD.width - 90, 88, world.wins[1], true);
  // Special meters, draining then refilling.
  drawSpecialMeter(ctx, 90, 104, a, world);
  drawSpecialMeter(ctx, FIELD.width - 90, 104, b, world, true);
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

/** A small circular portrait: head, hair, and shoulders in fighter colours. */
function drawPortrait(ctx, f, cx, cy, r) {
  const d = f.def;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();
  ctx.fillStyle = d.color;
  ctx.fillRect(cx - r, cy, r * 2, r);
  ctx.fillStyle = d.skin;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.15, r * 0.52, 0, TAU);
  ctx.fill();
  if (d.id === 'bram') {
    ctx.fillStyle = '#2a1a10';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.62, r * 0.22, 0, TAU);
    ctx.fill();
    ctx.fillRect(cx - r * 0.5, cy - r * 0.62, r, r * 0.28);
  } else {
    ctx.fillStyle = d.accent;
    ctx.fillRect(cx - r * 0.55, cy - r * 0.55, r * 1.1, r * 0.26);
  }
  ctx.restore();
  ctx.strokeStyle = PALETTE.barEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.stroke();
}

function drawHealthBar(ctx, x, y, w, h, hp, hpShown, color, flip) {
  ctx.fillStyle = PALETTE.barBack;
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.barEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const frac = Math.max(0, hp / 100);
  const shownFrac = Math.max(0, hpShown / 100);
  // Damage ghost: a pale bar that drains toward the real health.
  if (shownFrac > frac) {
    const ghostW = (w - 6) * shownFrac;
    ctx.fillStyle = 'rgba(255, 138, 122, 0.75)';
    const gx = flip ? x + 3 + (w - 6 - ghostW) : x + 3;
    roundRect(ctx, gx, y + 3, ghostW, h - 6, 4);
    ctx.fill();
  }
  const fillW = (w - 6) * frac;
  ctx.fillStyle = hp <= 25 ? '#ff5a4e' : color;
  const fx = flip ? x + 3 + (w - 6 - fillW) : x + 3;
  roundRect(ctx, fx, y + 3, fillW, h - 6, 4);
  ctx.fill();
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

/** Title screen: the name, the two fighters, the controls, the start cue.
 *  The fighters stand in front of everything: the controls live in one slim
 *  bar along the floor, never over a body. */
function drawTitle(ctx, world, t) {
  ctx.fillStyle = 'rgba(12, 8, 20, 0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // The dim would turn the sun olive: paint it bright again over the overlay.
  drawSun(ctx);
  text(ctx, 'EMBER CLASH', 640, 150, 92, PALETTE.panelEdge, 'center', 900);
  text(ctx, 'TWO FIGHTERS · ONE ROOFTOP · FIRST TO TWO ROUNDS', 640, 196, 20, PALETTE.text, 'center', 700);
  text(ctx, `${world.a.def.name} “${world.a.def.title}”`, 330, 262, 26, world.a.def.color, 'center', 800);
  text(ctx, 'VS', 640, 262, 30, PALETTE.text, 'center', 900);
  text(ctx, `${world.b.def.name} “${world.b.def.title}”`, 950, 262, 26, world.b.def.color, 'center', 800);
  text(ctx, 'BRAM: slow, long reach, crushing blows', 330, 292, 15, PALETTE.muted, 'center', 600);
  text(ctx, 'KITE: fast hands, quick feet, dashing strikes', 950, 292, 15, PALETTE.muted, 'center', 600);

  const pulse = 0.65 + Math.sin(t * 4) * 0.35;
  // Dark pill behind the cue so it reads as a button, not text over shins.
  ctx.fillStyle = 'rgba(12, 8, 20, 0.65)';
  roundRect(ctx, 240, 552, 800, 50, 25);
  ctx.fill();
  ctx.globalAlpha = pulse;
  text(ctx, world.cpuEnabled ? `CPU OPPONENT: ${CPU_LEVELS[world.cpuDifficulty ?? 1].name} — PRESS ENTER TO FIGHT` : 'PRESS ENTER OR CLICK TO FIGHT', 640, 584, 28, PALETTE.text, 'center', 800);
  ctx.globalAlpha = 1;

  // Controls: one slim bar along the floor, both players plus the meta keys.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 140, 660, 1000, 56, 10);
  ctx.fill();
  text(ctx, 'P1 BRAM — A/D move · W jump · S block · F light · G heavy · H special · T taunt', 640, 678, 13, PALETTE.text, 'center', 600);
  text(ctx, 'P2 KITE — ←/→ move · ↑ jump · ↓ block · , light · . heavy · / special · L taunt', 640, 694, 13, PALETTE.text, 'center', 600);
  text(ctx, 'P pause · M mute · C cycle CPU difficulty · Dash: double-tap a direction or Shift · Best of 3 rounds · 60 seconds a round', 640, 710, 12, PALETTE.muted, 'center', 600);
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
  // The dim would turn the sun olive: paint it bright again over the overlay.
  drawSun(ctx);
  // Confetti over the champion.
  for (const c of world.confetti) {
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x - c.size / 2, c.y - c.size / 2, c.size, c.size * 0.6);
  }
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
      // The world zooms in on the winner for a beat after a KO; the HUD
      // stays put, so the zoom wraps only the stage and the fighters.
      ctx.save();
      if (world.koZoom > 1) {
        const koWinner = world.matchWinner !== null
          ? (world.matchWinner === 0 ? world.a : world.b)
          : (world.lastRoundWinner !== null ? (world.lastRoundWinner === 0 ? world.a : world.b) : null);
        if (koWinner) {
          ctx.translate(640, 360);
          ctx.scale(world.koZoom, world.koZoom);
          ctx.translate(-koWinner.x, -(koWinner.y - 100));
        }
      }
      drawStage(ctx, t);
      // A special's lunge leaves fading afterimages behind the fighter.
      for (const f of [world.a, world.b]) {
        if (f.attack && f.attack.kind === 'special') {
          for (let i = 1; i <= 3; i += 1) {
            ctx.globalAlpha = 0.34 - i * 0.08;
            ctx.fillStyle = f.def.color;
            roundRect(ctx, f.x - f.facing * i * 30 - f.def.width / 2, f.y - f.def.height, f.def.width, f.def.height, 12);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
      }
      // A dash leaves its own fading afterimages.
      for (const f of [world.a, world.b]) {
        for (const g of f.ghosts) {
          ctx.globalAlpha = Math.max(0, (g.life / g.maxLife) * 0.25);
          ctx.fillStyle = f.def.color;
          roundRect(ctx, g.x - f.def.width / 2, g.y - f.def.height, f.def.width, f.def.height, 12);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      drawFighter(ctx, world.a, t);
      drawFighter(ctx, world.b, t);
      // Shockwave rings from special hits, expanding along the ground.
      for (const w of world.shockwaves) {
        ctx.globalAlpha = Math.max(0, w.life / w.maxLife);
        ctx.strokeStyle = w.color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(w.x, FIELD.groundY, w.r, w.r * 0.22, 0, 0, TAU);
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(w.x, FIELD.groundY, w.r * 0.7, w.r * 0.16, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Sparks.
      for (const s of world.sparks) {
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // Floating damage numbers (and combo counts, which are bigger):
      // dark outline first, so they read on any background, even a torso.
      for (const f of world.floaters) {
        ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
        ctx.font = `900 ${f.size || 22}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(12, 8, 20, 0.9)';
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;
      // Name labels over each fighter's head while fighting.
      if (screen === SCREEN_PLAY && world.phase !== PHASE_TITLE) {
        for (const f of [world.a, world.b]) {
          if (f.state === 'ko') continue;
          ctx.font = `800 13px ${FONT}`;
          ctx.textAlign = 'center';
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(12, 8, 20, 0.85)';
          ctx.strokeText(f.def.name, f.x, f.y - f.def.height - 12);
          ctx.fillStyle = f.def.color;
          ctx.fillText(f.def.name, f.x, f.y - f.def.height - 12);
          // A taunt gets a big "!" over the mocker's head.
          if (f.state === 'taunt') {
            ctx.font = `900 30px ${FONT}`;
            ctx.lineWidth = 6;
            ctx.strokeText('!', f.x, f.y - f.def.height - 34);
            ctx.fillStyle = f.def.accent;
            ctx.fillText('!', f.x, f.y - f.def.height - 34);
          }
        }
      }
      ctx.restore(); // end of the KO zoom: the HUD below is never zoomed.
      // The HUD stays off the winner screen, so a frozen timer never shows.
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(ctx, world);
      if (screen !== SCREEN_OVER) drawAnnouncement(ctx, world);
      // A special's banner, big and centre, while it is up.
      if (world.specialBanner && world.specialBanner.t < 1.0) {
        const b = world.specialBanner;
        const age = b.t;
        const scale = age < 0.1 ? 0.6 + (age / 0.1) * 0.4 : 1;
        const alpha = age > 0.7 ? Math.max(0, 1 - (age - 0.7) / 0.3) : 1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(640, 250);
        ctx.scale(scale, scale);
        ctx.font = `900 64px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 10;
        ctx.strokeStyle = 'rgba(12, 8, 20, 0.85)';
        ctx.strokeText(b.text, 0, 0);
        ctx.fillStyle = b.color;
        ctx.fillText(b.text, 0, 0);
        ctx.restore();
      }
      if (screen === SCREEN_TITLE) drawTitle(ctx, world, t);
      if (screen === SCREEN_PAUSED) drawPaused(ctx);
      if (screen === SCREEN_OVER) drawMatchEnd(ctx, world, t);
      ctx.restore();
    },
  };
}
