// The reach's backdrop, all procedural and seeded: three tiled layers of stars and dust at their
// own parallax depths, and drifting nebula blobs in the deep indigo. Each layer tiles a
// 1280x720 cell, so the sky never runs out and no image file is ever loaded.

import { PALETTE, VIEW } from './config.js';
import { range } from './random.js';

const TILE = { width: VIEW.width, height: VIEW.height };

function layerOf(random, count, parallax, sizeLow, sizeHigh, colours) {
  const stars = [];
  for (let index = 0; index < count; index += 1) {
    stars.push({
      x: random() * TILE.width,
      y: random() * TILE.height,
      size: range(random, sizeLow, sizeHigh),
      colour: colours[Math.floor(random() * colours.length) % colours.length],
      alpha: range(random, 0.25, 0.95),
      twinkle: range(random, 0.4, 2.2),
      phase: random() * Math.PI * 2,
    });
  }
  return { stars, parallax };
}

function nebulaOf(random, count) {
  const blobs = [];
  const hues = ['#1d5b73', '#3b2a6b', '#5e3a20', '#5e2230', '#184a52'];
  for (let index = 0; index < count; index += 1) {
    blobs.push({
      x: random() * TILE.width,
      y: random() * TILE.height,
      radius: range(random, 180, 420),
      colour: hues[Math.floor(random() * hues.length) % hues.length],
      alpha: range(random, 0.12, 0.3),
      drift: range(random, 0.5, 2.2),
    });
  }
  return blobs;
}

export function createStarfield(random) {
  const nebula = nebulaOf(random, 7);
  const far = layerOf(random, 260, 0.12, 0.6, 1.1, [PALETTE.starDim, '#8fa6e0', '#4c5a8f']);
  const mid = layerOf(random, 170, 0.34, 0.8, 1.6, [PALETTE.star, '#b6c6ff', '#ffe6c0']);
  const near = layerOf(random, 60, 0.62, 1.2, 2.2, ['#dfe9ff', '#9fe8ff', '#ffd9a8']);
  const dust = layerOf(random, 120, 0.22, 1.4, 3.4, [PALETTE.dust, '#232a52', '#2e2350']);

  /** One tiled layer, offset by the camera at its depth; a slow twinkle in the near stars. */
  function drawLayer(ctx, layer, cam, time, twinkle) {
    const offsetX = ((cam.x * layer.parallax) % TILE.width + TILE.width) % TILE.width;
    const offsetY = ((cam.y * layer.parallax) % TILE.height + TILE.height) % TILE.height;
    for (let index = 0; index < layer.stars.length; index += 1) {
      const star = layer.stars[index];
      let x = star.x - offsetX;
      let y = star.y - offsetY;
      if (x < -4) x += TILE.width;
      if (y < -4) y += TILE.height;
      if (x > TILE.width + 4 || y > TILE.height + 4) continue;
      const pulse = twinkle ? 0.72 + 0.28 * Math.sin(time * star.twinkle + star.phase) : 1;
      ctx.globalAlpha = Math.min(1, star.alpha * pulse);
      ctx.fillStyle = star.colour;
      ctx.beginPath();
      ctx.arc(x, y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** The nebula haze, coloured and soft, drifting a little against the camera. */
  function drawNebula(ctx, cam, time) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let index = 0; index < nebula.length; index += 1) {
      const blob = nebula[index];
      const drift = Math.sin(time * 0.05 + index) * 26;
      const x = ((blob.x - cam.x * 0.2 + drift) % TILE.width + TILE.width) % TILE.width;
      const y = ((blob.y - cam.y * 0.2 + Math.cos(time * 0.04 + index) * 18) % TILE.height + TILE.height) % TILE.height;
      for (let wx = x - TILE.width; wx < VIEW.width + TILE.width; wx += TILE.width) {
        for (let wy = y - TILE.height; wy < VIEW.height + TILE.height; wy += TILE.height) {
          if (wx + blob.radius < 0 || wx - blob.radius > VIEW.width) continue;
          if (wy + blob.radius < 0 || wy - blob.radius > VIEW.height) continue;
          const glow = ctx.createRadialGradient(wx, wy, 0, wx, wy, blob.radius);
          glow.addColorStop(0, blob.colour);
          glow.addColorStop(0.55, blob.colour);
          glow.addColorStop(1, 'rgba(7,10,24,0)');
          ctx.globalAlpha = blob.alpha;
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(wx, wy, blob.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  return {
    /** The whole sky for one frame: haze, far dust, far and mid stars, then the near motes. */
    draw(ctx, cam, time) {
      ctx.fillStyle = PALETTE.space;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      drawNebula(ctx, cam, time);
      drawLayer(ctx, dust, cam, time, false);
      drawLayer(ctx, far, cam, time, false);
      drawLayer(ctx, mid, cam, time, true);
      drawLayer(ctx, near, cam, time, true);
    },
  };
}
