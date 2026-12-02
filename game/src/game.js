// Magneta — game state machine and fixed-step simulation. One MagnetWorld is
// created per run; `update` advances it and `view` tells the renderer what to
// draw. Screens: title → play → over, plus a pause toggle (P) and a
// deterministic ?shot=start|play|end&seed=N mode for screenshot judging.

import { FIELD, STEP, PLAYER, SPARK, PALETTE } from './config.js';
import { makeRng } from './rng.js';
import { createParticles } from './particles.js';
import {
  createPlayer, movePlayer, spawnEnemy, moveEnemy, childOf,
  fireBolt, moveBolts, dropSpark, moveSparks,
} from './entities.js';
import { planWave } from './waves.js';

export function createWorld(seed, audio, { highScore = 0 } = {}) {
  const rng = makeRng(seed);
  const player = createPlayer();
  return {
    seed,
    rng,
    audio,
    screen: 'title',          // title | play | over
    paused: false,
    time: 0,
    player,
    enemies: [],
    bolts: [],
    sparks: [],
    particles: createParticles(),
    wave: 0,
    waveQueue: [],
    waveGap: 0,
    waveGap0: 0.8,
    waveIncoming: 0,
    banner: null,
    bannerTimer: 0,
    score: 0,
    highScore,
    newHigh: false,
    chain: { links: 0, multiplier: 1, timer: 0, x: player.x, y: player.y },
    shake: 0,
    overTime: 0,
    shot: null,
  };
}

export function startRun(world) {
  world.screen = 'play';
  world.time = 0;
  world.enemies.length = 0;
  world.bolts.length = 0;
  world.sparks.length = 0;
  world.particles.clear();
  world.wave = 0;
  world.waveIncoming = 1.2;
  world.score = 0;
  world.newHigh = false;
  world.overTime = 0;
  world.chain = { links: 0, multiplier: 1, timer: 0, x: world.player.x, y: world.player.y };
  Object.assign(world.player, createPlayer());
  world.audio.start();
}

/** Deterministic stills for the dossier's screenshots; never used in play. */
export function setShot(world, shot) {
  world.shot = shot;
  if (shot === 'start') {
    world.screen = 'title';
    return;
  }
  world.screen = shot === 'end' ? 'over' : 'play';
  world.time = 8.4;
  world.wave = shot === 'end' ? 6 : 3;
  world.score = shot === 'end' ? 18420 : 8360;
  world.highScore = Math.max(world.highScore, world.score);
  world.newHigh = shot === 'end';
  world.banner = null;
  world.bannerTimer = 0;
  world.chain = { links: shot === 'end' ? 0 : 4, multiplier: shot === 'end' ? 1 : 3, timer: 1.6, x: 640, y: 430 };
  world.waveQueue.length = 0;
  world.waveIncoming = 0;
  const kinds = ['drifter', 'weaver', 'drifter', 'brute', 'splitter', 'weaver', 'drifter', 'weaver'];
  const spots = [[240, 190], [970, 220], [420, 320], [830, 390], [610, 170], [1120, 480], [300, 540], [900, 600]];
  world.enemies = kinds.map((kind, i) => {
    const e = spawnEnemy(world.rng, world.wave, kind);
    e.x = spots[i][0];
    e.y = spots[i][1];
    if (e.kind === 'brute') e.hits = 3;
    return e;
  });
  world.player.x = 640;
  world.player.y = 430;
  world.player.aim = -0.6;
  world.player.lives = 3;
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6;
    world.sparks.push({ x: 640 + Math.cos(a) * (70 + i * 8), y: 430 + Math.sin(a) * (60 + i * 6), vx: 0, vy: 0, life: 5 + i, value: SPARK.baseValue });
  }
  world.bolts = [
    { x: 710, y: 380, vx: 500, vy: -400, life: 1 },
    { x: 760, y: 350, vx: 500, vy: -400, life: 1 },
  ];
  for (let i = 0; i < 3; i++) {
    world.particles.burst(780 + i * 24, 330 - i * 18, '#ff8a3d', { count: 7, speed: 90, life: 0.8, size: 3 });
  }
  world.particles.burst(880, 480, '#6ef2ff', { count: 12, speed: 140, life: 0.7, size: 3 });
}

