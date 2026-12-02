// Rendering: draws the whole frame at the fixed 1280x720 field, letterboxed
// into the window. The canvas is pre-scaled so drawing code never thinks
// about the real screen.

import { FIELD, PALETTE, PLAYER, SPARK } from './config.js';

const enemyColour = {
  drifter: PALETTE.drifter,
  weaver: PALETTE.weaver,
  brute: PALETTE.brute,
  splitter: PALETTE.splitter,
};

export function setupCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(innerWidth * dpr);
    canvas.height = Math.floor(innerHeight * dpr);
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale,
      (canvas.width - FIELD.width * scale) / 2,
      (canvas.height - FIELD.height * scale) / 2);
  }
  resize();
  window.addEventListener('resize', resize);
  return { ctx, scale: () => Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height) };
}

export function drawFrame(ctx, world, view) {
  const shake = view.shake;
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() * 2 - 1) * shake, (Math.random() * 2 - 1) * shake);

  drawBackdrop(ctx, world.time);
  drawSparks(ctx, world.sparks);
  drawParticles(ctx, world.particles.list);
  drawEnemies(ctx, world.enemies);
  drawBolts(ctx, world.bolts);
  drawPlayer(ctx, world.player, world.time);
  drawChain(ctx, world.chain);

  if (world.banner && world.bannerTimer > 0) drawBanner(ctx, world.banner, world.bannerTimer);
  ctx.restore();

  drawHud(ctx, world);
  if (view.screen === 'title') drawTitle(ctx, world.highScore);
  if (view.screen === 'over') drawGameOver(ctx, world);
  if (view.paused) drawPaused(ctx);
}

function drawBackdrop(ctx, time) {
  ctx.fillStyle = PALETTE.void;
  ctx.fillRect(-40, -40, FIELD.width + 80, FIELD.height + 80);
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  const drift = (time * 14) % 80;
  ctx.beginPath();
  for (let x = -drift; x < FIELD.width + 80; x += 80) {
    ctx.moveTo(x, -40);
    ctx.lineTo(x, FIELD.height + 40);
  }
  for (let y = -drift; y < FIELD.height + 80; y += 80) {
    ctx.moveTo(-40, y);
    ctx.lineTo(FIELD.width + 40, y);
  }
  ctx.stroke();
  // magnet pull ring around the core's reach
  ctx.strokeStyle = 'rgba(110,242,255,0.05)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(FIELD.width / 2, FIELD.height / 2, FIELD.width * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.rim;
  ctx.strokeRect(0.5, 0.5, FIELD.width - 1, FIELD.height - 1);
}

function drawPlayer(ctx, player, time) {
  if (player.invuln > 0 && Math.floor(time * 18) % 2 === 0 && player.dashTimer <= 0) return;
  // reach ring of the magnet
  ctx.strokeStyle = 'rgba(255,222,89,0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(player.x, player.y, SPARK.pullRadius, 0, Math.PI * 2);
  ctx.stroke();

  // barrel toward the aim
  ctx.strokeStyle = PALETTE.bolt;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + Math.cos(player.aim) * 26, player.y + Math.sin(player.aim) * 26);
  ctx.stroke();

  const glow = player.dashTimer > 0 || player.dashCooldown > PLAYER.dashCooldown - 0.25;
  ctx.fillStyle = glow ? PALETTE.coreHot : PALETTE.core;
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
  ctx.fill();
  // spinning core ring
  ctx.strokeStyle = PALETTE.void;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius * 0.55, time * 4, time * 4 + Math.PI * 1.2);
  ctx.stroke();
}

function drawEnemies(ctx, enemies) {
  for (const e of enemies) {
    const colour = e.flash > 0 ? '#ffffff' : enemyColour[e.kind];
    ctx.fillStyle = colour;
    if (e.kind === 'brute') {
      // heavy hex
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = e.x + Math.cos(a) * e.radius;
        const py = e.y + Math.sin(a) * e.radius;
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = PALETTE.void;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius * 0.5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.kind === 'weaver') {
      ctx.beginPath();
      ctx.moveTo(e.x, e.y - e.radius);
      ctx.lineTo(e.x + e.radius, e.y + e.radius * 0.8);
      ctx.lineTo(e.x - e.radius, e.y + e.radius * 0.8);
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'splitter') {
      ctx.beginPath();
      // two-lobe blob
      ctx.arc(e.x - e.radius * 0.35, e.y, e.radius * 0.8, 0, Math.PI * 2);
      ctx.arc(e.x + e.radius * 0.35, e.y, e.radius * 0.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.void;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    // lives pips for the tough ones
    if (e.hits > 1) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < e.hits; i++) ctx.fillRect(e.x - 12 + i * 8, e.y - e.radius - 10, 5, 5);
    }
  }
}

function drawBolts(ctx, bolts) {
  ctx.strokeStyle = PALETTE.bolt;
  ctx.lineWidth = BOLT_WIDTH;
  for (const b of bolts) {
    const len = 12;
    const norm = Math.hypot(b.vx, b.vy) || 1;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - (b.vx / norm) * len, b.y - (b.vy / norm) * len);
    ctx.stroke();
  }
}
const BOLT_WIDTH = 4;

