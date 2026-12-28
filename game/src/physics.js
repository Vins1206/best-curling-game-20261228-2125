// Button House — stone physics: slide, curl, sweeping and collisions.
// Pure functions over plain stone objects, so the same code drives the
// live game, the aim preview and the headless tuning tests.

import { PHYSICS, SHEET, STONE_RADIUS } from './config.js';

export function makeStone(team, x, y) {
  return {
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0, // -1 counter-clockwise turn, +1 clockwise, 0 none
    angle: Math.random() * Math.PI * 2,
    alive: true,
    delivered: false,
    touchedStone: false,
  };
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function isMoving(stone) {
  return stone.alive && stoneSpeed(stone) > PHYSICS.stopSpeed;
}

// Advance one stone by dt seconds. sweep is 0..1: hard sweeping cuts the
// friction and mostly kills the curl, which is how a draw is stretched
// onto the button or held straight past a guard.
export function stepStone(stone, dt, sweep = 0) {
  const speed = stoneSpeed(stone);
  if (speed <= PHYSICS.stopSpeed) {
    stone.vx = 0;
    stone.vy = 0;
    return;
  }
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;

  // Curl: the turn bites harder as the stone slows, so most of the bend
  // happens in the last third of the slide, like real ice.
  if (stone.spin !== 0) {
    const bite = Math.min(1.55, Math.max(0.32, 175 / (speed + 45)));
    const curlScale = 1 - sweep * (1 - PHYSICS.sweptCurlScale);
    const lateral = stone.spin * PHYSICS.curlAccel * bite * curlScale;
    // Right-hand perpendicular of travel; a clockwise turn curls right.
    stone.vx += -uy * lateral * dt;
    stone.vy += ux * lateral * dt;
  }

  const frictionScale = 1 - sweep * (1 - PHYSICS.sweptFrictionScale);
  const decel = PHYSICS.friction * frictionScale;
  const next = Math.max(0, speed - decel * dt);
  const keep = next / speed;
  stone.vx *= keep;
  stone.vy *= keep;

  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  stone.angle += stone.spin * dt * 1.6;
}

// Elastic stone-on-stone contact with a whisper of tangential drag, so a
// thin hit rolls the shooter sideways instead of through the target.
// Returns the impact speed of the hardest hit, for the clack sound.
export function collideStones(stones) {
  let hardest = 0;
  const diameter = STONE_RADIUS * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.alive) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distSq = dx * dx + dy * dy;
      if (distSq >= diameter * diameter || distSq === 0) continue;
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = diameter - dist;
      a.x -= (nx * overlap) / 2;
      a.y -= (ny * overlap) / 2;
      b.x += (nx * overlap) / 2;
      b.y += (ny * overlap) / 2;

      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const closing = -(rvx * nx + rvy * ny);
      if (closing <= 0) continue;
      const impulse = ((1 + PHYSICS.restitution) / 2) * closing;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      // Tangential rub: a glancing blow sheds a little sideways pace.
      const tx = -ny;
      const ty = nx;
      const rub = (rvx * tx + rvy * ty) * 0.06;
      a.vx += rub * tx;
      a.vy += rub * ty;
      b.vx -= rub * tx;
      b.vy -= rub * ty;
      a.touchedStone = true;
      b.touchedStone = true;
      hardest = Math.max(hardest, closing);
    }
  }
  return hardest;
}

// A stone is out of play once it is wholly past the back line, touches a
// side line, or leaves the sheet altogether.
export function isOutOfPlay(stone) {
  return (
    stone.x - STONE_RADIUS > SHEET.backLineX ||
    stone.y < SHEET.sideTopY ||
    stone.y > SHEET.sideBottomY ||
    stone.x < SHEET.left - 30
  );
}

export function distanceToTee(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y - SHEET.centerY);
}

export function isInHouse(stone) {
  return stone.alive && distanceToTee(stone) <= SHEET.houseRings[0] + STONE_RADIUS;
}

// Curling scoring: only the team holding shot stone scores, one point for
// each of its stones nearer the button than the opponent's best.
export function countEnd(stones) {
  const inHouse = stones
    .filter(isInHouse)
    .sort((a, b) => distanceToTee(a) - distanceToTee(b));
  if (inHouse.length === 0) return { team: -1, points: 0, counting: [] };
  const scoringTeam = inHouse[0].team;
  const counting = [];
  for (const stone of inHouse) {
    if (stone.team !== scoringTeam) break;
    counting.push(stone);
  }
  return { team: scoringTeam, points: counting.length, counting };
}

// Simulate a delivery on an empty sheet for the dotted aim preview. The
// preview stops where the stone would first meet another stone, so it
// teaches the line without giving away the whole collision.
export function predictPath(startX, startY, angle, speed, spin, stones) {
  const ghost = makeStone(-1, startX, startY);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  const points = [];
  const dt = 1 / 90;
  for (let step = 0; step < 90 * 14; step++) {
    stepStone(ghost, dt, 0);
    if (step % 6 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (!isMoving(ghost)) break;
    let hit = false;
    for (const other of stones) {
      if (!other.alive) continue;
      if (Math.hypot(other.x - ghost.x, other.y - ghost.y) < STONE_RADIUS * 2) {
        hit = true;
        break;
      }
    }
    if (hit || isOutOfPlay(ghost)) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return points;
}
