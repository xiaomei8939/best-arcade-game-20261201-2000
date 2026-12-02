// RINGWARDEN's paint: one canvas, one draw call a frame. The background is a
// deep-space field with a pulsing core; every sprite is drawn from shapes, so
// the game ships no image files at all. The HUD is always on screen while
// playing: score at the top, lives in the top-left corner, wave and coins in
// the top-right, and a game-over panel with the final score.
import {
  CENTER, CORE_RADIUS, DANGER_RADIUS, FIELD, ORBIT_RADIUS, SHIP_RADIUS,
} from './config.js';
import { KINDS } from './config.js';
import { shipPos } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;
const TITLE_FONT = '"Arial Black", "Helvetica Neue", Arial, sans-serif';
const BODY_FONT = 'Arial, "Helvetica Neue", sans-serif';

function heartPath(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.2, y + s * 0.1, x - s * 0.7, y - s, x, y - s * 0.25);
  ctx.bezierCurveTo(x + s * 0.7, y - s, x + s * 1.2, y + s * 0.1, x, y + s * 0.9);
  ctx.closePath();
}

function star4(ctx, x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = rot + (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.38;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');

  function drawBackground(state, time) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, '#0a0a24');
    g.addColorStop(0.55, '#0d1030');
    g.addColorStop(1, '#05060f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Nebula blobs: three soft radial washes, fixed in place.
    const blobs = [
      [220, 130, 260, 'rgba(124, 58, 237, 0.16)'],
      [1080, 560, 300, 'rgba(13, 148, 136, 0.13)'],
      [1000, 110, 220, 'rgba(219, 39, 119, 0.10)'],
    ];
    for (const [x, y, r, color] of blobs) {
      const bg = ctx.createRadialGradient(x, y, 0, x, y, r);
      bg.addColorStop(0, color);
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    for (const s of state.stars) {
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * s.speed + s.phase));
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#cfe4ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawDangerZone() {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 77, 77, 0.4)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 12]);
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, DANGER_RADIUS, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 120, 120, 0.55)';
    ctx.font = `700 13px ${BODY_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('— DANGER ZONE · KILLS ×2 —', CENTER.x, CENTER.y + DANGER_RADIUS + 24);
    ctx.restore();
  }

  function drawOrbitRing(time) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 249, 255, 0.30)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, ORBIT_RADIUS, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(125, 249, 255, 0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU + time * 0.05;
      const x1 = CENTER.x + Math.cos(a) * (ORBIT_RADIUS - 6);
      const y1 = CENTER.y + Math.sin(a) * (ORBIT_RADIUS - 6);
      const x2 = CENTER.x + Math.cos(a) * (ORBIT_RADIUS + 6);
      const y2 = CENTER.y + Math.sin(a) * (ORBIT_RADIUS + 6);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCore(state, time) {
    const pulse = 1 + 0.05 * Math.sin(time * 2.4);
    const r = CORE_RADIUS * pulse;
    const glow = ctx.createRadialGradient(CENTER.x, CENTER.y, 0, CENTER.x, CENTER.y, r * 2.6);
    glow.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 107, 26, 0.22)');
    glow.addColorStop(1, 'rgba(255, 107, 26, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(CENTER.x - r * 2.6, CENTER.y - r * 2.6, r * 5.2, r * 5.2);

    const body = ctx.createRadialGradient(CENTER.x - r * 0.3, CENTER.y - r * 0.35, r * 0.1, CENTER.x, CENTER.y, r);
    body.addColorStop(0, '#ffe9a8');
    body.addColorStop(0.45, '#ffb020');
    body.addColorStop(1, '#e85d04');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, r, 0, TAU);
    ctx.fill();

    // Swirl arcs turning slowly over the core.
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.75)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const a0 = time * 0.7 + (i * TAU) / 3;
      ctx.beginPath();
      ctx.arc(CENTER.x, CENTER.y, r * (0.45 + i * 0.16), a0, a0 + 1.5);
      ctx.stroke();
    }
    ctx.restore();

    // Cracks when the core is one hit from gone.
    if (state.lives <= 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(60, 10, 0, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(CENTER.x - 8, CENTER.y - r + 4);
      ctx.lineTo(CENTER.x + 2, CENTER.y - 6);
      ctx.lineTo(CENTER.x - 4, CENTER.y + 12);
      ctx.lineTo(CENTER.x + 10, CENTER.y + r - 6);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = 'rgba(255, 233, 168, 0.9)';
    ctx.font = `700 12px ${BODY_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('CORE', CENTER.x, CENTER.y + 4);
    ctx.restore();
  }

  function drawShip(state, time) {
    const pos = shipPos(state);
    const ship = state.ship;
    const blink = ship.invuln > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.35;
    ctx.translate(pos.x, pos.y);

    // Engine flame while steering.
    if (ship.moveDir !== 0) {
      const back = ship.aim + Math.PI;
      const flick = 10 + 5 * Math.sin(time * 31);
      ctx.fillStyle = 'rgba(255, 176, 32, 0.9)';
      ctx.beginPath();
      ctx.moveTo(Math.cos(back) * 12, Math.sin(back) * 12);
      ctx.lineTo(Math.cos(back + 0.35) * (12 + flick), Math.sin(back + 0.35) * (12 + flick));
      ctx.lineTo(Math.cos(back - 0.35) * (12 + flick), Math.sin(back - 0.35) * (12 + flick));
      ctx.closePath();
      ctx.fill();
    }

    // Hull: a sleek dart aimed at the mouse, cyan with a white spine.
    ctx.rotate(ship.aim);
    ctx.shadowColor = '#7df9ff';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#0e7490';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#a5f3fc';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-5, -4);
    ctx.lineTo(-5, 4);
    ctx.closePath();
    ctx.fill();
    // Gun barrel.
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(10, -1.5, 12, 3);
    ctx.restore();

    // Dash cooldown ring under the ship.
    if (ship.dashCooldown > 0) {
      const frac = 1 - ship.dashCooldown / 1.6;
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 249, 255, 0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, SHIP_RADIUS + 9, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEnemy(e, time) {
    const def = KINDS[e.kind];
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.shadowColor = def.glow;
    ctx.shadowBlur = 14;
    ctx.fillStyle = def.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    const r = e.radius;
    if (e.kind === 'ember') {
      ctx.rotate(time * 1.5 + e.wobble);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.8, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'darter') {
      const a = Math.atan2(e.vy, e.vx);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(r + 4, 0);
      ctx.lineTo(-r * 0.7, -r * 0.75);
      ctx.lineTo(-r * 0.3, 0);
      ctx.lineTo(-r * 0.7, r * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'splitter') {
      ctx.rotate(time * 0.8);
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#06281a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.42, 0, TAU);
      ctx.fill();
    } else {
      // Titan: heavy octagon with a turning inner ring and a health arc.
      ctx.rotate(time * 0.4);
      ctx.beginPath();
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * TAU;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.rotate(-time * 1.1);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.55, 0, Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.restore();

    // Health pips for the tough ones.
    if (e.hp > 1) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < e.hp; i += 1) {
        ctx.beginPath();
        ctx.arc(e.x - ((e.hp - 1) * 7) + i * 14, e.y - e.radius - 12, 3, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawShards(state) {
    for (const s of state.shards) {
      const blink = s.life < 2 ? 0.4 + 0.6 * Math.abs(Math.sin(s.life * 9)) : 1;
      ctx.save();
      ctx.globalAlpha = blink;
      ctx.translate(s.x, s.y);
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffd166';
      star4(ctx, 0, 0, 8, s.spin);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawBullets(state) {
    ctx.save();
    ctx.lineCap = 'round';
    for (const b of state.bullets) {
      const tx = b.x - (b.vx / 780) * 30;
      const ty = b.y - (b.vy / 780) * 30;
      ctx.strokeStyle = 'rgba(125, 249, 255, 0.4)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups(state) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `800 18px ${BODY_FONT}`;
    for (const p of state.popups) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / 0.5));
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawHud(state, best, muted) {
    const top = 26;
    // Score, top centre.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(232, 246, 255, 0.75)';
    ctx.font = `700 14px ${BODY_FONT}`;
    ctx.fillText('SCORE', FIELD.width / 2, top);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 46px ${TITLE_FONT}`;
    ctx.fillText(String(state.score), FIELD.width / 2, top + 48);
    if (state.combo > 1) {
      ctx.fillStyle = '#ffd166';
      ctx.font = `800 20px ${BODY_FONT}`;
      ctx.fillText(`COMBO x${state.combo}`, FIELD.width / 2, top + 78);
      const w = 90;
      ctx.fillStyle = 'rgba(255, 209, 102, 0.3)';
      ctx.fillRect(FIELD.width / 2 - w / 2, top + 86, w, 4);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(FIELD.width / 2 - w / 2, top + 86, w * (state.comboTimer / 4), 4);
    }
    ctx.restore();

    // Lives, top-left corner.
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(232, 246, 255, 0.75)';
    ctx.font = `700 14px ${BODY_FONT}`;
    ctx.fillText('LIVES', 24, top);
    for (let i = 0; i < 3; i += 1) {
      const x = 36 + i * 34;
      const y = top + 30;
      if (i < state.lives) {
        ctx.fillStyle = '#ff4d6d';
        ctx.shadowColor = '#ff4d6d';
        ctx.shadowBlur = 10;
        heartPath(ctx, x, y, 11);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 2;
        heartPath(ctx, x, y, 11);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Wave and coins, top-right corner.
    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(232, 246, 255, 0.75)';
    ctx.font = `700 14px ${BODY_FONT}`;
    ctx.fillText('WAVE', FIELD.width - 24, top);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 34px ${TITLE_FONT}`;
    ctx.fillText(String(state.wave), FIELD.width - 24, top + 40);
    ctx.fillStyle = '#ffd166';
    ctx.font = `800 20px ${BODY_FONT}`;
    ctx.fillText(`★ ${state.coins} COINS`, FIELD.width - 24, top + 72);
    ctx.restore();

    // Footer hints.
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(232, 246, 255, 0.5)';
    ctx.font = `700 13px ${BODY_FONT}`;
    ctx.fillText('A / D MOVE · MOUSE AIM · CLICK / SPACE FIRE · SHIFT DASH', 24, FIELD.height - 18);
    ctx.textAlign = 'right';
    ctx.fillText(muted ? 'M · SOUND OFF' : 'M · SOUND ON', FIELD.width - 24, FIELD.height - 18);
    ctx.restore();

    // Best, small, under the score when it exists.
    if (best > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(232, 246, 255, 0.55)';
      ctx.font = `700 13px ${BODY_FONT}`;
      ctx.fillText(`BEST ${best}`, FIELD.width / 2, top + 104);
      ctx.restore();
    }
  }

  function drawBanner(state) {
    const b = state.banner;
    if (!b || b.text === 'GAME OVER') return;
    const alpha = Math.min(1, b.timer / 0.4, (b.max - b.timer) / 0.12 + 0.6);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 58px ${TITLE_FONT}`;
    ctx.shadowColor = '#7df9ff';
    ctx.shadowBlur = 24;
    ctx.fillText(b.text, FIELD.width / 2, 250);
    ctx.shadowBlur = 0;
    if (b.sub) {
      ctx.fillStyle = 'rgba(232, 246, 255, 0.85)';
      ctx.font = `700 20px ${BODY_FONT}`;
      ctx.fillText(b.sub, FIELD.width / 2, 286);
    }
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 8, 24, 0.82)';
    ctx.strokeStyle = 'rgba(125, 249, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawTitle(state, best) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 18, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    const grad = ctx.createLinearGradient(0, 130, 0, 230);
    grad.addColorStop(0, '#a5f3fc');
    grad.addColorStop(0.5, '#7df9ff');
    grad.addColorStop(1, '#2dd4bf');
    ctx.fillStyle = grad;
    ctx.font = `900 96px ${TITLE_FONT}`;
    ctx.shadowColor = '#0891b2';
    ctx.shadowBlur = 32;
    ctx.fillText('RINGWARDEN', FIELD.width / 2, 215);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `700 26px ${BODY_FONT}`;
    ctx.fillText('DEFEND THE LAST CORE', FIELD.width / 2, 258);

    panel(FIELD.width / 2 - 330, 300, 660, 150);
    ctx.fillStyle = '#e8f6ff';
    ctx.font = `700 19px ${BODY_FONT}`;
    ctx.fillText('Invaders fly in from the dark. Ride the ring, blast them', FIELD.width / 2, 340);
    ctx.fillText('before they reach the core — kills close to the core pay double.', FIELD.width / 2, 368);
    ctx.fillStyle = '#9be8ff';
    ctx.font = `700 17px ${BODY_FONT}`;
    ctx.fillText('A / D or ← / →  move along the ring      MOUSE  aim', FIELD.width / 2, 404);
    ctx.fillText('CLICK or SPACE  fire      SHIFT or RIGHT-CLICK  dash', FIELD.width / 2, 428);

    if (best > 0) {
      ctx.fillStyle = '#ffd166';
      ctx.font = `800 22px ${BODY_FONT}`;
      ctx.fillText(`BEST SCORE  ${best}`, FIELD.width / 2, 500);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 30px ${TITLE_FONT}`;
    const blink = 0.65 + 0.35 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillText('CLICK OR PRESS SPACE TO LAUNCH', FIELD.width / 2, 560);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 18, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 64px ${TITLE_FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 350);
    ctx.fillStyle = 'rgba(232, 246, 255, 0.8)';
    ctx.font = `700 20px ${BODY_FONT}`;
    ctx.fillText('Press P or Space to keep flying', FIELD.width / 2, 392);
    ctx.restore();
  }

  function drawOver(state, best, isNewBest) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 6, 18, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 320, 130, 640, 440);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b81';
    ctx.font = `900 62px ${TITLE_FONT}`;
    ctx.shadowColor = '#ff2e4d';
    ctx.shadowBlur = 24;
    ctx.fillText('GAME OVER', FIELD.width / 2, 220);
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(232, 246, 255, 0.85)';
    ctx.font = `700 19px ${BODY_FONT}`;
    ctx.fillText(
      state.overReason === 'breach' ? 'The core was breached. The ring goes dark.' : 'Your ship was destroyed. The ring goes dark.',
      FIELD.width / 2, 256,
    );
    ctx.fillStyle = 'rgba(232, 246, 255, 0.7)';
    ctx.font = `700 15px ${BODY_FONT}`;
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 306);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 72px ${TITLE_FONT}`;
    ctx.fillText(String(state.score), FIELD.width / 2, 384);
    if (isNewBest) {
      ctx.fillStyle = '#ffd166';
      ctx.font = `800 22px ${BODY_FONT}`;
      ctx.fillText('★ NEW BEST! ★', FIELD.width / 2, 420);
    }
    ctx.fillStyle = '#e8f6ff';
    ctx.font = `700 20px ${BODY_FONT}`;
    ctx.fillText(`WAVE ${state.wave}  ·  ${state.coins} COINS  ·  ${state.kills} KILLS  ·  BEST COMBO x${state.bestCombo}`, FIELD.width / 2, 462);
    ctx.fillStyle = 'rgba(232, 246, 255, 0.75)';
    ctx.font = `700 17px ${BODY_FONT}`;
    ctx.fillText(`BEST  ${best}`, FIELD.width / 2, 496);
    const blink = 0.65 + 0.35 * Math.sin(state.time * 4);
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 24px ${TITLE_FONT}`;
    ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', FIELD.width / 2, 540);
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function draw(state, screen, best, muted, isNewBest) {
    const time = state.time;
    ctx.save();
    if (state.shake > 0) {
      ctx.translate(Math.sin(time * 91) * state.shake * 0.5, Math.cos(time * 113) * state.shake * 0.5);
    }
    drawBackground(state, time);
    drawDangerZone();
    drawOrbitRing(time);
    drawCore(state, time);
    drawShards(state);
    for (const e of state.enemies) drawEnemy(e, time);
    drawBullets(state);
    drawShip(state, time);
    drawParticles(state);
    drawPopups(state);
    ctx.restore();

    // Red flash on a lost life.
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255, 45, 77, ${state.flash * 0.28})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best, muted);
    drawBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best, isNewBest);
  }

  return { draw };
}
