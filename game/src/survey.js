// The survey beam's rules, kept apart from the ship's motion and the drawing: which site the beam
// is on (a page out of the ship, inside the range and the cone), how long the hold has run, and the
// roll a finished survey makes. Each site's roll comes from its own name and the run's seed, so the
// same reach always answers the same way.

import { SURVEY, YIELD } from './config.js';
import { createRandom, seedOf } from './random.js';

/** The point the beam reaches: the aim, cut to the survey range from the ship. */
export function beamPoint(ship, aimX, aimY) {
  const dx = aimX - ship.x;
  const dy = aimY - ship.y;
  const length = Math.hypot(dx, dy);
  if (length < 0.001) return { x: ship.x + SURVEY.range, y: ship.y, dx: 1, dy: 0, length: 0 };
  const scale = Math.min(SURVEY.range, length) / length;
  return { x: ship.x + dx * scale, y: ship.y + dy * scale, dx: dx / length, dy: dy / length, length: Math.min(SURVEY.range, length) };
}

/**
 * The site under the beam: the one whose disc the beam meets nearest along its length, inside the
 * cone and the range. A site already surveyed, or one the storm has taken, is never a target.
 */
export function surveyTarget(state, aimX, aimY) {
  const ship = state.ship;
  const beam = beamPoint(ship, aimX, aimY);
  let best = null;
  let bestAlong = Infinity;
  for (let index = 0; index < state.sites.length; index += 1) {
    const site = state.sites[index];
    if (site.surveyed || site.swallowed) continue;
    const dx = site.x - ship.x;
    const dy = site.y - ship.y;
    const along = dx * beam.dx + dy * beam.dy;
    if (along < 0 || along > SURVEY.range + site.radius) continue;
    const across = Math.abs(dx * beam.dy - dy * beam.dx);
    const reach = site.radius + 18 + along * Math.sin(SURVEY.halfAngle) * 0.5;
    if (across > reach) continue;
    if (along < bestAlong) {
      bestAlong = along;
      best = site;
    }
  }
  return best;
}

/** The roll a survey makes: lumen banked and hull lost, both fixed by the site's own seed. */
export function rollSurvey(site, runSeed) {
  const random = createRandom(seedOf(runSeed, site.name, 11));
  const lumen = site.baseYield + Math.floor(random() * YIELD.spread) + site.kind.yieldBonus;
  const bites = random() < site.hazard * YIELD.hazardChance;
  const hull = bites ? YIELD.hazardBase + Math.floor(random() * YIELD.hazardSpread) : 0;
  return { lumen, hull, bites };
}

/** How far the hold has come, 0 to 1, and the target it is on. Releasing lets it fall away fast. */
export function updateSurvey(state, dt, held, aimX, aimY) {
  const survey = state.survey;
  const target = held ? surveyTarget(state, aimX, aimY) : null;
  if (target !== survey.target) {
    survey.target = target;
    survey.progress = 0;
  }
  if (target === null) {
    survey.progress = Math.max(0, survey.progress - dt * 2.4);
    return null;
  }
  survey.progress = Math.min(1, survey.progress + dt / SURVEY.holdSeconds);
  if (survey.progress >= 1) {
    const result = rollSurvey(target, state.seed);
    survey.progress = 0;
    survey.target = null;
    return { site: target, lumen: result.lumen, hull: result.hull, bites: result.bites };
  }
  return null;
}
