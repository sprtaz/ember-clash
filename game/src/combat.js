// EMBER CLASH — the fighting itself: reach, hits, blocks, pushback, sparks.
// A swing only hurts during its active frames, and only if the foe is
// inside its reach and roughly on the same height.

import { BLOCK_CHIP, FIELD, HITSTOP_HEAVY, HITSTOP_LIGHT, HITSTOP_SPECIAL, SHAKE_HEAVY, SHAKE_SPECIAL } from './config.js';
import { playBlock, playHeavyHit, playLightHit, playSpecialHit } from './audio.js';

/** A hit spark: a burst of embers at the point of contact. */
export function spawnSparks(list, x, y, power, color, sizeScale = 1) {
  for (let i = 0; i < power; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * 320;
    list.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 80,
      life: 0.25 + Math.random() * 0.3,
      maxLife: 0.55,
      size: (3 + Math.random() * 5) * sizeScale,
      color: i % 3 === 0 ? '#fff6e8' : color,
    });
  }
}

/** A floating damage number that drifts up and fades. */
export function spawnDamageNumber(list, x, y, text, color, size = 22) {
  list.push({ x, y, text, color, life: 0.8, maxLife: 0.8, size });
}

/** A shockwave ring from a special hit, expanding along the ground. */
export function spawnShockwave(list, x, color) {
  list.push({ x, r: 12, maxR: 280, life: 0.5, maxLife: 0.5, color });
}

/** The hurtbox: the fighter's body, a little narrower than its sprite. */
function hurtbox(f) {
  const w = f.def.width * 0.8;
  return { left: f.x - w / 2, right: f.x + w / 2, top: f.y - f.def.height, bottom: f.y };
}

/** The striking box of an active swing, reaching out from the fist. */
function attackBox(f) {
  const a = f.attack;
  const reach = a.def.range;
  const top = f.y - f.def.height * 0.78;
  const bottom = f.y - f.def.height * 0.25;
  if (f.facing === 1) return { left: f.x, right: f.x + reach, top, bottom };
  return { left: f.x - reach, right: f.x, top, bottom };
}

function overlaps(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

/**
 * Check both fighters' active swings against each other. Returns a report
 * of what landed, so the world can freeze, shake and play the right sound.
 */
export function resolveCombat(world) {
  const { a, b } = world;
  const hits = [];
  for (const [attacker, defender, index] of [[a, b, 0], [b, a, 1]]) {
    const atk = attacker.attack;
    if (!atk || atk.hasHit) continue;
    if (atk.t < atk.def.startup || atk.t > atk.def.startup + atk.def.active) continue;
    if (!overlaps(attackBox(attacker), hurtbox(defender))) continue;
    atk.hasHit = true;
    const blocked = defender.state === 'block' && defender.facing === -attacker.facing;
    const damage = blocked ? BLOCK_CHIP : atk.def.damage;
    defender.hp = Math.max(0, defender.hp - damage);
    const contactX = defender.x - defender.facing * defender.def.width * 0.3;
    const contactY = defender.y - defender.def.height * 0.62;
    if (blocked) {
      // A block breaks the attacker's combo.
      world.combo.count = 0;
      world.combo.attacker = null;
      world.combo.timer = 0;
      defender.blockStun = 0.22;
      defender.vx = attacker.facing * atk.def.push * 0.4;
      defender.x += defender.vx * 0.05;
      spawnSparks(world.sparks, contactX, contactY, 6, '#9fd8ff');
      spawnDamageNumber(world.floaters, contactX, contactY - 30, 'BLOCK', '#9fd8ff');
      playBlock();
      hits.push({ kind: 'block', attacker, defender });
    } else {
      // Combo: consecutive unblocked hits by the same fighter within 1.2 s.
      if (world.combo.attacker === index && world.combo.timer > 0) world.combo.count += 1;
      else world.combo.count = 1;
      world.combo.attacker = index;
      world.combo.timer = 1.2;
      defender.hitStun = atk.kind === 'light' ? 0.22 : atk.kind === 'heavy' ? 0.34 : 0.42;
      defender.state = 'hit';
      defender.stateT = 0;
      defender.attack = null;
      defender.flash = 5;
      defender.vx = attacker.facing * atk.def.push;
      defender.x += defender.vx * 0.06;
      spawnSparks(world.sparks, contactX, contactY, atk.kind === 'light' ? 10 : atk.kind === 'heavy' ? 18 : 34, '#ffe066', atk.kind === 'special' ? 1.6 : atk.kind === 'heavy' ? 1.2 : 1);
      spawnDamageNumber(world.floaters, contactX, contactY - 34, `-${damage}`, atk.kind === 'special' ? '#ff9a3c' : '#fff6e8');
      if (world.combo.count >= 2) {
        spawnDamageNumber(world.floaters, contactX, contactY - 78, `${world.combo.count} HITS!`, attacker.def.accent, 30);
      }
      if (atk.kind === 'light') {
        world.hitstop = Math.max(world.hitstop, HITSTOP_LIGHT);
        playLightHit();
      } else if (atk.kind === 'heavy') {
        world.hitstop = Math.max(world.hitstop, HITSTOP_HEAVY);
        world.shake = Math.max(world.shake, SHAKE_HEAVY);
        playHeavyHit();
      } else {
        world.hitstop = Math.max(world.hitstop, HITSTOP_SPECIAL);
        world.shake = Math.max(world.shake, SHAKE_SPECIAL);
        playSpecialHit();
        // A special is a moment: a banner, a shockwave ring, embers on the ground.
        world.specialBanner = {
          text: attacker.def.id === 'bram' ? 'ANVIL SMASH!' : 'GALE DASH!',
          color: attacker.def.color,
          t: 0,
        };
        spawnShockwave(world.shockwaves, contactX, attacker.def.color);
        spawnSparks(world.sparks, contactX, FIELD.groundY - 8, 14, attacker.def.accent, 1.4);
      }
      hits.push({ kind: atk.kind, attacker, defender, damage });
    }
  }
  return hits;
}

/** Keep the fighters from walking through each other. */
export function separateFighters(a, b) {
  const minGap = (a.def.width + b.def.width) / 2 - 6;
  const gap = b.x - a.x;
  if (Math.abs(gap) >= minGap) return;
  const push = (minGap - Math.abs(gap)) / 2;
  const dir = gap >= 0 ? 1 : -1;
  a.x -= dir * push;
  b.x += dir * push;
  const halfA = a.def.width / 2;
  const halfB = b.def.width / 2;
  a.x = Math.max(halfA + 8, Math.min(FIELD.width - halfA - 8, a.x));
  b.x = Math.max(halfB + 8, Math.min(FIELD.width - halfB - 8, b.x));
}
