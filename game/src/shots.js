// The screenshot scenes behind ?shot=start|play|log|end. Each one plays the real rules forward
// from a fresh reach with a simple autopilot — fly to the nearest site, brake into range, hold the
// beam — so a frame is what the game really looks like after those seconds, and the same seed
// always gives the same frame. Nothing here draws: it stages the world and names the screen.

import { SURVEY } from './config.js';
import { SCREEN_END, SCREEN_PLAY, SCREEN_RELAY, SCREEN_TITLE } from './render.js';

const STEP = 1 / 60;

function nearestSite(state, skip) {
  let best = null;
  let bestDist = Infinity;
  for (let index = 0; index < state.sites.length; index += 1) {
    const site = state.sites[index];
    if (site.surveyed || site.swallowed || site === skip) continue;
    const distance = Math.hypot(site.x - state.ship.x, site.y - state.ship.y);
    if (distance < bestDist) {
      bestDist = distance;
      best = site;
    }
  }
  return best;
}

/** Fly toward a point at a speed that falls away as it nears, and brake into a dead stop. */
function flight(state, target) {
  const dx = target.x - state.ship.x;
  const dy = target.y - state.ship.y;
  const distance = Math.hypot(dx, dy) || 1;
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  const wanted = Math.min(250, distance * 1.5);
  const towardX = (dx / distance) * wanted - state.ship.vx;
  const towardY = (dy / distance) * wanted - state.ship.vy;
  const magnitude = Math.hypot(towardX, towardY);
  let x = 0;
  let y = 0;
  if (magnitude > 12) {
    x = towardX / magnitude;
    y = towardY / magnitude;
  }
  return {
    x,
    y,
    boost: distance > 460 && speed < 290,
    brake: distance < 190 && speed > 120,
  };
}

/** One autopilot step: choose the next site or the relay, fly to it, and hold the beam when close. */
function pilot(state) {
  const target = state.dockPrompt ? state.relay : nearestSite(state, null);
  if (target === null) return { x: 0, y: 0, brake: true, survey: false, aimX: state.ship.x, aimY: state.ship.y };
  const dx = target.x - state.ship.x;
  const dy = target.y - state.ship.y;
  const distance = Math.hypot(dx, dy);
  const input = flight(state, target);
  input.aimX = target.x;
  input.aimY = target.y;
  input.survey = distance < SURVEY.range * 0.72;
  if (state.dockPrompt) input.dock = true;
  return input;
}

/**
 * Set `world` to the named scene and return the screen to draw, the beam's aim point and the
 * moment it should be painted at. Any other name is the title.
 */
export function stageShot(name, world) {
  world.reset(Number.parseInt(new URLSearchParams(window.location.search).get('seed') ?? '7', 10) || 7);
  const state = world.state;
  if (name !== 'play' && name !== 'log' && name !== 'end') {
    return { screen: SCREEN_TITLE, aim: { x: 800, y: 430 }, time: 6 };
  }

  world.start();
  const wanted = name === 'play' ? 2 : name === 'log' ? 5 : 6;
  const limit = name === 'play' ? 150 : 190;
  let aimX = state.ship.x;
  let aimY = state.ship.y;

  for (let tick = 0; tick < limit / STEP; tick += 1) {
    const input = pilot(state);
    aimX = input.aimX;
    aimY = input.aimY;
    world.step(STEP, input);
    if (state.phase !== 'play') break;
    if (name === 'play') {
      if (state.surveyed >= wanted && state.survey.progress > 0.62 && state.log.length >= 5) break;
    } else if (state.surveyed >= wanted) {
      break;
    }
  }

  if (name === 'log') {
    // Fly home and dock: the relay screen over the chart and its long log.
    for (let tick = 0; tick < 60 / STEP; tick += 1) {
      const input = flight(state, state.relay);
      input.aimX = state.relay.x;
      input.aimY = state.relay.y;
      input.survey = false;
      if (state.dockPrompt) {
        world.dock();
        break;
      }
      world.step(STEP, input);
    }
    if (state.phase !== 'relay') {
      state.ship.x = state.relay.x;
      state.ship.y = state.relay.y + 90;
      state.dockPrompt = true;
      world.dock();
    }
    return { screen: SCREEN_RELAY, aim: { x: state.relay.x, y: state.relay.y }, time: 30 };
  }

  if (name === 'end') {
    state.fuel = 0;
    for (let tick = 0; tick < 12 / STEP && state.phase === 'play'; tick += 1) {
      world.step(STEP, { x: 0, y: 0, brake: false, survey: false, aimX: aimX, aimY: aimY });
    }
    if (state.phase !== 'end') world.endRun('salvage');
    return { screen: SCREEN_END, aim: { x: aimX, y: aimY }, time: 40 };
  }

  return { screen: SCREEN_PLAY, aim: { x: aimX, y: aimY }, time: 26 };
}
