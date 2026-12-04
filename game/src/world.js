// The rules of a run, with no drawing and no browser in it: the survey ship's thrust and drift,
// the fourteen seeded sites of the Kestrel Reach, the storm's closing rings, the relay's economy
// and the log. step() advances one fixed 1/60 s step and returns what happened as bit flags, so
// the caller plays sounds and changes screens without the world knowing about either.

import { ECONOMY, MAP, SHIP, STORM, SURVEY, SITE_KINDS, SITE_NAMES } from './config.js';
import { createRandom, pick, range, shuffled } from './random.js';
import { updateSurvey } from './survey.js';

export const EVENT_SURVEY = 1;
export const EVENT_HULL = 2;
export const EVENT_STORM = 4;
export const EVENT_DOCK = 8;
export const EVENT_END = 16;
export const EVENT_DENY = 32;

const TAU = Math.PI * 2;

function angleTo(from, to) {
  let delta = (to - from + Math.PI) % TAU;
  if (delta < 0) delta += TAU;
  return delta - Math.PI;
}

export function createWorld() {
  const ship = { x: 0, y: 0, vx: 0, vy: 0, heading: -Math.PI / 2, speed: 0 };
  const relays = { x: MAP.width * 0.5, y: MAP.height * 0.56, radius: 54 };

  const state = {
    seed: 1,
    phase: 'title',
    time: 0,
    day: 1,
    dayClock: 0,
    fuel: 100,
    hull: 100,
    lumen: 0,
    spent: 0,
    distance: 0,
    surveyed: 0,
    total: 0,
    ship,
    relay: relays,
    sites: [],
    beacons: [],
    trail: [],
    log: [],
    survey: { target: null, progress: 0 },
    storm: { radius: STORM.startRadius, display: STORM.startRadius + 260, rings: 0 },
    dockPrompt: false,
    driftTime: 0,
    endReason: null,
    win: false,
    muted: false,
    elapsed: 0,
  };

  let trailClock = 0;

  function logLine(text, tone) {
    state.log.push({ day: state.day, text, tone: tone ?? 'info' });
    if (state.log.length > 90) state.log.shift();
  }

  /** Lay out a reach: the relay at its heart, fourteen sites seeded around it, none on top of another. */
  function generate(seed) {
    const random = createRandom(seed);
    const kinds = shuffled(random, SITE_KINDS);
    const names = shuffled(random, SITE_NAMES);
    state.sites.length = 0;
    const placed = [];
    for (let index = 0; index < 14; index += 1) {
      let x = 0;
      let y = 0;
      let distance = 0;
      for (let attempt = 0; attempt < 400; attempt += 1) {
        const angle = random() * TAU;
        distance = range(random, 330, 1080);
        x = relays.x + Math.cos(angle) * distance * 1.16;
        y = relays.y + Math.sin(angle) * distance * 0.7;
        if (x < 150 || x > MAP.width - 150 || y < 130 || y > MAP.height - 130) continue;
        let clear = true;
        for (let other = 0; other < placed.length; other += 1) {
          if (Math.hypot(placed[other].x - x, placed[other].y - y) < 215) {
            clear = false;
            break;
          }
        }
        if (clear && Math.hypot(x - relays.x, y - relays.y) > 300) break;
      }
      const kind = kinds[index % kinds.length];
      const radius = kind.id === 'banded' ? range(random, 58, 76)
        : kind.id === 'ringed' ? range(random, 40, 52)
          : kind.id === 'anomaly' ? range(random, 28, 38)
            : kind.id === 'hulk' ? range(random, 32, 44)
              : range(random, 22, 34);
      const site = {
        id: index,
        name: names[index % names.length],
        kind,
        x,
        y,
        radius,
        dist: Math.hypot(x - relays.x, y - relays.y),
        hazard: Math.max(0, Math.min(3, Math.round((distance - 330) / 290 + random() * 1.5))),
        baseYield: 9 + Math.round(distance / 52),
        artSeed: Math.floor(random() * 4294967296),
        spin: range(random, -0.12, 0.12),
        surveyed: false,
        swallowed: false,
      };
      placed.push(site);
      state.sites.push(site);
    }
    state.total = state.sites.length;
  }

  function reset(seed) {
    const runSeed = (seed >>> 0) || 1;
    state.seed = runSeed;
    state.time = 0;
    state.elapsed = 0;
    state.day = 1;
    state.dayClock = 0;
    state.fuel = ECONOMY.fuelMax;
    state.hull = ECONOMY.hullMax;
    state.lumen = 0;
    state.spent = 0;
    state.distance = 0;
    state.surveyed = 0;
    state.beacons.length = 0;
    state.trail.length = 0;
    state.log.length = 0;
    state.survey.target = null;
    state.survey.progress = 0;
    state.storm.radius = STORM.startRadius;
    state.storm.display = STORM.startRadius + 280;
    state.storm.rings = 0;
    state.dockPrompt = false;
    state.driftTime = 0;
    state.endReason = null;
    state.win = false;
    state.phase = 'title';
    generate(runSeed);
    ship.x = relays.x;
    ship.y = relays.y + 150;
    ship.vx = 0;
    ship.vy = 0;
    ship.heading = -Math.PI / 2;
    ship.speed = 0;
    logLine('Kestrel Reach — fourteen sites, one relay, and the storm behind them.', 'info');
    return state;
  }

  function addTrail(dt) {
    trailClock += dt;
    const rate = 0.018;
    while (trailClock >= rate) {
      trailClock -= rate;
      const back = ship.heading + Math.PI;
      const speed = Math.hypot(ship.vx, ship.vy);
      const spread = (Math.random() - 0.5) * 0.5;
      const born = ship.speed > 5 ? ship.speed : 0;
      state.trail.push({
        x: ship.x + Math.cos(back) * 11 + Math.cos(back + spread) * 4,
        y: ship.y + Math.sin(back) * 11 + Math.sin(back + spread) * 4,
        vx: Math.cos(back + spread) * (18 + born * 0.12) + ship.vx * 0.12,
        vy: Math.sin(back + spread) * (18 + born * 0.12) + ship.vy * 0.12,
        life: SHIP.trailLife * (0.55 + Math.random() * 0.45),
        maxLife: SHIP.trailLife,
        size: 1.3 + Math.random() * 2.1,
        hot: born > 340,
      });
    }
    for (let index = state.trail.length - 1; index >= 0; index -= 1) {
      const mote = state.trail[index];
      mote.life -= dt;
      if (mote.life <= 0) {
        state.trail.splice(index, 1);
        continue;
      }
      mote.x += mote.vx * dt;
      mote.y += mote.vy * dt;
      mote.vx *= 0.96;
      mote.vy *= 0.96;
    }
    while (state.trail.length > 190) state.trail.shift();
  }

  function resolveSurvey(result) {
    const site = result.site;
    site.surveyed = true;
    site.yield = result.lumen;
    state.surveyed += 1;
    state.lumen += result.lumen;
    let text = `surveyed ${site.name}: +${result.lumen} lumen`;
    let tone = 'good';
    if (result.hull > 0) {
      state.hull = Math.max(0, state.hull - result.hull);
      text += `, hull -${result.hull}`;
      tone = 'hazard';
    } else {
      text += ' · clean sweep';
    }
    logLine(text, tone);
    let events = EVENT_SURVEY;
    if (result.hull > 0) events |= EVENT_HULL;
    if (state.hull <= 0) {
      endRun('hull');
      events |= EVENT_END;
    }
    return events;
  }

  function endRun(reason) {
    if (state.phase === 'end') return;
    state.phase = 'end';
    state.endReason = reason;
    state.win = reason === 'mapped';
    state.docked = false;
    if (reason === 'mapped') {
      logLine('the reach is mapped — every site surveyed and the relay still standing.', 'good');
    } else if (reason === 'storm') {
      logLine('the storm closes over the relay. salvage only.', 'hazard');
    } else if (reason === 'hull') {
      logLine('hull gone. the skiff comes apart in the dark.', 'hazard');
    } else {
      logLine('fuel gone. the skiff drifts, and the reach keeps its secrets.', 'hazard');
    }
  }

  function dropBeacon() {
    if (state.phase !== 'play') return EVENT_DENY;
    if (state.fuel < SURVEY.beaconFuel) {
      logLine('not enough fuel for a beacon.', 'hazard');
      return EVENT_DENY;
    }
    state.fuel -= SURVEY.beaconFuel;
    state.beacons.push({ x: ship.x, y: ship.y, day: state.day });
    if (state.beacons.length > 8) state.beacons.shift();
    logLine(`dropped a beacon at the ship's mark (-${SURVEY.beaconFuel} fuel).`, 'info');
    return 0;
  }

  /** Leave the relay: the title card's Begin, and a new reach after a run. */
  function start() {
    state.phase = 'play';
    logLine('launched from the Kestrel Relay — chart the reach.', 'info');
  }

  function dock() {
    if (!state.dockPrompt) return EVENT_DENY;
    if (state.surveyed >= state.total) {
      endRun('mapped');
      return EVENT_DOCK | EVENT_END;
    }
    state.phase = 'relay';
    logLine('docked at the Kestrel Relay.', 'info');
    return EVENT_DOCK;
  }

  function undock() {
    if (state.phase !== 'relay') return;
    state.phase = 'play';
    logLine('undocked — the reach is still out there.', 'info');
  }

  function buyFuel() {
    if (state.lumen < ECONOMY.fuelPrice) {
      logLine('not enough lumen for a fuel pack.', 'hazard');
      return EVENT_DENY;
    }
    if (state.fuel >= ECONOMY.fuelMax) {
      logLine('the tank is already full.', 'info');
      return EVENT_DENY;
    }
    state.lumen -= ECONOMY.fuelPrice;
    state.spent += ECONOMY.fuelPrice;
    state.fuel = Math.min(ECONOMY.fuelMax, state.fuel + ECONOMY.fuelPack);
    logLine(`refuelled +${ECONOMY.fuelPack} for ${ECONOMY.fuelPrice} lumen.`, 'good');
    return 0;
  }

  function buyHull() {
    if (state.lumen < ECONOMY.hullPrice) {
      logLine('not enough lumen for a hull patch.', 'hazard');
      return EVENT_DENY;
    }
    if (state.hull >= ECONOMY.hullMax) {
      logLine('the hull is already sound.', 'info');
      return EVENT_DENY;
    }
    state.lumen -= ECONOMY.hullPrice;
    state.spent += ECONOMY.hullPrice;
    state.hull = Math.min(ECONOMY.hullMax, state.hull + ECONOMY.hullPack);
    logLine(`patching the hull +${ECONOMY.hullPack} for ${ECONOMY.hullPrice} lumen.`, 'good');
    return 0;
  }

  /** Advance one fixed step. `input` carries thrust, boost, brake, the survey hold and the aim. */
  function step(dt, input) {
    if (state.phase !== 'play') return 0;
    let events = 0;
    state.time += dt;
    state.elapsed += dt;

    const thrustX = Math.max(-1, Math.min(1, input.x ?? 0));
    const thrustY = Math.max(-1, Math.min(1, input.y ?? 0));
    const thrusting = Math.hypot(thrustX, thrustY) > 0.01;
    const boosting = thrusting && input.boost === true && state.fuel > 0;
    const braking = input.brake === true;

    if (thrusting && state.fuel > 0) {
      const drain = (SHIP.thrustFuel + (boosting ? SHIP.boostFuel : 0)) * dt;
      state.fuel = Math.max(0, state.fuel - drain);
      const accel = SHIP.accel + (boosting ? SHIP.boostAccel : 0);
      ship.vx += thrustX * accel * dt;
      ship.vy += thrustY * accel * dt;
    }

    const drag = braking ? SHIP.brakeDrag : SHIP.drag;
    const damp = Math.exp(-drag * dt);
    ship.vx *= damp;
    ship.vy *= damp;

    const speed = Math.hypot(ship.vx, ship.vy);
    const cap = boosting ? SHIP.boostMaxSpeed : SHIP.maxSpeed;
    if (speed > cap) {
      ship.vx = (ship.vx / speed) * cap;
      ship.vy = (ship.vy / speed) * cap;
    }
    ship.speed = Math.min(cap, speed);

    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    const margin = 46;
    if (ship.x < margin) {
      ship.x = margin;
      ship.vx = Math.abs(ship.vx) * 0.3;
    }
    if (ship.x > MAP.width - margin) {
      ship.x = MAP.width - margin;
      ship.vx = -Math.abs(ship.vx) * 0.3;
    }
    if (ship.y < margin) {
      ship.y = margin;
      ship.vy = Math.abs(ship.vy) * 0.3;
    }
    if (ship.y > MAP.height - margin) {
      ship.y = MAP.height - margin;
      ship.vy = -Math.abs(ship.vy) * 0.3;
    }

    if (ship.speed > 6) {
      const wanted = Math.atan2(ship.vy, ship.vx);
      ship.heading += angleTo(ship.heading, wanted) * Math.min(1, dt * 7);
    }
    state.distance += ship.speed * dt;
    addTrail(dt);

    // Fuel gone: the skiff drifts a moment, then the run is salvage.
    if (state.fuel <= 0) {
      state.driftTime += dt;
      if (state.driftTime > 3.2) {
        endRun('salvage');
        return events | EVENT_END;
      }
    } else {
      state.driftTime = 0;
    }

    // The day clock: each day the storm takes another ring and swallows the sites it reaches.
    state.dayClock += dt;
    while (state.dayClock >= STORM.daySeconds) {
      state.dayClock -= STORM.daySeconds;
      state.day += 1;
      state.storm.rings += 1;
      state.storm.radius = Math.max(STORM.minRadius, state.storm.radius - STORM.ringStep);
      logLine('the drift storm takes another ring of the reach.', 'hazard');
      events |= EVENT_STORM;
      for (let index = 0; index < state.sites.length; index += 1) {
        const site = state.sites[index];
        if (site.swallowed || site.surveyed) continue;
        if (site.dist > state.storm.radius) {
          site.swallowed = true;
          logLine(`${site.name} is gone into the storm.`, 'hazard');
          if (state.survey.target === site) {
            state.survey.target = null;
            state.survey.progress = 0;
          }
        }
      }
      if (state.storm.radius <= ECONOMY.dockRange) {
        endRun('storm');
        return events | EVENT_END;
      }
    }
    state.storm.display += (state.storm.radius - state.storm.display) * Math.min(1, dt * 2.4);

    // The survey beam: a hold of 1.2 s on the site it is on.
    const result = updateSurvey(state, dt, input.survey === true, input.aimX ?? ship.x, input.aimY ?? ship.y);
    if (result !== null) events |= resolveSurvey(result);
    if (state.phase !== 'play') return events;

    // The relay: close enough to dock, and the win when every site is surveyed.
    const dockDist = Math.hypot(ship.x - relays.x, ship.y - relays.y);
    state.dockPrompt = dockDist < ECONOMY.dockRange;
    if (state.dockPrompt && input.dock === true) events |= dock();

    return events;
  }

  return {
    state,
    reset,
    step,
    dock,
    undock,
    buyFuel,
    buyHull,
    endRun,
    start,
    dropBeacon,
    logLine,
  };
}
