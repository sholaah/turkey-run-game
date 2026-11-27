// Shared pathfinding: the shortest walk to a target over the fence corners
// and haystack corners. A straight line when one is clear, otherwise around
// the corners. Without it, a walker whose goal sits behind a long fence
// presses into the fence forever — the direct line has no sideways component
// to slide along, and a memoryless sidestep is undone the next step.
import { FIELD, TURKEY } from './config.js';

// A point is blocked when it falls inside a fence or a haystack grown by
// `pad`, so a path that clears the grown shapes clears the real ones.
export function pointBlockedPadded(x, y, stage, pad) {
  for (const fence of stage.fences) {
    if (x > fence.x - pad && x < fence.x + fence.w + pad && y > fence.y - pad && y < fence.y + fence.h + pad) return true;
  }
  for (const stack of stage.haystacks) {
    if (Math.hypot(x - stack.x, y - stack.y) < stack.r + pad) return true;
  }
  return false;
}

// A straight walk is clear when no sample along it (skipping the ends, where
// the walker or the target may hug a fence) lands in a grown shape.
export function segmentClear(x1, y1, x2, y2, stage, pad) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(1, Math.ceil(len / 6));
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    if (t * len < 20 || (1 - t) * len < 20) continue;
    if (pointBlockedPadded(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, stage, pad)) return false;
  }
  return true;
}

// Dijkstra over the walker, the target and every fence/haystack corner.
// Returns the waypoints from the walker to the target (the target last), or
// just the target when no route through the corners exists.
export function buildRoute(stage, fromX, fromY, toX, toY) {
  const pad = TURKEY.radius + 2;
  const margin = pad + 4;
  const nodes = [{ x: fromX, y: fromY }, { x: toX, y: toY }];
  for (const fence of stage.fences) {
    nodes.push(
      { x: fence.x - margin, y: fence.y - margin },
      { x: fence.x + fence.w + margin, y: fence.y - margin },
      { x: fence.x - margin, y: fence.y + fence.h + margin },
      { x: fence.x + fence.w + margin, y: fence.y + fence.h + margin },
    );
  }
  for (const stack of stage.haystacks) {
    const d = stack.r + margin;
    nodes.push(
      { x: stack.x - d, y: stack.y - d },
      { x: stack.x + d, y: stack.y - d },
      { x: stack.x - d, y: stack.y + d },
      { x: stack.x + d, y: stack.y + d },
    );
  }
  for (const node of nodes) {
    node.x = Math.min(Math.max(node.x, 20), FIELD.width - 20);
    node.y = Math.min(Math.max(node.y, 20), FIELD.height - 20);
  }
  const count = nodes.length;
  const best = new Array(count).fill(Infinity);
  const prev = new Array(count).fill(-1);
  const done = new Array(count).fill(false);
  best[0] = 0;
  for (let iter = 0; iter < count; iter += 1) {
    let u = -1;
    let nearest = Infinity;
    for (let i = 0; i < count; i += 1) {
      if (!done[i] && best[i] < nearest) {
        nearest = best[i];
        u = i;
      }
    }
    if (u === -1) break;
    done[u] = true;
    if (u === 1) break;
    for (let v = 0; v < count; v += 1) {
      if (done[v] || v === u) continue;
      if (!segmentClear(nodes[u].x, nodes[u].y, nodes[v].x, nodes[v].y, stage, pad)) continue;
      const w = Math.hypot(nodes[v].x - nodes[u].x, nodes[v].y - nodes[u].y);
      if (best[u] + w < best[v]) {
        best[v] = best[u] + w;
        prev[v] = u;
      }
    }
  }
  if (!Number.isFinite(best[1])) return [{ x: toX, y: toY }];
  const points = [];
  let cur = 1;
  while (cur !== 0 && cur !== -1) {
    points.unshift(nodes[cur]);
    cur = prev[cur];
  }
  return points;
}