function drawSparks(ctx, sparks) {
  for (const s of sparks) {
    const fade = s.life < 1.5 ? Math.max(0.15, s.life / 1.5) : 1;
    const pulse = 1 + Math.sin((s.life % 0.6) * Math.PI * 2) * 0.12;
    ctx.globalAlpha = fade;
    ctx.fillStyle = PALETTE.spark;
    ctx.beginPath();
    // four-point star
    const r = SPARK.radius * pulse;
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i;
      const rr = i % 2 === 0 ? r : r * 0.42;
      const px = s.x + Math.cos(a) * rr;
      const py = s.y + Math.sin(a) * rr;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawParticles(ctx, list) {
  for (const p of list) {
    const t = p.life / p.maxLife;
    if (p.kind === 'dot') {
      ctx.globalAlpha = t;
      ctx.fillStyle = p.colour;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    } else if (p.kind === 'ring') {
      ctx.globalAlpha = t;
      ctx.strokeStyle = p.colour;
      ctx.lineWidth = p.width * t;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * (1.6 - t), 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'ghost') {
      ctx.globalAlpha = t * 0.4;
      ctx.strokeStyle = p.colour;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'text') {
      ctx.globalAlpha = t;
      ctx.fillStyle = p.colour;
      ctx.font = '700 20px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }
}

/** The charge-chain tether: a line from the core to the newest spark value floating above it. */
function drawChain(ctx, chain) {
  if (chain.links <= 0) return;
  const heat = Math.min(1, chain.links / SPARK.chainMax);
  ctx.strokeStyle = `rgba(255, ${Math.floor(230 - heat * 130)}, ${Math.floor(109 - heat * 60)}, 0.8)`;
  ctx.font = '800 24px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = heat > 0.7 ? '#ff9c5b' : PALETTE.spark;
  ctx.fillText(`x${chain.multiplier.toFixed(1)}`, chain.x, chain.y - 34);
}

function drawHud(ctx, world) {
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '800 34px ui-monospace, monospace';
  ctx.fillText(String(world.score).padStart(6, '0'), 24, 46);

  ctx.font = '700 16px ui-monospace, monospace';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.fillText(`WAVE ${world.wave}`, 26, 70);
  if (world.waveIncoming > 0) {
    ctx.fillStyle = PALETTE.hud;
    ctx.fillText(`next in ${Math.ceil(world.waveIncoming)}`, 120, 70);
  }
  ctx.textAlign = 'right';
  ctx.fillText(`HI ${String(world.highScore).padStart(6, '0')}`, FIELD.width - 24, 46);

  // lives as small cores, bottom-left corner
  for (let i = 0; i < world.player.lives; i++) {
    const x = 34 + i * 30;
    const y = FIELD.height - 30;
    ctx.fillStyle = PALETTE.core;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.void;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // dash pip
  const cd = world.player.dashCooldown / PLAYER.dashCooldown;
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '700 14px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(cd > 0 ? `dash ${cd.toFixed(1)}` : 'dash ready', FIELD.width - 116, FIELD.height - 24);
}

function drawBanner(ctx, text, timer) {
  const a = Math.min(1, timer);
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '800 52px ui-monospace, monospace';
  ctx.fillText(text, FIELD.width / 2, FIELD.height / 2 - 120);
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, highScore) {
  ctx.fillStyle = 'rgba(11,14,23,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.core;
  ctx.font = '900 96px ui-monospace, monospace';
  ctx.fillText('MAGNETA', FIELD.width / 2, 250);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '700 22px ui-monospace, monospace';
  ctx.fillText('the magnet-core survival arcade', FIELD.width / 2, 300);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 18px ui-monospace, monospace';
  const lines = [
    'WASD / arrows / drag — move      mouse or touch — aim & shoot',
    'SHIFT / E or second finger — dash through danger',
    'shoot rustbots, hoover the sparks they drop,',
    'and chain pickups fast to grow the score multiplier',
    '',
    'press any key, click or touch to start',
  ];
  lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 380 + i * 34));
  ctx.fillStyle = PALETTE.spark;
  ctx.fillText(`high score ${String(highScore).padStart(6, '0')}`, FIELD.width / 2, 640);
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(11,14,23,0.8)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = '900 84px ui-monospace, monospace';
  ctx.fillText('CORE LOST', FIELD.width / 2, 270);
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '800 30px ui-monospace, monospace';
  ctx.fillText(`final score  ${String(world.score).padStart(6, '0')}`, FIELD.width / 2, 340);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '700 20px ui-monospace, monospace';
  ctx.fillText(`wave ${world.wave} · best ${String(world.highScore).padStart(6, '0')}`, FIELD.width / 2, 385);
  if (world.newHigh) {
    ctx.fillStyle = PALETTE.spark;
    ctx.fillText('NEW HIGH SCORE', FIELD.width / 2, 430);
  }
  ctx.fillStyle = PALETTE.hud;
  ctx.fillText('press any key to re-magnetise', FIELD.width / 2, 500);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(11,14,23,0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hud;
  ctx.font = '800 44px ui-monospace, monospace';
  ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
}
