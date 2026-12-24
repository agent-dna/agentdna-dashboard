/*
 * The artwork on the navy panel: the DNA strand of the logo, on the same diagonal, drawn as fine lines that run
 * from the dashboard's indigo at the back to near white at the front. From the design's `login-art.js`.
 */

type Rgb = [number, number, number];
/** x, y, depth (-1 back to 1 front) and the scale at that depth. */
type Point = [x: number, y: number, z: number, scale: number];

const TAU = Math.PI * 2;
const BACK: Rgb = [70, 82, 190];
const FRONT: Rgb = [232, 234, 255];
const LINES = 20;
const WIDE = 0.42;
const GROOVE = Math.PI * 0.86;
const TILT = (-52 * Math.PI) / 180;
const STEP = 7;
// 28 depths × 5 edge strengths, one stroke each, so a frame stays cheap.
const DEPTHS = 28;
const EDGES = 5;

const ux = Math.cos(TILT);
const uy = Math.sin(TILT);
const clamp = (value: number) => Math.max(-1, Math.min(1, value));
const depthOf = (z: number) =>
  Math.max(0, Math.min(DEPTHS - 1, Math.floor(((z + 1) / 2) * DEPTHS)));

function addLine(paths: Map<number, Path2D>, key: number, from: Point, to: Point) {
  const path = paths.get(key) ?? new Path2D();
  paths.set(key, path);
  path.moveTo(from[0], from[1]);
  path.lineTo(to[0], to[1]);
}

export function drawStrand(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  rotation: number,
) {
  if (!width || !height) return;
  context.clearRect(0, 0, width, height);

  const radius = Math.min(width, height) * 0.235;
  const length = Math.hypot(width, height) * 0.62;
  const twist = TAU / (radius * 5.2);
  const focal = radius * 6;
  const centerX = width * 0.54;
  const centerY = height * 0.45;

  const pointAt = (t: number, phase: number, r: number): Point => {
    const angle = twist * t + phase;
    const z = clamp((Math.sin(angle) * r) / radius);
    const scale = focal / (focal - z * radius);
    const across = Math.cos(angle) * r;
    return [
      centerX + (ux * t - uy * across) * scale,
      centerY + (uy * t + ux * across) * scale,
      z,
      scale,
    ];
  };

  const lines = new Map<number, Path2D>();
  const rungs = new Map<number, Path2D>();
  const dots = new Map<number, Point[]>();

  for (const side of [0, 1])
    for (let line = 0; line < LINES; line++) {
      const u = (line / (LINES - 1)) * 2 - 1;
      const edge = Math.min(EDGES - 1, Math.floor(Math.abs(u) * EDGES));
      const phase = rotation + side * GROOVE + u * WIDE;
      const r = radius * (1 + 0.1 * u);
      let from = pointAt(-length, phase, r);
      for (let t = -length + STEP; t < length + STEP; t += STEP) {
        const to = pointAt(t, phase, r);
        addLine(lines, depthOf((from[2] + to[2]) / 2) * EDGES + edge, from, to);
        from = to;
      }
    }

  const gap = radius * 0.26;
  const pieces = 14;
  for (let i = Math.floor(-length / gap); i < length / gap; i++) {
    const a = pointAt(i * gap, rotation, radius * 0.94);
    const b = pointAt(i * gap, rotation + GROOVE, radius * 0.94);
    const between = (f: number): Point => [
      a[0] + (b[0] - a[0]) * f,
      a[1] + (b[1] - a[1]) * f,
      a[2] + (b[2] - a[2]) * f,
      a[3] + (b[3] - a[3]) * f,
    ];
    for (let piece = 0; piece < pieces; piece++) {
      const from = between(piece / pieces);
      const to = between((piece + 1) / pieces);
      addLine(rungs, depthOf((from[2] + to[2]) / 2), from, to);
    }
    for (const end of [a, b]) {
      const depth = depthOf(end[2]);
      dots.set(depth, [...(dots.get(depth) ?? []), end]);
    }
  }

  // Back to front.
  for (let depth = 0; depth < DEPTHS; depth++) {
    const f = (depth + 0.5) / DEPTHS;
    const mix = Math.pow(f, 1.3);
    const color = BACK.map((back, i) => Math.floor(back + ((FRONT[i] ?? back) - back) * mix)).join(
      ",",
    );
    const alpha = 0.2 + 0.75 * Math.pow(f, 1.6);
    const scale = focal / (focal - (f * 2 - 1) * radius);

    const rung = rungs.get(depth);
    if (rung) {
      context.strokeStyle = `rgba(${color},${alpha * 0.55})`;
      context.lineWidth = scale;
      context.stroke(rung);
    }
    for (let edge = 0; edge < EDGES; edge++) {
      const line = lines.get(depth * EDGES + edge);
      if (!line) continue;
      const u = (edge + 0.5) / EDGES;
      context.strokeStyle = `rgba(${color},${alpha * (1 - 0.55 * u * u)})`;
      context.lineWidth = 0.9 * scale;
      context.stroke(line);
    }
    const ends = dots.get(depth);
    if (ends) {
      context.fillStyle = `rgba(${color},${Math.min(1, alpha * 1.3)})`;
      context.beginPath();
      for (const [x, y, , size] of ends) {
        context.moveTo(x + 2.6 * size, y);
        context.arc(x, y, 2.6 * size, 0, TAU);
      }
      context.fill();
    }
  }
}
