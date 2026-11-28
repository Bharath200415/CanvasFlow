import type { Point } from "../classes/Shapes/Point";

export function rotateVector(dx: number, dy: number, angle: number): Point {
  if (angle === 0) return { x: dx, y: dy };
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: dx * cos - dy * sin,
    y: dx * sin + dy * cos,
  };
}

export function rotatePoint(
  px: number,
  py: number,
  cx: number,
  cy: number,
  angle: number,
): Point {
  if (angle === 0) return { x: px, y: py };
  const rotated = rotateVector(px - cx, py - cy, angle);
  return { x: cx + rotated.x, y: cy + rotated.y };
}

export function unrotatePoint(
  px: number,
  py: number,
  cx: number,
  cy: number,
  angle: number,
): Point {
  return rotatePoint(px, py, cx, cy, -angle);
}

export function applyRotationToCtx(
  ctx: CanvasRenderingContext2D,
  rect: [number, number, number, number],
  angle: number,
) {
  if (angle === 0) return;
  const cx = (rect[0] + rect[2]) / 2;
  const cy = (rect[1] + rect[3]) / 2;
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.translate(-cx, -cy);
}

export function isPointInRotatedRect(
  px: number,
  py: number,
  rect: [number, number, number, number],
  angle: number,
): boolean {
  const [sx, sy, ex, ey] = rect;
  const cx = (sx + ex) / 2;
  const cy = (sy + ey) / 2;
  const local = unrotatePoint(px, py, cx, cy, angle);
  return local.x >= sx && local.x <= ex && local.y >= sy && local.y <= ey;
}

export function getRotatedAABB(
  rect: [number, number, number, number],
  angle: number,
): [number, number, number, number] {
  const [sx, sy, ex, ey] = rect;
  if (angle === 0) return [sx, sy, ex, ey];

  const cx = (sx + ex) / 2;
  const cy = (sy + ey) / 2;
  const corners = [
    rotatePoint(sx, sy, cx, cy, angle),
    rotatePoint(ex, sy, cx, cy, angle),
    rotatePoint(ex, ey, cx, cy, angle),
    rotatePoint(sx, ey, cx, cy, angle),
  ];

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of corners) {
    if (c.x < minX) minX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.x > maxX) maxX = c.x;
    if (c.y > maxY) maxY = c.y;
  }
  return [minX, minY, maxX, maxY];
}
