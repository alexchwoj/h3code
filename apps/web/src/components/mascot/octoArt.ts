// Pixel art for the sidebar octopus, drawn from numbers so every mood is a pose, not a frame.

export interface Painter {
  px(x: number, y: number, color: string, width?: number, height?: number): void;
}

export const OCTO_COLORS = {
  body: "#ec5646",
  shade: "#c23a30",
  eye: "#17131f",
  white: "#ffffff",
  pink: "#ff9db5",
  gold: "#ffd65c",
  blue: "#7ecbff",
  laptop: "#3b3f4c",
  laptopEdge: "#5a6074",
} as const;
const C = OCTO_COLORS;

export type EyeKind =
  | "open"
  | "wide"
  | "blink"
  | "happy"
  | "sleep"
  | "sad"
  | "focus"
  | "dizzy"
  | "heart"
  | "squint";

export interface Arm {
  readonly side: -1 | 1;
  readonly high?: boolean;
  readonly wave?: boolean;
  readonly cover?: boolean;
}

/** Laptop seen from the side: `offset` is its left edge from the octopus' center, `lid` 0 closed to 1 open. */
export interface LaptopPose {
  readonly offset: number;
  readonly lid: number;
  readonly typing: boolean;
  /** Where the reaching tentacle ends, relative to the laptop's left edge; null when not holding it. */
  readonly grip: number | null;
}

export interface OctoPose {
  x: number;
  groundY: number;
  t: number;
  squash: number;
  lift: number;
  look: [number, number];
  eyes: EyeKind;
  blush: boolean;
  mouth: "o" | "big" | "smile" | "wobble" | null;
  legs: [number, number, number, number];
  curl: boolean;
  arms: Arm[];
  turn: number;
  dangle: boolean;
  laptop: LaptopPose | null;
  /** Skips the body, for moments it is gone (exploded, teleporting). */
  hidden: boolean;
  /** Overrides the body colors (angry, melting). */
  tint: { readonly body: string; readonly shade: string } | null;
}

export function neutralPose(x: number, groundY: number, t: number): OctoPose {
  return {
    x,
    groundY,
    t,
    squash: 0,
    lift: 0,
    look: [0, 0],
    eyes: "open",
    blush: false,
    mouth: null,
    legs: [0, 0, 0, 0],
    curl: true,
    arms: [],
    turn: 1,
    dangle: false,
    laptop: null,
    hidden: false,
    tint: null,
  };
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** A 1px line, used for the lid and the reaching tentacle. */
function line(p: Painter, x0: number, y0: number, x1: number, y1: number, color: string) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let step = 0; step <= steps; step += 1) {
    p.px(x0 + ((x1 - x0) * step) / steps, y0 + ((y1 - y0) * step) / steps, color);
  }
}

function drawLaptop(p: Painter, o: OctoPose, laptop: LaptopPose) {
  const left = Math.round(o.x + laptop.offset);
  const baseY = o.groundY - 1;
  // base, with its front edge
  p.px(left, baseY, C.laptop, 9, 1);
  p.px(left, baseY - 1, C.laptopEdge, 9, 1);
  // the lid swings on the hinge at the far end, screen facing the octopus
  const hingeX = left + 8;
  const hingeY = baseY - 1;
  const angle = Math.PI - laptop.lid * (Math.PI * 0.53);
  const length = 7;
  for (let k = 1; k <= length; k += 1) {
    const x = hingeX + Math.cos(angle) * k;
    const y = hingeY - Math.sin(angle) * k;
    p.px(x, y, C.laptop);
    if (laptop.lid > 0.55 && k > 1 && k < length) {
      // lit screen on the inner face, flickering lines of "code" while typing
      const lit = laptop.typing ? (k * 7 + Math.floor(o.t / 3)) % 5 !== 0 : true;
      p.px(x - 1, y, lit ? (k % 3 === 0 ? C.gold : C.blue) : C.laptopEdge);
    }
  }
}

function drawGrip(p: Painter, o: OctoPose, x0: number, y0: number, w: number, laptop: LaptopPose) {
  if (laptop.grip === null) return;
  const tint = o.tint ?? C;
  const tap = laptop.typing ? Math.floor(o.t / 2) % 2 : 0;
  const fromX = x0 + w;
  const fromY = y0 + 5;
  const toX = Math.round(o.x + laptop.offset + laptop.grip);
  const toY = o.groundY - 3 - tap;
  line(p, fromX, fromY, toX, toY, tint.body);
  line(p, fromX, fromY + 1, toX - 1, toY + 1, tint.shade);
}

