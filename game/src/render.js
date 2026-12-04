// The chart screen's drawing, all of it procedural: the parallax sky, the storm's closing ring, the
// relay, each of the fourteen sites (ringed worlds, gas giants, cratered moons, derelict hulks,
// comets, anomalies, ice worlds), the ship and its plume, the survey beam and its hold arc, the
// HUD's fuel, hull, lumen and day, and the survey log. No image file is ever loaded.

import { ECONOMY, FONT, MAP, PALETTE, SHIP, STORM, SURVEY, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createStarfield } from './starfield.js';
import { beamPoint } from './survey.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_RELAY = 'relay';
export const SCREEN_END = 'end';
export const SCREEN_PAUSE = 'pause';

const KIND_COLOUR = {
  ringed: '#7fb2ff',
  banded: '#d9a066',
  cratered: '#9aa3c4',
  hulk: '#8391ab',
  comet: '#9fe8ff',
  anomaly: '#c68bff',
  ice: '#bfe8ff',
};

const HAZARD_WORDS = ['low', 'guarded', 'high', 'severe'];

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function text(ctx, value, x, y, size, colour, align, spacing, weight) {
  ctx.font = `${weight ?? 400} ${size}px ${FONT}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align ?? 'left';
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing ?? 0}px`;
  ctx.fillText(value, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

export function panel(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, width, height, radius ?? 6);
  else ctx.rect(x, y, width, height);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

export function bar(ctx, x, y, width, height, fraction, colour, dimColour) {
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fillRect(x, y, width, height);
  const filled = Math.max(0, Math.min(1, fraction)) * width;
  ctx.fillStyle = dimColour ?? colour;
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, filled, height);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(x, y, filled, 1);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const sky = createStarfield(createRandom(0x5eed1e));
  let dpr = 1;

  function resize() {
    dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(VIEW.width * dpr);
    canvas.height = Math.round(VIEW.height * dpr);
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function cameraOf(state) {
    const halfW = VIEW.width / 2;
    const halfH = VIEW.height / 2;
    return {
      x: clamp(state.ship.x, halfW, MAP.width - halfW),
      y: clamp(state.ship.y, halfH, MAP.height - halfH),
    };
  }

  function toScreen(cam, x, y) {
    return { x: x - cam.x + VIEW.width / 2, y: y - cam.y + VIEW.height / 2 };
  }

  /** The reach's faint survey grid: 200-unit lanes, barely there, to give the map a scale. */
  function drawGrid(ctx, cam) {
    ctx.strokeStyle = 'rgba(99,226,255,0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const left = cam.x - VIEW.width / 2;
    const top = cam.y - VIEW.height / 2;
    for (let x = Math.ceil(left / 200) * 200; x < left + VIEW.width; x += 200) {
      ctx.moveTo(x - left, 0);
      ctx.lineTo(x - left, VIEW.height);
    }
    for (let y = Math.ceil(top / 200) * 200; y < top + VIEW.height; y += 200) {
      ctx.moveTo(0, y - top);
      ctx.lineTo(VIEW.width, y - top);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(99,226,255,0.10)';
    ctx.setLineDash([6, 10]);
    ctx.strokeRect(-left, -top, MAP.width, MAP.height);
    ctx.setLineDash([]);
  }

  /** The storm: a band of closing red outside the radius, its edge jagged and breathing. */
  function drawStorm(ctx, state, cam, time) {
    const storm = state.storm;
    const centre = toScreen(cam, state.relay.x, state.relay.y);
    const radius = Math.max(20, storm.display);
    const outer = radius + STORM.bandWidth * 1.7;

    const haze = ctx.createRadialGradient(centre.x, centre.y, Math.max(0, radius - 60), centre.x, centre.y, outer);
    haze.addColorStop(0, 'rgba(255,95,109,0)');
    haze.addColorStop(0.42, 'rgba(255,95,109,0.055)');
    haze.addColorStop(0.62, 'rgba(168,52,86,0.22)');
    haze.addColorStop(0.82, 'rgba(96,26,54,0.4)');
    haze.addColorStop(1, 'rgba(28,9,26,0.62)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // The front's edge: two jagged rings, one bright, one falling behind it.
    ctx.save();
    ctx.shadowColor = 'rgba(255,95,109,0.75)';
    ctx.shadowBlur = 22;
    for (let pass = 0; pass < 2; pass += 1) {
      const wobble = pass === 0 ? 1 : 0.965;
      const alpha = pass === 0 ? 0.6 : 0.25;
      ctx.beginPath();
      for (let index = 0; index <= 168; index += 1) {
        const angle = (index / 168) * Math.PI * 2;
        const jag = Math.sin(angle * 9 + time * 0.6 + pass) * 9 + Math.sin(angle * 23 - time * 1.35) * 5;
        const r = (radius + jag) * wobble;
        const x = centre.x + Math.cos(angle) * r;
        const y = centre.y + Math.sin(angle) * r;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(255,95,109,${alpha})`;
      ctx.lineWidth = pass === 0 ? 2.4 : 1.2;
      ctx.stroke();
    }
    ctx.restore();

    // Dust caught in the front, drifting inward.
    ctx.fillStyle = 'rgba(255,141,150,0.5)';
    for (let index = 0; index < 90; index += 1) {
      const angle = index * 2.399963 + time * 0.08;
      const drift = ((time * 26 + index * 37) % STORM.bandWidth);
      const r = radius + drift;
      const x = centre.x + Math.cos(angle) * r;
      const y = centre.y + Math.sin(angle) * r;
      if (x < 0 || x > VIEW.width || y < 0 || y > VIEW.height) continue;
      ctx.globalAlpha = 0.16 + 0.34 * (1 - drift / STORM.bandWidth);
      ctx.fillRect(x, y, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;
  }

  /** The relay: a spindle with rings, arms and lights, and the dock zone it answers within. */
  function drawRelay(ctx, state, cam, time) {
    const point = toScreen(cam, state.relay.x, state.relay.y);
    const r = state.relay.radius;

    ctx.save();
    ctx.globalAlpha = state.dockPrompt ? 0.9 : 0.5;
    ctx.strokeStyle = state.dockPrompt ? PALETTE.hud : 'rgba(99,226,255,0.4)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 12]);
    ctx.beginPath();
    ctx.arc(point.x, point.y, ECONOMY.dockRange, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    const glow = ctx.createRadialGradient(point.x, point.y, 4, point.x, point.y, r * 3.2);
    glow.addColorStop(0, 'rgba(120,220,255,0.30)');
    glow.addColorStop(1, 'rgba(120,220,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(point.x, point.y, r * 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.strokeStyle = 'rgba(169,220,255,0.75)';
    ctx.fillStyle = 'rgba(20,40,62,0.9)';
    ctx.lineWidth = 1.4;
    for (let arm = 0; arm < 4; arm += 1) {
      ctx.save();
      ctx.rotate((arm * Math.PI) / 2 + time * 0.05);
      ctx.beginPath();
      ctx.moveTo(r * 0.55, 0);
      ctx.lineTo(r * 1.55, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.rect(r * 1.35, -3, 14, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    // The spindle: a hull with the dock ring around it.
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.82);
    ctx.lineTo(r * 0.34, -r * 0.3);
    ctx.lineTo(r * 0.26, r * 0.5);
    ctx.lineTo(0, r * 0.78);
    ctx.lineTo(-r * 0.26, r * 0.5);
    ctx.lineTo(-r * 0.34, -r * 0.3);
    ctx.closePath();
    ctx.fillStyle = '#10263c';
    ctx.fill();
    ctx.strokeStyle = '#9adcff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.92, r * 0.3, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(169,220,255,0.55)';
    ctx.stroke();

    const blink = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time * 3.1));
    ctx.fillStyle = `rgba(255,179,71,${blink})`;
    ctx.beginPath();
    ctx.arc(0, -r * 0.82, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    text(ctx, 'KESTREL RELAY', point.x, point.y + r + 34, 12, PALETTE.relay, 'center', 3);
    if (state.dockPrompt) {
      text(ctx, '[D] DOCK', point.x, point.y + r + 52, 12, PALETTE.amber, 'center', 2);
    }
  }

  function siteStatus(site) {
    if (site.swallowed) return { label: 'TAKEN BY THE STORM', colour: PALETTE.hazardDim };
    if (site.surveyed) return { label: site.yield ? `SURVEYED · +${site.yield} LUMEN` : 'SURVEYED', colour: PALETTE.amber };
    return { label: 'UNSCANNED', colour: PALETTE.muted };
  }

  function drawSite(ctx, site, cam, time) {
    const point = toScreen(cam, site.x, site.y);
    if (point.x < -140 || point.x > VIEW.width + 140 || point.y < -140 || point.y > VIEW.height + 140) return;
    const r = site.radius;
    const colour = KIND_COLOUR[site.kind.id] ?? PALETTE.text;
    const random = createRandom(site.artSeed);
    const dim = site.swallowed ? 0.25 : site.surveyed ? 0.55 : 1;
    const spin = site.spin * time;

    ctx.save();
    ctx.globalAlpha = dim;

    const glow = ctx.createRadialGradient(point.x, point.y, r * 0.6, point.x, point.y, r * 3);
    glow.addColorStop(0, `${colour}44`);
    glow.addColorStop(1, `${colour}00`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(point.x, point.y, r * 3, 0, Math.PI * 2);
    ctx.fill();

    if (site.kind.id === 'ringed') {
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(-0.45 + spin * 0.2);
      ctx.strokeStyle = `${colour}99`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 2.15, r * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `${colour}55`;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.72, r * 0.46, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      const body = ctx.createRadialGradient(point.x - r * 0.35, point.y - r * 0.4, r * 0.15, point.x, point.y, r);
      body.addColorStop(0, '#dfeaff');
      body.addColorStop(0.55, colour);
      body.addColorStop(1, '#1a2440');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(point.x, point.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(7,10,24,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(point.x, point.y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (site.kind.id === 'banded') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(point.x, point.y, r, 0, Math.PI * 2);
      ctx.clip();
      const base = ctx.createLinearGradient(point.x - r, point.y - r, point.x + r, point.y + r);
      base.addColorStop(0, '#e7c79a');
      base.addColorStop(0.5, colour);
      base.addColorStop(1, '#57351f');
      ctx.fillStyle = base;
      ctx.fillRect(point.x - r, point.y - r, r * 2, r * 2);
      for (let band = -3; band <= 3; band += 1) {
        const yy = point.y + band * r * 0.26 + Math.sin(time * 0.3 + band) * 1.5;
        ctx.fillStyle = band % 2 === 0 ? 'rgba(90,52,26,0.28)' : 'rgba(255,240,214,0.14)';
        ctx.beginPath();
        ctx.ellipse(point.x, yy, r, r * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      const shade = ctx.createRadialGradient(point.x - r * 0.4, point.y - r * 0.45, r * 0.1, point.x, point.y, r * 1.1);
      shade.addColorStop(0, 'rgba(255,255,255,0.25)');
      shade.addColorStop(0.6, 'rgba(0,0,0,0)');
      shade.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = shade;
      ctx.fillRect(point.x - r, point.y - r, r * 2, r * 2);
      ctx.restore();
    } else if (site.kind.id === 'hulk') {
      const points = 9;
      ctx.beginPath();
      for (let index = 0; index < points; index += 1) {
        const angle = (index / points) * Math.PI * 2;
        const radius = r * (0.6 + random() * 0.7);
        const x = point.x + Math.cos(angle + spin * 0.4) * radius;
        const y = point.y + Math.sin(angle + spin * 0.4) * radius * 0.8;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(46,58,80,0.92)';
      ctx.fill();
      ctx.strokeStyle = `${colour}cc`;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(140,160,190,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(point.x - r * 0.55, point.y);
      ctx.lineTo(point.x + r * 0.62, point.y - r * 0.18);
      ctx.moveTo(point.x - r * 0.1, point.y - r * 0.4);
      ctx.lineTo(point.x - r * 0.05, point.y + r * 0.45);
      ctx.stroke();
      const blink = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(time * 2.2 + site.id));
      ctx.fillStyle = `rgba(255,95,109,${blink})`;
      ctx.fillRect(point.x + r * 0.4, point.y - r * 0.3, 2.4, 2.4);
    } else if (site.kind.id === 'comet') {
      const tail = -0.7 + spin * 0.6;
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(tail);
      const tailGradient = ctx.createLinearGradient(0, 0, r * 5, 0);
      tailGradient.addColorStop(0, 'rgba(159,232,255,0.55)');
      tailGradient.addColorStop(1, 'rgba(159,232,255,0)');
      ctx.strokeStyle = tailGradient;
      ctx.lineWidth = r * 0.55;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(r * 0.6, 0);
      ctx.lineTo(r * 5, -r * 0.12);
      ctx.stroke();
      ctx.restore();
      const head = ctx.createRadialGradient(point.x - r * 0.2, point.y - r * 0.2, 1, point.x, point.y, r);
      head.addColorStop(0, '#ffffff');
      head.addColorStop(0.5, colour);
      head.addColorStop(1, 'rgba(120,220,255,0)');
      ctx.fillStyle = head;
      ctx.beginPath();
      ctx.arc(point.x, point.y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (site.kind.id === 'anomaly') {
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.shadowColor = colour;
      ctx.shadowBlur = 16;
      for (let ring = 0; ring < 3; ring += 1) {
        ctx.beginPath();
        for (let index = 0; index <= 64; index += 1) {
          const angle = (index / 64) * Math.PI * 2;
          const radius = r * (0.7 + ring * 0.36) * (1 + 0.18 * Math.sin(angle * 3 + time * 1.4 + ring));
          const x = Math.cos(angle + time * 0.3 * (ring + 1)) * radius;
          const y = Math.sin(angle + time * 0.3 * (ring + 1)) * radius * 0.72;
          if (index === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = `${colour}${ring === 0 ? 'cc' : ring === 1 ? '88' : '55'}`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
      const core = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, r * 0.55);
      core.addColorStop(0, 'rgba(255,255,255,0.9)');
      core.addColorStop(0.5, `${colour}aa`);
      core.addColorStop(1, 'rgba(198,139,255,0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(point.x, point.y, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cratered moons and ice worlds: a lit sphere with marks on it.
      const body = ctx.createRadialGradient(point.x - r * 0.35, point.y - r * 0.4, r * 0.1, point.x, point.y, r * 1.05);
      body.addColorStop(0, '#f2f6ff');
      body.addColorStop(0.45, colour);
      body.addColorStop(1, '#161d33');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(point.x, point.y, r, 0, Math.PI * 2);
      ctx.fill();
      if (site.kind.id === 'cratered') {
        for (let index = 0; index < 7; index += 1) {
          const angle = random() * Math.PI * 2;
          const distance = random() * r * 0.72;
          const size = r * (0.06 + random() * 0.13);
          ctx.fillStyle = 'rgba(30,38,62,0.32)';
          ctx.beginPath();
          ctx.arc(point.x + Math.cos(angle) * distance, point.y + Math.sin(angle) * distance, size, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = 'rgba(60,110,150,0.4)';
        ctx.lineWidth = 1;
        for (let index = 0; index < 4; index += 1) {
          const angle = random() * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(point.x, point.y);
          ctx.lineTo(point.x + Math.cos(angle) * r * 0.85, point.y + Math.sin(angle) * r * 0.85);
          ctx.stroke();
        }
      }
    }

    if (site.surveyed) {
      ctx.strokeStyle = 'rgba(255,179,71,0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(point.x, point.y, r + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(point.x + (r + 9) * 0.62, point.y - (r + 9) * 0.78);
      ctx.lineTo(point.x + (r + 9) * 0.95, point.y - (r + 9) * 0.42);
      ctx.stroke();
    }

    ctx.restore();

    const status = siteStatus(site);
    text(ctx, site.name.toUpperCase(), point.x, point.y + r + 30, 13, site.swallowed ? PALETTE.muted : PALETTE.text, 'center', 1.5);
    text(ctx, status.label, point.x, point.y + r + 47, 11, status.colour, 'center', 1.2);
  }

  function drawBeacons(ctx, state, cam, time) {
    for (let index = 0; index < state.beacons.length; index += 1) {
      const beacon = state.beacons[index];
      const point = toScreen(cam, beacon.x, beacon.y);
      if (point.x < -30 || point.x > VIEW.width + 30 || point.y < -30 || point.y > VIEW.height + 30) continue;
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + index);
      ctx.strokeStyle = `rgba(99,226,255,${0.4 + pulse * 0.4})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(point.x, point.y - 7);
      ctx.lineTo(point.x + 7, point.y);
      ctx.lineTo(point.x, point.y + 7);
      ctx.lineTo(point.x - 7, point.y);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(point.x, point.y, 12 + pulse * 8, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(99,226,255,${0.22 * (1 - pulse)})`;
      ctx.stroke();
    }
  }

  function drawShip(ctx, state, time) {
    const ship = state.ship;
    const cam = cameraOf(state);
    const point = toScreen(cam, ship.x, ship.y);
    const speed = Math.hypot(ship.vx, ship.vy);

    // The survey range ring, and the muzzle of the beam, drawn under the hull.
    ctx.save();
    ctx.strokeStyle = 'rgba(99,226,255,0.14)';
    ctx.setLineDash([3, 10]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(point.x, point.y, SURVEY.range, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // The plume: motes the world left behind, hot at a boost.
    for (let index = 0; index < state.trail.length; index += 1) {
      const mote = state.trail[index];
      const life = Math.max(0, mote.life / mote.maxLife);
      const p = toScreen(cam, mote.x, mote.y);
      ctx.globalAlpha = life * (mote.hot ? 0.75 : 0.5);
      ctx.fillStyle = mote.hot ? PALETTE.amber : PALETTE.hud;
      ctx.beginPath();
      ctx.arc(p.x, p.y, mote.size * (0.4 + life * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(ship.heading);
    ctx.shadowColor = PALETTE.hud;
    ctx.shadowBlur = 16;
    const hull = ctx.createLinearGradient(-SHIP.radius, 0, SHIP.radius, 0);
    hull.addColorStop(0, '#1d4b66');
    hull.addColorStop(1, '#d9f6ff');
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(SHIP.radius * 1.35, 0);
    ctx.lineTo(-SHIP.radius * 0.75, SHIP.radius * 0.62);
    ctx.lineTo(-SHIP.radius * 0.42, 0);
    ctx.lineTo(-SHIP.radius * 0.75, -SHIP.radius * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(233,247,255,0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#08202e';
    ctx.beginPath();
    ctx.arc(SHIP.radius * 0.25, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // The heading's faint streak at speed.
    if (speed > 60) {
      ctx.strokeStyle = 'rgba(99,226,255,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(point.x, point.y);
      ctx.lineTo(point.x - (ship.vx / speed) * (speed * 0.09), point.y - (ship.vy / speed) * (speed * 0.09));
      ctx.stroke();
    }
  }

  function drawBeam(ctx, state, aimX, aimY, time) {
    const ship = state.ship;
    const cam = cameraOf(state);
    const from = toScreen(cam, ship.x, ship.y);
    const beam = beamPoint(ship, aimX, aimY);
    const to = toScreen(cam, beam.x, beam.y);
    const survey = state.survey;
    const target = survey.target;

    const gradient = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
    gradient.addColorStop(0, 'rgba(127,240,255,0.75)');
    gradient.addColorStop(0.7, 'rgba(127,240,255,0.28)');
    gradient.addColorStop(1, 'rgba(127,240,255,0.05)');
    ctx.save();
    ctx.strokeStyle = gradient;
    ctx.lineWidth = SURVEY.beamWidth;
    ctx.shadowColor = 'rgba(127,240,255,0.65)';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.restore();

    // The beam's tip: a small reticle, open when nothing is in reach.
    ctx.strokeStyle = target ? PALETTE.amber : 'rgba(127,240,255,0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(to.x, to.y, target ? 10 : 5, 0, Math.PI * 2);
    ctx.stroke();
    if (target) {
      const spin = time * 1.2;
      ctx.beginPath();
      ctx.arc(to.x, to.y, 15, spin, spin + Math.PI * 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(to.x, to.y, 15, spin + Math.PI, spin + Math.PI * 1.5);
      ctx.stroke();
    }

    if (target) {
      const point = toScreen(cam, target.x, target.y);
      const radius = target.radius + 24;
      const progress = survey.progress;
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.amber;
      ctx.shadowColor = PALETTE.amber;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }

  function drawHud(ctx, state, time) {
    panel(ctx, 24, 20, 316, 108);
    text(ctx, 'FUEL', 44, 50, 12, PALETTE.hud, 'left', 2);
    bar(ctx, 108, 45, 150, 10, state.fuel / ECONOMY.fuelMax, state.fuel < 22 ? PALETTE.hazard : PALETTE.amber, 'rgba(255,179,71,0.18)');
    text(ctx, `${Math.ceil(state.fuel)}`, 318, 50, 15, state.fuel < 22 ? PALETTE.hazard : PALETTE.text, 'right');

    text(ctx, 'HULL', 44, 76, 12, PALETTE.hud, 'left', 2);
    bar(ctx, 108, 71, 150, 10, state.hull / ECONOMY.hullMax, state.hull < 30 ? PALETTE.hazard : PALETTE.hull, 'rgba(142,240,193,0.18)');
    text(ctx, `${Math.ceil(state.hull)}`, 318, 76, 15, state.hull < 30 ? PALETTE.hazard : PALETTE.text, 'right');

    text(ctx, 'LUMEN', 44, 105, 12, PALETTE.hud, 'left', 2);
    text(ctx, `${state.lumen}`, 108, 105, 24, PALETTE.amber, 'left', 0, 600);
    const dayWidth = 86;
    ctx.fillStyle = 'rgba(99,226,255,0.08)';
    ctx.fillRect(340 - dayWidth - 20, 90, dayWidth, 26);
    ctx.strokeStyle = 'rgba(99,226,255,0.3)';
    ctx.strokeRect(340 - dayWidth - 20, 90, dayWidth, 26);
    text(ctx, `DAY ${state.day}`, 340 - 20 - dayWidth / 2, 104, 14, PALETTE.text, 'center', 1.5);

    // Sites surveyed, and the storm's next ring.
    const boxW = 232;
    const boxX = VIEW.width - 24 - boxW;
    panel(ctx, boxX, 20, boxW, 108);
    text(ctx, 'SITES SURVEYED', boxX + 18, 44, 10, PALETTE.hud, 'left', 2);
    text(ctx, `${String(state.surveyed).padStart(2, '0')} / ${state.total}`, boxX + 18, 70, 22, PALETTE.text, 'left', 1, 600);
    const untilRing = 1 - state.dayClock / STORM.daySeconds;
    text(ctx, 'STORM CLOSES IN', boxX + 18, 96, 10, PALETTE.muted, 'left', 1.4);
    text(ctx, `${untilRing.toFixed(1)} DAY`, boxX + boxW - 18, 96, 12, PALETTE.hazard, 'right', 1);
  }

  function drawLog(ctx, state) {
    const x = 24;
    const width = VIEW.width - 48;
    const height = 148;
    const y = VIEW.height - 24 - height;
    panel(ctx, x, y, width, height);
    text(ctx, 'SURVEY LOG', x + 18, y + 20, 11, PALETTE.hud, 'left', 2.4);
    text(ctx, `${state.day} days out · ${state.surveyed} of ${state.total} sites`, x + width - 18, y + 20, 10, PALETTE.muted, 'right', 1);

    const lines = state.log.slice(-5);
    const lineHeight = 22;
    let lineY = y + 46;
    for (let index = 0; index < lines.length; index += 1) {
      const entry = lines[index];
      const newest = index === lines.length - 1;
      const prefix = `Day ${entry.day} — `;
      ctx.font = `${newest ? 600 : 400} 15px ${FONT}`;
      const prefixWidth = ctx.measureText(prefix).width;
      const colour = entry.tone === 'good' ? PALETTE.amber : entry.tone === 'hazard' ? PALETTE.hazard : PALETTE.text;
      text(ctx, prefix, x + 18, lineY, 15, 'rgba(125,136,171,0.85)', 'left', 0);
      text(ctx, entry.text, x + 18 + prefixWidth, lineY, 15, newest ? colour : `${colour}cc`, 'left', 0);
      lineY += lineHeight;
    }
    const captains = state.log.length === 0 ? 'nothing yet — the reach is waiting.' : '';
    if (captains) text(ctx, captains, x + 18, y + 46, 14, PALETTE.muted, 'left');
  }

  function drawPrompt(ctx, state, aim, time) {
    const width = 396;
    const height = 46;
    const x = VIEW.width - 24 - width;
    const y = VIEW.height - 24 - 148 - 12 - height;
    const target = state.survey.target;

    let title = '';
    let detail = '';
    let colour = PALETTE.hud;
    if (state.dockPrompt) {
      title = '[D] DOCK AT THE KESTREL RELAY';
      detail = state.surveyed >= state.total ? 'the reach is mapped — bring it home' : 'spend lumen on fuel and hull';
      colour = PALETTE.amber;
    } else if (target) {
      title = `[E] HOLD TO SURVEY · ${target.name.toUpperCase()}`;
      detail = `yield unknown · hazard: ${HAZARD_WORDS[target.hazard]}`;
      colour = PALETTE.amber;
    } else {
      title = 'SURVEY BEAM READY';
      detail = 'aim at a site within reach, then hold E';
    }

    panel(ctx, x, y, width, height);
    text(ctx, title, x + 16, y + 17, 12, colour, 'left', 1.2);
    text(ctx, detail, x + 16, y + 33, 11, PALETTE.muted, 'left', 0.6);

    if (target) {
      const progress = state.survey.progress;
      bar(ctx, x + width - 86, y + 30, 70, 5, progress, PALETTE.amber, 'rgba(255,179,71,0.2)');
    }
  }

  /** The chart screen: the whole playfield, HUD, log and prompt, framed by the survey ship. */
  function drawChart(state, aim, time, overlays) {
    const cam = cameraOf(state);
    sky.draw(ctx, cam, time);
    drawGrid(ctx, cam);
    drawStorm(ctx, state, cam, time);
    drawBeacons(ctx, state, cam, time);
    for (let index = 0; index < state.sites.length; index += 1) drawSite(ctx, state.sites[index], cam, time);
    drawRelay(ctx, state, cam, time);
    drawBeam(ctx, state, aim.x, aim.y, time);
    drawShip(ctx, state, time);
    // A vignette: the dark at the edge of the chart, and the storm's colour on the far rim.
    const vignette = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95);
    vignette.addColorStop(0, 'rgba(4,7,18,0)');
    vignette.addColorStop(1, 'rgba(4,7,18,0.55)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const rim = ctx.createLinearGradient(VIEW.width, 0, VIEW.width * 0.62, 0);
    rim.addColorStop(0, 'rgba(255,95,109,0.10)');
    rim.addColorStop(1, 'rgba(255,95,109,0)');
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    drawHud(ctx, state, time);
    drawLog(ctx, state);
    drawPrompt(ctx, state, aim, time);
    return cam;
  }

  /** The map alone, dimmed, for a screen laid over it (the relay, the pause, the run's end). */
  function drawChartBehind(state, aim, time) {
    const cam = drawChart(state, aim, time);
    ctx.fillStyle = 'rgba(4,7,18,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    return cam;
  }

  return {
    ctx,
    sky,
    cameraOf,
    toScreen,
    drawChart,
    drawChartBehind,
    drawTitleBackdrop(state, time) {
      const cam = {
        x: MAP.width * 0.5 + Math.sin(time * 0.05) * 46,
        y: MAP.height * 0.56 + Math.cos(time * 0.037) * 32,
      };
      sky.draw(ctx, cam, time);
      text(ctx, 'KESTREL REACH · SECTOR 7', VIEW.width / 2, VIEW.height - 26, 10, 'rgba(125,136,171,0.55)', 'center', 3);
    },
  };
}
