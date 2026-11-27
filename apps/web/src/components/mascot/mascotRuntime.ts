import {
  drawIcon,
  drawOcto,
  neutralPose,
  OCTO_COLORS,
  type IconKind,
  type LaptopPose,
  type OctoPose,
  type Painter,
} from "./octoArt";
import type { MascotEvent, MascotSummary } from "./mascotSignals";
import {
  ANTIC_NAMES,
  ANTICS,
  type AnticContext,
  type AnticLine,
  type AnticName,
} from "./mascotAntics";

export const MASCOT_PIXEL = 3;
// The canvas is a small box that travels with the octopus, so a full-window layer never repaints.
export const MASCOT_CANVAS = { width: 64, height: 60 } as const;
const LX = 24; // the octopus center inside its canvas; the laptop needs the room on the right
const HOME_KEY = "h3code:mascot-home";
const TICK_MS = 1000 / 24;
const SLEEP_TICKS = 24 * 120;

export type MascotLine =
  | "hello"
  | "work"
  | "done"
  | "failed"
  | "attention"
  | "sleep"
  | "love"
  | "shy"
  | "dizzy"
  | "held"
  | "idle"
  | AnticLine;

type Mood =
  | "free"
  | "idle"
  | "walk"
  | "work"
  | "attention"
  | "happy"
  | "celebrate"
  | "sad"
  | "wave"
  | "dance"
  | "love"
  | "shy"
  | "surprised"
  | "swim"
  | "spin"
  | "dizzy"
  | "held"
  | "sleep"
  | "antic";

/** Short reactions; when they end the mascot returns to what the threads call for. */
const REACTION_TICKS: Partial<Record<Mood, number>> = {
  happy: 60,
  celebrate: 84,
  sad: 72,
  wave: 44,
  love: 44,
  shy: 70,
  surprised: 20,
  spin: 36,
  dizzy: 56,
};

