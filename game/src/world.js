// Gobble Run — the rules. No DOM, no canvas here: pure state in, events out,
// so the same code runs in the browser and in a headless logic test.
// The turkey escapes the farmyard, the barn and the kitchen; the farmer
// patrols, chases, searches and corners; the dog hunts in the barn; the oven
// burns in the kitchen; thrown carving knives fly in every stage.
import { CORN_SCORE, DOG, ESCAPE_LIFE_BONUS, FARMER, FIELD, GOLDEN_CORN_SCORE, KNIFE, LIVES, STAGES, STAGE_CLEAR_SCORE, STEP, TURKEY } from './config.js';
import { buildRoute } from './route.js';

export const EVENT_PICKUP = 1;
export const EVENT_GOLDEN = 2;
export const EVENT_HIT = 4;
export const EVENT_SPOTTED = 8;
export const EVENT_STAGE = 16;
export const EVENT_CAUGHT = 32;
export const EVENT_ESCAPED = 64;
export const EVENT_HIDE = 128;
export const EVENT_DASH = 256;
export const EVENT_OVEN = 512;
export const EVENT_THROW = 1024;
export const EVENT_OVER = EVENT_CAUGHT | EVENT_ESCAPED;

const MODE_PATROL = 'patrol';
const MODE_CHASE = 'chase';
const MODE_SEARCH = 'search';

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

function circleHitsRect(cx, cy, r, rect) {
  const nx = clamp(cx, rect.x, rect.x + rect.w);
  const ny = clamp(cy, rect.y, rect.y + rect.h);
  return dist(cx, cy, nx, ny) < r;
}

function pointBlocked(x, y, stage) {
  for (const fence of stage.fences) {
    if (x >= fence.x && x <= fence.x + fence.w && y >= fence.y && y <= fence.y + fence.h) return true;
  }
  for (const stack of stage.haystacks) {
    if (dist(x, y, stack.x, stack.y) < stack.r) return true;
  }
  return false;
}

// A sight line is blocked when a sample point lands inside a fence or a haystack.
function sightBlocked(x1, y1, x2, y2, stage) {
  const steps = Math.ceil(dist(x1, y1, x2, y2) / 12);
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    if (pointBlocked(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, stage)) return true;
  }
  return false;
}

