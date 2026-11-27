// The screenshot scenes behind ?shot=title|play|kitchen|escaped|caught.
// Each one plays the real rules forward from a fresh world for a fixed time,
// steered by a simple autopilot (head for the gate and the corn, keep clear of
// the farmer, the dog and the knives), so the frame is what a real game looks
// like — and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { buildRoute, segmentClear } from './route.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 5;
const PLAY_SECONDS = 24;
const KITCHEN_SECONDS = 22;
const LIMIT_SECONDS = 600;

function gateCentre(state) {
  return { x: state.stage.gate.x + state.stage.gate.w / 2, y: state.stage.gate.y + state.stage.gate.h / 2 };
}

// A chaser is always dangerous. A patroller only counts when it can actually
// see the turkey — a dog behind a fence is no reason to panic, and panicking
// at every patroller near the route stalls the run in place.
function isDanger(state, threat, x, y, radius) {
  const d = Math.hypot(threat.x - x, threat.y - y);
  if (d >= radius) return false;
  if (threat.mode === 'chase') return true;
  return segmentClear(threat.x, threat.y, x, y, state.stage, 0);
}

function dangerNear(state, x, y, radius) {
  if (isDanger(state, state.farmer, x, y, radius)) return true;
  if (state.dog && isDanger(state, state.dog, x, y, radius)) return true;
  for (const knife of state.knives) {
    if (Math.hypot(knife.x - x, knife.y - y) < radius + 20) return true;
  }
  return false;
}

// Routing lives in route.js, shared with the farmer and the dog.
// Head for the target, but step sideways when a chaser or a knife is close.
// The pilot keeps its own stuck memory: a turkey wedged against a fence or
// a haystack commits to walking around one side for a while, then resumes.
export function createAutopilot() {
  const memory = { lastX: 0, lastY: 0, stillTime: 0, detourTime: 0, detourX: 0, detourY: 0, side: 1, routeKey: '', routePoints: [], routeIndex: 0, hideUntil: 0 };
  return function autopilot(state) {
    const turkey = state.turkey;
    if (memory.detourTime > 0) {
      memory.detourTime -= STEP;
      const dd = Math.hypot(memory.detourX - turkey.x, memory.detourY - turkey.y);
      if (dd < 12 || memory.detourTime <= 0) {
        memory.detourTime = 0;
        memory.stillTime = 0;
      } else {
        return { dir: { x: (memory.detourX - turkey.x) / dd, y: (memory.detourY - turkey.y) / dd }, sprint: false, dash: false, hide: false };
      }
    }
    if (Math.hypot(turkey.x - memory.lastX, turkey.y - memory.lastY) < 0.4) memory.stillTime += STEP;
    else memory.stillTime = 0;
    memory.lastX = turkey.x;
    memory.lastY = turkey.y;
    if (memory.stillTime > 0.8) {
      memory.side = -memory.side;
      const gate = gateCentre(state);
      const gd = Math.hypot(gate.x - turkey.x, gate.y - turkey.y) || 1;
      const px = -(gate.y - turkey.y) / gd;
      const py = (gate.x - turkey.x) / gd;
      memory.detourX = Math.min(Math.max(turkey.x + px * 130 * memory.side, 30), FIELD.width - 30);
      memory.detourY = Math.min(Math.max(turkey.y + py * 130 * memory.side, 30), FIELD.height - 30);
      memory.detourTime = 1.6;
      memory.stillTime = 0;
    }
    return steer(state, memory);
  };
}

