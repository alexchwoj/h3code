// @effect-diagnostics nodeBuiltinImport:off - Pure pixel rendering for the tracked brand assets.
// The "h3" mark as frosted glass over a light rising from the bottom edge. Supersampled in plain
// TypeScript so the export runs, and matches byte for byte, without a design tool.
import * as NodeZlib from "node:zlib";

// "h3" in Space Grotesk Bold (SIL OFL 1.1, Copyright 2020 The Space Grotesk Project Authors),
// tracked -40 like the Hyaxe wordmark and converted to outlines. Uses only M, L, Q and Z.
export const MARK = {
  width: 1074,
  height: 714,
  d: "M126 700L0 700L0 0L126 0L126 265L144 265Q152 249 169 233Q186 217 214.5 206.5Q243 196 287 196L287 196Q345 196 388.5 222.5Q432 249 456 295.5Q480 342 480 404L480 404L480 700L354 700L354 414Q354 358 326.5 330Q299 302 248 302L248 302Q190 302 158 340.5Q126 379 126 448L126 448L126 700ZM810 714L810 714Q731 714 670 686Q609 658 574.5 605.5Q540 553 540 481L540 481L540 463L668 463L668 477Q668 533 707 566.5Q746 600 810 600L810 600Q875 600 910.5 569Q946 538 946 491L946 491L946 481Q946 449 930 429Q914 409 887 399.5Q860 390 826 390L826 390L686 390L686 250L912 130L912 114L558 114L558 0L1054 0L1054 170L843 282L843 298L880 298Q927 298 971.5 317Q1016 336 1045 375.5Q1074 415 1074 478L1074 478L1074 490Q1074 558 1041 608.5Q1008 659 948.5 686.5Q889 714 810 714Z",
} as const;

type Rgb = readonly [number, number, number];

interface Palette {
  /** The field behind everything. */
  readonly base: Rgb;
  /** The light rising from the bottom edge, and its hottest part. */
  readonly glow: Rgb;
  readonly core: Rgb;
  /** A faint reflection near the top left. */
  readonly sheen: Rgb;
  /** The glass at the top of the mark and at the bottom. */
  readonly ink: Rgb;
  readonly inkLow: Rgb;
}

export const HYAXE_DARK: Rgb = [5, 4, 3];
export const HYAXE_WHITE: Rgb = [246, 241, 235];
export const HYAXE_RED: Rgb = [215, 61, 68];
const WHITE: Rgb = [255, 255, 255];

const DARK_PALETTE = {
  base: HYAXE_DARK,
  glow: HYAXE_RED,
  core: [244, 146, 138],
  sheen: [70, 24, 27],
  ink: HYAXE_WHITE,
  inkLow: [255, 158, 150],
} satisfies Palette;

export const PALETTES = {
  production: DARK_PALETTE,
  development: DARK_PALETTE,
  nightly: {
    base: [104, 20, 30],
    glow: [228, 78, 82],
    core: [255, 180, 150],
    sheen: [158, 44, 54],
    ink: [255, 249, 245],
    inkLow: [255, 200, 184],
  },
} satisfies Record<string, Palette>;

const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

const mix = (from: Rgb, to: Rgb, amount: number): Rgb => {
  const t = clamp(amount);
  return [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t,
    from[2] + (to[2] - from[2]) * t,
  ];
};

/** The mark's outlines as closed polygons, with curves flattened. */
function flattenMark() {
  const shapes: Array<Array<readonly [number, number]>> = [];
  for (const [, command, values] of MARK.d.matchAll(/([MLQZ])([^MLQZ]*)/g)) {
    const n = values!.trim().split(" ").map(Number);
    if (command === "M") shapes.push([[n[0]!, n[1]!]]);
    if (command === "L") shapes.at(-1)!.push([n[0]!, n[1]!]);
    if (command === "Q") {
      const shape = shapes.at(-1)!;
      const [x0, y0] = shape.at(-1)!;
      for (let step = 1; step <= 24; step++) {
        const t = step / 24;
        const u = 1 - t;
        shape.push([
          u * u * x0 + 2 * u * t * n[0]! + t * t * n[2]!,
          u * u * y0 + 2 * u * t * n[1]! + t * t * n[3]!,
        ]);
      }
    }
  }
  return shapes;
}

