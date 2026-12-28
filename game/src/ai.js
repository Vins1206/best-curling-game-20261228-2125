// Button House — the skip's brain: shot selection for the CPU team and
// the suggested call shown to the player. A shot is an angle, a weight
// (delivery speed) and a turn; the aim solver bends the line for curl.

import { DIFFICULTIES, SHEET } from './config.js';
import { countEnd, distanceToTee, isInHouse, isMoving, makeStone, stepStone } from './physics.js';

// Where an unswept stone thrown from the hack at this angle/weight/turn
// would stop on empty ice.
export function simulateStop(angle, speed, spin) {
  const ghost = makeStone(-1, SHEET.hackX, SHEET.centerY);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin;
  for (let step = 0; step < 120 * 16 && isMoving(ghost); step++) {
    stepStone(ghost, 1 / 120, 0);
  }
  return { x: ghost.x, y: ghost.y };
}

// Find the delivery angle whose curling line finishes on the target.
// Each pass measures the miss across the sheet and nudges the line.
export function solveAim(targetX, targetY, speed, spin) {
  let angle = Math.atan2(targetY - SHEET.centerY, targetX - SHEET.hackX);
  for (let pass = 0; pass < 7; pass++) {
    const end = simulateStop(angle, speed, spin);
    const missAcross = targetY - end.y;
    if (Math.abs(missAcross) < 1.5) break;
    angle += (missAcross / Math.max(300, targetX - SHEET.hackX)) * 0.92;
  }
  return angle;
}

function gauss() {
  return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
}

function shotStoneOf(stones, team) {
  const theirs = stones
    .filter((s) => s.alive && s.team === team && isInHouse(s))
    .sort((a, b) => distanceToTee(a) - distanceToTee(b));
  return theirs[0] || null;
}

function guardBlocking(stones, target) {
  return stones.some(
    (s) =>
      s.alive &&
      s.x > SHEET.farHogX &&
      s.x < SHEET.teeX - 70 &&
      Math.abs(s.y - target.y) < 46,
  );
}

// Pick a shot for `team`. `stonesLeft` counts this team's stones still to
// throw including this one; `hasHammer` says who throws last this end.
export function chooseShot(team, stones, stonesLeft, hasHammer, smart = 1) {
  const standing = countEnd(stones);
  const myShot = shotStoneOf(stones, team);
  const oppShot = shotStoneOf(stones, 1 - team);
  const lastStone = stonesLeft <= 1;
  const clever = Math.random() < smart;

  let call;
  let targetX;
  let targetY;
  let speed;
  let spin = Math.random() < 0.5 ? -1 : 1;

  if (oppShot && clever && (!lastStone || !hasHammer || standing.points >= 2)) {
    // Peel the shot stone out of the house. If a guard sits on the line,
    // freeze onto the shot stone instead of crashing through the guard.
    if (guardBlocking(stones, oppShot) && !lastStone) {
      call = 'Freeze to shot stone';
      targetX = oppShot.x - 40;
      targetY = oppShot.y;
      speed = 287;
    } else {
      call = 'Takeout on shot stone';
      targetX = oppShot.x;
      targetY = oppShot.y;
      speed = 452 + Math.random() * 46;
    }
    spin = oppShot.y <= SHEET.centerY ? 1 : -1;
  } else if (myShot && clever && !lastStone) {
    // Sitting shot: put a guard on the line the opponent must throw.
    call = 'Guard out front';
    targetX = SHEET.farHogX + 46;
    targetY = SHEET.centerY + (myShot.y - SHEET.centerY) * 0.55;
    speed = 258;
    spin = targetY <= SHEET.centerY ? -1 : 1;
  } else if (myShot && standing.team === team && standing.points >= 1 && clever) {
    // Already counting: draw a second stone in behind the first.
    call = 'Draw for two';
    targetX = SHEET.teeX + 18;
    targetY = SHEET.centerY + (myShot.y <= SHEET.centerY ? 44 : -44);
    speed = 292;
  } else {
    // Open house, or last stone with hammer chasing the point: draw to
    // the button, shaded to whichever side is emptier.
    call = lastStone && hasHammer ? 'Draw for the point' : 'Draw to the button';
    const crowdedAbove = stones.some(
      (s) => s.alive && isInHouse(s) && s.y < SHEET.centerY - 10,
    );
    targetX = SHEET.teeX;
    targetY = SHEET.centerY + (crowdedAbove ? 30 : -30);
    speed = 289;
    spin = targetY <= SHEET.centerY ? 1 : -1;
  }

  return { call, angle: solveAim(targetX, targetY, speed, spin), speed, spin, targetX, targetY };
}

// The CPU throws the skip's call with human error scaled by difficulty.
export function cpuDelivery(team, stones, stonesLeft, hasHammer, difficultyKey) {
  const level = DIFFICULTIES[difficultyKey] || DIFFICULTIES.pro;
  const shot = chooseShot(team, stones, stonesLeft, hasHammer, level.smart);
  shot.angle += gauss() * level.aimError;
  shot.speed *= 1 + gauss() * level.powerError;
  return shot;
}