function steer(state, memory) {
  const turkey = state.turkey;
  const gate = gateCentre(state);
  const chaser = [state.farmer, state.dog].find((e) => e && e.mode === 'chase');
  // Hiding: tucked in a haystack, stay put until the chaser gives up or the
  // hiding time runs out — then step out and run on.
  if (turkey.hidden) {
    const chaserNear = chaser && Math.hypot(chaser.x - turkey.x, chaser.y - turkey.y) < 220;
    if (!chaserNear || state.time > memory.hideUntil) return { dir: { x: 0, y: -1 }, sprint: false, dash: false, hide: false };
    return { dir: { x: 0, y: 0 }, sprint: false, dash: false, hide: false };
  }
  let target = gate;
  let bestCorn = null;
  let bestScore = -1;
  for (const cob of state.corn) {
    if (cob.taken) continue;
    const d = Math.hypot(cob.x - turkey.x, cob.y - turkey.y);
    const value = 1 / (d + 40);
    if (value > bestScore) {
      bestScore = value;
      bestCorn = cob;
    }
  }
  for (const cob of state.golden) {
    if (cob.taken) continue;
    const d = Math.hypot(cob.x - turkey.x, cob.y - turkey.y);
    const value = 3 / (d + 40);
    if (value > bestScore) {
      bestScore = value;
      bestCorn = cob;
    }
  }
  const gateDist = Math.hypot(gate.x - turkey.x, gate.y - turkey.y);
  // Until the gate is unlocked, corn is the job: head for the nearest cob —
  // and stick with it. Re-picking every step between two near-equal cobs
  // flips the target back and forth and the turkey jitters in place.
  if (state.cornEaten < state.cornNeeded) {
    if (!memory.cornTarget || memory.cornTarget.taken) memory.cornTarget = bestCorn;
    if (memory.cornTarget) target = memory.cornTarget;
  } else {
    memory.cornTarget = null;
    if (bestCorn && Math.hypot(bestCorn.x - turkey.x, bestCorn.y - turkey.y) < 170 && gateDist > 220) target = bestCorn;
  }

  // Chased and close to a haystack: dive in and let the farmer lose the trail.
  // Only a nearby haystack is worth the detour — running across the farm to
  // a distant one while chased just hands the farmer a straight run at you.
  if (chaser && Math.hypot(chaser.x - turkey.x, chaser.y - turkey.y) < 160) {
    let stack = null;
    let stackDist = 180;
    for (const s of state.stage.haystacks) {
      const d = Math.hypot(s.x - turkey.x, s.y - turkey.y);
      if (d < stackDist) {
        stackDist = d;
        stack = s;
      }
    }
    if (stack) {
      if (stackDist < stack.r + 26) {
        memory.hideUntil = state.time + 4;
        return { dir: { x: 0, y: 0 }, sprint: false, dash: false, hide: true };
      }
      target = { x: stack.x, y: stack.y };
    }
  }

  // Walk the route to the target, not the straight line through the fence.
  const key = `${state.stageIndex}:${Math.round(target.x)},${Math.round(target.y)}`;
  if (memory.routeKey !== key) {
    memory.routeKey = key;
    memory.routePoints = buildRoute(state.stage, turkey.x, turkey.y, target.x, target.y);
    memory.routeIndex = 0;
  }
  let waypoint = memory.routePoints[memory.routeIndex];
  if (waypoint && Math.hypot(waypoint.x - turkey.x, waypoint.y - turkey.y) < 14 && memory.routeIndex < memory.routePoints.length - 1) {
    memory.routeIndex += 1;
    waypoint = memory.routePoints[memory.routeIndex];
  }
  const dest = waypoint || target;

  let dx = dest.x - turkey.x;
  let dy = dest.y - turkey.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;

  // Flee: if danger is close, run away from it instead of toward the goal.
  const threats = [state.farmer, state.dog].filter(Boolean);
  let fleeX = 0;
  let fleeY = 0;
  for (const threat of threats) {
    if (!isDanger(state, threat, turkey.x, turkey.y, 150)) continue;
    const d = Math.hypot(threat.x - turkey.x, threat.y - turkey.y);
    fleeX += (turkey.x - threat.x) / (d || 1);
    fleeY += (turkey.y - threat.y) / (d || 1);
  }
  for (const knife of state.knives) {
    const d = Math.hypot(knife.x - turkey.x, knife.y - turkey.y);
    if (d < 120) {
      // Sidestep across the knife's path, not along it.
      const kx = knife.vx / (Math.hypot(knife.vx, knife.vy) || 1);
      const ky = knife.vy / (Math.hypot(knife.vx, knife.vy) || 1);
      fleeX += -ky * 1.4;
      fleeY += kx * 1.4;
    }
  }
  if (fleeX !== 0 || fleeY !== 0) {
    // When something is close, running away matters more than the goal.
    const fl = Math.hypot(fleeX, fleeY);
    dx = (dx * 0.25 + (fleeX / fl) * 1.0);
    dy = (dy * 0.25 + (fleeY / fl) * 1.0);
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl;
    dy /= dl;
  }

  // Keep out of the ovens: push away from any oven the turkey is near.
  for (const oven of state.stage.ovens) {
    const cx = Math.min(Math.max(turkey.x, oven.x), oven.x + oven.w);
    const cy = Math.min(Math.max(turkey.y, oven.y), oven.y + oven.h);
    const d = Math.hypot(turkey.x - cx, turkey.y - cy);
    if (d < 70) {
      dx += ((turkey.x - cx) / (d || 1)) * 1.2;
      dy += ((turkey.y - cy) / (d || 1)) * 1.2;
      const dl = Math.hypot(dx, dy) || 1;
      dx /= dl;
      dy /= dl;
    }
  }

  const sprint = dangerNear(state, turkey.x, turkey.y, 220) && turkey.stamina > 15;
  const dash = dangerNear(state, turkey.x + dx * 30, turkey.y + dy * 30, 70) && turkey.dashCd <= 0;
  return { dir: { x: dx, y: dy }, sprint, dash, hide: false };
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Unknown names stage the title.
 */
export function stageShot(name, world) {
  world.reset();
  const autopilot = createAutopilot();
  if (name === 'title') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.step(STEP, { dir: { x: 0, y: 0 }, sprint: false, dash: false, hide: false }, true);
    return { screen: SCREEN_TITLE, best: 1250 };
  }
  if (name === 'caught') {
    // Stand still and let the farmer do his job.
    for (let i = 0; i < LIMIT_SECONDS / STEP; i += 1) {
      if (world.step(STEP, { dir: { x: 0, y: 0 }, sprint: false, dash: false, hide: false }, false) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: Math.max(1250, world.state.score) };
  }
  if (name === 'kitchen' || name === 'escaped') {
    world.startStage(2);
    const seconds = name === 'escaped' ? LIMIT_SECONDS : KITCHEN_SECONDS;
    for (let i = 0; i < seconds / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world.state), false);
      if (events & EVENT_OVER) break;
      if (name === 'kitchen' && world.state.stageIndex !== 2) break;
    }
    if (name === 'escaped' && world.state.over !== 'escaped') {
      // The autopilot could not finish the run in the time given: show the
      // kitchen mid-run instead of a fake win screen.
      return { screen: SCREEN_PLAY, best: Math.max(1250, world.state.score) };
    }
    return { screen: name === 'escaped' ? SCREEN_OVER : SCREEN_PLAY, best: Math.max(1250, world.state.score) };
  }
  // Default: a farmyard run in full flight.
  for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
    if (world.step(STEP, autopilot(world.state), false) & EVENT_OVER) break;
  }
  return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: Math.max(1250, world.state.score) };
}
