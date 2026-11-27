// Gobble Run — everything the player sees, drawn on one canvas.
// Original art only: the turkey, the farmer, the dog, the farm and the kitchen
// are all shapes and colours from this file, in one autumn palette.
import { FIELD, LIVES, STAGES, TURKEY } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let decorations = null;
  let decorationStage = -1;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
  }

  function fit() {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
  }

  function stageDecorations(stageIndex) {
    if (decorationStage === stageIndex && decorations) return decorations;
    const rng = createRandom(20261127 + stageIndex * 7919);
    const leaves = [];
    for (let i = 0; i < 46; i += 1) {
      leaves.push({ x: rng.range(10, FIELD.width - 10), y: rng.range(10, FIELD.height - 10), r: rng.range(3, 7), a: rng.range(0, 6.28), c: rng.pick(['#d97b2f', '#c0392b', '#e8a33d', '#8a5a2b']) });
    }
    const pumpkins = [];
    for (let i = 0; i < 5; i += 1) {
      pumpkins.push({ x: rng.range(50, FIELD.width - 50), y: rng.range(50, FIELD.height - 50), r: rng.range(12, 18) });
    }
    decorations = { leaves, pumpkins };
    decorationStage = stageIndex;
    return decorations;
  }

  function drawGround(state) {
    const stage = state.stage;
    ctx.fillStyle = stage.ground;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // A quiet checker so the ground reads as a place, not a flat colour.
    ctx.fillStyle = stage.groundAlt;
    const tile = 60;
    for (let y = 0; y < FIELD.height / tile; y += 1) {
      for (let x = 0; x < FIELD.width / tile; x += 1) {
        if ((x + y) % 2 === 0) ctx.fillRect(x * tile, y * tile, tile, tile);
      }
    }
    // The dirt path from the start corner toward the gate.
    ctx.strokeStyle = stage.path;
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(stage.start.x, stage.start.y);
    ctx.lineTo(FIELD.width * 0.45, FIELD.height * 0.62);
    ctx.lineTo(FIELD.width * 0.72, FIELD.height * 0.35);
    ctx.lineTo(stage.gate.x + stage.gate.w / 2, stage.gate.y + stage.gate.h / 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 34;
    ctx.setLineDash([2, 26]);
    ctx.stroke();
    ctx.setLineDash([]);

    const decor = stageDecorations(state.stageIndex);
    for (const leaf of decor.leaves) {
      ctx.save();
      ctx.translate(leaf.x, leaf.y);
      ctx.rotate(leaf.a);
      ctx.fillStyle = leaf.c;
      ctx.beginPath();
      ctx.ellipse(0, 0, leaf.r, leaf.r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const p of decor.pumpkins) {
      ctx.fillStyle = '#e07b28';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r, p.r * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b85c14';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.r * 0.8);
      ctx.lineTo(p.x, p.y + p.r * 0.8);
      ctx.stroke();
      ctx.fillStyle = '#5d8a3c';
      ctx.fillRect(p.x - 2, p.y - p.r - 6, 4, 8);
    }
  }

  function drawFences(stage) {
    for (const fence of stage.fences) {
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(fence.x, fence.y, fence.w, fence.h);
      ctx.fillStyle = '#a9743c';
      const horizontal = fence.w > fence.h;
      const posts = Math.max(2, Math.floor((horizontal ? fence.w : fence.h) / 46));
      for (let i = 0; i <= posts; i += 1) {
        const t = i / posts;
        const px = horizontal ? fence.x + t * fence.w : fence.x + fence.w / 2;
        const py = horizontal ? fence.y + fence.h / 2 : fence.y + t * fence.h;
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(fence.x, fence.y, fence.w, fence.h);
    }
  }

  function drawHaystack(stack, wobble) {
    ctx.save();
    ctx.translate(stack.x, stack.y);
    if (wobble) ctx.rotate(Math.sin(wobble * 6) * 0.03);
    ctx.fillStyle = '#e8c33d';
    ctx.beginPath();
    ctx.moveTo(-stack.r, 10);
    ctx.quadraticCurveTo(0, -stack.r * 1.5, stack.r, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * stack.r * 0.32, -stack.r * 0.9 + Math.abs(i) * 6);
      ctx.lineTo(i * stack.r * 0.32, 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawOven(oven, time) {
    const flicker = 0.75 + Math.sin(time * 9 + oven.x) * 0.25;
    ctx.fillStyle = `rgba(255, ${Math.floor(120 * flicker)}, 20, ${0.35 * flicker})`;
    ctx.fillRect(oven.x - 14, oven.y - 14, oven.w + 28, oven.h + 28);
    ctx.fillStyle = '#3d3d3d';
    roundRect(ctx, oven.x, oven.y, oven.w, oven.h, 8);
    ctx.fill();
    ctx.fillStyle = '#1c1c1c';
    roundRect(ctx, oven.x + 14, oven.y + 16, oven.w - 28, oven.h - 32, 6);
    ctx.fill();
    ctx.fillStyle = `rgba(255, ${Math.floor(140 + 60 * flicker)}, 30, 0.95)`;
    ctx.beginPath();
    ctx.moveTo(oven.x + 24, oven.y + oven.h - 22);
    ctx.quadraticCurveTo(oven.x + oven.w / 2, oven.y + 8, oven.x + oven.w - 24, oven.y + oven.h - 22);
    ctx.closePath();
    ctx.fill();
  }

  // Oven labels are drawn after the fences, so a fence never crosses
  // through the middle of the text.
  function drawOvenLabel(oven) {
    // The label sits below the oven: the top oven's label would hide under the
    // HUD. A dark backing keeps it readable where a fence crosses behind it.
    const label = 'HOT OVEN — KEEP OUT!';
    ctx.font = 'bold 15px Georgia, serif';
    const labelW = ctx.measureText(label).width + 16;
    const labelX = oven.x + oven.w / 2 - labelW / 2;
    const labelY = oven.y + oven.h + 8;
    ctx.fillStyle = 'rgba(30, 20, 10, 0.7)';
    roundRect(ctx, labelX, labelY, labelW, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#f5e9c8';
    ctx.textAlign = 'center';
    ctx.fillText(label, oven.x + oven.w / 2, labelY + 16);
  }

  function drawGate(gate, time, state) {
    const open = state.cornEaten >= state.cornNeeded;
    const glow = 0.5 + Math.sin(time * 2.4) * 0.2;
    ctx.fillStyle = open ? `rgba(120, 220, 120, ${glow * 0.35})` : 'rgba(120, 120, 120, 0.18)';
    ctx.fillRect(gate.x - 10, gate.y - 10, gate.w + 20, gate.h + 20);
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(gate.x - 8, gate.y, 10, gate.h);
    ctx.fillRect(gate.x + gate.w - 2, gate.y, 10, gate.h);
    ctx.fillRect(gate.x - 8, gate.y - 6, gate.w + 16, 12);
    ctx.fillStyle = open ? '#2f7d32' : '#5d4a32';
    ctx.fillRect(gate.x + 2, gate.y + 8, gate.w - 4, gate.h - 8);
    if (open) {
      ctx.fillStyle = '#a5d6a7';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(gate.x + 14 + i * 18, gate.y + 26, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // A padlock and the corn still owed, so the lock reads at a glance.
      ctx.fillStyle = '#d7c48a';
      roundRect(ctx, gate.x + gate.w / 2 - 11, gate.y + 30, 22, 18, 3);
      ctx.fill();
      ctx.strokeStyle = '#d7c48a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(gate.x + gate.w / 2, gate.y + 30, 7, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#1c1c1c';
      ctx.beginPath();
      ctx.arc(gate.x + gate.w / 2, gate.y + 39, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff8e1';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(gate.label, gate.x + gate.w / 2, gate.y + gate.h + 18);
    if (!open) {
      // Right-aligned to the field edge: centred on the gate it would run off the screen.
      ctx.fillStyle = '#ffe9b0';
      ctx.font = 'bold 12px Georgia, serif';
      ctx.textAlign = 'right';
      ctx.fillText(`LOCKED — CORN ${state.cornEaten}/${state.cornNeeded}`, FIELD.width - 14, gate.y + gate.h + 34);
    }
  }

  function drawCorn(cob, golden, time) {
    const bob = Math.sin(time * 3 + cob.bob) * 2;
    ctx.save();
    ctx.translate(cob.x, cob.y + bob);
    if (golden) {
      ctx.fillStyle = 'rgba(255, 215, 0, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 18 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = golden ? '#ffd700' : '#f2c230';
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 13, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = golden ? '#b8860b' : '#c99a1e';
    ctx.lineWidth = 1.5;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 4 - 2, -10);
      ctx.lineTo(i * 4 + 2, 10);
      ctx.stroke();
    }
    ctx.fillStyle = '#4e9a3d';
    ctx.beginPath();
    ctx.moveTo(-8, 6);
    ctx.lineTo(-14, 16);
    ctx.lineTo(-2, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawKnife(knife) {
    ctx.save();
    ctx.translate(knife.x, knife.y);
    ctx.rotate(knife.angle);
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8a97a5';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#5b3a1e';
    ctx.fillRect(-18, -3, 9, 6);
    ctx.restore();
  }

  function drawTurkey(turkey, time) {
    const bob = turkey.moving ? Math.sin(time * 14) * 2 : Math.sin(time * 3) * 1;
    const flip = turkey.facingX < 0 ? -1 : 1;
    ctx.save();
    ctx.translate(turkey.x, turkey.y + bob * 0.4);
    if (turkey.invuln > 0 && turkey.dashTime <= 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.35;
    if (turkey.hidden) ctx.globalAlpha = 0.45;
    ctx.scale(flip, 1);
    // Tail fan.
    ctx.fillStyle = '#a85b1e';
    for (let i = -2; i <= 2; i += 1) {
      ctx.save();
      ctx.rotate(i * 0.38);
      ctx.beginPath();
      ctx.ellipse(-14, -6, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#7a3f12';
    for (let i = -2; i <= 2; i += 1) {
      ctx.save();
      ctx.rotate(i * 0.38);
      ctx.beginPath();
      ctx.ellipse(-24, -8, 5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Body.
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a9743c';
    ctx.beginPath();
    ctx.ellipse(2, 3, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wing.
    ctx.fillStyle = '#6e451f';
    ctx.beginPath();
    ctx.ellipse(-2, 1, 9, 6, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Neck and head.
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(10, -16, 7, 14);
    ctx.fillStyle = '#c98a4b';
    ctx.beginPath();
    ctx.arc(14, -18, 8, 0, Math.PI * 2);
    ctx.fill();
    // Beak, wattle, eye.
    ctx.fillStyle = '#e8a33d';
    ctx.beginPath();
    ctx.moveTo(20, -20);
    ctx.lineTo(28, -17);
    ctx.lineTo(20, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d9382b';
    ctx.beginPath();
    ctx.ellipse(19, -12, 3, 5, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath();
    ctx.arc(16, -20, 2, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = '#e8a33d';
    ctx.lineWidth = 2.5;
    const step = turkey.moving ? Math.sin(time * 14) * 4 : 0;
    ctx.beginPath();
    ctx.moveTo(-4, 12);
    ctx.lineTo(-4 + step, 19);
    ctx.moveTo(6, 12);
    ctx.lineTo(6 - step, 19);
    ctx.stroke();
    ctx.restore();
  }

  function drawFarmer(farmer, time) {
    const walking = farmer.mode !== 'patrol' || Math.sin(time * 2) > 0;
    const bob = walking ? Math.sin(time * 10) * 1.5 : 0;
    ctx.save();
    ctx.translate(farmer.x, farmer.y + bob * 0.4);
    if (farmer.windup > 0 && Math.floor(time * 14) % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 60, 40, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();
    }
    // Legs and overalls.
    ctx.fillStyle = '#2e4a7a';
    ctx.fillRect(-8, 4, 7, 14);
    ctx.fillRect(2, 4, 7, 14);
    ctx.fillStyle = '#c0392b';
    roundRect(ctx, -12, -12, 24, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#2e4a7a';
    ctx.fillRect(-9, -12, 18, 8);
    // Arms and pitchfork.
    ctx.strokeStyle = '#e8b88a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(10, -6);
    ctx.lineTo(18, 4);
    ctx.stroke();
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(18, 10);
    ctx.lineTo(26, -22);
    ctx.stroke();
    ctx.strokeStyle = '#b9c4cc';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(26 + i * 4, -22);
      ctx.lineTo(26 + i * 4, -30);
      ctx.stroke();
    }
    // Head and straw hat.
    ctx.fillStyle = '#e8b88a';
    ctx.beginPath();
    ctx.arc(0, -20, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c33d';
    ctx.beginPath();
    ctx.ellipse(0, -26, 15, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-8, -34, 16, 8);
    // Moustache and eyes.
    ctx.fillStyle = '#5b3a1e';
    ctx.fillRect(-6, -18, 12, 3);
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath();
    ctx.arc(-3.5, -22, 1.5, 0, Math.PI * 2);
    ctx.arc(3.5, -22, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // The "!" that says the farmer has seen you.
    if (farmer.mode === 'chase' || farmer.alert > 0.55) {
      ctx.save();
      ctx.translate(farmer.x, farmer.y - 52 + Math.sin(time * 6) * 2);
      ctx.fillStyle = '#d9382b';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, 0);
      ctx.restore();
    }
    if (farmer.windup > 0) {
      ctx.save();
      ctx.translate(farmer.x, farmer.y - 52);
      ctx.fillStyle = '#d9382b';
      ctx.font = 'bold 15px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('THROWING!', 0, 0);
      ctx.restore();
    }
    if (farmer.winded) {
      ctx.save();
      ctx.translate(farmer.x, farmer.y - 52);
      ctx.fillStyle = '#ffe9b0';
      ctx.font = 'bold 14px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('WINDED…', 0, 0);
      ctx.restore();
    }
  }

  function drawDog(dog, time) {
    const bob = Math.sin(time * 12) * 1.5;
    ctx.save();
    ctx.translate(dog.x, dog.y + bob * 0.4);
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(13, -6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -12);
    ctx.lineTo(6, -19);
    ctx.lineTo(11, -12);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, -12);
    ctx.lineTo(15, -19);
    ctx.lineTo(18, -12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d9a066';
    ctx.beginPath();
    ctx.ellipse(15, -3, 5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath();
    ctx.arc(19, -7, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a4a21';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-13, -2);
    ctx.quadraticCurveTo(-20, -8 - Math.sin(time * 8) * 3, -18, -14);
    ctx.stroke();
    ctx.restore();
    if (dog.mode === 'chase') {
      ctx.save();
      ctx.translate(dog.x, dog.y - 30);
      ctx.fillStyle = '#d9382b';
      ctx.font = 'bold 20px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', 0, 0);
      ctx.restore();
    }
  }

  function drawHud(state, best) {
    // Top bar.
    ctx.fillStyle = 'rgba(30, 20, 10, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, 46);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`SCORE ${state.score}`, 14, 30);
    ctx.textAlign = 'center';
    ctx.fillText(`${state.stageIndex + 1}/3  ${state.stage.name.toUpperCase()}`, FIELD.width / 2, 30);
    ctx.textAlign = 'right';
    let hearts = '';
    for (let i = 0; i < LIVES; i += 1) hearts += i < state.lives ? '♥ ' : '♡ ';
    ctx.fillStyle = '#ff6b5e';
    ctx.font = '20px Georgia, serif';
    ctx.fillText(hearts, FIELD.width - 14, 30);
    // Stamina and dash, under the best score on the left: the gate lives in
    // the top-right corner, so nothing may sit there.
    const barX = 14;
    const barY = 76;
    ctx.fillStyle = 'rgba(30, 20, 10, 0.6)';
    roundRect(ctx, barX, barY, 150, 10, 5);
    ctx.fill();
    ctx.fillStyle = state.turkey.stamina > 25 ? '#7ed957' : '#e8a33d';
    const staminaW = 150 * (state.turkey.stamina / 100);
    if (staminaW > 0) {
      roundRect(ctx, barX, barY, staminaW, 10, 5);
      ctx.fill();
    }
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '11px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('SPRINT', barX + 158, barY + 9);
    ctx.fillStyle = state.turkey.dashCd <= 0 ? '#7ed957' : '#9a8a76';
    ctx.fillText(state.turkey.dashCd <= 0 ? 'DASH READY (SPACE)' : 'DASH…', barX, barY + 26);
    // Best score.
    ctx.fillStyle = '#ffe9b0';
    ctx.font = '13px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`BEST ${best}`, 14, 64);
    // Distance to the gate, bottom centre.
    const dw = 300;
    const dx = (FIELD.width - dw) / 2;
    const dy = FIELD.height - 26;
    ctx.fillStyle = 'rgba(30, 20, 10, 0.6)';
    roundRect(ctx, dx, dy, dw, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#7ed957';
    roundRect(ctx, dx, dy, dw * state.distance, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.textAlign = 'center';
    const gateOpen = state.cornEaten >= state.cornNeeded;
    ctx.fillText(gateOpen ? '— GATE OPEN — TO FREEDOM —' : `— GATE LOCKED: CORN ${state.cornEaten}/${state.cornNeeded} —`, FIELD.width / 2, dy - 6);
    // Spotted flash.
    if (state.spottedFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.9, state.spottedFlash);
      ctx.fillStyle = '#d9382b';
      ctx.font = 'bold 34px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('SPOTTED!', FIELD.width / 2, 110);
      ctx.restore();
    }
    // Hide hint when a haystack is near.
    if (!state.turkey.hidden && state.stage.haystacks.some((s) => Math.hypot(state.turkey.x - s.x, state.turkey.y - s.y) < s.r + 26)) {
      ctx.fillStyle = '#ffe9b0';
      ctx.font = 'bold 14px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('Press E to HIDE in the haystack', FIELD.width / 2, FIELD.height - 44);
    }
    if (state.turkey.hidden) {
      ctx.fillStyle = '#ffe9b0';
      ctx.font = 'bold 14px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('HIDDEN… move to slip out', FIELD.width / 2, FIELD.height - 44);
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(28, 18, 8, 0.82)';
    roundRect(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = '#e8a33d';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(40, 24, 8, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(180, 84, 600, 420);
    ctx.fillStyle = '#e8a33d';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOBBLE RUN', FIELD.width / 2, 160);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'italic 20px Georgia, serif';
    ctx.fillText('The Great Turkey Escape', FIELD.width / 2, 194);
    ctx.fillStyle = '#fff8e1';
    ctx.font = '16px Georgia, serif';
    ctx.fillText('Thanksgiving is coming. The farmer wants dinner.', FIELD.width / 2, 232);
    ctx.fillText('You are dinner — unless you reach the forest.', FIELD.width / 2, 256);
    ctx.font = '15px Georgia, serif';
    ctx.fillStyle = '#ffd98a';
    const lines = [
      'MOVE  Arrow keys / WASD  •  SPRINT  Hold Shift (noisy!)',
      'DASH  Space — a quick burst, briefly untouchable',
      'HIDE  E near a haystack — the farmer loses your trail',
      'GRAB 5 corn to unlock each gate  •  DODGE thrown carving knives',
      'ESCAPE through 3 places: Farmyard → Barn → Kitchen',
    ];
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, 296 + i * 24));
    ctx.fillStyle = '#7ed957';
    ctx.font = 'bold 22px Georgia, serif';
    const blink = Math.floor(state.time * 2) % 2 === 0;
    if (blink) ctx.fillText('▶  PRESS SPACE OR CLICK TO RUN  ◀', FIELD.width / 2, 440);
    if (best > 0) {
      ctx.fillStyle = '#ffe9b0';
      ctx.font = '15px Georgia, serif';
      ctx.fillText(`Best escape so far: ${best} points`, FIELD.width / 2, 472);
    }
    ctx.fillStyle = '#c9a86a';
    ctx.font = '13px Georgia, serif';
    ctx.fillText('M mute  •  P pause  •  an original game, drawn and coded by hand', FIELD.width / 2, 496);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(20, 12, 4, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(330, 220, 300, 150);
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', FIELD.width / 2, 278);
    ctx.font = '16px Georgia, serif';
    ctx.fillText('Press P or Space to keep running', FIELD.width / 2, 316);
    ctx.fillText('M mute  •  R restart the run', FIELD.width / 2, 340);
  }

  function drawOver(state, best) {
    const escaped = state.over === 'escaped';
    ctx.fillStyle = escaped ? 'rgba(20, 60, 20, 0.5)' : 'rgba(60, 10, 5, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(210, 110, 540, 380);
    ctx.textAlign = 'center';
    if (escaped) {
      ctx.fillStyle = '#7ed957';
      ctx.font = 'bold 52px Georgia, serif';
      ctx.fillText('ESCAPED!', FIELD.width / 2, 190);
      ctx.fillStyle = '#ffe9b0';
      ctx.font = 'italic 20px Georgia, serif';
      ctx.fillText('Freedom tastes sweet — and it is not you.', FIELD.width / 2, 226);
      ctx.font = '17px Georgia, serif';
      ctx.fillText('You slipped the farmyard, the barn and the kitchen,', FIELD.width / 2, 268);
      ctx.fillText('and the forest is yours. Happy Thanksgiving!', FIELD.width / 2, 292);
    } else {
      ctx.fillStyle = '#ff6b5e';
      ctx.font = 'bold 52px Georgia, serif';
      ctx.fillText('CAUGHT!', FIELD.width / 2, 190);
      ctx.fillStyle = '#ffe9b0';
      ctx.font = 'italic 20px Georgia, serif';
      ctx.fillText('The farmer has his Thanksgiving dinner.', FIELD.width / 2, 226);
      ctx.font = '17px Georgia, serif';
      ctx.fillText('The oven was already warm. Next time, run sooner,', FIELD.width / 2, 268);
      ctx.fillText('hide better — and never trust a quiet farmyard.', FIELD.width / 2, 292);
    }
    ctx.fillStyle = '#fff8e1';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText(`SCORE  ${state.score}`, FIELD.width / 2, 344);
    ctx.font = '16px Georgia, serif';
    ctx.fillStyle = '#ffd98a';
    const distanceRun = state.over === 'escaped' ? 100 : Math.round(state.distance * 100);
    ctx.fillText(`Best: ${best}   •   Distance run: ${distanceRun}% to freedom`, FIELD.width / 2, 376);
    const blink = Math.floor(state.time * 2) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#7ed957';
      ctx.font = 'bold 20px Georgia, serif';
      ctx.fillText('▶  PRESS SPACE OR CLICK TO RUN AGAIN  ◀', FIELD.width / 2, 428);
    }
  }

  function draw(state, screen, best) {
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#20140a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    fit();
    drawGround(state);
    for (const oven of state.stage.ovens) drawOven(oven, state.time);
    drawGate(state.stage.gate, state.time, state);
    drawFences(state.stage);
    for (const oven of state.stage.ovens) drawOvenLabel(oven);
    for (const stack of state.stage.haystacks) drawHaystack(stack, 0);
    for (const cob of state.corn) if (!cob.taken) drawCorn(cob, false, state.time);
    for (const cob of state.golden) if (!cob.taken) drawCorn(cob, true, state.time);
    for (const knife of state.knives) drawKnife(knife);
    if (state.dog) drawDog(state.dog, state.time);
    drawFarmer(state.farmer, state.time);
    drawTurkey(state.turkey, state.time);
    if (state.turkey.hidden) {
      const stack = state.stage.haystacks.find((s) => Math.hypot(state.turkey.x - s.x, state.turkey.y - s.y) < s.r + 26);
      if (stack) drawHaystack(stack, state.time);
    }
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, best);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  return { draw, resize };
}