export function update(world, input, dtRaw) {
  const edges = input.consumeEdges();
  if (world.shot) {                 // frozen still: only the small effects breathe
    world.time += dtRaw * 0.2;
    world.particles.update(dtRaw * 0.2);
    return;
  }
  if (world.screen === 'title' && edges.any) {
    startRun(world);
    return;
  }
  if (world.screen === 'over') {
    world.overTime += dtRaw;
    if (edges.any && world.overTime > 0.4) startRun(world);
    world.particles.update(dtRaw);
    return;
  }
  if ((input.keys.has('p') || input.keys.has('P')) && !world.paused && !edges.any) world.paused = true;
  else if (world.paused && edges.any) world.paused = false;
  if (world.paused) return;

  const steps = Math.min(4, Math.max(1, Math.round(dtRaw / STEP)));
  const dt = Math.min(dtRaw / steps, STEP * 1.5);
  for (let i = 0; i < steps; i++) step(world, input, dt, i === 0 ? edges : { dash: false, any: false });
}

function step(world, input, dt, edges) {
  world.time += dt;
  const player = world.player;

  // aim: mouse when active, otherwise the move direction or last aim
  if (input.pointer.active && !input.pointer.touch) {
    player.aim = Math.atan2(input.pointer.y - player.y, input.pointer.x - player.x);
  }

  const axis = input.moveAxis();
  if (input.pointer.touch && input.pointer.down) {
    // touch steering: drift toward the finger and auto-aim there
    const dx = input.pointer.x - player.x;
    const dy = input.pointer.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 24) {
      axis.x = dx / dist;
      axis.y = dy / dist;
      player.aim = Math.atan2(dy, dx);
    }
  } else if (axis.x || axis.y) {
    player.aim = Math.atan2(axis.y, axis.x);
  }
  const action = movePlayer(player, axis, dt, { focus: input.focusing(), dash: edges.dash });
  if (action === 'dash') {
    world.audio.dash();
    for (let i = 0; i < PLAYER.dashGhosts; i++) {
      world.particles.ghost(player.x - player.dashDirX * i * 14, player.y - player.dashDirY * i * 14, player.radius);
    }
  }

  // fire
  player.fireTimer -= dt;
  if (input.firing() && player.fireTimer <= 0) {
    fireBolt(player, world.bolts);
    player.fireTimer = PLAYER.fireInterval;
    world.audio.shoot();
  }
  moveBolts(world.bolts, dt);

  updateWaves(world, dt);
  for (const e of world.enemies) moveEnemy(e, player, dt);

  resolveBoltHits(world);
  resolveEnemyHits(world);

  const grabbed = moveSparks(world.sparks, player, dt);
  for (const s of grabbed) collectSpark(world, s);

  updateChain(world, dt);
  updateHighScore(world);
  world.particles.update(dt);
  world.shake = Math.max(0, world.shake - dt * 26);
  world.bannerTimer = Math.max(0, world.bannerTimer - dt);
  world.chain.x = player.x;
  world.chain.y = player.y;
  world.waveIncoming = Math.max(0, world.waveIncoming);
}

function updateWaves(world, dt) {
  if (world.waveQueue.length > 0) {
    world.waveGap -= dt;
    if (world.waveGap <= 0) {
      const kind = world.waveQueue.shift();
      world.enemies.push(spawnEnemy(world.rng, world.wave, kind));
      world.waveGap = world.waveGap0;
    }
    return;
  }
  if (world.enemies.length === 0 && world.waveIncoming > 0) {
    world.waveIncoming -= dt;
    if (world.waveIncoming <= 0) beginWave(world, world.wave + 1);
  }
}

function beginWave(world, wave) {
  const plan = planWave(wave, world.rng);
  world.wave = wave;
  world.waveQueue = plan.queue;
  world.waveGap0 = plan.gap;
  world.waveGap = 0.4;
  world.waveIncoming = 0;
  world.banner = `WAVE ${wave}`;
  world.bannerTimer = 1.6;
  world.audio.wave(wave);
}

