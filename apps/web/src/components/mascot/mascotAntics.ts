import { OCTO_COLORS, type IconKind, type OctoPose, type Painter } from "./octoArt";

// Spontaneous bits of personality. Each one is a duration, a pose per tick, and optional effects;
// the runtime plays one now and then while no agent needs the octopus.

export type AnticLine = "achoo" | "boom" | "hic" | "om" | "debugged" | "dealWithIt" | "boo";

export interface AnticContext {
  readonly p: Painter;
  readonly t: number;
  /** The octopus' center and ground line inside its canvas. */
  readonly cx: number;
  readonly gy: number;
  /** -1 or 1, picked when the antic starts, for antics that go somewhere. */
  readonly dir: -1 | 1;
  readonly grounded: boolean;
  emit(
    kind: IconKind | "dot",
    x: number,
    y: number,
    extra?: { vx?: number; vy?: number; gravity?: number; life?: number; color?: string },
  ): void;
  jump(velocity: number): void;
  /** Moves the octopus across the window, in pixels of the art. */
  moveBy(dx: number): void;
  teleport(): void;
  say(line: AnticLine): void;
}

export interface Antic {
  readonly duration: number;
  /** Shapes the pose; returns the squash the body springs toward. */
  readonly pose: (o: OctoPose, age: number, ctx: AnticContext) => number;
  readonly tick?: (age: number, ctx: AnticContext) => void;
  /** Extra art drawn over the octopus, in canvas space. */
  readonly draw?: (o: OctoPose, age: number, ctx: AnticContext) => void;
}

const C = OCTO_COLORS;
const INK = "#2a1f3a";
const SMOKE = "#9aa0ad";
const RAINBOW = ["#ff5f6d", "#ffb347", "#ffe66d", "#7ee08a", "#62a8f5", "#a77bf3"];
const CONFETTI = [C.gold, C.pink, C.blue, "#8cffb5", C.white];
const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const beat = (t: number, every: number) => Math.floor(t / every) % 2;
const headTop = (o: OctoPose, ctx: AnticContext) => ctx.gy - 13 - o.lift;
const faceY = (o: OctoPose, ctx: AnticContext) => ctx.gy - 9 - o.lift;

function disc(p: Painter, x: number, y: number, r: number, color: string) {
  for (let dy = -r; dy <= r; dy += 1) {
    for (let dx = -r; dx <= r; dx += 1)
      if (dx * dx + dy * dy <= r * r + r) p.px(x + dx, y + dy, color);
  }
}
function ring(p: Painter, x: number, y: number, r: number, color: string, step = 0.35) {
  for (let a = 0; a < Math.PI * 2; a += step) p.px(x + Math.cos(a) * r, y + Math.sin(a) * r, color);
}
function burst(
  ctx: AnticContext,
  x: number,
  y: number,
  count: number,
  colors: readonly string[],
  speed = 1,
) {
  for (let i = 0; i < count; i += 1) {
    ctx.emit("dot", x, y, {
      vx: rand(-1, 1) * speed,
      vy: rand(-1.4, 0.2) * speed,
      gravity: 0.07,
      life: rand(24, 44),
      color: pick(colors),
    });
  }
}

