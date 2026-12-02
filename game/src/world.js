// RINGWARDEN's rules: the ship rides a ring around the core, invaders fly in
// from the dark, and everything that can happen in a step happens here —
// spawning, movement, bullets, collisions, combo, shards and waves. The
// renderer only paints this state; it never decides anything.
import {
  BEST_KEY, BULLET_LIFE, BULLET_RADIUS, BULLET_SPEED, CENTER, COMBO_MAX, COMBO_WINDOW,
  CORE_RADIUS, DANGER_RADIUS, DASH_COOLDOWN, DASH_SPEED_MULT, DASH_TIME, FIELD, FIRE_INTERVAL,
  KINDS, LIVES, ORBIT_RADIUS, RESPAWN_INVULN, SHARD_LIFE, SHARD_MAGNET, SHARD_PICKUP,
  SHIP_RADIUS, SHIP_TURN, STEP, wavePlan,
} from './config.js';

export const EVENT_SHOOT = 1;
export const EVENT_KILL = 2;
export const EVENT_SHARD = 4;
export const EVENT_HIT = 8;
export const EVENT_OVER = 16;
export const EVENT_WAVE_CLEAR = 32;
export const EVENT_WAVE_START = 64;
export const EVENT_DASH = 128;
export const EVENT_BREACH = 256;

const TAU = Math.PI * 2;
const WAVE_SUBS = ['DEFEND THE CORE', 'THEY COME FASTER', 'HOLD THE RING', 'NO MERCY OUT THERE', 'THE DARK IS HUNGRY'];

function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function shipPos(state) {
  return {
    x: CENTER.x + Math.cos(state.ship.angle) * ORBIT_RADIUS,
    y: CENTER.y + Math.sin(state.ship.angle) * ORBIT_RADIUS,
  };
}