function killEnemy(world, index) {
  const e = world.enemies[index];
  world.enemies.splice(index, 1);
  const colour = e.kind === 'brute' ? PALETTE.brute : e.kind === 'splitter' ? PALETTE.splitter : PALETTE.drifter;
  world.particles.burst(e.x, e.y, colour, { count: e.kind === 'brute' ? 22 : 12, speed: 250, life: 0.55, size: 4 });
  world.particles.ring(e.x, e.y, '#ffffff', { radius: 26, life: 0.3 });
  dropSpark(world.sparks, e.x, e.y, world.rng);
  if (e.kind === 'brute') {
    dropSpark(world.sparks, e.x + 16, e.y - 12, world.rng);
    dropSpark(world.sparks, e.x - 16, e.y + 12, world.rng);
  }
  if (e.kind === 'splitter') {
    world.enemies.push(childOf(e, world.rng), childOf(e, world.rng));
  }
  world.score += 25 + world.wave * 5;
  world.shake = Math.min(9, world.shake + (e.kind === 'brute' ? 6 : 2.5));
  world.audio.kill();
}

function resolveBoltHits(world) {
  outer:
  for (let b = world.bolts.length - 1; b >= 0; b--) {
    const bolt = world.bolts[b];
    for (let i = world.enemies.length - 1; i >= 0; i--) {
      const e = world.enemies[i];
      const hitR = e.radius + PLAYER.boltRadius;
      const dx = bolt.x - e.x;
      const dy = bolt.y - e.y;
      if (dx * dx + dy * dy > hitR * hitR) continue;
      world.bolts.splice(b, 1);
      e.hits -= 1;
      e.flash = 1;
      world.particles.burst(bolt.x, bolt.y, PALETTE.bolt, { count: 4, speed: 160, life: 0.25, size: 3 });
      if (e.hits <= 0) killEnemy(world, i);
      continue outer;
    }
  }
}

function resolveEnemyHits(world) {
  const player = world.player;
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    const rr = e.radius + player.radius - 3;
    const dx = e.x - player.x;
    const dy = e.y - player.y;
    if (dx * dx + dy * dy > rr * rr) continue;
    if (player.invuln > 0 || player.dashTimer > 0) {
      // dashing through a rustbot shatters it: the risk that pays
      if (player.dashTimer > 0) killEnemy(world, i);
      continue;
    }
    world.enemies.splice(i, 1);
    world.particles.burst(e.x, e.y, PALETTE.danger, { count: 16, speed: 260, life: 0.6, size: 4 });
    player.lives -= 1;
    player.invuln = PLAYER.invulnAfterHit;
    world.shake = 14;
    world.chain.links = 0;
    world.chain.multiplier = 1;
    world.chain.timer = 0;
    world.audio.hurt();
    world.audio.over();
    if (player.lives <= 0) endRun(world);
    return;
  }
}

function collectSpark(world, spark) {
  const chain = world.chain;
  chain.links += 1;
  chain.multiplier = Math.min(1 + chain.links * SPARK.chainStep, 1 + SPARK.chainMax * SPARK.chainStep);
  chain.timer = SPARK.chainWindow;
  const gained = Math.round(spark.value * chain.multiplier);
  world.score += gained;
  world.audio.spark(chain.links);
  world.particles.burst(spark.x, spark.y, PALETTE.spark, { count: 6, speed: 140, life: 0.4, size: 3 });
  if (chain.links > 1) {
    world.particles.floater(world.player.x, world.player.y - 20, `x${chain.multiplier.toFixed(1)}`, PALETTE.spark);
  }
}

function updateChain(world, dt) {
  const chain = world.chain;
  if (chain.timer > 0) {
    chain.timer -= dt;
    if (chain.timer <= 0) {
      chain.links = 0;
      chain.multiplier = 1;
    }
  }
}

function updateHighScore(world) {
  if (world.score > world.highScore) {
    world.highScore = world.score;
    world.newHigh = true;
  }
}

function endRun(world) {
  world.screen = 'over';
  world.overTime = 0;
  world.banner = null;
  world.bannerTimer = 0;
  world.shake = 18;
  try {
    localStorage.setItem('magneta.high', String(world.highScore));
  } catch { /* localStorage is optional in a static game */ }
}
