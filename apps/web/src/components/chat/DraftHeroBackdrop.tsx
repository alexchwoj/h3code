import { useEffect, useRef } from "react";

import heroLandscapeUrl from "../../assets/hero-landscape.webp";
import { observeResize } from "../../lib/observeResize";
import { applyLightBand, coverSourceRect, ditherPixels, revealPixels } from "./draftHeroDither";

const CELL_PX = 3;
const LEVELS = 8;
const INTRO_MS = 1600;
// Enough source resolution for 3px cells on large panes, small enough to blur away the baked grain.
const SOURCE_WIDTH = 960;
// The idle light band crosses in SWEEP_MS, then rests; frames are throttled and skipped at rest,
// so the canvas repaints a few times a second for under half of each cycle.
const IDLE_FPS = 12;
const SWEEP_MS = 5000;
const CYCLE_MS = 11000;
const LIGHT_AMOUNT = 40;

let sourcePromise: Promise<HTMLCanvasElement> | null = null;
// The reveal plays once per app launch, not every time a draft opens.
let introPlayed = false;

function loadSource(): Promise<HTMLCanvasElement> {
  sourcePromise ??= new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = SOURCE_WIDTH;
      canvas.height = Math.round((image.naturalHeight / image.naturalWidth) * SOURCE_WIDTH);
      const context = canvas.getContext("2d");
      if (!context) return reject(new Error("2D canvas unavailable"));
      // Blur samples transparency past the edges; overscan keeps that fringe off the canvas.
      const overscan = 4;
      context.filter = "blur(1.5px)";
      context.drawImage(
        image,
        -overscan,
        -overscan,
        canvas.width + overscan * 2,
        canvas.height + overscan * 2,
      );
      resolve(canvas);
    };
    image.onerror = () => {
      sourcePromise = null;
      reject(new Error("Could not load the draft hero image"));
    };
    image.src = heroLandscapeUrl;
  });
  return sourcePromise;
}

interface Base {
  readonly columns: number;
  readonly rows: number;
  readonly pixels: Uint8ClampedArray;
}

/** Sizes the canvas to the pane and samples the undithered image for it. */
function sampleBase(canvas: HTMLCanvasElement, source: HTMLCanvasElement): Base | null {
  const { width, height } = canvas.getBoundingClientRect();
  if (width === 0 || height === 0) return null;
  const columns = Math.ceil(width / CELL_PX);
  const rows = Math.ceil(height / CELL_PX);
  if (canvas.width !== columns) canvas.width = columns;
  if (canvas.height !== rows) canvas.height = rows;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  const crop = coverSourceRect(source.width, source.height, columns, rows);
  context.imageSmoothingQuality = "high";
  context.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, columns, rows);
  return { columns, rows, pixels: context.getImageData(0, 0, columns, rows).data };
}

function draw(
  canvas: HTMLCanvasElement,
  base: Base,
  options: { levels?: number; light?: number; reveal?: number } = {},
): boolean {
  const pixels = new Uint8ClampedArray(base.pixels);
  if (options.light !== undefined) {
    const lit = applyLightBand(pixels, base.columns, options.light, LIGHT_AMOUNT);
    if (!lit && options.reveal === undefined) return false;
  }
  ditherPixels(pixels, base.columns, options.levels ?? LEVELS);
  if (options.reveal !== undefined) revealPixels(pixels, base.columns, options.reveal);
  canvas
    .getContext("2d", { willReadFrequently: true })
    ?.putImageData(new ImageData(pixels, base.columns, base.rows), 0, 0);
  return true;
}

/** Where the idle light band sits at `now`, or null while it rests off the image. */
function lightPosition(now: number): number | null {
  const phase = now % CYCLE_MS;
  return phase < SWEEP_MS ? -0.3 + (phase / SWEEP_MS) * 1.6 : null;
}

/** The draft screen's landscape, dithered for the pane's current size, with a slow idle light. */
export function DraftHeroBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // oxlint-disable-next-line h3code/no-unreasoned-state-sync -- paints a canvas, follows its size, and runs its own clock
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    let source: HTMLCanvasElement | null = null;
    let base: Base | null = null;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let introStart: number | null = null;
    let lightWasDrawn = false;

    const canAnimate = () =>
      !reducedMotion.matches && document.visibilityState === "visible" && document.hasFocus();

    const resample = () => {
      if (source) base = sampleBase(canvas, source);
    };
    const drawStill = () => {
      if (base) draw(canvas, base);
      lightWasDrawn = false;
    };

    const tick = (now: number) => {
      frame = 0;
      if (disposed || !base) return;
      if (introStart !== null) {
        const progress = Math.min(1, (now - introStart) / INTRO_MS);
        const eased = 1 - (1 - progress) ** 3;
        draw(canvas, base, { levels: 2 + Math.round(eased * (LEVELS - 2)), reveal: eased * 1.02 });
        if (progress < 1) {
          frame = requestAnimationFrame(tick);
          return;
        }
        introStart = null;
        introPlayed = true;
      } else {
        const light = canAnimate() ? lightPosition(performance.now()) : null;
        if (light !== null) lightWasDrawn = draw(canvas, base, { light });
        else if (lightWasDrawn) drawStill();
      }
      schedule();
    };
    // Sleeps through the rest between sweeps, and entirely while the window is away.
    const schedule = () => {
      clearTimeout(timer);
      if (disposed || !canAnimate()) return;
      const now = performance.now();
      const delay = lightPosition(now) === null ? CYCLE_MS - (now % CYCLE_MS) : 1000 / IDLE_FPS;
      timer = setTimeout(() => tick(performance.now()), delay);
    };

    // A repaint during the intro would flash the finished image, so the intro's own frames cover it.
    const stopObserving = observeResize(canvas, () => {
      resample();
      if (introStart === null) drawStill();
    });
    // Leaving the window freezes the light where it is; coming back resumes the clock.
    const resume = () => {
      settle();
      schedule();
    };
    const settle = () => {
      if (introStart === null && lightWasDrawn) drawStill();
    };
    window.addEventListener("focus", resume);
    window.addEventListener("blur", settle);
    document.addEventListener("visibilitychange", resume);
    const onMotionChange = () => {
      settle();
      schedule();
    };
    reducedMotion.addEventListener("change", onMotionChange);

    void loadSource()
      .then((loaded) => {
        if (disposed) return;
        source = loaded;
        resample();
        canvas.dataset.ready = "";
        if (!introPlayed && !reducedMotion.matches) {
          introStart = performance.now();
          frame = requestAnimationFrame(tick);
        } else {
          introPlayed = true;
          drawStill();
          schedule();
        }
      })
      .catch(() => {});

    return () => {
      disposed = true;
      stopObserving();
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      window.removeEventListener("focus", resume);
      window.removeEventListener("blur", settle);
      document.removeEventListener("visibilitychange", resume);
      reducedMotion.removeEventListener("change", onMotionChange);
    };
  }, []);

  return (
    <div aria-hidden="true" className="chat-draft-hero-backdrop">
      <canvas ref={canvasRef} className="chat-draft-hero-canvas" />
    </div>
  );
}
