import { RegistryContext } from "@effect/atom-react";
import { useGT } from "gt-react";
import { useContext, useEffect, useRef } from "react";

import { useClientSettings } from "../../hooks/useSettings";
import { environmentThreadShells } from "../../state/threads";
import { diffSummaries, summarizeThreads, type MascotSummary } from "./mascotSignals";
import {
  createMascotRuntime,
  MASCOT_CANVAS,
  MASCOT_PIXEL,
  type MascotLine,
  type MascotRuntime,
} from "./mascotRuntime";

/** The octopus that roams the app window; Settings → General → Mascot turns it off. */
export function MascotOverlay() {
  const enabled = useClientSettings((settings) => settings.mascotEnabled);
  return enabled ? <Mascot /> : null;
}

const TITLE_LIMIT = 22;

function Mascot() {
  const gt = useGT();
  const registry = useContext(RegistryContext);
  const spriteRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hitRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const runtimeRef = useRef<MascotRuntime | null>(null);

  const line = (kind: MascotLine, title?: string): string => {
    const short =
      title && title.length > TITLE_LIMIT ? `${title.slice(0, TITLE_LIMIT - 1)}…` : title;
    switch (kind) {
      case "hello":
        return gt("Hi!", { $context: "app mascot greeting" });
      case "work":
        return gt("On it…", { $context: "app mascot, an agent started working" });
      case "done":
        return gt("Done!", { $context: "app mascot, an agent finished" });
      case "failed":
        return gt("Something failed…", { $context: "app mascot, an agent run failed" });
      case "attention":
        return short
          ? gt("{title} needs you", {
              title: short,
              $context: "app mascot, a thread is waiting for the user",
            })
          : gt("A thread needs you", { $context: "app mascot" });
      case "sleep":
        return gt("zzz…", { $context: "app mascot falling asleep" });
      case "love":
        return gt("Hehe!", { $context: "app mascot being petted" });
      case "shy":
        return gt("Oh…", { $context: "app mascot being shy" });
      case "dizzy":
        return gt("Whoa…", { $context: "app mascot dizzy after a fall" });
      case "held":
        return gt("Put me down!", { $context: "app mascot being dragged" });
      case "idle":
        return gt("Ready when you are", { $context: "app mascot idle" });
      case "achoo":
        return gt("Achoo!", { $context: "app mascot sneezing" });
      case "boom":
        return gt("Boom!", { $context: "app mascot exploding for fun" });
      case "hic":
        return gt("Hic!", { $context: "app mascot hiccuping" });
      case "om":
        return gt("Ommm…", { $context: "app mascot meditating" });
      case "debugged":
        return gt("Debugged!", { $context: "app mascot after squashing a bug" });
      case "dealWithIt":
        return gt("Deal with it", { $context: "app mascot putting on sunglasses" });
      case "boo":
        return gt("Boo!", { $context: "app mascot playing peekaboo" });
    }
  };
  const lineRef = useRef(line);
  // oxlint-disable-next-line h3code/no-unreasoned-state-sync -- the runtime reads the latest translated lines without restarting
  useEffect(() => {
    lineRef.current = line;
  });

  // oxlint-disable-next-line h3code/no-unreasoned-state-sync -- runs the canvas clock and follows the thread list outside React
  useEffect(() => {
    const sprite = spriteRef.current;
    const canvas = canvasRef.current;
    const hit = hitRef.current;
    const bubble = bubbleRef.current;
    if (!sprite || !canvas || !hit || !bubble) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const runtime = createMascotRuntime({
      sprite,
      canvas,
      hit,
      bubble,
      line: (kind, title) => lineRef.current(kind, title),
      reducedMotion: () => reducedMotion.matches,
    });
    runtimeRef.current = runtime;
    runtime.resize();
    // A console handle for trying antics during development: h3Mascot.playAntic("explode").
    if (import.meta.env.DEV) Object.assign(window, { h3Mascot: runtime });

    // Subscribed directly so thread updates never re-render React; only transitions reach it.
    let previous: MascotSummary | null = null;
    const unsubscribe = registry.subscribe(
      environmentThreadShells.navigationThreadShellsAtom,
      (threads) => {
        const next = summarizeThreads(threads);
        runtime.setSummary(next, diffSummaries(previous, next));
        previous = next;
      },
      { immediate: true },
    );
    runtime.hello();
    runtime.wake();

    const wake = () => runtime.wake();
    const resize = () => runtime.resize();
    const watch = (event: PointerEvent) => runtime.watchPointer(event);
    const typing = (event: KeyboardEvent) => {
      if (!event.metaKey && !event.ctrlKey && event.key.length === 1) runtime.noticeTyping();
    };
    window.addEventListener("focus", wake);
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", watch, { passive: true });
    window.addEventListener("keydown", typing, { passive: true });
    document.addEventListener("visibilitychange", wake);
    reducedMotion.addEventListener("change", wake);
    return () => {
      unsubscribe();
      runtime.dispose();
      runtimeRef.current = null;
      window.removeEventListener("focus", wake);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", watch);
      window.removeEventListener("keydown", typing);
      document.removeEventListener("visibilitychange", wake);
      reducedMotion.removeEventListener("change", wake);
    };
  }, [registry]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      <div ref={spriteRef} className="absolute top-0 left-0 will-change-transform">
        <canvas
          ref={canvasRef}
          className="block [image-rendering:pixelated]"
          style={{
            width: MASCOT_CANVAS.width * MASCOT_PIXEL,
            height: MASCOT_CANVAS.height * MASCOT_PIXEL,
          }}
        />
      </div>
      {/* Only the body takes the pointer; the rest of the overlay lets every click through. */}
      <div
        ref={hitRef}
        className="pointer-events-auto absolute top-0 left-0 cursor-grab touch-none select-none active:cursor-grabbing"
        style={{ width: 16 * MASCOT_PIXEL, height: 18 * MASCOT_PIXEL }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          runtimeRef.current?.grab(event.nativeEvent);
        }}
        onPointerMove={(event) => runtimeRef.current?.dragTo(event.nativeEvent)}
        onPointerUp={() => runtimeRef.current?.release()}
        onPointerCancel={() => runtimeRef.current?.release()}
      />
      <div
        ref={bubbleRef}
        className="absolute max-w-64 -translate-x-1/2 -translate-y-full truncate rounded-lg border border-border bg-popover px-2 py-1 font-mono text-popover-foreground text-xs opacity-0 shadow-sm transition-opacity duration-150 data-on:opacity-100"
      />
    </div>
  );
}