export function drawOcto(p: Painter, o: OctoPose) {
  if (o.hidden) return;
  const tint = o.tint ?? C;
  const sq = clamp(Math.round(o.squash), -1, 2); // + flatter, - taller
  const w = clamp(Math.round((12 + sq * 2) * o.turn), 2, 18);
  const h = 10 - sq;
  const x0 = Math.round(o.x - w / 2);
  const y0 = Math.round(o.groundY - 3 - h - o.lift);
  const back = o.turn < 0.35;
  const laptop = o.laptop;

  // a laptop still tucked behind the body is drawn first so the body hides it
  if (laptop && laptop.offset < 3) drawLaptop(p, o, laptop);

  // legs keep a fixed spacing from the center, so squashing never merges them
  const cx = Math.round(o.x);
  const offsets = o.turn > 0.6 ? [-6, -3, 1, 4] : [-3, 1];
  offsets.forEach((offset, i) => {
    const lx = cx + Math.round(offset * Math.max(o.turn, 0.6));
    const up = clamp(Math.round(o.legs[i] ?? 0), 0, 2);
    const length = o.dangle ? 4 : 3;
    const y = y0 + h;
    p.px(lx, y, tint.shade, 2, length - up);
    const outer = i === 0 || i === offsets.length - 1;
    if (o.curl && outer) p.px(i === 0 ? lx - 1 : lx + 2, y + length - 1 - up, tint.shade);
  });

  for (const arm of o.arms) {
    if (arm.cover) {
      p.px(arm.side < 0 ? x0 + 1 : x0 + w - 5, y0 + 3, tint.shade, 4, 3);
      continue;
    }
    const ax = arm.side < 0 ? x0 - 2 : x0 + w;
    const ay = y0 + 3 - (arm.high ? 2 : 0);
    const wob = arm.wave ? Math.floor(o.t / 4) % 2 : 0;
    p.px(ax, ay, tint.body, 2, 3);
    p.px(arm.side < 0 ? ax - 1 + wob : ax + 1 - wob, ay - 2, tint.body, 2, 2);
    p.px(arm.side < 0 ? ax - 1 + wob : ax + 2 - wob, ay - 3, tint.body);
  }

  // dome
  const step = Math.min(3, Math.floor(w / 4));
  p.px(x0 + step, y0, tint.body, Math.max(1, w - 2 * step), 1);
  p.px(x0 + 1, y0 + 1, tint.body, Math.max(1, w - 2), 2);
  p.px(x0, y0 + 3, tint.body, w, h - 3);
  p.px(x0, y0 + h - 1, tint.shade, w, 1);

  if (laptop && laptop.offset >= 3) drawLaptop(p, o, laptop);
  if (laptop) drawGrip(p, o, x0, y0, w, laptop);
  if (back) return;

  const ey = y0 + 4 + Math.round(o.look[1]);
  const dx = Math.round(o.look[0]);
  const inset = Math.round((1 - o.turn) * 3);
  const lx = x0 + 3 + dx - inset;
  const rx = x0 + w - 5 + dx + inset;
  if (!o.arms.some((arm) => arm.cover)) {
    for (const ex of [lx, rx]) drawEye(p, o, ex, ey, ex === lx);
  }
  if (o.blush) {
    p.px(x0 + 1, ey + 2, C.pink);
    p.px(x0 + w - 2, ey + 2, C.pink);
  }
  const mx = Math.round(x0 + w / 2 - 1);
  if (o.mouth === "o") p.px(mx, ey + 3, C.eye, 2, 1);
  if (o.mouth === "big") p.px(mx, ey + 3, C.eye, 2, 2);
  if (o.mouth === "smile") {
    p.px(mx - 1, ey + 3, C.eye);
    p.px(mx, ey + 4, C.eye, 2, 1);
    p.px(mx + 2, ey + 3, C.eye);
  }
  if (o.mouth === "wobble") p.px(mx + (o.t % 8 < 4 ? 0 : 1), ey + 3, C.eye);
}

function drawEye(p: Painter, o: OctoPose, ex: number, ey: number, left: boolean) {
  switch (o.eyes) {
    case "open":
      return p.px(ex, ey, C.eye, 2, 2);
    case "wide":
      p.px(ex, ey - 1, C.eye, 2, 3);
      return p.px(ex, ey - 1, C.white);
    case "blink":
    case "sleep":
      return p.px(ex, ey + 1, C.eye, 2, 1);
    case "happy":
      p.px(ex, ey, C.eye, 2, 1);
      p.px(ex - 1, ey + 1, C.eye);
      return p.px(ex + 2, ey + 1, C.eye);
    case "sad":
    case "squint":
      p.px(ex, ey + 1, C.eye, 2, 1);
      return p.px(ex + (left ? 1 : 0), ey, C.eye);
    case "focus":
      p.px(ex, ey + 1, C.eye, 2, 1);
      return p.px(ex - 1, ey, C.eye, 4, 1);
    case "dizzy": {
      const frame = Math.floor(o.t / 4) % 4;
      p.px(ex + [0, 1, 1, 0][frame]!, ey + [0, 0, 1, 1][frame]!, C.eye);
      return p.px(ex + [1, 1, 0, 0][frame]!, ey + [1, 0, 0, 1][frame]!, C.eye);
    }
    case "heart":
      p.px(ex - 1, ey, C.pink);
      p.px(ex + 1, ey, C.pink);
      p.px(ex - 1, ey + 1, C.pink, 3, 1);
      return p.px(ex, ey + 2, C.pink);
  }
}

const ICONS = {
  heart: [".x.x.", "xxxxx", ".xxx.", "..x.."],
  z: ["xxx", ".x.", "xxx"],
  note: [".xx", ".x.", "xx."],
  q: ["xx.", "..x", ".x.", "...", ".x."],
  bang: ["x", "x", ".", "x"],
  spark: [".x.", "x.x", ".x."],
  drop: [".x.", "xxx", ".x."],
  ring: [".x.", "x.x", ".x."],
  star: ["x.x", ".x.", "x.x"],
} as const;
export type IconKind = keyof typeof ICONS;

const ICON_COLORS: Record<IconKind, string> = {
  heart: C.pink,
  z: "#cfd6ff",
  note: C.body,
  q: C.gold,
  bang: C.gold,
  spark: C.gold,
  drop: C.blue,
  ring: C.blue,
  star: C.gold,
};

export function drawIcon(p: Painter, kind: IconKind, x: number, y: number) {
  ICONS[kind].forEach((row, j) => {
    for (let i = 0; i < row.length; i += 1) {
      if (row[i] === "x") p.px(x + i, y + j, ICON_COLORS[kind]);
    }
  });
}
