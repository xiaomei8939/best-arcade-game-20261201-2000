// RINGWARDEN — tuning and layout constants. One place for every number the
// rules use, so a balance change never means hunting through the world code.
export const FIELD = { width: 1280, height: 720 };
export const CENTER = { x: 640, y: 360 };
export const CORE_RADIUS = 46;
export const ORBIT_RADIUS = 172;
export const DANGER_RADIUS = 265;
export const SHIP_RADIUS = 13;
export const STEP = 1 / 60;

export const BEST_KEY = 'ringwarden.best';
export const MUTE_KEY = 'ringwarden.muted';

export const LIVES = 3;
export const FIRE_INTERVAL = 1 / 7.5;
export const BULLET_SPEED = 780;
export const BULLET_LIFE = 0.85;
export const BULLET_RADIUS = 4;
export const SHIP_TURN = 2.9;
export const DASH_TIME = 0.22;
export const DASH_COOLDOWN = 1.6;
export const DASH_SPEED_MULT = 3.4;
export const RESPAWN_INVULN = 2.5;
export const COMBO_WINDOW = 4;
export const COMBO_MAX = 8;
export const SHARD_LIFE = 8;
export const SHARD_MAGNET = 115;
export const SHARD_PICKUP = 28;

/** Enemy kinds: speed, size, health, score and colour, each a readable shape. */
export const KINDS = {
  ember: { speed: 62, radius: 14, hp: 1, score: 50, color: '#ff9f43', glow: '#ff6b1a' },
  darter: { speed: 108, radius: 12, hp: 1, score: 75, color: '#ff5da2', glow: '#ff2e88' },
  splitter: { speed: 48, radius: 20, hp: 2, score: 100, color: '#3ddc84', glow: '#12b76a' },
  titan: { speed: 34, radius: 34, hp: 6, score: 300, color: '#ff4d4d', glow: '#d92d20' },
};

/** Wave N spawns this many enemies, this fast, with this mix. */
export function wavePlan(n) {
  const total = 7 + 3 * n;
  const interval = Math.max(0.38, 1.15 - 0.07 * n);
  const speedScale = 1 + 0.05 * (n - 1);
  const queue = [];
  for (let i = 0; i < total; i += 1) {
    let kind = 'ember';
    const roll = (i * 37 + n * 11) % 100;
    if (n >= 5 && i === total - 1) kind = 'titan';
    else if (n >= 3 && roll < 20) kind = 'splitter';
    else if (n >= 2 && roll < 48) kind = 'darter';
    queue.push(kind);
  }
  if (n >= 5) {
    const extra = Math.floor((n - 5) / 3);
    for (let i = 0; i < extra; i += 1) queue.push('titan');
  }
  return { total: queue.length, interval, speedScale, queue };
}
