// The screens laid over the chart: the title card with the reach's own hero planet, the relay's
// dock where lumen buys fuel and hull, the run's profit screen, and the pause card. Each is drawn
// with the same flat palette and procedural shapes as the game, and no image file.

import { CONTROLS, ECONOMY, FONT, PALETTE, STORM, VIEW } from './config.js';
import { createRandom } from './random.js';
import { bar, panel, text } from './render.js';

const TAU = Math.PI * 2;

function heading(ctx, value, x, y, size, colour, spacing) {
  text(ctx, value, x, y, size, colour, 'left', spacing ?? 3, 700);
}

/** A ringed world grown from a seed: the title card's hero, and the end card's quiet backdrop. */
function drawHeroPlanet(ctx, x, y, radius, time) {
  const random = createRandom(0x9a71e);
  ctx.save();
  ctx.translate(x, y);

  const halo = ctx.createRadialGradient(0, 0, radius * 0.6, 0, 0, radius * 2.6);
  halo.addColorStop(0, 'rgba(122,178,255,0.22)');
  halo.addColorStop(1, 'rgba(122,178,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 2.6, 0, TAU);
  ctx.fill();

  // Rings behind the world.
  ctx.save();
  ctx.rotate(-0.38);
  ctx.strokeStyle = 'rgba(170,205,255,0.55)';
  ctx.lineWidth = radius * 0.055;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 2.0, radius * 0.55, 0, Math.PI, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(170,205,255,0.28)';
  ctx.lineWidth = radius * 0.11;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.62, radius * 0.42, 0, Math.PI, TAU);
  ctx.stroke();
  ctx.restore();

  const body = ctx.createRadialGradient(-radius * 0.4, -radius * 0.45, radius * 0.12, 0, 0, radius * 1.08);
  body.addColorStop(0, '#dce9ff');
  body.addColorStop(0.42, '#7aa2e8');
  body.addColorStop(0.78, '#2b3f75');
  body.addColorStop(1, '#101a36');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.fill();

  // Storm bands drift across the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.clip();
  for (let index = 0; index < 5; index += 1) {
    const yy = -radius * 0.6 + index * radius * 0.3 + Math.sin(time * 0.12 + index) * radius * 0.02;
    ctx.fillStyle = index % 2 === 0 ? 'rgba(16,26,58,0.22)' : 'rgba(220,233,255,0.10)';
    ctx.beginPath();
    ctx.ellipse(0, yy, radius * 1.1, radius * 0.085, 0, 0, TAU);
    ctx.fill();
  }
  const shade = ctx.createRadialGradient(-radius * 0.45, -radius * 0.5, radius * 0.1, 0, 0, radius * 1.15);
  shade.addColorStop(0, 'rgba(255,255,255,0.2)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = shade;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();

  // Rings in front, and their shadow on the disc.
  ctx.save();
  ctx.rotate(-0.38);
  ctx.strokeStyle = 'rgba(190,220,255,0.8)';
  ctx.lineWidth = radius * 0.05;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 2.0, radius * 0.55, 0, 0, Math.PI);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(190,220,255,0.4)';
  ctx.lineWidth = radius * 0.09;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.66, radius * 0.44, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();

  // A moon, and a scatter of dust around the giant.
  const moonAngle = time * 0.06 + 2.1;
  ctx.fillStyle = '#c9d6ef';
  ctx.beginPath();
  ctx.arc(Math.cos(moonAngle) * radius * 2.35, Math.sin(moonAngle) * radius * 0.9, radius * 0.09, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawHeroShip(ctx, x, y, angle, time, scale) {
  const s = scale ?? 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = PALETTE.hud;
  ctx.lineWidth = 1.4;
  for (let index = 1; index <= 5; index += 1) {
    ctx.beginPath();
    ctx.arc(-18 * index * s - Math.sin(time * 2 + index) * 3, Math.sin(time * 2 + index) * 6, (7 - index) * 0.9 * s, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.shadowColor = PALETTE.hud;
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#12293c';
  ctx.strokeStyle = '#d9f6ff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(22 * s, 0);
  ctx.lineTo(-9 * s, 8 * s);
  ctx.lineTo(-4 * s, 0);
  ctx.lineTo(-9 * s, -8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawTitle(ctx, state, time, showControls) {
  // The card's own sky, darker than the chart's, with the storm's glow at the right edge.
  const glow = ctx.createRadialGradient(VIEW.width * 0.86, VIEW.height * 0.35, 80, VIEW.width * 0.86, VIEW.height * 0.35, 620);
  glow.addColorStop(0, 'rgba(255,95,109,0.10)');
  glow.addColorStop(1, 'rgba(255,95,109,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  drawHeroPlanet(ctx, 1004, 320, 150, time);
  drawHeroShip(ctx, 742, 486, -0.34 + Math.sin(time * 0.5) * 0.03, time, 1.5);

  text(ctx, 'A SURVEY RUN IN THE KESTREL REACH', 88, 108, 12, PALETTE.hud, 'left', 4);
  ctx.save();
  ctx.shadowColor = 'rgba(99,226,255,0.55)';
  ctx.shadowBlur = 26;
  heading(ctx, 'DEEP FIELD', 84, 186, 92, PALETTE.text, 5);
  ctx.restore();
  const ruleGradient = ctx.createLinearGradient(88, 0, 760, 0);
  ruleGradient.addColorStop(0, 'rgba(99,226,255,0.8)');
  ruleGradient.addColorStop(1, 'rgba(99,226,255,0)');
  ctx.fillStyle = ruleGradient;
  ctx.fillRect(88, 236, 620, 2);

  text(ctx, 'The Reach is closing. Fourteen sites, one relay,', 88, 272, 18, PALETTE.text, 'left', 0.4);
  text(ctx, 'and a drift storm eating the map behind you.', 88, 298, 18, PALETTE.text, 'left', 0.4);

  // The ship's own readout, before the run starts: fuel and hull as bars already.
  text(ctx, 'FUEL', 88, 348, 11, PALETTE.hud, 'left', 2);
  bar(ctx, 140, 343, 170, 10, state.fuel / ECONOMY.fuelMax, PALETTE.amber, 'rgba(255,179,71,0.16)');
  text(ctx, `${state.fuel}`, 322, 348, 13, PALETTE.text, 'right', 0);
  text(ctx, 'HULL', 88, 378, 11, PALETTE.hud, 'left', 2);
  bar(ctx, 140, 373, 170, 10, state.hull / ECONOMY.hullMax, PALETTE.hull, 'rgba(142,240,193,0.16)');
  text(ctx, `${state.hull}`, 322, 378, 13, PALETTE.text, 'right', 0);

  // The controls card: every key, in two columns, under a heading that says what they fly.
  if (showControls !== false) {
    panel(ctx, 88, 412, 560, 178);
    text(ctx, 'FLIGHT', 106, 434, 10, PALETTE.hud, 'left', 2.4);
    text(ctx, 'THE REACH', 378, 434, 10, PALETTE.hud, 'left', 2.4);
    const left = CONTROLS.slice(0, 4);
    const right = CONTROLS.slice(4);
    for (let index = 0; index < left.length; index += 1) {
      text(ctx, left[index][0], 106, 460 + index * 30, 13, PALETTE.amber, 'left', 0.6);
      text(ctx, left[index][1], 106, 476 + index * 30, 11, PALETTE.muted, 'left', 0.4);
    }
    for (let index = 0; index < right.length; index += 1) {
      text(ctx, right[index][0], 378, 460 + index * 30, 13, PALETTE.amber, 'left', 0.6);
      text(ctx, right[index][1], 378, 476 + index * 30, 11, PALETTE.muted, 'left', 0.4);
    }
  } else {
    text(ctx, '[H] CONTROLS', 88, 452, 12, PALETTE.hud, 'left', 2);
  }

  const pulse = 0.55 + 0.45 * Math.sin(time * 2.6);
  ctx.save();
  ctx.shadowColor = PALETTE.amber;
  ctx.shadowBlur = 18 * pulse;
  text(ctx, '[ENTER]  BEGIN THE SURVEY', 88, 640, 24, `rgba(255,179,71,${0.72 + pulse * 0.28})`, 'left', 2, 700);
  ctx.restore();
  text(ctx, '[H] controls  ·  sound on the first key  ·  P pause', 88, 676, 12, PALETTE.muted, 'left', 0.8);
  text(ctx, 'DEEP FIELD · a make.fun bounty entry · MIT', VIEW.width - 40, VIEW.height - 22, 10, 'rgba(125,136,171,0.55)', 'right', 1.4);
}

export function drawRelay(ctx, state, time) {
  const width = 720;
  const height = 452;
  const x = (VIEW.width - width) / 2;
  const y = 128;
  panel(ctx, x, y, width, height, 8);
  ctx.fillStyle = 'rgba(99,226,255,0.9)';
  ctx.fillRect(x, y, 4, height);

  text(ctx, 'KESTREL RELAY · DOCK 3', x + 28, y + 32, 12, PALETTE.hud, 'left', 3);
  text(ctx, `DAY ${state.day}`, x + width - 28, y + 32, 12, PALETTE.muted, 'right', 2);
  heading(ctx, 'DOCKED', x + 28, y + 78, 40, PALETTE.text, 6);
  text(ctx, `${state.lumen} lumen banked`, x + 28, y + 112, 17, PALETTE.amber, 'left', 1);

  text(ctx, 'FUEL', x + 28, y + 156, 11, PALETTE.hud, 'left', 2);
  bar(ctx, x + 84, y + 151, 260, 11, state.fuel / ECONOMY.fuelMax, PALETTE.amber, 'rgba(255,179,71,0.16)');
  text(ctx, `${Math.ceil(state.fuel)} / ${ECONOMY.fuelMax}`, x + 412, y + 156, 13, PALETTE.text, 'left', 0);
  text(ctx, 'HULL', x + 28, y + 186, 11, PALETTE.hud, 'left', 2);
  bar(ctx, x + 84, y + 181, 260, 11, state.hull / ECONOMY.hullMax, PALETTE.hull, 'rgba(142,240,193,0.16)');
  text(ctx, `${Math.ceil(state.hull)} / ${ECONOMY.hullMax}`, x + 412, y + 186, 13, PALETTE.text, 'left', 0);

  const canFuel = state.lumen >= ECONOMY.fuelPrice && state.fuel < ECONOMY.fuelMax;
  const canHull = state.lumen >= ECONOMY.hullPrice && state.hull < ECONOMY.hullMax;
  const rows = [
    {
      key: '[1]',
      label: 'FUEL PACK',
      detail: `+${ECONOMY.fuelPack} fuel`,
      price: `${ECONOMY.fuelPrice} lumen`,
      can: canFuel,
    },
    {
      key: '[2]',
      label: 'HULL PATCH',
      detail: `+${ECONOMY.hullPack} hull`,
      price: `${ECONOMY.hullPrice} lumen`,
      can: canHull,
    },
  ];
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const rowY = y + 218 + index * 64;
    ctx.fillStyle = row.can ? 'rgba(99,226,255,0.06)' : 'rgba(255,255,255,0.02)';
    ctx.fillRect(x + 24, rowY, width - 48, 52);
    ctx.strokeStyle = row.can ? 'rgba(99,226,255,0.28)' : 'rgba(255,255,255,0.06)';
    ctx.strokeRect(x + 24, rowY, width - 48, 52);
    text(ctx, row.key, x + 40, rowY + 26, 16, row.can ? PALETTE.amber : PALETTE.muted, 'left', 0, 700);
    text(ctx, row.label, x + 86, rowY + 18, 14, row.can ? PALETTE.text : PALETTE.muted, 'left', 1.6);
    text(ctx, row.detail, x + 86, rowY + 36, 11, PALETTE.muted, 'left', 0.4);
    text(ctx, row.price, x + width - 44, rowY + 26, 14, row.can ? PALETTE.amber : PALETTE.hazardDim, 'right', 0.6);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(x + 28, y + height - 86, width - 56, 1);
  text(ctx, `spent ${state.spent}  ·  net ${state.lumen}  ·  ${state.surveyed} of ${state.total} sites surveyed`, x + 28, y + height - 62, 12, PALETTE.muted, 'left', 0.4);
  text(ctx, '[ESC] or [D] undock — the reach is still out there', x + 28, y + height - 34, 14, PALETTE.hud, 'left', 0.8);
  const untilRing = (1 - state.dayClock / STORM.daySeconds).toFixed(1);
  text(ctx, `storm closes in ${untilRing} day`, x + width - 28, y + height - 34, 11, PALETTE.hazard, 'right', 0.6);
}

export function drawEnd(ctx, state, time) {
  const width = 760;
  const height = 470;
  const x = (VIEW.width - width) / 2;
  const y = 116;
  panel(ctx, x, y, width, height, 8);
  const accent = state.win ? PALETTE.amber : PALETTE.hazard;
  ctx.fillStyle = state.win ? 'rgba(255,179,71,0.9)' : 'rgba(255,95,109,0.9)';
  ctx.fillRect(x, y, 4, height);

  const titles = {
    mapped: ['REACH MAPPED', 'every site surveyed, the relay still standing, the storm held at the door.'],
    storm: ['THE STORM TOOK THE REACH', 'the front closed over the relay before the map was done.'],
    hull: ['THE SKIFF CAME APART', 'the hull gave out with sites still unnamed on the chart.'],
    salvage: ['SALVAGE', 'out of fuel, the skiff drifts and the reach keeps its secrets.'],
  };
  const title = titles[state.endReason] ?? titles.salvage;
  text(ctx, state.win ? 'SURVEY COMPLETE' : 'RUN CLOSED', x + 30, y + 36, 11, state.win ? PALETTE.amber : PALETTE.hazard, 'left', 3);
  heading(ctx, title[0], x + 28, y + 84, 34, accent, 2);
  text(ctx, title[1], x + 30, y + 118, 14, PALETTE.muted, 'left', 0.3);

  const stats = [
    ['LUMEN BANKED', `${state.lumen}`, PALETTE.amber],
    ['SITES SURVEYED', `${state.surveyed} / ${state.total}`, PALETTE.text],
    ['DAYS ELAPSED', `${state.day}`, PALETTE.text],
    ['DISTANCE MAPPED', `${(state.distance / 10).toFixed(1)} km`, PALETTE.text],
  ];
  for (let index = 0; index < stats.length; index += 1) {
    const cellX = x + 28 + index * 176;
    const cellY = y + 152;
    ctx.fillStyle = 'rgba(99,226,255,0.05)';
    ctx.fillRect(cellX, cellY, 164, 92);
    ctx.strokeStyle = 'rgba(99,226,255,0.18)';
    ctx.strokeRect(cellX, cellY, 164, 92);
    text(ctx, stats[index][0], cellX + 14, cellY + 22, 9, PALETTE.hud, 'left', 1.6);
    text(ctx, stats[index][1], cellX + 14, cellY + 60, index === 0 ? 30 : 24, stats[index][2], 'left', 0.6, 600);
  }

  text(ctx, 'LAST OF THE LOG', x + 30, y + 282, 10, PALETTE.hud, 'left', 2.2);
  const lines = state.log.slice(-3);
  for (let index = 0; index < lines.length; index += 1) {
    const entry = lines[index];
    const prefix = `Day ${entry.day} — `;
    ctx.font = `13px ${FONT}`;
    const prefixWidth = ctx.measureText(prefix).width;
    text(ctx, prefix, x + 30, y + 312 + index * 24, 13, 'rgba(125,136,171,0.8)', 'left', 0);
    const colour = entry.tone === 'good' ? PALETTE.amber : entry.tone === 'hazard' ? PALETTE.hazard : PALETTE.text;
    text(ctx, entry.text, x + 30 + prefixWidth, y + 312 + index * 24, 13, colour, 'left', 0);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(x + 28, y + height - 76, width - 56, 1);
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.4);
  text(ctx, '[R]  CHART A NEW REACH', x + 30, y + height - 40, 19, `rgba(255,179,71,${pulse})`, 'left', 1.6, 700);
  text(ctx, state.win ? 'the field is yours' : 'the reach remembers', x + width - 30, y + height - 40, 11, PALETTE.muted, 'right', 1.2);
}

export function drawPause(ctx, state, time) {
  const width = 460;
  const height = 300;
  const x = (VIEW.width - width) / 2;
  const y = (VIEW.height - height) / 2;
  panel(ctx, x, y, width, height, 8);
  heading(ctx, 'PAUSED', x + 26, y + 54, 34, PALETTE.text, 6);
  text(ctx, 'the storm waits, but not long.', x + 28, y + 84, 13, PALETTE.muted, 'left', 0.4);
  const rows = [
    ['W A S D', 'thrust'], ['SPACE', 'boost'], ['SHIFT', 'brake'], ['MOUSE', 'aim'],
    ['E / CLICK', 'survey'], ['Q', 'beacon'], ['D', 'dock'], ['M', 'mute'],
  ];
  for (let index = 0; index < rows.length; index += 1) {
    const rowX = x + 28 + (index % 2) * 220;
    const rowY = y + 122 + Math.floor(index / 2) * 28;
    text(ctx, rows[index][0], rowX, rowY, 12, PALETTE.amber, 'left', 0.6);
    text(ctx, rows[index][1], rowX + 104, rowY, 12, PALETTE.muted, 'left', 0.3);
  }
  text(ctx, '[P] resume', x + width / 2, y + height - 30, 15, PALETTE.hud, 'center', 1.4);
}
