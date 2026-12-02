// The screenshot scenes behind ?shot=start|play|surge|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (ride the ring toward the nearest invader, aim with a
// little lead, fire whenever there is a target, dash when one gets too close),
// so the frame is what a short game really looks like and the same seed always
// gives the same frame. The end scene's pilot never fires and never moves, so
// the invaders breach the core three times, as a hurried player is caught out.
import { CENTER, DANGER_RADIUS, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const SURGE_SECONDS = 3.5;
const END_LIMIT_SECONDS = 600;
const TAU = Math.PI * 2;

function angleDiff(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** The nearest live invader to the ship, or null when the field is clear. */
function nearestEnemy(state) {
  const ship = { x: CENTER.x + Math.cos(state.ship.angle) * 172, y: CENTER.y + Math.sin(state.ship.angle) * 172 };
  let best = null;
  let bestD = Infinity;
  for (const e of state.enemies) {
    if (e.attract) continue;
    const d = Math.hypot(e.x - ship.x, e.y - ship.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best === null ? null : { enemy: best, dist: bestD };
}

/**
 * The autopilot: ride the ring toward the nearest invader, aim with a little
 * lead, fire whenever there is a target, dash when one gets too close. With
 * `loose`, the aim wobbles and it only fires at close range, the way a human
 * plays — the play scene keeps more invaders alive on screen that way.
 */
function autopilot(state, loose) {
  const found = nearestEnemy(state);
  if (!found) return { move: 0, aim: { x: CENTER.x, y: CENTER.y - 200 }, firing: false, dash: false };
  const { enemy, dist } = found;
  const wantAngle = Math.atan2(enemy.y - CENTER.y, enemy.x - CENTER.x);
  const diff = angleDiff(wantAngle, state.ship.angle);
  const move = diff > 0.06 ? 1 : diff < -0.06 ? -1 : 0;
  const lead = 0.18;
  let aimX = enemy.x + enemy.vx * lead;
  let aimY = enemy.y + enemy.vy * lead;
  let firing = true;
  if (loose) {
    // Wobble the aim point sideways so some shots miss, and hold fire until
    // the target is close enough to be worth it.
    const ship = { x: CENTER.x + Math.cos(state.ship.angle) * 172, y: CENTER.y + Math.sin(state.ship.angle) * 172 };
    const aimAngle = Math.atan2(aimY - ship.y, aimX - ship.x);
    const perp = aimAngle + Math.PI / 2;
    const wob = Math.sin(state.time * 1.9) * 46;
    aimX += Math.cos(perp) * wob;
    aimY += Math.sin(perp) * wob;
    firing = dist < 560;
  }
  return {
    move,
    aim: { x: aimX, y: aimY },
    firing,
    dash: dist < 75 && state.ship.dashCooldown <= 0,
  };
}

function idleInput() {
  return { move: 0, aim: { x: CENTER.x, y: CENTER.y - 200 }, firing: false, dash: false };
}

/** Drop an invader at a chosen spot on the field (used to stage the surge). */
function placeAt(world, kind, angle, radius) {
  world.spawnEnemy(kind, false);
  const e = world.state.enemies[world.state.enemies.length - 1];
  e.x = CENTER.x + Math.cos(angle) * radius;
  e.y = CENTER.y + Math.sin(angle) * radius;
  e.vx = 0;
  e.vy = 0;
  return e;
}

/**
 * Set `world` to the named scene (start, play, surge or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'surge' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, idleInput(), true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'surge') {
    const s = world.state;
    s.wave = 4;
    s.score = 2450;
    s.coins = 18;
    s.combo = 6;
    s.comboTimer = 4;
    s.bestCombo = 6;
    s.phase = 'spawning';
    s.spawnQueue = [];
    s.banner = null;
    const kinds = ['ember', 'ember', 'darter', 'ember', 'splitter', 'darter', 'ember', 'titan', 'ember', 'splitter', 'darter', 'ember', 'ember', 'darter', 'ember', 'splitter', 'darter', 'ember'];
    kinds.forEach((kind, i) => {
      const angle = (i / kinds.length) * TAU + 0.35;
      const radius = kind === 'titan' ? 420 : 200 + ((i * 53) % 3) * 90;
      placeAt(world, kind, angle, radius);
    });
    // A few shards already drifting in from earlier kills.
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * TAU + 0.8;
      s.shards.push({
        x: CENTER.x + Math.cos(a) * 210, y: CENTER.y + Math.sin(a) * 210,
        vx: 40, vy: -30, life: 7, spin: a,
      });
    }
    for (let i = 0; i < SURGE_SECONDS / STEP; i += 1) world.step(STEP, autopilot(world.state), false);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    // Play a little first so the game over shows a real final score, then
    // stand still and let the invaders breach the core three times.
    for (let i = 0; i < 14 / STEP; i += 1) world.step(STEP, autopilot(world.state), false);
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      if (world.step(STEP, idleInput(), false) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) world.step(STEP, autopilot(world.state, true), false);
  return { screen: SCREEN_PLAY, best: 0 };
}
