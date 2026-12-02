// Boot: wire the canvas, input, audio and the world together, read the URL's
// ?shot= still mode, keep the high score across visits, and drive the loop.

import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { setupCanvas, drawFrame } from './render.js';
import { createWorld, update, setShot } from './game.js';
import { DEFAULT_SEED } from './config.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const input = createInput(canvas);
const { ctx } = setupCanvas(canvas);

function readHighScore() {
  try {
    return Number(localStorage.getItem('magneta.high')) || 0;
  } catch {
    return 0;
  }
}

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || DEFAULT_SEED;
const shot = params.get('shot');

const world = createWorld(seed, audio, { highScore: readHighScore() });
if (shot) setShot(world, shot);

const view = {
  get screen() { return world.screen; },
  get shake() { return world.shake; },
  get paused() { return world.paused; },
};

// announce state changes to screen readers without cluttering the screen
let lastAnnounced = '';
function announce(text) {
  if (text !== lastAnnounced) {
    status.textContent = text;
    lastAnnounced = text;
  }
}

let last = performance.now();
function frame(now) {
  const dtRaw = Math.min(0.1, (performance.now() - last) / 1000);
  last = performance.now();
  update(world, input, dtRaw);
  drawFrame(ctx, world, view);
  if (world.screen === 'over' && !lastAnnounced.startsWith('game over')) {
    announce(`game over. final score ${Math.floor(world.score)}`);
  } else if (world.screen === 'play') {
    announce(`wave ${world.wave}, score ${Math.floor(world.score)}, ${world.player.lives} lives left`);
  }
  requestAnimationFrame(frame);
}

// first user gesture unlocks WebAudio, per browser autoplay policy
function unlock() { audio.unlock(); }
window.addEventListener('keydown', unlock, { once: true });
window.addEventListener('pointerdown', unlock, { once: true });

// M mutes on every screen
window.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') audio.toggleMute();
});

requestAnimationFrame(frame);