const SHAPES = flattenMark();

/** Anti-aliased coverage, 0 to 1 per pixel, of the mark drawn `width` wide at left/top. */
function markCoverage(size: number, width: number, left: number, top: number) {
  const unit = width / MARK.width;
  const edges = SHAPES.flatMap((shape) =>
    shape.map((from, index) => {
      const to = shape[(index + 1) % shape.length]!;
      return {
        x0: left + from[0] * unit,
        y0: top + from[1] * unit,
        x1: left + to[0] * unit,
        y1: top + to[1] * unit,
      };
    }),
  );
  const coverage = new Float32Array(size * size);
  const samples = 4;
  for (let row = 0; row < size * samples; row++) {
    const y = (row + 0.5) / samples;
    const crossings = edges
      .filter((edge) => edge.y0 <= y !== edge.y1 <= y)
      .map((edge) => ({
        x: edge.x0 + ((y - edge.y0) / (edge.y1 - edge.y0)) * (edge.x1 - edge.x0),
        winding: edge.y1 > edge.y0 ? 1 : -1,
      }))
      .sort((a, b) => a.x - b.x);
    let winding = 0;
    let start = 0;
    for (const crossing of crossings) {
      if (winding === 0) start = crossing.x;
      winding += crossing.winding;
      if (winding !== 0) continue;
      const from = Math.max(0, start);
      const to = Math.min(size, crossing.x);
      for (let x = Math.floor(from); x < to; x++) {
        coverage[Math.floor(row / samples) * size + x]! +=
          (Math.min(to, x + 1) - Math.max(from, x)) / samples;
      }
    }
  }
  return coverage;
}

/** Three box passes, close enough to a gaussian. */
function blur(source: Float32Array, size: number, radius: number) {
  const r = Math.max(1, Math.round(radius));
  const a = Float32Array.from(source);
  const b = new Float32Array(size * size);
  const line = (from: Float32Array, to: Float32Array, offset: number, stride: number) => {
    let sum = 0;
    for (let i = -r; i <= r; i++) sum += from[offset + clamp(i, 0, size - 1) * stride]!;
    for (let i = 0; i < size; i++) {
      to[offset + i * stride] = sum / (2 * r + 1);
      sum +=
        from[offset + Math.min(size - 1, i + r + 1) * stride]! -
        from[offset + Math.max(0, i - r) * stride]!;
    }
  };
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < size; y++) line(a, b, y * size, 1);
    for (let x = 0; x < size; x++) line(b, a, x, size);
  }
  return a;
}

/** The scene behind the glass, at u/v in units of the icon's square. */
function backdrop(palette: Palette, u: number, v: number): Rgb {
  const halo = Math.hypot((u - 0.5) / 0.74, (v - 1.1) / 0.78);
  let color = mix(palette.base, palette.glow, clamp(1 - halo) ** 1.55 * 1.12);
  const core = Math.hypot((u - 0.5) / 0.46, (v - 1.07) / 0.3);
  color = mix(color, palette.core, clamp(1 - core) ** 2 * 0.75);
  const sheen = Math.hypot((u - 0.2) / 0.7, (v + 0.2) / 0.55);
  return mix(color, palette.sheen, clamp(1 - sheen) ** 2 * 0.7);
}