type LaptopPhase = "fetch" | "open" | "type" | "close" | "stow";
const LAPTOP_TICKS: Record<LaptopPhase, number> = {
  fetch: 14,
  open: 12,
  type: Infinity,
  close: 10,
  stow: 14,
};
const NEXT_PHASE: Partial<Record<LaptopPhase, LaptopPhase>> = {
  fetch: "open",
  open: "type",
  close: "stow",
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const ease = (p: number) => 1 - (1 - clamp(p, 0, 1)) ** 3;
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!;

interface Particle {
  kind: IconKind | "dot";
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  color: string;
}

export interface MascotRuntimeOptions {
  readonly sprite: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly hit: HTMLElement;
  readonly bubble: HTMLElement;
  readonly line: (kind: MascotLine, title?: string) => string;
  readonly reducedMotion: () => boolean;
}

function readHome(): { x: number; bottom: number } | null {
  try {
    const home = JSON.parse(localStorage.getItem(HOME_KEY) ?? "null") as {
      x?: unknown;
      bottom?: unknown;
    } | null;
    return typeof home?.x === "number" && typeof home.bottom === "number"
      ? { x: home.x, bottom: home.bottom }
      : null;
  } catch {
    return null;
  }
}
function writeHome(home: { x: number; bottom: number }) {
  try {
    localStorage.setItem(HOME_KEY, JSON.stringify(home));
  } catch {
    // Remembering where it was stuck is a convenience; private windows simply forget.
  }
}

/** Runs the octopus overlay: physics, moods, the laptop routine, and its own 24 fps clock. */
export function createMascotRuntime(options: MascotRuntimeOptions) {
  const { sprite, canvas, hit, bubble } = options;
  canvas.width = MASCOT_CANVAS.width;
  canvas.height = MASCOT_CANVAS.height;
  const context = canvas.getContext("2d");
  const painter: Painter = {
    px(x, y, color, width = 1, height = 1) {
      if (!context) return;
      context.fillStyle = color;
      context.fillRect(Math.round(x), Math.round(y), width, height);
    },
  };

  const H = MASCOT_CANVAS.height;
  /** World floor in window pixels divided by MASCOT_PIXEL: where its feet rest. */
  let floorY = 0;
  let homeBottom = 2;
  let t = 0;
  let mood: Mood = "free";
  let moodSince = 0;
  let base: Mood = "free";
  let summary: MascotSummary | null = null;
  let lastActivity = 0;
  let bubbleUntil = 0;
  let nextBlink = 40;
  let blinkUntil = 0;
  let idleAct: "look" | "tap" | "yawn" | "stretch" | "juggle" | null = null;
  let typingUntil = 0;
  let idleUntil = 0;
  let walkTarget = 0;
  let antic: { name: AnticName; dir: -1 | 1 } | null = null;
  // Antics come out of nowhere every 8-20 s of free time.
  let nextAnticAt = rand(24 * 8, 24 * 20);
  let laptop: { phase: LaptopPhase; age: number } | null = null;
  let pending: Mood | null = null;
  /** A line held back until a deferred reaction starts, so it never talks over packing up. */
  let pendingLine: (() => void) | null = null;
  let particles: Particle[] = [];
  let pointer: { x: number; y: number } | null = null;
  let drag: { moved: boolean; startX: number; startY: number } | null = null;
  let lastTap = -100;
  const saved = readHome();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  const body = {
    x: 20,
    y: 0,
    vy: 0,
    sq: 0,
    sqv: 0,
    dir: 1 as -1 | 1,
    lookX: 0,
    lookY: 0,
    grounded: true,
  };

  const groundY = () => H - 4;
  const minX = 10;
  const maxX = () => Math.max(minX, window.innerWidth / MASCOT_PIXEL - 22);
  const maxFloor = () => window.innerHeight / MASCOT_PIXEL - 2;
  if (saved) {
    body.x = saved.x / MASCOT_PIXEL;
    homeBottom = saved.bottom / MASCOT_PIXEL;
  } else body.x = maxX() * 0.15;

  function resize() {
    floorY = clamp(maxFloor() - homeBottom, 24, maxFloor());
    body.x = clamp(body.x, minX, maxX());
    if (!running) paint();
  }

  function say(kind: MascotLine, title?: string, ticks = 64) {
    const text = options.line(kind, title);
    if (!text) return;
    bubble.textContent = text;
    bubble.dataset.on = "";
    bubbleUntil = t + ticks;
  }

  function emit(kind: Particle["kind"], x: number, y: number, extra: Partial<Particle> = {}) {
    particles.push({
      kind,
      x,
      y,
      vx: rand(-0.15, 0.15),
      vy: -0.18,
      gravity: 0,
      life: 34,
      color: OCTO_COLORS.gold,
      ...extra,
    });
  }

  function jump(velocity: number) {
    if (!body.grounded) return;
    body.vy = velocity;
    body.grounded = false;
    body.sq = -1.2;
  }

  /** Switches mood; with the laptop out it is packed away first. */
  function setMood(next: Mood) {
    if (laptop && next !== "work" && next !== "held") {
      pending = next;
      if (laptop.phase === "close" || laptop.phase === "stow") return;
      if (laptop.phase === "open" || laptop.phase === "type") laptop = { phase: "close", age: 0 };
      else if (laptop.phase === "fetch")
        laptop = { phase: "stow", age: Math.max(0, LAPTOP_TICKS.stow - laptop.age) };
      return;
    }
    if (next === "held" && laptop) laptop = null; // grabbed mid-work: it drops the laptop
    if (next !== "antic") antic = null;
    mood = next;
    moodSince = t;
    body.sqv -= 0.6;
    if (next === "walk" || next === "swim") walkTarget = rand(minX, maxX());
    if (next === "work" && !laptop) {
      laptop = { phase: "fetch", age: 0 };
      if (Math.random() < 0.5) say("work", undefined, 48);
    }
    if (next === "sleep") say("sleep", undefined, 40);
    if (next === "idle" && Math.random() < 0.12) say("idle", undefined, 56);
    if (next === "surprised") {
      jump(1.6);
      emit("bang", LX + 8, groundY() - 22);
    }
    if (next === "spin") jump(2);
  }

  /** What the threads call for when no reaction is playing. */
  function baseMood(): Mood {
    if (summary?.attention) return "attention";
    if ((summary?.working ?? 0) > 0) return "work";
    return "free";
  }

  function startAntic(name: AnticName = pick(ANTIC_NAMES)) {
    if (laptop || baseMood() !== "free") return;
    antic = { name, dir: Math.random() < 0.5 ? -1 : 1 };
    setMood("antic");
    nextAnticAt = t + rand(24 * 8, 24 * 20);
  }

  function anticContext(): AnticContext {
    return {
      p: painter,
      t,
      cx: LX,
      gy: groundY(),
      dir: antic?.dir ?? 1,
      grounded: body.grounded,
      emit: (kind, x, y, extra = {}) =>
        emit(kind, x, y, { ...extra, color: extra.color ?? OCTO_COLORS.gold }),
      jump,
      moveBy: (dx) => {
        body.x = clamp(body.x + dx, minX, maxX());
      },
      teleport: () => {
        body.x = rand(minX, maxX());
      },
      say: (line) => say(line, undefined, 40),
    };
  }

  function wander() {
    if (t - lastActivity > SLEEP_TICKS) return setMood("sleep");
    if (Math.random() < 0.25) return startAntic();
    const roll = Math.random();
    setMood(
      roll < 0.35
        ? "walk"
        : roll < 0.6
          ? "idle"
          : roll < 0.72
            ? "swim"
            : roll < 0.84
              ? "dance"
              : roll < 0.92
                ? "spin"
                : "wave",
    );
  }

  function settle() {
    const want = baseMood();
    base = want;
    if (want === "free") wander();
    else setMood(want);
  }

  function react(next: Mood, speak: () => void) {
    setMood(next);
    if (pending === next) pendingLine = speak;
    else speak();
  }

  function handleEvents(events: readonly MascotEvent[]) {
    for (const event of events) {
      lastActivity = t;
      if (event.kind === "attention") react("attention", () => say("attention", event.title, 96));
      else if (event.kind === "failed") react("sad", () => say("failed"));
      else if (event.kind === "done")
        react(event.othersWorking ? "happy" : "celebrate", () => say("done"));
    }
  }

  function poseFor(age: number): OctoPose {
    const o = neutralPose(LX, groundY(), t);
    const beat = Math.floor(t / 4) % 2;
    let squash = 0;
    switch (mood) {
      case "antic":
        if (antic) squash = ANTICS[antic.name].pose(o, age, anticContext());
        break;
      case "idle":
      case "free": {
        o.legs = [0, 1, 2, 3].map((i) =>
          Math.sin(t * 0.12 + i * 1.6) > 0.7 ? 1 : 0,
        ) as OctoPose["legs"];
        squash = Math.sin(t * 0.08) > 0.6 ? 0.6 : 0;
        if (idleAct === "look") o.look = [Math.sin(age * 0.05) > 0 ? 1 : -1, 0];
        if (idleAct === "tap") o.legs[3] = Math.floor(t / 3) % 2;
        if (idleAct === "yawn") {
          o.eyes = "sleep";
          o.mouth = "big";
          squash = -1;
        }
        if (idleAct === "juggle") {
          o.eyes = "open";
          o.look = [0, -1];
          o.arms = [{ side: Math.floor(t / 5) % 2 ? -1 : 1, high: true }];
        }
        // while the user types, it watches and taps along
        if (t < typingUntil) {
          o.look = [0, 1];
          o.legs[3] = Math.floor(t / 2) % 2;
        }
        if (idleAct === "stretch") {
          squash = -1.4;
          o.eyes = "happy";
          o.arms = [
            { side: -1, high: true },
            { side: 1, high: true },
          ];
        }
        break;
      }
      case "walk":
        o.legs = beat ? [1, 0, 1, 0] : [0, 1, 0, 1];
        o.look = [body.dir, 0];
        break;
      case "work":
        o.eyes = Math.floor(t / 70) % 4 === 3 ? "open" : "focus";
        o.look = o.eyes === "focus" ? [1, 1] : [0, 0];
        squash = 0.3;
        break;
      case "attention":
        o.eyes = "wide";
        o.mouth = "o";
        o.arms = [{ side: 1, wave: true, high: true }];
        o.look = [0, 0];
        break;
      case "happy":
        o.eyes = "happy";
        o.blush = true;
        o.mouth = "smile";
        o.curl = false;
        o.legs = [1, 0, 0, 1];
        break;
      case "celebrate":
        o.eyes = "happy";
        o.blush = true;
        o.mouth = "big";
        o.arms = [
          { side: -1, wave: true, high: true },
          { side: 1, wave: true, high: true },
        ];
        break;
      case "sad":
        o.eyes = "sad";
        o.look = [0, 1];
        o.curl = false;
        squash = 1.2;
        break;
      case "wave":
        o.eyes = "happy";
        o.blush = true;
        o.mouth = "smile";
        o.arms = [{ side: 1, wave: true, high: true }];
        break;
      case "dance":
        o.eyes = "happy";
        o.mouth = "o";
        o.legs = beat ? [1, 0, 0, 1] : [0, 1, 1, 0];
        o.arms = [{ side: beat ? -1 : 1, high: true }];
        o.x += beat ? 1 : -1;
        break;
      case "love":
        o.eyes = "heart";
        o.blush = true;
        o.mouth = "smile";
        squash = Math.floor(age / 6) % 2 ? 0.8 : 0;
        break;
      case "shy":
        o.blush = true;
        o.legs = [0, 1, 1, 0];
        squash = 0.6;
        o.arms =
          age > 30 && Math.floor(age / 8) % 3 === 0
            ? [{ side: -1, cover: true }]
            : [
                { side: -1, cover: true },
                { side: 1, cover: true },
              ];
        break;
      case "surprised":
        o.eyes = "wide";
        o.mouth = "o";
        o.curl = false;
        o.arms = [
          { side: -1, high: true },
          { side: 1, high: true },
        ];
        break;
      case "swim":
        o.legs = [0, 1, 2, 3].map((i) =>
          Math.sin(t * 0.25 - i * 0.9) > 0 ? 2 : 0,
        ) as OctoPose["legs"];
        o.curl = false;
        o.look = [body.dir, 0];
        squash = Math.sin(t * 0.25) > 0 ? -0.8 : 0.4;
        break;
      case "spin":
        o.turn = Math.abs(Math.cos(age * 0.35));
        o.eyes = "happy";
        o.legs = [1, 0, 1, 0];
        break;
      case "dizzy":
        o.eyes = "dizzy";
        o.mouth = "wobble";
        o.x += Math.sin(t * 0.4) * 1.2;
        squash = 0.8;
        break;
      case "held":
        o.eyes = "wide";
        o.mouth = "o";
        o.dangle = true;
        o.curl = false;
        o.legs = [0, 1, 2, 3].map((i) =>
          Math.floor(t / 2 + i) % 3 === 0 ? 1 : 0,
        ) as OctoPose["legs"];
        squash = -1;
        break;
      case "sleep":
        o.eyes = "sleep";
        squash = Math.sin(t * 0.05) > 0 ? 1.2 : 0.6;
        break;
    }
    if (laptop) {
      o.laptop = laptopPose(laptop);
      if (mood !== "work") {
        o.look = [1, 1];
        o.eyes = "focus";
      }
    }
    o.squash = squash;
    return o;
  }

  function laptopPose(state: { phase: LaptopPhase; age: number }): LaptopPose {
    const p = state.age / LAPTOP_TICKS[state.phase];
    switch (state.phase) {
      case "fetch":
        return { offset: lerp(-4, 8, ease(p)), lid: 0, typing: false, grip: 4 };
      case "open":
        return { offset: 8, lid: ease(p), typing: false, grip: 3 };
      case "type":
        return { offset: 8, lid: 1, typing: true, grip: 2 };
      case "close":
        return { offset: 8, lid: 1 - ease(p), typing: false, grip: 3 };
      case "stow":
        return { offset: lerp(8, -4, ease(p)), lid: 0, typing: false, grip: p < 0.7 ? 4 : null };
    }
  }

  function step() {
    t += 1;
    const age = t - moodSince;
    const gy = groundY();

    if (laptop) {
      laptop.age += 1;
      if (laptop.age >= LAPTOP_TICKS[laptop.phase]) {
        const next = NEXT_PHASE[laptop.phase];
        if (next) laptop = { phase: next, age: 0 };
        else if (laptop.phase === "stow") {
          laptop = null;
          const target = pending ?? baseMood();
          pending = null;
          if (target === "free") wander();
          else setMood(target);
          pendingLine?.();
          pendingLine = null;
        }
      }
    }

    if (mood === "free") wander();
    if (mood === "walk") {
      const dx = walkTarget - body.x;
      body.dir = dx < 0 ? -1 : 1;
      if (body.grounded && age % 8 === 0) jump(0.75);
      body.x += body.dir * 0.42;
      if (Math.abs(dx) < 1) setMood(baseMood() === "free" ? "idle" : baseMood());
    }
    if (mood === "swim") {
      const dx = walkTarget - body.x;
      body.dir = dx < 0 ? -1 : 1;
      body.x += body.dir * 0.3;
      body.y = 5 + Math.sin(t * 0.12) * 2.5;
      body.vy = 0;
      body.grounded = false;
      if (age % 10 === 0) emit("ring", LX + rand(-4, 4), gy - body.y - 14, { vy: -0.3, life: 40 });
      if (Math.abs(dx) < 1 || age > 140) setMood("idle");
    } else if (body.y > 0 && !drag && body.grounded) body.grounded = false;

    if ((mood === "idle" || mood === "free") && t > idleUntil) {
      idleAct =
        Math.random() < 0.5
          ? null
          : pick(["look", "look", "tap", "yawn", "stretch", "juggle", "juggle"] as const);
      idleUntil = t + rand(40, 90);
      if (Math.random() < 0.25) jump(1);
    }
    if (mood === "idle" && age > 160) settle();
    if (mood === "dance" && age > 90) settle();
    if (mood === "happy" && body.grounded && age % 14 === 2) jump(1.5);
    if (mood === "celebrate" && body.grounded && age % 18 === 2) jump(2.3);
    if (mood === "attention" && body.grounded && age % 30 === 2) {
      jump(1.2);
      emit("bang", LX + 8, gy - body.y - 20);
    }
    if (mood === "antic" && antic) {
      ANTICS[antic.name].tick?.(age, anticContext());
      if (age > ANTICS[antic.name].duration) settle();
    }
    if (t >= nextAnticAt) {
      if (["idle", "free", "walk", "dance", "swim"].includes(mood)) startAntic();
      else nextAnticAt = t + 24 * 4;
    }
    const reaction = REACTION_TICKS[mood];
    if (reaction !== undefined && age > reaction && !drag) settle();
    if (mood === "work" && baseMood() !== "work") settle();
    if (mood === "attention" && baseMood() !== "attention") settle();

    // particles tied to moods
    if (mood === "love" && age % 10 === 0) emit("heart", LX - 2, gy - body.y - 17);
    if (mood === "sleep" && age % 26 === 0)
      emit("z", LX + 5, gy - 14, { vx: 0.12, vy: -0.14, life: 50 });
    if (mood === "dance" && age % 14 === 0)
      emit("note", LX + pick([-10, 8]), gy - 12, { vy: -0.2 });
    if (mood === "happy" && age % 12 === 0) emit("spark", LX + pick([-10, 8]), gy - body.y - 14);
    if (mood === "sad" && age % 30 === 6)
      emit("drop", LX + 3, gy - 10, { vy: 0.25, vx: 0, life: 18 });
    if (mood === "dizzy" && age % 12 === 0)
      emit("star", LX + Math.cos(age * 0.3) * 7 - 1, gy - 16, { vy: 0, vx: 0, life: 10 });
    if (mood === "celebrate" && age % 3 === 0) {
      for (let i = 0; i < 2; i += 1) {
        emit("dot", LX + rand(-12, 12), gy - 26, {
          vy: rand(-0.6, -0.2),
          vx: rand(-0.4, 0.4),
          gravity: 0.05,
          life: 44,
          color: pick([
            OCTO_COLORS.gold,
            OCTO_COLORS.pink,
            OCTO_COLORS.blue,
            "#8cffb5",
            OCTO_COLORS.white,
          ]),
        });
      }
    }

    if (t >= nextBlink) {
      blinkUntil = t + 3;
      nextBlink = t + (Math.random() < 0.2 ? 6 : rand(50, 130));
    }

    // physics: gravity, landing squash, and a spring toward the mood's squash
    if (!drag) {
      body.vy -= 0.16;
      body.y += body.vy;
      if (body.y <= 0) {
        if (!body.grounded) {
          body.sq += Math.min(2.4, -body.vy * 0.9);
          if (body.vy < -2.2) {
            setMood("dizzy");
            say("dizzy");
          }
        }
        body.y = 0;
        body.vy = 0;
        body.grounded = true;
      }
    }
    body.x = clamp(body.x, minX, maxX());
    paint(age);
    if (t > bubbleUntil) delete bubble.dataset.on;
  }

  function paint(age = t - moodSince) {
    if (!context) return;
    const o = poseFor(age);
    body.sqv += (o.squash - body.sq) * 0.28;
    body.sqv *= 0.62;
    body.sq = clamp(body.sq + body.sqv, -1.5, 2.5);
    o.squash = body.sq;
    o.lift = body.y + o.lift;
    if (!body.grounded && !drag && mood !== "swim" && mood !== "held") {
      o.legs = body.vy > 0 ? [1, 1, 1, 1] : [0, 0, 0, 0];
      o.curl = body.vy <= 0;
    }
    // eyes glide toward the pointer, or toward the mood's gaze
    const target: [number, number] = pointer
      ? [
          clamp(Math.round((pointer.x - body.x) / 9), -1, 1),
          clamp(Math.round((pointer.y - (floorY - body.y - 8)) / 9), -1, 1),
        ]
      : o.look;
    if (t % 3 === 0) {
      body.lookX += Math.sign(target[0] - body.lookX);
      body.lookY += Math.sign(target[1] - body.lookY);
    }
    o.look = [body.lookX, body.lookY];
    if (t < blinkUntil && o.eyes === "open") o.eyes = "blink";

    context.clearRect(0, 0, MASCOT_CANVAS.width, H);
    const shadow = Math.max(4, 12 - Math.round(body.y / 2));
    painter.px(LX - shadow / 2, groundY(), "rgba(0,0,0,0.22)", shadow, 1);
    drawOcto(painter, o);
    if (mood === "antic" && antic) ANTICS[antic.name].draw?.(o, age, anticContext());
    if (idleAct === "juggle" && (mood === "idle" || mood === "free")) {
      const top = groundY() - 13 - body.y;
      for (let ball = 0; ball < 2; ball += 1) {
        const phase = t * 0.22 + ball * Math.PI;
        painter.px(
          LX + Math.cos(phase) * 6,
          top - 3 - Math.abs(Math.sin(phase)) * 7,
          ball ? OCTO_COLORS.gold : OCTO_COLORS.blue,
          2,
          2,
        );
      }
    }
    particles = particles.filter((particle) => particle.life-- > 0);
    for (const particle of particles) {
      particle.vy += particle.gravity;
      particle.x += particle.vx;
      particle.y += particle.vy;
      if (particle.kind === "dot") painter.px(particle.x, particle.y, particle.color);
      else if (particle.life >= 6 || particle.life % 2 === 0)
        drawIcon(painter, particle.kind, particle.x, particle.y);
    }
    // whole pixels keep the art on the screen's pixel grid as it travels
    const left = Math.round(body.x - LX) * MASCOT_PIXEL;
    const top = Math.round(floorY - groundY()) * MASCOT_PIXEL;
    sprite.style.transform = `translate(${left}px, ${top}px)`;
    const hx = Math.round(body.x - 8) * MASCOT_PIXEL;
    const hy = Math.round(floorY - body.y - 16) * MASCOT_PIXEL;
    hit.style.transform = `translate(${hx}px, ${hy}px)`;
    bubble.style.left = `${Math.round(body.x) * MASCOT_PIXEL}px`;
    bubble.style.top = `${Math.round(floorY - 18 - body.y) * MASCOT_PIXEL}px`;
  }

  // The clock runs only while the window is visible and focused.
  const canRun = () =>
    document.visibilityState === "visible" && document.hasFocus() && !options.reducedMotion();
  function tick() {
    if (!canRun()) {
      running = false;
      return;
    }
    step();
    // asleep, it breathes at a third of the rate
    timer = setTimeout(tick, mood === "sleep" ? TICK_MS * 3 : TICK_MS);
  }
  function wake() {
    if (running || !canRun()) return;
    running = true;
    clearTimeout(timer);
    timer = setTimeout(tick, TICK_MS);
  }

  const world = (event: PointerEvent) => ({
    x: event.clientX / MASCOT_PIXEL,
    y: event.clientY / MASCOT_PIXEL,
  });

  const api = {
    setSummary(next: MascotSummary, events: readonly MascotEvent[]) {
      summary = next;
      if (next.working > 0 || next.attention) lastActivity = t;
      if (events.length > 0) handleEvents(events);
      else if (baseMood() !== base && !REACTION_TICKS[mood] && mood !== "held") settle();
      if (!running) paint();
    },
    /** Pointer motion anywhere in the window: the eyes follow it, and coming close wakes it. */
    watchPointer(event: PointerEvent) {
      pointer = world(event);
      if (Math.hypot(pointer.x - body.x, pointer.y - (floorY - body.y - 8)) < 28) {
        lastActivity = t;
        if (mood === "sleep" && !drag) setMood("surprised");
      }
      wake();
    },
    /** A press on the octopus itself; the caller captures the pointer. */
    grab(event: PointerEvent) {
      const point = world(event);
      lastActivity = t;
      drag = { moved: false, startX: point.x, startY: point.y };
      wake();
    },
    dragTo(event: PointerEvent) {
      if (!drag) return;
      const point = world(event);
      if (!drag.moved && Math.hypot(point.x - drag.startX, point.y - drag.startY) > 2) {
        drag.moved = true;
        setMood("held");
        say("held", undefined, 40);
      }
      if (!drag.moved) return;
      body.x = clamp(point.x, minX, maxX());
      floorY = clamp(point.y + 7, 24, maxFloor());
      body.y = 0;
      body.vy = 0;
      body.grounded = true;
    },
    release() {
      if (!drag) return;
      const wasDrag = drag.moved;
      drag = null;
      if (wasDrag) {
        // its suckers hold it where it was dropped; near the bottom it snaps back to the edge
        if (maxFloor() - floorY < 8) floorY = maxFloor();
        homeBottom = maxFloor() - floorY;
        writeHome({ x: body.x * MASCOT_PIXEL, bottom: homeBottom * MASCOT_PIXEL });
        body.sq += 1.8;
        mood = "free";
        moodSince = t;
        return;
      }
      if (Math.random() < 0.25) startAntic();
      else if (t - lastTap < 8) {
        setMood("celebrate");
      } else if (Math.random() < 0.3) {
        setMood("shy");
        say("shy", undefined, 40);
      } else {
        setMood("love");
        say("love", undefined, 40);
      }
      lastTap = t;
    },
    resize,
    wake,
    /** The user is typing somewhere in the app. */
    noticeTyping() {
      lastActivity = t;
      typingUntil = t + 30;
      if (mood === "sleep") setMood("surprised");
      wake();
    },
    /** Plays one antic now, or a random one. */
    playAntic(name?: AnticName) {
      startAntic(name);
      wake();
    },
    hello() {
      lastActivity = t;
      setMood("wave");
      say("hello");
      paint();
    },
    dispose() {
      clearTimeout(timer);
      running = false;
    },
  };
  return api;
}

export type MascotRuntime = ReturnType<typeof createMascotRuntime>;
