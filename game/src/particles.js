// Particles: one pooled array of debris, rings and floaters. Everything the
// game bursts, trails or floats is a particle, updated in place with no
// allocation during play.

export function createParticles(cap = 420) {
  const list = [];

  function push(p) {
    if (list.length < cap) list.push(p);
    else list[Math.floor(Math.random() * cap)] = p; // recycle the oldest slot when full
  }

  return {
    list,
    burst(x, y, colour, { count = 10, speed = 220, life = 0.5, size = 3, drag = 3 } = {}) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const v = speed * (0.35 + Math.random() * 0.65);
        push({
          kind: 'dot',
          x, y,
          vx: Math.cos(angle) * v,
          vy: Math.sin(angle) * v,
          life, maxLife: life,
          size: size * (0.6 + Math.random() * 0.8),
          colour,
          drag,
        });
      }
    },
    ring(x, y, colour, { radius = 40, life = 0.35, width = 3 } = {}) {
      push({ kind: 'ring', x, y, radius, life, maxLife: life, colour, width });
    },
    ghost(x, y, radius) {
      push({ kind: 'ghost', x, y, radius, life: 0.3, maxLife: 0.3, colour: '#6ef2ff' });
    },
    floater(x, y, text, colour) {
      push({ kind: 'text', x, y, vy: -46, life: 0.9, maxLife: 0.9, text, colour });
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.life -= dt;
        if (p.life <= 0) { list.splice(i, 1); continue; }
        if (p.kind === 'dot') {
          const f = Math.max(0, 1 - p.drag * dt);
          p.vx *= f;
          p.vy *= f;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        } else if (p.kind === 'text') {
          p.y += p.vy * dt;
        }
      }
    },
    clear() { list.length = 0; },
  };
}
