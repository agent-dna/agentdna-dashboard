/*
 * The light dots on the white card. Smooth random numbers in space and time (Perlin noise) decide how strong
 * each dot is and how far it drifts, so no shape forms. From the design's `login-art.js`.
 */

const TAU = Math.PI * 2;
const GAP = 12;
const SWAY = 3.5;
const DARK = 0.36;
const SHADES = 12;

/** The numbers 0–255 in a fixed random order, twice. */
const mix = (() => {
  let seed = 7;
  const order = Uint8Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    const swap = order[i]!;
    order[i] = order[j]!;
    order[j] = swap;
  }
  return Uint8Array.from({ length: 512 }, (_, i) => order[i & 255]!);
})();

const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function gradient(hash: number, a: number, b: number, c: number) {
  const h = hash & 15;
  const u = h < 8 ? a : b;
  const v = h < 4 ? b : h === 12 || h === 14 ? a : c;
  return (h & 1 ? -u : u) + (h & 2 ? -v : v);
}

function noise(x: number, y: number, z: number) {
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  const cellZ = Math.floor(z);
  const a = x - cellX;
  const b = y - cellY;
  const c = z - cellZ;
  const u = ease(a);
  const v = ease(b);

  const corner = (dx: number, dy: number, dz: number) => {
    const column = mix[(cellX + dx) & 255]! + ((cellY & 255) + dy);
    const hash = mix[(mix[column & 255]! + ((cellZ + dz) & 255)) & 255]!;
    return gradient(hash, a - dx, b - dy, c - dz);
  };
  const layer = (dz: number) =>
    lerp(
      lerp(corner(0, 0, dz), corner(1, 0, dz), u),
      lerp(corner(0, 1, dz), corner(1, 1, dz), u),
      v,
    );
  return lerp(layer(0), layer(1), ease(c));
}

export function drawDots(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
) {
  if (!width || !height) return;
  context.clearRect(0, 0, width, height);
  const shades = Array.from({ length: SHADES }, (): [number, number][] => []);

  for (let up = GAP / 2; up < height; up += GAP)
    for (let x = GAP / 2; x < width; x += GAP) {
      const wide = noise(x / 95, up / 95, time * 0.16);
      const fine = noise(x / 26 + 40, up / 26, time * 0.3);
      const strength =
        (1 - (0.5 * up) / height) * Math.max(0, Math.min(1, 0.5 + wide * 0.8 + fine * 0.75));
      if (strength < 0.04) continue;
      shades[Math.min(SHADES - 1, Math.floor(strength * SHADES))]?.push([
        x + SWAY * noise(x / 60, up / 60 + 90, time * 0.22),
        height - up + SWAY * noise(x / 60 + 70, up / 60, time * 0.22),
      ]);
    }

  shades.forEach((dots, shade) => {
    if (!dots.length) return;
    context.fillStyle = `rgba(120,123,134,${(((shade + 0.5) / SHADES) * DARK).toFixed(3)})`;
    context.beginPath();
    for (const [x, y] of dots) {
      context.moveTo(x + 1, y);
      context.arc(x, y, 1, 0, TAU);
    }
    context.fill();
  });
}