export function createWorld(random) {
  const state = {
    stageIndex: 0,
    stage: STAGES[0],
    score: 0,
    lives: LIVES,
    time: 0,
    stageTime: 0,
    over: null,
    distance: 0,
    turkey: null,
    farmer: null,
    dog: null,
    knives: [],
    corn: [],
    golden: [],
    spottedFlash: 0,
    cornEaten: 0,
    cornTotal: 0,
  };

  function freeSpot(margin) {
    for (let tries = 0; tries < 60; tries += 1) {
      const x = random.range(60, FIELD.width - 60);
      const y = random.range(60, FIELD.height - 60);
      if (pointBlocked(x, y, state.stage)) continue;
      if (dist(x, y, state.stage.start.x, state.stage.start.y) < 90) continue;
      if (dist(x, y, state.stage.gate.x, state.stage.gate.y) < 120) continue;
      if (state.stage.ovens.some((oven) => x > oven.x - margin && x < oven.x + oven.w + margin && y > oven.y - margin && y < oven.y + oven.h + margin)) continue;
      return { x, y };
    }
    return { x: FIELD.width / 2, y: FIELD.height / 2 };
  }

  // Patrol waypoints sweep the whole farm over time: a third of them sit on
  // an edge or a corner, so the farmer eventually walks past the turkey's
  // starting corner instead of only crossing the middle.
  function patrolSpot() {
    for (let tries = 0; tries < 8; tries += 1) {
      let spot;
      if (random.next() < 0.35) {
        const edge = random.int(0, 3);
        if (edge === 0) spot = { x: random.range(60, FIELD.width - 60), y: 70 };
        else if (edge === 1) spot = { x: random.range(60, FIELD.width - 60), y: FIELD.height - 70 };
        else if (edge === 2) spot = { x: 70, y: random.range(60, FIELD.height - 60) };
        else spot = { x: FIELD.width - 70, y: random.range(60, FIELD.height - 60) };
      } else {
        spot = freeSpot(20);
      }
      if (!pointBlocked(spot.x, spot.y, state.stage)) return spot;
    }
    return freeSpot(20);
  }

  function scatterCorn() {
    state.corn = [];
    state.golden = [];
    for (let i = 0; i < state.stage.corn; i += 1) state.corn.push({ ...freeSpot(10), taken: false, bob: random.range(0, 6.28) });
    for (let i = 0; i < state.stage.goldenCorn; i += 1) state.golden.push({ ...freeSpot(10), taken: false, bob: random.range(0, 6.28) });
    state.cornEaten = 0;
    state.cornTotal = state.corn.length + state.golden.length;
  }

  function startStage(index) {
    state.stageIndex = index;
    state.stage = STAGES[index];
    state.stageTime = 0;
    state.knives = [];
    state.turkey = {
      x: state.stage.start.x,
      y: state.stage.start.y,
      facingX: 1,
      facingY: 0,
      stamina: TURKEY.staminaMax,
      dashCd: 0,
      dashTime: 0,
      dashX: 0,
      dashY: 0,
      invuln: 0,
      hidden: false,
      knockX: 0,
      knockY: 0,
      knockTime: 0,
      moving: false,
      sprinting: false,
    };
    const farmerSpot = freeSpot(30);
    state.farmer = {
      x: farmerSpot.x,
      y: farmerSpot.y,
      mode: MODE_PATROL,
      alert: 0,
      lastSeenX: 0,
      lastSeenY: 0,
      wayX: farmerSpot.x,
      wayY: farmerSpot.y,
      wait: 0,
      throwTimer: state.stage.farmerThrow,
      windup: 0,
      windupX: 0,
      windupY: 0,
      searchTime: 0,
      loseTimer: 0,
      energy: FARMER.energyMax,
      winded: false,
      sweepTimer: 0,
      nav: { stillTime: 0, detourTime: 0, detourX: 0, detourY: 0, side: 1 },
    };
    if (state.stage.dog) {
      const dogSpot = freeSpot(30);
      state.dog = {
        x: dogSpot.x, y: dogSpot.y, mode: MODE_PATROL,
        wayX: dogSpot.x, wayY: dogSpot.y, wait: 0, loseTimer: 0,
        // The dog is territorial: it guards the ground around its home and
        // will not chase the turkey across the whole barn.
        homeX: dogSpot.x, homeY: dogSpot.y,
        nav: { stillTime: 0, detourTime: 0, detourX: 0, detourY: 0, side: 1 },
      };
    } else {
      state.dog = null;
    }
    scatterCorn();
    // A short grace at the start of each stage: the farmer is staring at the
    // empty coop, not at the turkey — so a stage never opens with an instant
    // chase on the turkey's own doorstep.
    state.graceTimer = 3;
    // The gate is locked until the turkey has gathered enough corn: the
    // bird has to roam the farm — and be seen doing it — to get out.
    state.cornNeeded = 5;
    // The farmer checks the coop first: he knows where the turkey escaped
    // from. But he looks from a distance — a farmer who walks straight onto
    // the turkey's doorstep opens every stage with a chase in a corner.
    for (let tries = 0; tries < 8; tries += 1) {
      const angle = random.range(0, Math.PI * 2);
      const range = random.range(220, 300);
      const coopCheck = {
        x: state.stage.start.x + Math.cos(angle) * range,
        y: state.stage.start.y + Math.sin(angle) * range,
      };
      if (coopCheck.x < 40 || coopCheck.x > FIELD.width - 40 || coopCheck.y < 40 || coopCheck.y > FIELD.height - 40) continue;
      if (!pointBlocked(coopCheck.x, coopCheck.y, state.stage)) {
        state.farmer.wayX = coopCheck.x;
        state.farmer.wayY = coopCheck.y;
        break;
      }
    }
    updateDistance();
  }

  function updateDistance() {
    const gate = { x: state.stage.gate.x + state.stage.gate.w / 2, y: state.stage.gate.y + state.stage.gate.h / 2 };
    const total = dist(state.stage.start.x, state.stage.start.y, gate.x, gate.y);
    const left = dist(state.turkey.x, state.turkey.y, gate.x, gate.y);
    state.distance = clamp(1 - left / total, 0, 1);
  }

  function hitsSolid(x, y, r) {
    if (x < r || x > FIELD.width - r || y < r || y > FIELD.height - r) return true;
    for (const fence of state.stage.fences) {
      if (circleHitsRect(x, y, r, fence)) return true;
    }
    for (const stack of state.stage.haystacks) {
      if (dist(x, y, stack.x, stack.y) < r + stack.r) return true;
    }
    return false;
  }

  // Move by (dx, dy) one axis at a time, so a walker slides along a fence
  // instead of pressing into it forever. A round haystack can still wedge a
  // walker: both axis steps blocked while the goal sits behind the circle.
  // Then slide along the haystack's tangent, on the side that heads most
  // toward the intended direction, and walk around it.
  function moveEntity(entity, dx, dy, r) {
    let moved = false;
    if (!hitsSolid(entity.x + dx, entity.y, r)) {
      entity.x += dx;
      moved = true;
    }
    if (!hitsSolid(entity.x, entity.y + dy, r)) {
      entity.y += dy;
      moved = true;
    }
    if (moved || (dx === 0 && dy === 0)) return;
    for (const stack of state.stage.haystacks) {
      const d = dist(entity.x, entity.y, stack.x, stack.y);
      if (d >= r + stack.r + 4 || d === 0) continue;
      const nx = (entity.x - stack.x) / d;
      const ny = (entity.y - stack.y) / d;
      const tx = -ny;
      const ty = nx;
      const sign = tx * dx + ty * dy >= 0 ? 1 : -1;
      const step = Math.hypot(dx, dy);
      const mx = tx * sign * step;
      const my = ty * sign * step;
      if (!hitsSolid(entity.x + mx, entity.y + my, r)) {
        entity.x += mx;
        entity.y += my;
      }
      break;
    }
  }

  function nearestHaystack(x, y) {
    for (const stack of state.stage.haystacks) {
      if (dist(x, y, stack.x, stack.y) < stack.r + 26) return stack;
    }
    return null;
  }

  function canSee(tx, ty, range) {
    if (state.turkey.hidden) return false;
    if (dist(tx, ty, state.turkey.x, state.turkey.y) > range) return false;
    return !sightBlocked(tx, ty, state.turkey.x, state.turkey.y, state.stage);
  }

  function loseLife(fromX, fromY, events) {
    if (state.turkey.invuln > 0 || state.turkey.dashTime > 0) return events;
    state.lives -= 1;
    state.turkey.invuln = TURKEY.invulnTime;
    const d = dist(fromX, fromY, state.turkey.x, state.turkey.y) || 1;
    state.turkey.knockX = ((state.turkey.x - fromX) / d) * 380;
    state.turkey.knockY = ((state.turkey.y - fromY) / d) * 380;
    state.turkey.knockTime = 0.22;
    events |= EVENT_HIT;
    if (state.lives <= 0) {
      state.over = 'caught';
      events |= EVENT_CAUGHT;
    }
    return events;
  }

  // Walk toward (tx, ty) along the route around the fences and haystacks.
  // A straight line into a long fence wedges a walker forever — the direct
  // line has no sideways component to slide along — so the walker follows
  // corner waypoints instead. The route is rebuilt when the target moved
  // well away or a while has passed, and the walker keeps its own route in
  // `nav`. A short detour remains as a safety net for anything the route
  // does not clear.
  function moveToward(entity, tx, ty, speed, dt, r, nav) {
    const d = dist(entity.x, entity.y, tx, ty);
    if (d < 6) return true;
    const key = `${Math.round(tx / 30)},${Math.round(ty / 30)}`;
    nav.routeTime = (nav.routeTime || 0) - dt;
    if (nav.routeKey !== key || nav.routeTime <= 0 || !nav.routePoints) {
      nav.routeKey = key;
      nav.routeTime = 1.5;
      nav.routePoints = buildRoute(state.stage, entity.x, entity.y, tx, ty);
      nav.routeIndex = 0;
    }
    let waypoint = nav.routePoints[nav.routeIndex];
    if (waypoint && dist(entity.x, entity.y, waypoint.x, waypoint.y) < 12 && nav.routeIndex < nav.routePoints.length - 1) {
      nav.routeIndex += 1;
      waypoint = nav.routePoints[nav.routeIndex];
    }
    const dest = waypoint || { x: tx, y: ty };
    const dd = dist(entity.x, entity.y, dest.x, dest.y);
    if (dd < 0.5) {
      // Standing exactly on the waypoint: a zero distance here divides by
      // zero and poisons the position with NaN. Advance, or report arrival.
      if (nav.routeIndex < nav.routePoints.length - 1) {
        nav.routeIndex += 1;
        return false;
      }
      return dist(entity.x, entity.y, tx, ty) < 6;
    }
    if (nav.detourTime > 0) {
      nav.detourTime -= dt;
      const detourDist = dist(entity.x, entity.y, nav.detourX, nav.detourY);
      if (detourDist < 10 || nav.detourTime <= 0) {
        nav.detourTime = 0;
        nav.stillTime = 0;
      } else {
        const stepLen = Math.min(detourDist, speed * dt);
        moveEntity(entity, ((nav.detourX - entity.x) / detourDist) * stepLen, ((nav.detourY - entity.y) / detourDist) * stepLen, r);
        return false;
      }
    }
    const beforeX = entity.x;
    const beforeY = entity.y;
    const stepLen = Math.min(dd, speed * dt);
    moveEntity(entity, ((dest.x - entity.x) / dd) * stepLen, ((dest.y - entity.y) / dd) * stepLen, r);
    if (dist(entity.x, entity.y, beforeX, beforeY) < 0.4) nav.stillTime += dt;
    else nav.stillTime = 0;
    if (nav.stillTime > 0.6) {
      nav.side = -(nav.side || 1);
      const px = -(dest.y - entity.y) / dd;
      const py = (dest.x - entity.x) / dd;
      nav.detourX = clamp(entity.x + px * 130 * nav.side, 30, FIELD.width - 30);
      nav.detourY = clamp(entity.y + py * 130 * nav.side, 30, FIELD.height - 30);
      nav.detourTime = 1.6;
      nav.stillTime = 0;
    }
    return dist(entity.x, entity.y, tx, ty) < 6;
  }

  function stepFarmer(dt, events) {
    const farmer = state.farmer;
    const turkey = state.turkey;
    const seen = state.graceTimer > 0 ? false : canSee(farmer.x, farmer.y, FARMER.sight);
    const noisy = state.graceTimer > 0 ? false : !turkey.hidden && dist(farmer.x, farmer.y, turkey.x, turkey.y) < FARMER.hearing && turkey.sprinting;

    if (seen || noisy) {
      farmer.sweepTimer = 0;
      farmer.alert = clamp(farmer.alert + FARMER.alertFill * dt * (noisy && !seen ? 0.6 : 1), 0, 1);
      farmer.lastSeenX = turkey.x;
      farmer.lastSeenY = turkey.y;
      if (farmer.alert >= 1 && farmer.mode !== MODE_CHASE) {
        farmer.mode = MODE_CHASE;
        farmer.loseTimer = 0;
        events |= EVENT_SPOTTED;
        state.spottedFlash = 1;
      }
    } else {
      farmer.alert = clamp(farmer.alert - FARMER.alertDecay * dt, 0, 1);
    }

    if (farmer.mode === MODE_PATROL) {
      farmer.energy = Math.min(FARMER.energyMax, farmer.energy + FARMER.energyRegen * dt);
      if (farmer.winded && farmer.energy >= FARMER.windedUntil) farmer.winded = false;
      // A cold trail sends the farmer back to the coop to check it: a
      // turkey that just sits by the start cannot wait him out forever.
      farmer.sweepTimer += dt;
      if (farmer.sweepTimer > 25) {
        farmer.sweepTimer = 0;
        const spot = { x: state.stage.start.x + random.range(40, 140), y: state.stage.start.y + random.range(-70, 40) };
        if (!pointBlocked(spot.x, spot.y, state.stage)) {
          farmer.wayX = spot.x;
          farmer.wayY = spot.y;
          farmer.wait = 0;
        }
      }
      if (farmer.wait > 0) {
        farmer.wait -= dt;
      } else if (moveToward(farmer, farmer.wayX, farmer.wayY, FARMER.patrolSpeed, dt, FARMER.radius, farmer.nav)) {
        farmer.wait = random.range(0.6, 1.8);
        const spot = patrolSpot();
        farmer.wayX = spot.x;
        farmer.wayY = spot.y;
      }
      farmer.throwTimer = state.stage.farmerThrow;
    } else if (farmer.mode === MODE_CHASE) {
      if (seen) farmer.loseTimer = 0;
      else farmer.loseTimer += dt;
      // A chase tires the farmer out: winded, he walks and stops throwing
      // until he has caught his breath. That is the turkey's window.
      if (farmer.winded) {
        farmer.energy = Math.min(FARMER.energyMax, farmer.energy + FARMER.energyRegen * dt);
        if (farmer.energy >= FARMER.windedUntil) farmer.winded = false;
      } else {
        farmer.energy -= FARMER.energyDrain * dt;
        if (farmer.energy <= 0) {
          farmer.energy = 0;
          farmer.winded = true;
        }
      }
      if (farmer.loseTimer > FARMER.loseSightTime) {
        farmer.mode = MODE_SEARCH;
        farmer.searchTime = 3;
      } else {
        // Cornering: when the turkey is close to the gate, the farmer cuts
        // between the bird and the way out instead of trailing behind it.
        let tx = turkey.x;
        let ty = turkey.y;
        const gate = { x: state.stage.gate.x + state.stage.gate.w / 2, y: state.stage.gate.y + state.stage.gate.h / 2 };
        if (dist(turkey.x, turkey.y, gate.x, gate.y) < 300) {
          tx = (turkey.x + gate.x) / 2;
          ty = (turkey.y + gate.y) / 2;
        }
        if (farmer.windup > 0) {
          farmer.windup -= dt;
          if (farmer.windup <= 0) {
            const angle = Math.atan2(farmer.windupY - farmer.y, farmer.windupX - farmer.x);
            state.knives.push({
              x: farmer.x, y: farmer.y,
              vx: Math.cos(angle) * FARMER.knifeSpeed,
              vy: Math.sin(angle) * FARMER.knifeSpeed,
              angle: 0, life: KNIFE.life,
            });
            events |= EVENT_THROW;
          }
        } else {
          const speed = farmer.winded ? FARMER.windedSpeed : FARMER.chaseSpeed;
          moveToward(farmer, tx, ty, speed, dt, FARMER.radius, farmer.nav);
          if (!farmer.winded) {
            farmer.throwTimer -= dt;
            if (farmer.throwTimer <= 0) {
              farmer.windup = FARMER.throwWindup;
              farmer.windupX = turkey.x;
              farmer.windupY = turkey.y;
              farmer.throwTimer = state.stage.farmerThrow;
            }
          }
        }
      }
    } else if (farmer.mode === MODE_SEARCH) {
      farmer.searchTime -= dt;
      if (seen) {
        farmer.mode = MODE_CHASE;
        farmer.loseTimer = 0;
      } else if (farmer.searchTime <= 0) {
        farmer.mode = MODE_PATROL;
        farmer.alert = 0;
      } else {
        moveToward(farmer, farmer.lastSeenX, farmer.lastSeenY, FARMER.patrolSpeed * 1.2, dt, FARMER.radius, farmer.nav);
      }
    }
    return events;
  }

  function stepDog(dt, events) {
    const dog = state.dog;
    if (!dog) return events;
    const turkey = state.turkey;
    const nearHome = dist(turkey.x, turkey.y, dog.homeX, dog.homeY) < 240;
    const seen = state.graceTimer > 0 ? false : nearHome && canSee(dog.x, dog.y, DOG.sight);
    if (seen) {
      dog.mode = MODE_CHASE;
      dog.loseTimer = 0;
    } else if (dog.mode === MODE_CHASE) {
      dog.loseTimer += dt;
      // Out of its territory, or lost the trail: the dog trots home.
      if (dog.loseTimer > DOG.loseSightTime || !nearHome) {
        dog.mode = MODE_PATROL;
        dog.wayX = dog.homeX;
        dog.wayY = dog.homeY;
      }
    }
    if (dog.mode === MODE_CHASE) {
      moveToward(dog, turkey.x, turkey.y, DOG.chaseSpeed, dt, DOG.radius, dog.nav);
      if (dist(dog.x, dog.y, dog.homeX, dog.homeY) > 340) {
        dog.mode = MODE_PATROL;
        dog.wayX = dog.homeX;
        dog.wayY = dog.homeY;
      }
    } else if (dog.wait > 0) {
      dog.wait -= dt;
    } else if (moveToward(dog, dog.wayX, dog.wayY, DOG.patrolSpeed, dt, DOG.radius, dog.nav)) {
      dog.wait = random.range(0.4, 1.2);
      // The dog's patrol stays near its home: it guards, it does not roam.
      let spot = freeSpot(20);
      for (let tries = 0; tries < 6 && dist(spot.x, spot.y, dog.homeX, dog.homeY) > 180; tries += 1) {
        spot = freeSpot(20);
      }
      dog.wayX = spot.x;
      dog.wayY = spot.y;
    }
    if (dist(dog.x, dog.y, turkey.x, turkey.y) < DOG.radius + TURKEY.radius - 2 && !turkey.hidden) {
      events = loseLife(dog.x, dog.y, events);
    }
    return events;
  }

  function stepKnives(dt, events) {
    const turkey = state.turkey;
    for (const knife of state.knives) {
      knife.x += knife.vx * dt;
      knife.y += knife.vy * dt;
      knife.angle += dt * 14;
      knife.life -= dt;
      if (knife.life <= 0) continue;
      if (knife.x < 0 || knife.x > FIELD.width || knife.y < 0 || knife.y > FIELD.height) {
        knife.life = 0;
        continue;
      }
      if (state.stage.fences.some((f) => circleHitsRect(knife.x, knife.y, KNIFE.radius, f))) {
        knife.life = 0;
        continue;
      }
      if (state.stage.haystacks.some((s) => dist(knife.x, knife.y, s.x, s.y) < KNIFE.radius + s.r)) {
        knife.life = 0;
        continue;
      }
      if (!turkey.hidden && dist(knife.x, knife.y, turkey.x, turkey.y) < KNIFE.radius + TURKEY.radius - 2) {
        knife.life = 0;
        events = loseLife(knife.x - knife.vx * 0.1, knife.y - knife.vy * 0.1, events);
      }
    }
    state.knives = state.knives.filter((knife) => knife.life > 0);
    return events;
  }

  function stepTurkey(dt, input, events) {
    const turkey = state.turkey;
    turkey.invuln = Math.max(0, turkey.invuln - dt);
    turkey.dashCd = Math.max(0, turkey.dashCd - dt);
    if (turkey.knockTime > 0) {
      turkey.knockTime -= dt;
      moveEntity(turkey, turkey.knockX * dt, turkey.knockY * dt, TURKEY.radius);
      return events;
    }

    const dir = input.dir || { x: 0, y: 0 };
    const moving = Math.hypot(dir.x, dir.y) > 0.1;
    if (moving) {
      turkey.facingX = dir.x / Math.hypot(dir.x, dir.y);
      turkey.facingY = dir.y / Math.hypot(dir.x, dir.y);
    }

    if (input.hide) {
      if (turkey.hidden) {
        turkey.hidden = false;
        events |= EVENT_HIDE;
      } else if (nearestHaystack(turkey.x, turkey.y)) {
        turkey.hidden = true;
        events |= EVENT_HIDE;
      }
    }
    if (turkey.hidden) {
      if (moving || input.dash) turkey.hidden = false;
      else return events;
    }

    if (input.dash && turkey.dashCd <= 0 && turkey.dashTime <= 0) {
      turkey.dashTime = TURKEY.dashTime;
      turkey.dashX = moving ? turkey.facingX : turkey.facingX;
      turkey.dashY = moving ? turkey.facingY : turkey.facingY;
      turkey.dashCd = TURKEY.dashCooldown;
      events |= EVENT_DASH;
    }

    let speed = TURKEY.walk;
    turkey.sprinting = false;
    if (input.sprint && moving && turkey.stamina > 0) {
      speed = TURKEY.sprint;
      turkey.sprinting = true;
      turkey.stamina = Math.max(0, turkey.stamina - TURKEY.staminaDrain * dt);
    } else {
      turkey.stamina = Math.min(TURKEY.staminaMax, turkey.stamina + TURKEY.staminaRegen * dt);
    }

    if (turkey.dashTime > 0) {
      turkey.dashTime -= dt;
      moveEntity(turkey, turkey.dashX * TURKEY.dashSpeed * dt, turkey.dashY * TURKEY.dashSpeed * dt, TURKEY.radius);
    } else if (moving) {
      moveEntity(turkey, dir.x * speed * dt, dir.y * speed * dt, TURKEY.radius);
    }
    turkey.moving = moving;

    // Corn.
    for (const cob of state.corn) {
      if (!cob.taken && dist(turkey.x, turkey.y, cob.x, cob.y) < TURKEY.radius + 16) {
        cob.taken = true;
        state.score += CORN_SCORE;
        state.cornEaten += 1;
        events |= EVENT_PICKUP;
      }
    }
    for (const cob of state.golden) {
      if (!cob.taken && dist(turkey.x, turkey.y, cob.x, cob.y) < TURKEY.radius + 16) {
        cob.taken = true;
        state.score += GOLDEN_CORN_SCORE;
        state.cornEaten += 1;
        events |= EVENT_GOLDEN;
      }
    }
    if (state.cornEaten === state.cornTotal && state.cornTotal > 0) {
      state.score += 200;
      state.cornTotal = 0; // the bonus is paid once
      events |= EVENT_GOLDEN;
    }

    // The oven burns anyone standing in it.
    for (const oven of state.stage.ovens) {
      if (turkey.x > oven.x && turkey.x < oven.x + oven.w && turkey.y > oven.y && turkey.y < oven.y + oven.h) {
        state.burnTimer = (state.burnTimer || 0) + dt;
        if (state.burnTimer > 0.8) {
          state.burnTimer = 0;
          turkey.invuln = 0; // the oven does not care about the farmer's grace period
          events = loseLife(turkey.x, turkey.y - 40, events);
          events |= EVENT_OVEN;
        }
      }
    }
    if (!state.stage.ovens.some((oven) => turkey.x > oven.x && turkey.x < oven.x + oven.w && turkey.y > oven.y && turkey.y < oven.y + oven.h)) {
      state.burnTimer = 0;
    }

    // The gate: through it — but only once enough corn is gathered.
    const gate = state.stage.gate;
    const gateOpen = state.cornEaten >= state.cornNeeded;
    if (gateOpen && turkey.x > gate.x - 6 && turkey.x < gate.x + gate.w + 6 && turkey.y > gate.y - 6 && turkey.y < gate.y + gate.h + 6) {
      const timeBonus = Math.max(0, 400 - Math.floor(state.stageTime) * 5);
      state.score += STAGE_CLEAR_SCORE + timeBonus;
      if (state.stageIndex >= STAGES.length - 1) {
        state.score += state.lives * ESCAPE_LIFE_BONUS;
        state.over = 'escaped';
        events |= EVENT_ESCAPED;
      } else {
        events |= EVENT_STAGE;
        startStage(state.stageIndex + 1);
      }
    }
    updateDistance();
    return events;
  }

  function reset() {
    state.score = 0;
    state.lives = LIVES;
    state.time = 0;
    state.over = null;
    state.burnTimer = 0;
    startStage(0);
  }

  function step(dt, input, attract) {
    let events = 0;
    state.time += dt;
    state.stageTime += dt;
    state.graceTimer = Math.max(0, (state.graceTimer || 0) - dt);
    state.spottedFlash = Math.max(0, state.spottedFlash - dt * 1.5);
    if (state.over) return events;
    if (attract) {
      // The title screen's living backdrop: the turkey wanders, nobody gets hurt.
      const wander = { x: Math.sin(state.time * 0.5) * 0.6, y: Math.cos(state.time * 0.33) * 0.6 };
      stepTurkey(dt, { dir: wander, sprint: false, dash: false, hide: false }, events);
      state.lives = LIVES;
      state.over = null;
      stepFarmer(dt, events);
      if (state.dog) stepDog(dt, events);
      return 0;
    }
    events = stepTurkey(dt, input, events);
    if (state.over) return events;
    events = stepFarmer(dt, events);
    if (state.over) return events;
    events = stepDog(dt, events);
    if (state.over) return events;
    events = stepKnives(dt, events);
    // Caught by touch: the farmer grabs the turkey.
    if (!state.turkey.hidden && dist(state.farmer.x, state.farmer.y, state.turkey.x, state.turkey.y) < FARMER.radius + TURKEY.radius - 2) {
      events = loseLife(state.farmer.x, state.farmer.y, events);
    }
    return events;
  }

  reset();
  return { state, reset, startStage, step };
}

export { STEP };
