"use client";

import { useEffect, useRef } from "react";

import { drawDots } from "../_lib/dots";
import { drawStrand } from "../_lib/strand";

const FRAME_MS = 32;
/** Once round in a minute and a half. */
const TURN_S = 90;
const START_ANGLE = 0.9;

/** `clock`: seconds the artwork has been moving. */
const drawings = {
  strand: (context: CanvasRenderingContext2D, width: number, height: number, clock: number) =>
    drawStrand(context, width, height, START_ANGLE + (clock / TURN_S) * Math.PI * 2),
  dots: drawDots,
};

/**
 * One of the two moving pictures, as large as the element around it. Stands still when the tab is hidden, when
 * the person prefers less motion, and while they sign in (`isPaused`).
 */
export function ArtCanvas({
  drawing,
  isPaused,
}: {
  drawing: keyof typeof drawings;
  isPaused: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const clock = useRef(0);

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    const context = canvas?.getContext("2d");
    // While signing in the card grows and the picture fades: leave it as it is.
    if (!canvas || !parent || !context || isPaused) return;

    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;

    const draw = () => drawings[drawing](context, width, height, clock.current);
    const resize = () => {
      const ratio = Math.min(2, devicePixelRatio || 1);
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      draw();
    };
    const isStill = () => calm.matches || document.hidden;
    const tick = (now: number) => {
      frame = 0;
      if (isStill()) return;
      if (now - last >= FRAME_MS) {
        clock.current += Math.min(now - last, 100) / 1000;
        last = now;
        // The panel is hidden on narrow screens.
        if (width) draw();
      }
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (frame || isStill()) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    // Also reports the first size.
    const observer = new ResizeObserver(resize);
    observer.observe(parent);
    document.addEventListener("visibilitychange", start);
    calm.addEventListener("change", start);
    start();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", start);
      calm.removeEventListener("change", start);
    };
  }, [drawing, isPaused]);

  return <canvas ref={ref} aria-hidden="true" />;
}