const DEFINITIONS = {
  explode: {
    duration: 64,
    pose: (o, age) => {
      if (age < 12) {
        o.x += age % 2 ? 1 : -1;
        o.eyes = "wide";
        o.mouth = "o";
        o.tint = age % 4 < 2 ? { body: "#ffb0a6", shade: "#e86a5d" } : null;
        return -1 + age / 6;
      }
      if (age < 40) {
        o.hidden = true;
        return 0;
      }
      o.eyes = "dizzy";
      o.mouth = "wobble";
      return age < 46 ? 2 : 0.6;
    },
    tick: (age, ctx) => {
      if (age === 12) {
        ctx.say("boom");
        burst(ctx, ctx.cx, ctx.gy - 8, 34, [C.body, C.shade, C.gold, C.white], 1.4);
      }
      if (age === 40) ctx.jump(1.2);
    },
    draw: (_o, age, ctx) => {
      if (age < 12 || age >= 40) return;
      const r = (age - 12) * 0.7;
      ring(ctx.p, ctx.cx, ctx.gy - 7, r, age < 24 ? C.gold : SMOKE, 0.25);
      if (age < 20) disc(ctx.p, ctx.cx, ctx.gy - 7, Math.max(1, 6 - (age - 12)), C.white);
    },
  },
  moonwalk: {
    duration: 80,
    pose: (o, _age, ctx) => {
      o.legs = beat(ctx.t, 4) ? [1, 0, 1, 0] : [0, 1, 0, 1];
      o.look = [ctx.dir, 0];
      o.eyes = "happy";
      o.arms = [{ side: ctx.dir }];
      return 0;
    },
    tick: (age, ctx) => {
      ctx.moveBy(-ctx.dir * 0.45);
      if (age % 12 === 0) ctx.emit("note", ctx.cx + ctx.dir * 8, ctx.gy - 14);
    },
  },
  headbang: {
    duration: 60,
    pose: (o, _age, ctx) => {
      o.eyes = "squint";
      o.mouth = "big";
      o.arms = [{ side: -1, high: true, wave: true }];
      return beat(ctx.t, 3) ? 2 : -1;
    },
    tick: (age, ctx) => {
      if (age % 10 === 0) ctx.emit("note", ctx.cx + pick([-9, 7]), ctx.gy - 14);
    },
  },
  disco: {
    duration: 96,
    pose: (o, _age, ctx) => {
      const b = beat(ctx.t, 5);
      o.eyes = "happy";
      o.mouth = "o";
      o.legs = b ? [1, 0, 0, 1] : [0, 1, 1, 0];
      o.arms = [{ side: b ? 1 : -1, high: true }];
      o.x += b ? 1 : -1;
      return 0;
    },
    draw: (o, _age, ctx) => {
      for (let i = 0; i < 6; i += 1) {
        const a = ctx.t * 0.15 + (i * Math.PI) / 3;
        ctx.p.px(
          ctx.cx + Math.cos(a) * 15,
          headTop(o, ctx) + 4 + Math.sin(a) * 6,
          RAINBOW[(i + Math.floor(ctx.t / 4)) % 6]!,
          2,
          2,
        );
      }
    },
  },
  sneeze: {
    duration: 54,
    pose: (o, age) => {
      if (age < 24) {
        o.eyes = "squint";
        o.mouth = "o";
        o.look = [0, -1];
        return -1;
      }
      if (age < 32) {
        o.eyes = "blink";
        o.mouth = "big";
        return 2.4;
      }
      o.eyes = "blink";
      o.blush = true;
      return 0;
    },
    tick: (age, ctx) => {
      if (age === 24) {
        ctx.say("achoo");
        for (let i = 0; i < 7; i += 1) {
          ctx.emit("dot", ctx.cx + ctx.dir * 4, ctx.gy - 6, {
            vx: ctx.dir * rand(0.5, 1.2),
            vy: rand(-0.5, 0.1),
            gravity: 0.05,
            life: 30,
            color: INK,
          });
        }
        ctx.moveBy(-ctx.dir * 3);
        ctx.jump(0.8);
      }
    },
  },
  inkCloud: {
    duration: 70,
    pose: (o, age) => {
      o.eyes = "wide";
      o.mouth = "o";
      if (age > 10 && age < 50) o.hidden = true;
      return 0;
    },
    draw: (o, age, ctx) => {
      if (age < 6 || age > 56) return;
      const r = Math.min(10, (age - 6) * 1.2);
      const fade = age > 44 ? (56 - age) / 12 : 1;
      for (let dy = -r; dy <= r; dy += 1) {
        for (let dx = -r - 2; dx <= r + 2; dx += 1) {
          if (dx * dx * 0.7 + dy * dy <= r * r && (dx * 7 + dy * 13 + ctx.t) % 5 < 4 * fade)
            ctx.p.px(ctx.cx + dx, ctx.gy - 7 + dy, INK);
        }
      }
      // it peeks out of its own cloud
      if (age > 18 && age < 48 && age % 14 < 10) {
        ctx.p.px(ctx.cx - 3, faceY(o, ctx), C.white, 2, 2);
        ctx.p.px(ctx.cx + 2, faceY(o, ctx), C.white, 2, 2);
      }
    },
  },
  sing: {
    duration: 84,
    pose: (o, _age, ctx) => {
      o.eyes = "happy";
      o.mouth = beat(ctx.t, 8) ? "big" : "o";
      o.x += beat(ctx.t, 10) ? 1 : -1;
      o.arms = [{ side: 1, high: true }];
      o.blush = true;
      return 0;
    },
    tick: (age, ctx) => {
      if (age % 9 === 0)
        ctx.emit("note", ctx.cx + rand(-6, 6), ctx.gy - 16, { vy: -0.25, vx: rand(-0.3, 0.3) });
    },
  },
  backflip: {
    duration: 44,
    pose: (o, age, ctx) => {
      if (!ctx.grounded) {
        o.turn = Math.abs(Math.cos(age * 0.32));
        o.legs = [1, 1, 1, 1];
      }
      o.eyes = age > 30 ? "happy" : "squint";
      return age < 3 ? 1.5 : 0;
    },
    tick: (age, ctx) => {
      if (age === 3) ctx.jump(2.6);
      if (age === 34) ctx.emit("spark", ctx.cx - 2, ctx.gy - 18);
    },
  },
  teleport: {
    duration: 52,
    pose: (o, age) => {
      o.eyes = "happy";
      if (age < 14) o.turn = Math.max(0.15, 1 - age / 14);
      else if (age < 26) o.hidden = true;
      else o.turn = Math.min(1, 0.15 + (age - 26) / 14);
      return 0;
    },
    tick: (age, ctx) => {
      if (age < 26 && age % 3 === 0)
        ctx.emit("spark", ctx.cx + rand(-7, 5), ctx.gy - rand(4, 16), { vy: -0.1 });
      if (age === 20) ctx.teleport();
      if (age > 26 && age < 40 && age % 3 === 0)
        ctx.emit("star", ctx.cx + rand(-7, 5), ctx.gy - rand(4, 16), { vy: 0, life: 10 });
    },
  },
  bubblegum: {
    duration: 84,
    pose: (o, age) => {
      o.look = [0, 1];
      o.eyes = age > 62 && age < 72 ? "wide" : "open";
      return age > 62 && age < 66 ? 1.6 : 0;
    },
    tick: (age, ctx) => {
      if (age === 62) burst(ctx, ctx.cx, ctx.gy - 4, 12, [C.pink, "#ffc4d6"], 0.8);
    },
    draw: (o, age, ctx) => {
      const mouthY = faceY(o, ctx) + 4;
      if (age >= 10 && age < 62) {
        const r = Math.round((age - 10) / 9);
        disc(ctx.p, ctx.cx, mouthY + r, r, C.pink);
        if (r > 1) ctx.p.px(ctx.cx - Math.floor(r / 2), mouthY + Math.floor(r / 2), C.white);
      } else if (age >= 62) {
        ctx.p.px(ctx.cx - 3, mouthY, C.pink, 6, 1);
        ctx.p.px(ctx.cx - 4, mouthY - 1, C.pink, 2, 1);
      }
    },
  },
  fishing: {
    duration: 110,
    pose: (o, age) => {
      o.arms = [{ side: 1, high: true }];
      o.look = [1, 1];
      o.eyes = age > 72 ? "happy" : age > 64 ? "wide" : "open";
      return 0;
    },
    tick: (age, ctx) => {
      if (age === 66) ctx.jump(1.1);
      if (age === 72) ctx.emit("spark", ctx.cx + 12, ctx.gy - 18);
    },
    draw: (o, age, ctx) => {
      const tipX = ctx.cx + 16;
      const tipY = headTop(o, ctx) - 4;
      for (let k = 0; k < 7; k += 1)
        ctx.p.px(ctx.cx + 8 + k, headTop(o, ctx) + 2 - k * 0.85, "#8a5a2b");
      const dip = age > 58 && age < 66 ? 2 : 0;
      const hooked = age >= 66;
      const lineEnd = hooked ? tipY + 6 : ctx.gy - 1 + dip;
      for (let y = tipY; y < lineEnd; y += 1) ctx.p.px(tipX, y, "#cfd6ff");
      if (!hooked) ctx.p.px(tipX - 1, ctx.gy - 2 + dip, C.white, 3, 1);
      else {
        ctx.p.px(tipX - 2, lineEnd, C.blue, 4, 2); // the catch
        ctx.p.px(tipX + 2, lineEnd, C.blue);
      }
    },
  },
  meditate: {
    duration: 110,
    pose: (o, age) => {
      o.eyes = "sleep";
      o.legs = [1, 1, 1, 1];
      o.curl = false;
      o.lift = 3 + Math.round(Math.sin(age * 0.1));
      return 0.4;
    },
    tick: (age, ctx) => {
      if (age === 8) ctx.say("om");
      if (age % 16 === 0)
        ctx.emit("spark", ctx.cx + rand(-10, 8), ctx.gy - rand(6, 18), { vy: -0.08, life: 24 });
    },
    draw: (o, _age, ctx) => {
      if (beat(ctx.t, 6)) ring(ctx.p, ctx.cx, ctx.gy - 8 - o.lift, 11, "#ffe9a8", 0.5);
    },
  },
  hiccup: {
    duration: 72,
    pose: (o, age) => {
      o.eyes = age % 18 < 4 ? "wide" : "squint";
      o.mouth = age % 18 < 4 ? "o" : null;
      return 0;
    },
    tick: (age, ctx) => {
      if (age % 18 === 0) {
        ctx.jump(0.9);
        if (age === 0) ctx.say("hic");
      }
    },
  },
  tantrum: {
    duration: 64,
    pose: (o, _age, ctx) => {
      o.tint = { body: "#ff2e24", shade: "#a81b14" };
      o.eyes = "squint";
      o.mouth = "wobble";
      o.legs = beat(ctx.t, 2) ? [2, 0, 2, 0] : [0, 2, 0, 2];
      o.arms = [
        { side: -1, wave: true, high: true },
        { side: 1, wave: true, high: true },
      ];
      return beat(ctx.t, 2) ? 1 : 0;
    },
    tick: (age, ctx) => {
      if (age % 6 === 0)
        ctx.emit("dot", ctx.cx + pick([-5, 4]), ctx.gy - 14, {
          vy: -0.5,
          vx: rand(-0.2, 0.2),
          life: 14,
          color: C.white,
        });
    },
  },
  superhero: {
    duration: 72,
    pose: (o, _age, ctx) => {
      o.arms = [{ side: ctx.dir, high: true }];
      o.legs = [2, 2, 2, 2];
      o.curl = false;
      o.look = [ctx.dir, 0];
      o.eyes = "focus";
      o.lift = 5;
      return -1;
    },
    tick: (_age, ctx) => ctx.moveBy(ctx.dir * 1.3),
    draw: (o, _age, ctx) => {
      const back = ctx.cx - ctx.dir * 7;
      const flap = beat(ctx.t, 3);
      for (let k = 0; k < 6; k += 1)
        ctx.p.px(
          back - ctx.dir * k,
          headTop(o, ctx) + 3 + k * 0.6 + (k > 2 ? flap : 0),
          "#2f6bff",
          1,
          3,
        );
    },
  },
  jetpack: {
    duration: 84,
    pose: (o, age) => {
      o.legs = [1, 1, 1, 1];
      o.curl = false;
      o.eyes = age < 20 ? "wide" : "happy";
      o.lift = Math.round(age < 60 ? Math.min(9, age * 0.3) : Math.max(0, 9 - (age - 60) * 0.4));
      return -0.5;
    },
    draw: (o, _age, ctx) => {
      const y = ctx.gy - o.lift;
      ctx.p.px(ctx.cx - 2, y - 9, "#6a7086", 4, 5);
      if (o.lift > 0) {
        const flame = beat(ctx.t, 2);
        ctx.p.px(ctx.cx - 1, y - 4, C.gold, 2, 2 + flame);
        ctx.p.px(ctx.cx - 1, y - 2 + flame, "#ff6b3d", 2, 1);
      }
    },
  },
  panic: {
    duration: 64,
    pose: (o, age, ctx) => {
      o.eyes = "wide";
      o.mouth = "o";
      o.arms = [
        { side: -1, high: true, wave: true },
        { side: 1, high: true, wave: true },
      ];
      o.legs = beat(ctx.t, 2) ? [1, 0, 1, 0] : [0, 1, 0, 1];
      o.look = [Math.floor(age / 12) % 2 ? 1 : -1, 0];
      return 0;
    },
    tick: (age, ctx) => {
      ctx.moveBy(Math.floor(age / 12) % 2 ? 0.9 : -0.9);
      if (age % 6 === 0)
        ctx.emit("drop", ctx.cx + pick([-8, 6]), ctx.gy - 14, { vy: 0.2, vx: 0, life: 14 });
    },
  },
  peekaboo: {
    duration: 60,
    pose: (o, age) => {
      if (age < 30) {
        o.arms = [
          { side: -1, cover: true },
          { side: 1, cover: true },
        ];
        return 0.5;
      }
      o.eyes = "wide";
      o.mouth = "big";
      o.arms = [
        { side: -1, high: true },
        { side: 1, high: true },
      ];
      return 0;
    },
    tick: (age, ctx) => {
      if (age === 30) {
        ctx.say("boo");
        ctx.jump(1.1);
      }
    },
  },
  robot: {
    duration: 84,
    pose: (o, age) => {
      const step = Math.floor(age / 8) % 4;
      o.eyes = "focus";
      o.curl = false;
      o.arms = [{ side: step < 2 ? -1 : 1, high: step % 2 === 0 }];
      o.legs = step % 2 ? [1, 0, 0, 1] : [0, 1, 1, 0];
      return 0;
    },
    tick: (age, ctx) => {
      if (age % 8 === 0) ctx.moveBy(ctx.dir * 2);
    },
  },
  nap: {
    duration: 96,
    pose: (o, age) => {
      o.eyes = age > 78 ? "wide" : "sleep";
      return age > 78 ? 0 : 1;
    },
    tick: (age, ctx) => {
      if (age === 78) {
        burst(ctx, ctx.cx + 4, ctx.gy - 6, 6, [C.blue, C.white], 0.6);
        ctx.jump(1.2);
      }
    },
    draw: (o, age, ctx) => {
      if (age < 10 || age >= 78) return;
      const r = 1 + Math.round((Math.sin(age * 0.15) + 1) * 1.5 + age / 40);
      ring(ctx.p, ctx.cx + 4 + r, faceY(o, ctx) + 3, r, C.blue, 0.5);
    },
  },
  selfie: {
    duration: 64,
    pose: (o, age) => {
      o.arms = [{ side: 1, high: true }];
      o.eyes = "happy";
      o.mouth = age > 26 && age < 34 ? "big" : "smile";
      o.blush = true;
      o.look = [1, -1];
      return 0;
    },
    tick: (age, ctx) => {
      if (age === 30) ctx.emit("spark", ctx.cx + 12, ctx.gy - 22);
    },
    draw: (o, age, ctx) => {
      ctx.p.px(ctx.cx + 9, headTop(o, ctx) - 3, "#2b2f3a", 2, 3);
      if (age >= 30 && age < 33) disc(ctx.p, ctx.cx + 10, headTop(o, ctx) - 2, 5, C.white);
    },
  },
  coffee: {
    duration: 100,
    pose: (o, age) => {
      if (age < 34) {
        o.eyes = "happy";
        o.arms = [{ side: 1, high: false }];
        return 0;
      }
      o.eyes = "wide";
      o.mouth = "big";
      o.x += Math.random() < 0.5 ? 1 : -1;
      o.legs = [0, 1, 2, 3].map(() => (Math.random() < 0.5 ? 1 : 0)) as OctoPose["legs"];
      return Math.random() < 0.5 ? 0.8 : -0.5;
    },
    tick: (age, ctx) => {
      if (age > 34 && age % 6 === 0)
        ctx.emit("spark", ctx.cx + rand(-9, 7), ctx.gy - rand(8, 16), { vy: -0.2, life: 10 });
      if (age > 34) ctx.moveBy(rand(-1.2, 1.2));
    },
    draw: (o, age, ctx) => {
      if (age >= 34) return;
      const y = age > 12 && age < 30 ? faceY(o, ctx) + 1 : ctx.gy - 7;
      ctx.p.px(ctx.cx + 7, y, C.white, 3, 3);
      ctx.p.px(ctx.cx + 10, y + 1, C.white);
      ctx.p.px(ctx.cx + 8, y, "#6b3f2a", 1, 1);
      if (ctx.t % 6 < 3) ctx.p.px(ctx.cx + 8, y - 2, "#ffffff66");
    },
  },
  pizza: {
    duration: 76,
    pose: (o, age) => {
      o.eyes = "happy";
      o.mouth = age % 12 < 6 ? "big" : "o";
      o.arms = [{ side: 1 }];
      return age % 12 < 6 ? 0.6 : 0;
    },
    tick: (age, ctx) => {
      if (age % 12 === 6)
        ctx.emit("dot", ctx.cx + 2, ctx.gy - 7, {
          vy: 0.1,
          vx: rand(-0.3, 0.3),
          gravity: 0.08,
          life: 18,
          color: C.gold,
        });
    },
    draw: (o, age, ctx) => {
      const left = Math.max(0, 4 - Math.floor(age / 18));
      const x = ctx.cx + 8;
      const y = faceY(o, ctx) + 2;
      for (let row = 0; row < left; row += 1)
        ctx.p.px(x, y + row, row === 0 ? C.gold : "#ffd27a", left - row + 1, 1);
      if (left > 2) ctx.p.px(x + 1, y + 1, "#e0453a");
    },
  },
  book: {
    duration: 100,
    pose: (o, age) => {
      o.eyes = age > 84 ? "wide" : "focus";
      o.look = [age > 84 ? 0 : Math.floor(age / 10) % 2 ? 1 : -1, 1];
      return 0;
    },
    tick: (age, ctx) => {
      if (age === 84) ctx.emit("bang", ctx.cx + 8, ctx.gy - 18);
    },
    draw: (_o, age, ctx) => {
      const y = ctx.gy - 4;
      ctx.p.px(ctx.cx - 6, y, "#7a3b2e", 13, 3);
      ctx.p.px(ctx.cx - 5, y - 1, C.white, 5, 3);
      ctx.p.px(ctx.cx + 1, y - 1, C.white, 5, 3);
      for (let k = 0; k < 2; k += 1)
        ctx.p.px(ctx.cx - 4 + (age % 20 > 10 ? 6 : 0), y + k, "#b9bfcc", 3, 1);
    },
  },
  bugSquash: {
    duration: 96,
    pose: (o, age) => {
      o.look = [age < 60 ? 1 : 0, 1];
      o.eyes = age < 50 ? "focus" : age < 72 ? "squint" : "happy";
      return age >= 72 && age < 76 ? 2.2 : 0;
    },
    tick: (age, ctx) => {
      if (age === 58) ctx.jump(1.4);
      if (age === 72) {
        burst(ctx, ctx.cx + 2, ctx.gy - 1, 8, ["#3b3f4c", "#7fe08a"], 0.6);
        ctx.say("debugged");
      }
    },
    draw: (_o, age, ctx) => {
      if (age >= 72) return;
      const x = Math.round(ctx.cx + 20 - Math.min(age, 70) * 0.27);
      const leg = beat(ctx.t, 2);
      ctx.p.px(x, ctx.gy - 2, "#3b3f4c", 3, 2);
      ctx.p.px(x - 1 + leg, ctx.gy, "#3b3f4c");
      ctx.p.px(x + 2 - leg, ctx.gy, "#3b3f4c");
      ctx.p.px(x - 1, ctx.gy - 2, "#7fe08a");
    },
  },
  rainbow: {
    duration: 64,
    pose: (o) => {
      o.eyes = "happy";
      o.mouth = "smile";
      o.arms = [
        { side: -1, high: true },
        { side: 1, high: true },
      ];
      return 0;
    },
    tick: (age, ctx) => {
      if (age === 2) ctx.jump(1.9);
    },
    draw: (_o, age, ctx) => {
      const sweep = Math.min(1, age / 30) * Math.PI;
      RAINBOW.forEach((color, band) => {
        for (let a = Math.PI; a <= Math.PI + sweep; a += 0.12) {
          ctx.p.px(
            ctx.cx + Math.cos(a) * (20 - band),
            ctx.gy - 2 + Math.sin(a) * (14 - band),
            color,
          );
        }
      });
    },
  },
  melt: {
    duration: 96,
    pose: (o, age) => {
      o.tint = { body: "#f07a6c", shade: "#c94e42" };
      if (age < 24) {
        o.eyes = "sad";
        return Math.min(2.5, age / 8);
      }
      if (age < 66) {
        o.hidden = true;
        return 2;
      }
      o.eyes = "happy";
      return Math.max(0, 2 - (age - 66) / 6);
    },
    tick: (age, ctx) => {
      if (age === 80) ctx.jump(1.2);
    },
    draw: (_o, age, ctx) => {
      if (age < 24 || age >= 66) return;
      ctx.p.px(ctx.cx - 9, ctx.gy - 1, "#ec5646", 18, 2);
      ctx.p.px(ctx.cx - 6, ctx.gy - 2, "#ec5646", 12, 1);
      if (age % 30 < 27) {
        ctx.p.px(ctx.cx - 3, ctx.gy - 2, C.eye);
        ctx.p.px(ctx.cx + 2, ctx.gy - 2, C.eye);
      }
    },
  },
  pufferfish: {
    duration: 64,
    pose: (o, age) => {
      o.eyes = age < 40 ? "wide" : "happy";
      o.blush = age < 40;
      return age < 40 ? 1 : 0;
    },
    tick: (age, ctx) => {
      if (age > 40) ctx.moveBy(rand(-1.5, 1.5));
    },
    draw: (o, age, ctx) => {
      if (age < 6 || age >= 40) return;
      const cy = ctx.gy - 8 - o.lift;
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2;
        ctx.p.px(ctx.cx + Math.cos(a) * 9, cy + Math.sin(a) * 7, C.gold);
      }
    },
  },
  shades: {
    duration: 96,
    pose: (o) => {
      o.mouth = "smile";
      o.arms = [{ side: 1 }];
      return 0;
    },
    tick: (age, ctx) => {
      if (age === 24) ctx.say("dealWithIt");
    },
    draw: (o, age, ctx) => {
      const y = Math.min(faceY(o, ctx), headTop(o, ctx) - 18 + age);
      ctx.p.px(ctx.cx - 5, y, "#111216", 11, 1);
      ctx.p.px(ctx.cx - 4, y + 1, "#111216", 4, 2);
      ctx.p.px(ctx.cx + 1, y + 1, "#111216", 4, 2);
      ctx.p.px(ctx.cx - 3, y + 1, "#ffffff55");
    },
  },
  stare: {
    duration: 66,
    pose: (o, age) => {
      o.eyes = age > 32 && age < 36 ? "blink" : age > 52 ? "happy" : "wide";
      o.blush = age > 52;
      o.look = [0, 0];
      return age > 52 ? 0 : -0.6;
    },
  },
  airGuitar: {
    duration: 84,
    pose: (o, _age, ctx) => {
      o.eyes = "squint";
      o.mouth = "big";
      o.arms = [{ side: 1, wave: true }];
      o.legs = beat(ctx.t, 4) ? [1, 0, 0, 0] : [0, 0, 0, 0];
      return beat(ctx.t, 4) ? 1 : 0;
    },
    tick: (age, ctx) => {
      if (age % 8 === 0) ctx.emit("note", ctx.cx + rand(-8, 8), ctx.gy - 16, { vy: -0.3 });
      if (age === 76) ctx.jump(1.8);
    },
    draw: (_o, _age, ctx) => {
      ctx.p.px(ctx.cx - 2, ctx.gy - 6, "#c0392b", 5, 3);
      ctx.p.px(ctx.cx - 1, ctx.gy - 5, "#2b2f3a");
      for (let k = 0; k < 7; k += 1) ctx.p.px(ctx.cx + 3 + k, ctx.gy - 6 - k * 0.6, "#8a5a2b");
    },
  },
  magic: {
    duration: 90,
    pose: (o, age) => {
      o.arms = [{ side: 1, high: true }];
      o.eyes = age < 50 ? "focus" : "happy";
      o.mouth = age >= 50 ? "smile" : null;
      return 0;
    },
    tick: (age, ctx) => {
      if (age < 50 && age % 4 === 0) {
        const a = age * 0.3;
        ctx.emit("star", ctx.cx + 11 + Math.cos(a) * 4, ctx.gy - 20 + Math.sin(a) * 3, {
          vy: 0,
          vx: 0,
          life: 6,
        });
      }
      if (age === 50) burst(ctx, ctx.cx + 12, ctx.gy - 4, 16, CONFETTI, 0.9);
    },
    draw: (o, age, ctx) => {
      for (let k = 0; k < 5; k += 1) ctx.p.px(ctx.cx + 9 + k * 0.5, headTop(o, ctx) - k, "#2b2f3a");
      ctx.p.px(ctx.cx + 11, headTop(o, ctx) - 6, C.gold, 2, 2);
      if (age >= 50) {
        // and a flower appears
        const x = ctx.cx + 13;
        ctx.p.px(x, ctx.gy - 4, "#56cf9f", 1, 4);
        ctx.p.px(x - 1, ctx.gy - 6, C.pink, 3, 1);
        ctx.p.px(x, ctx.gy - 7, C.pink, 1, 3);
        ctx.p.px(x, ctx.gy - 6, C.gold);
      }
    },
  },
} satisfies Record<string, Antic>;

export type AnticName = keyof typeof DEFINITIONS;
export const ANTICS: Record<AnticName, Antic> = DEFINITIONS;
export const ANTIC_NAMES = Object.keys(DEFINITIONS) as AnticName[];