function encodePng(size: number, pixels: Buffer) {
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const checksum = Buffer.alloc(4);
    checksum.writeUInt32BE(NodeZlib.crc32(body));
    return Buffer.concat([length, body, checksum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", NodeZlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** A repeatable value in -0.5..0.5, for dithering and frost grain. */
function grain(x: number, y: number) {
  let hash = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return ((hash ^ (hash >>> 16)) >>> 24) / 255 - 0.5;
}

interface IconInput {
  readonly size: number;
  readonly palette: Palette;
  /** Margin around the icon's square, in pixels. */
  readonly inset?: number;
  /** Corner radius of the square, in pixels. */
  readonly radius?: number;
  /** Mark width as a fraction of the square. */
  readonly scale?: number;
  /** Android draws the backdrop and the mark as separate layers. */
  readonly layers?: "all" | "backdrop" | "mark";
  /** Paint the backdrop past the square, to the canvas edge. */
  readonly bleed?: boolean;
}

export function renderIcon(input: IconInput): Buffer {
  const { size, palette, inset = 0, radius = 0, layers = "all", bleed = false } = input;
  const squarePixels = size - inset * 2;
  // The bevel and rim turn to noise on small icons, which get a plain gradient instead.
  const glassy = squarePixels >= 64;
  const sampling = squarePixels < 64 ? 4 : 2;
  const full = size * sampling;
  const origin = inset * sampling;
  const side = squarePixels * sampling;
  const scale = input.scale ?? (squarePixels < 32 ? 0.84 : squarePixels < 64 ? 0.76 : 0.66);
  const width = side * scale;
  const height = (width * MARK.height) / MARK.width;
  const left = (full - width) / 2;
  const top = (full - height) / 2;
  const coverage = markCoverage(full, width, left, top);

  const effects = glassy
    ? (() => {
        const drop = Math.round(side * 0.028);
        const lowered = new Float32Array(full * full);
        for (let y = drop; y < full; y++) {
          lowered.set(coverage.subarray((y - drop) * full, (y - drop + 1) * full), y * full);
        }
        return {
          // A blurred mask works as a height field: smooth, with no creases at corners.
          bevel: blur(coverage, full, side * 0.012),
          edge: blur(coverage, full, side * 0.0029),
          shadow: blur(lowered, full, side * 0.022),
          bloom: blur(coverage, full, side * 0.032),
        };
      })()
    : null;

  const out = Buffer.alloc(size * size * 4);
  const sum = new Float64Array(size * 4);
  const corner = radius * sampling;
  // A superellipse corner reads as the continuous curve app icons use; a full round stays round.
  const exponent = corner * 2 >= side ? 2 : 2.7;

  for (let y = 0; y < full; y++) {
    const v = (y + 0.5 - origin) / side;
    const markV = clamp((y - top) / height);
    for (let x = 0; x < full; x++) {
      const index = y * full + x;
      const u = (x + 0.5 - origin) / side;

      let tile = 0;
      let behind: Rgb = palette.base;
      if (layers !== "mark") {
        const qx = Math.abs(x + 0.5 - origin - side / 2) - (side / 2 - corner);
        const qy = Math.abs(y + 0.5 - origin - side / 2) - (side / 2 - corner);
        const distance =
          (Math.max(qx, 0) ** exponent + Math.max(qy, 0) ** exponent) ** (1 / exponent) +
          Math.min(Math.max(qx, qy), 0) -
          corner;
        tile = bleed ? 1 : clamp(0.5 - distance);
        if (tile > 0) {
          behind = backdrop(palette, u, v);
          // A lone backdrop layer moves under its mark, so it carries no shadow of it.
          if (effects && layers === "all") {
            behind = mix(behind, [0, 0, 0], effects.shadow[index]! * 0.55);
            behind = mix(
              behind,
              palette.glow,
              effects.bloom[index]! * 0.2 * (1 - coverage[index]!),
            );
          }
          if (radius > 0 && !bleed) {
            // A lit edge around the tile: white along the top, the glow's colour along the bottom.
            const rim = 1 - smooth(side * 0.0015, side * 0.0075, -distance);
            behind = mix(
              behind,
              mix(WHITE, palette.core, v),
              rim * (0.08 + 0.34 * Math.abs(v - 0.5) * 2),
            );
          }
        }
      }

      const ink = layers === "backdrop" ? 0 : Math.min(1, coverage[index]!);
      let glass: Rgb = palette.ink;
      if (ink > 0) {
        const body = mix(palette.ink, palette.inkLow, smooth(0.4, 1, markV));
        if (!effects) {
          glass = body;
        } else {
          const { bevel, edge } = effects;
          const dx =
            bevel[y * full + Math.min(full - 1, x + 1)]! - bevel[y * full + Math.max(0, x - 1)]!;
          const dy =
            bevel[Math.min(full - 1, y + 1) * full + x]! - bevel[Math.max(0, y - 1) * full + x]!;
          const length = Math.hypot(dx, dy) || 1;
          // How far up the bevel this pixel sits: 0 on the flat face, 1 at the silhouette.
          const slope = clamp((1 - bevel[index]!) * 2);
          // The surface normal leans outward, away from where coverage rises.
          const nx = (-dx / length) * slope * 0.92;
          const ny = (-dy / length) * slope * 0.92;
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));

          const refracted = backdrop(palette, u + nx * 0.05, v + ny * 0.05);
          const lifted: Rgb = [
            refracted[0] * 1.45 + 30,
            refracted[1] * 1.45 + 12,
            refracted[2] * 1.45 + 12,
          ];
          glass = mix(lifted, body, 0.97 - 0.34 * smooth(0.3, 1, markV));
          // The glass thickens, and darkens, just inside its polished edge.
          const depth = Math.exp(-(((slope - 0.42) / 0.24) ** 2));
          const key = Math.max(0, nx * -0.46 + ny * -0.81 + nz * 0.37);
          const bounce = Math.max(0, nx * 0.3 + ny * 0.86 + nz * 0.42);
          const rim = clamp((1 - edge[index]!) * 2) ** 1.4;

          glass = mix(glass, palette.glow, depth * (0.07 + 0.07 * markV));
          const face = smooth(0.22, 0.7, slope);
          // The side of the bevel turned from the light picks up the colour behind it.
          const away = Math.max(0, nx * 0.5 + ny * 0.87);
          glass = mix(glass, mix(body, palette.glow, 0.7), away * face * 0.3);
          glass = mix(glass, WHITE, key ** 11 * face);
          glass = mix(glass, mix(palette.core, WHITE, 0.45), bounce ** 7 * face);
          const facing = Math.abs((dx / length) * 0.45 + (dy / length) * 0.89);
          glass = mix(
            glass,
            mix(WHITE, mix(palette.core, WHITE, 0.55), markV),
            rim * (0.42 + 0.58 * facing ** 2),
          );
          // One soft reflection sweeping across the upper half.
          const sweep = Math.exp(-((((u - 0.5) * 0.45 + (v - 0.4)) / 0.065) ** 2));
          glass = mix(glass, WHITE, sweep * 0.14);
          const frost = grain(x >> 1, y >> 1) * 4 * smooth(0.2, 1, markV);
          glass = [glass[0] + frost, glass[1] + frost, glass[2] + frost];
        }
      }

      const under = tile * (1 - ink);
      const cell = Math.floor(x / sampling) * 4;
      sum[cell] = sum[cell]! + glass[0] * ink + behind[0] * under;
      sum[cell + 1] = sum[cell + 1]! + glass[1] * ink + behind[1] * under;
      sum[cell + 2] = sum[cell + 2]! + glass[2] * ink + behind[2] * under;
      sum[cell + 3] = sum[cell + 3]! + ink + under;
    }
    if (y % sampling !== sampling - 1) continue;
    const row = Math.floor(y / sampling);
    for (let x = 0; x < size; x++) {
      const alpha = sum[x * 4 + 3]!;
      if (alpha === 0) continue;
      // Dithering keeps the dark gradients from banding.
      const noise = glassy ? grain(x + 17, row + 31) * 1.4 : 0;
      for (let channel = 0; channel < 3; channel++) {
        out[(row * size + x) * 4 + channel] = Math.round(
          clamp(sum[x * 4 + channel]! / alpha + noise, 0, 255),
        );
      }
      out[(row * size + x) * 4 + 3] = Math.round((alpha / (sampling * sampling)) * 255);
    }
    sum.fill(0);
  }
  return encodePng(size, out);
}

/** The mark alone in one flat colour, on transparency. */
export function renderSilhouette(size: number, scale: number, color: Rgb): Buffer {
  const width = size * scale;
  const coverage = markCoverage(
    size,
    width,
    (size - width) / 2,
    (size - (width * MARK.height) / MARK.width) / 2,
  );
  const pixels = Buffer.alloc(size * size * 4);
  for (let index = 0; index < size * size; index++) {
    const alpha = Math.min(1, coverage[index]!);
    if (alpha > 0) pixels.set([...color, Math.round(alpha * 255)], index * 4);
  }
  return encodePng(size, pixels);
}

/** The mark's path data scaled to `width` and placed at x/y. */
export function markPath(width: number, x: number, y: number) {
  const unit = width / MARK.width;
  let isX = false;
  return MARK.d.replace(/-?[\d.]+/g, (value) => {
    isX = !isX;
    return String(Number((Number(value) * unit + (isX ? x : y)).toFixed(2)));
  });
}