export function createWorld(rng) {
  const state = {
    time: 0, score: 0, lives: LIVES, wave: 1, coins: 0,
    combo: 1, comboTimer: 0, bestCombo: 1, kills: 0,
    ship: { angle: -Math.PI / 2, aim: -Math.PI / 2, fireTimer: 0, dashTimer: 0, dashCooldown: 0, invuln: 0, moveDir: 0 },
    bullets: [], enemies: [], shards: [], particles: [], popups: [],
    spawnQueue: [], spawnTimer: 0, spawnInterval: 1, speedScale: 1,
    phase: 'intro', phaseTimer: 0, banner: null,
    shake: 0, flash: 0, over: false, overReason: '',
    stars: [],
  };

  function makeStars() {
    state.stars = [];
    for (let i = 0; i < 150; i += 1) {
      state.stars.push({
        x: rng.range(0, FIELD.width), y: rng.range(0, FIELD.height),
        r: rng.range(0.6, 2.1), phase: rng.range(0, TAU), speed: rng.range(0.4, 1.6),
      });
    }
  }

  function banner(text, sub, seconds) {
    state.banner = { text, sub: sub ?? '', timer: seconds, max: seconds };
  }

  function popup(x, y, text, color) {
    state.popups.push({ x, y, text, color, life: 1.1, max: 1.1 });
    if (state.popups.length > 24) state.popups.shift();
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = rng.range(0, TAU);
      const v = rng.range(speed * 0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: rng.range(0.35, 0.8), max: 0.8, size: rng.range(2, 4.5), color,
      });
    }
    if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
  }

  function dropShards(x, y, count) {
    for (let i = 0; i < count; i += 1) {
      const a = rng.range(0, TAU);
      state.shards.push({
        x, y, vx: Math.cos(a) * rng.range(30, 90), vy: Math.sin(a) * rng.range(30, 90),
        life: SHARD_LIFE, spin: rng.range(0, TAU),
      });
    }
  }

  function awardKill(enemy, danger) {
    const mult = state.combo * (danger ? 2 : 1);
    const gained = KINDS[enemy.kind].score * mult;
    state.score += gained;
    state.kills += 1;
    state.combo = Math.min(COMBO_MAX, state.combo + 1);
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.comboTimer = COMBO_WINDOW;
    const label = danger ? `+${gained} DANGER x${mult}` : `+${gained}`;
    popup(enemy.x, enemy.y - 10, label, danger ? '#ffb020' : '#e8f6ff');
    return gained;
  }

  function killEnemy(index, cause) {
    const enemy = state.enemies[index];
    if (!enemy) return 0;
    state.enemies.splice(index, 1);
    const def = KINDS[enemy.kind];
    burst(enemy.x, enemy.y, def.color, enemy.kind === 'titan' ? 26 : 14, enemy.kind === 'titan' ? 260 : 190);
    burst(enemy.x, enemy.y, '#ffffff', 5, 120);
    const danger = dist(enemy.x, enemy.y, CENTER.x, CENTER.y) < DANGER_RADIUS;
    let gained = 0;
    if (cause === 'shot' || cause === 'dash') gained = awardKill(enemy, danger);
    if (enemy.kind === 'splitter') {
      for (let i = 0; i < 2; i += 1) {
        const a = angleTo(CENTER.x, CENTER.y, enemy.x, enemy.y) + (i === 0 ? 0.7 : -0.7);
        state.enemies.push(makeEnemy('ember', enemy.x, enemy.y, Math.cos(a) * 130, Math.sin(a) * 130));
      }
    }
    if (enemy.kind === 'titan') dropShards(enemy.x, enemy.y, 6);
    else if (cause === 'shot' || cause === 'dash') dropShards(enemy.x, enemy.y, enemy.kind === 'splitter' ? 2 : 1);
    return gained;
  }

  function makeEnemy(kind, x, y, vx, vy) {
    const def = KINDS[kind];
    return {
      kind, x, y, vx: vx ?? 0, vy: vy ?? 0,
      hp: def.hp, radius: def.radius, wobble: rng.range(0, TAU),
      speed: def.speed * state.speedScale, attract: false,
    };
  }

  function spawnEnemy(kind, attract) {
    const a = rng.range(0, TAU);
    const r = 560;
    const enemy = makeEnemy(kind, CENTER.x + Math.cos(a) * r, CENTER.y + Math.sin(a) * r, 0, 0);
    enemy.attract = attract;
    state.enemies.push(enemy);
  }

  function startWave(n) {
    const plan = wavePlan(n);
    state.wave = n;
    state.spawnQueue = [...plan.queue];
    state.spawnInterval = plan.interval;
    state.speedScale = plan.speedScale;
    state.spawnTimer = 0.7;
    state.phase = 'intro';
    state.phaseTimer = 1.1;
    banner(`WAVE ${n}`, WAVE_SUBS[Math.min(n - 1, WAVE_SUBS.length - 1)], 1.1);
  }

  function loseLife(reason) {
    state.lives -= 1;
    state.combo = 1;
    state.comboTimer = 0;
    state.flash = 1;
    state.shake = 15;
    if (state.lives <= 0) {
      state.over = true;
      state.overReason = reason;
      banner('GAME OVER', '', 99);
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function reset() {
    state.time = 0; state.score = 0; state.lives = LIVES; state.wave = 1; state.coins = 0;
    state.combo = 1; state.comboTimer = 0; state.bestCombo = 1; state.kills = 0;
    state.ship = { angle: -Math.PI / 2, aim: -Math.PI / 2, fireTimer: 0, dashTimer: 0, dashCooldown: 0, invuln: 0, moveDir: 0 };
    state.bullets = []; state.enemies = []; state.shards = []; state.particles = []; state.popups = [];
    state.spawnQueue = []; state.spawnTimer = 0;
    state.phase = 'intro'; state.phaseTimer = 0; state.banner = null;
    state.shake = 0; state.flash = 0; state.over = false; state.overReason = '';
    makeStars();
    startWave(1);
  }

  function stepShip(dt, input, attract) {
    const ship = state.ship;
    if (attract) {
      ship.angle += 0.14 * dt;
      return 0;
    }
    let events = 0;
    ship.moveDir = input.move;
    const dashing = ship.dashTimer > 0;
    const turn = SHIP_TURN * (dashing ? DASH_SPEED_MULT : 1);
    ship.angle = (ship.angle + input.move * turn * dt + TAU) % TAU;
    const pos = shipPos(state);
    ship.aim = angleTo(pos.x, pos.y, input.aim.x, input.aim.y);
    if (ship.dashCooldown > 0) ship.dashCooldown -= dt;
    if (ship.dashTimer > 0) ship.dashTimer -= dt;
    if (ship.invuln > 0) ship.invuln -= dt;
    if (input.dash && ship.dashCooldown <= 0) {
      ship.dashTimer = DASH_TIME;
      ship.dashCooldown = DASH_COOLDOWN;
      ship.invuln = Math.max(ship.invuln, DASH_TIME + 0.12);
      burst(pos.x, pos.y, '#7df9ff', 10, 160);
      events |= EVENT_DASH;
    }
    if (ship.fireTimer > 0) ship.fireTimer -= dt;
    if (input.firing && ship.fireTimer <= 0) {
      const nose = 20;
      state.bullets.push({
        x: pos.x + Math.cos(ship.aim) * nose, y: pos.y + Math.sin(ship.aim) * nose,
        vx: Math.cos(ship.aim) * BULLET_SPEED, vy: Math.sin(ship.aim) * BULLET_SPEED,
        life: BULLET_LIFE,
      });
      ship.fireTimer = FIRE_INTERVAL;
      events |= EVENT_SHOOT;
    }
    return events;
  }

  function stepEnemies(dt, attract) {
    let events = 0;
    const pos = shipPos(state);
    for (let i = state.enemies.length - 1; i >= 0; i -= 1) {
      const e = state.enemies[i];
      const dCore = dist(e.x, e.y, CENTER.x, CENTER.y);
      const toCore = angleTo(e.x, e.y, CENTER.x, CENTER.y);
      let vx = Math.cos(toCore) * e.speed;
      let vy = Math.sin(toCore) * e.speed;
      if (e.kind === 'darter') {
        e.wobble += dt * 5;
        const perp = toCore + Math.PI / 2;
        vx += Math.cos(perp) * Math.sin(e.wobble) * 55;
        vy += Math.sin(perp) * Math.sin(e.wobble) * 55;
      }
      const blend = Math.min(1, 3 * dt);
      e.vx += (vx - e.vx) * blend;
      e.vy += (vy - e.vy) * blend;
      e.x += e.vx * dt;
      e.y += e.vy * dt;

      if (e.attract) {
        if (dCore < CORE_RADIUS + 14) {
          burst(e.x, e.y, KINDS[e.kind].color, 6, 90);
          state.enemies.splice(i, 1);
        }
        continue;
      }
      if (dCore < CORE_RADIUS + e.radius * 0.4) {
        burst(CENTER.x, CENTER.y, '#ff4d4d', 22, 240);
        burst(e.x, e.y, KINDS[e.kind].color, 12, 170);
        state.enemies.splice(i, 1);
        banner('CORE BREACH!', 'an invader hit the core', 1.4);
        events |= EVENT_BREACH | loseLife('breach');
        if (state.over) return events;
        continue;
      }
      const dShip = dist(e.x, e.y, pos.x, pos.y);
      if (dShip < e.radius + SHIP_RADIUS - 2) {
        if (state.ship.dashTimer > 0) {
          killEnemy(i, 'dash');
          events |= EVENT_KILL;
        } else if (state.ship.invuln <= 0) {
          burst(pos.x, pos.y, '#ff4d4d', 20, 230);
          state.enemies.splice(i, 1);
          banner('SHIP DOWN!', 'rammed by an invader', 1.4);
          state.ship.invuln = RESPAWN_INVULN;
          events |= loseLife('rammed');
          if (state.over) return events;
        }
      }
    }
    return events;
  }

  function stepBullets(dt) {
    let events = 0;
    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > FIELD.width + 20 || b.y < -20 || b.y > FIELD.height + 20) {
        state.bullets.splice(i, 1);
        continue;
      }
      for (let j = state.enemies.length - 1; j >= 0; j -= 1) {
        const e = state.enemies[j];
        if (e.attract) continue;
        if (dist(b.x, b.y, e.x, e.y) < e.radius + BULLET_RADIUS) {
          state.bullets.splice(i, 1);
          e.hp -= 1;
          burst(b.x, b.y, '#9be8ff', 4, 90);
          if (e.hp <= 0) {
            killEnemy(j, 'shot');
            events |= EVENT_KILL;
          }
          break;
        }
      }
    }
    return events;
  }

  function stepShards(dt) {
    let events = 0;
    const pos = shipPos(state);
    for (let i = state.shards.length - 1; i >= 0; i -= 1) {
      const s = state.shards[i];
      s.life -= dt;
      s.spin += dt * 6;
      const d = dist(s.x, s.y, pos.x, pos.y);
      if (d < SHARD_MAGNET) {
        const a = angleTo(s.x, s.y, pos.x, pos.y);
        s.vx += Math.cos(a) * 900 * dt;
        s.vy += Math.sin(a) * 900 * dt;
      }
      s.vx *= Math.max(0, 1 - 1.6 * dt);
      s.vy *= Math.max(0, 1 - 1.6 * dt);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life <= 0) {
        state.shards.splice(i, 1);
        continue;
      }
      if (d < SHARD_PICKUP) {
        state.shards.splice(i, 1);
        const gained = 10 * state.combo;
        state.score += gained;
        state.coins += 1;
        popup(s.x, s.y - 8, `+${gained}`, '#ffd166');
        events |= EVENT_SHARD;
      }
    }
    return events;
  }

  function stepParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.max(0, 1 - 2.2 * dt);
      p.vy *= Math.max(0, 1 - 2.2 * dt);
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i -= 1) {
      const p = state.popups[i];
      p.life -= dt;
      p.y -= 34 * dt;
      if (p.life <= 0) state.popups.splice(i, 1);
    }
  }

  function step(dt, input, attract) {
    if (state.over) {
      state.time += dt;
      stepParticles(dt);
      if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.2);
      if (state.banner) state.banner.timer -= dt;
      return 0;
    }
    state.time += dt;
    let events = 0;
    if (state.combo > 1) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 1;
        state.comboTimer = 0;
      }
    }
    if (state.banner) {
      state.banner.timer -= dt;
      if (state.banner.timer <= 0) state.banner = null;
    }
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.6);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);

    events |= stepShip(dt, input, attract);

    if (attract) {
      state.spawnTimer -= dt;
      if (state.enemies.length < 6 && state.spawnTimer <= 0) {
        spawnEnemy('ember', true);
        state.spawnTimer = 2.2;
      }
    } else if (state.phase === 'intro') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'spawning';
        events |= EVENT_WAVE_START;
      }
    } else if (state.phase === 'spawning') {
      state.spawnTimer -= dt;
      if (state.spawnQueue.length > 0 && state.spawnTimer <= 0) {
        spawnEnemy(state.spawnQueue.shift(), false);
        state.spawnTimer = state.spawnInterval;
      }
      if (state.spawnQueue.length === 0 && state.enemies.length === 0) {
        const bonus = 100 * state.wave;
        state.score += bonus;
        banner(`WAVE ${state.wave} CLEAR`, `bonus +${bonus}`, 2.2);
        popup(CENTER.x, CENTER.y - 90, `+${bonus}`, '#7dffb0');
        state.phase = 'clear';
        state.phaseTimer = 2.2;
        events |= EVENT_WAVE_CLEAR;
      }
    } else if (state.phase === 'clear') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) startWave(state.wave + 1);
    }

    events |= stepEnemies(dt, attract);
    if (state.over) return events | EVENT_OVER;
    events |= stepBullets(dt);
    events |= stepShards(dt);
    stepParticles(dt);

    // Thrust sparks while the ship is steering.
    if (!attract && state.ship.moveDir !== 0 && rng.next() < 0.35) {
      const pos = shipPos(state);
      const back = state.ship.angle + Math.PI;
      state.particles.push({
        x: pos.x + Math.cos(back) * 16, y: pos.y + Math.sin(back) * 16,
        vx: Math.cos(back) * 70 + rng.range(-20, 20), vy: Math.sin(back) * 70 + rng.range(-20, 20),
        life: 0.3, max: 0.3, size: 2.5, color: '#7df9ff',
      });
    }
    return events;
  }

  reset();
  return { state, reset, step, startWave, spawnEnemy, killEnemy, banner };
}

export function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

export { STEP };
