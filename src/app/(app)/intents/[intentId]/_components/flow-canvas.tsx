"use client";

import {
  type PointerEvent,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";

import { AssetIcon } from "@/components/ui/asset-icon";
import { cardStateOf, ringedNodes } from "@/lib/intent-page/card";
import { CARD, type FlowHop, type IntentFlow, isProblem } from "@/lib/intent-page/flow";
import { hopAt, type Playback } from "@/lib/intent-page/playback";
import { initialView, placeStage, type Scene, type View, zoomAt } from "@/lib/intent-page/viewport";
import { cn } from "@/lib/utils";

import type { TimeText } from "./hop-details";
import { NodeCard } from "./node-card";

export type FlowCanvasProps = {
  flow: IntentFlow;
  playback: Playback;
  onSelectNode: (key: string) => void;
  /** Time at a number of seconds into the run. */
  timeAt: (seconds: number) => TimeText;
  /** The list of hops, on the left. */
  list: ReactNode;
  /** The playback bar, at the bottom. */
  controls: ReactNode;
};

/** Movement before a press becomes a drag, so a click on a card still works. */
const DRAG_THRESHOLD = 3;

/** The flow of an intent. Drag or scroll to move it, pinch or ⌘ / Ctrl + scroll to zoom. */
export function FlowCanvas({
  flow,
  playback,
  onSelectNode,
  timeAt,
  list,
  controls,
}: FlowCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const wasDragged = useRef(false);
  const [size, setSize] = useState<Scene["size"]>();
  const [view, setView] = useState<View>(initialView);
  const [moving, setMoving] = useState<"drag" | "wheel" | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() =>
      setSize({ width: canvas.clientWidth, height: canvas.clientHeight }),
    );
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const hop = hopAt(flow, playback.hop);
  const openNode = openNodeOf(hop, playback);
  const scene: Scene | undefined = size && { flow, hop: playback.hop, openNode, size };
  const place = scene && placeStage(scene, view);

  // While the canvas follows the current hop, moving to another one drops the viewer's own panning.
  const [lastHop, setLastHop] = useState(playback.hop);
  if (lastHop !== playback.hop) {
    setLastHop(playback.hop);
    if (place?.isFollowing) setView({ ...view, pan: initialView.pan });
  }

  const onWheel = useEffectEvent((event: WheelEvent) => {
    // The list scrolls by itself.
    const isOnStage =
      event.target === canvasRef.current ||
      (event.target instanceof Node && stageRef.current?.contains(event.target));
    if (!scene || !canvasRef.current || !isOnStage) return;
    event.preventDefault();
    setMoving((current) => current ?? "wheel");
    if (event.ctrlKey || event.metaKey) {
      const box = canvasRef.current.getBoundingClientRect();
      const amount = Math.max(-50, Math.min(50, event.deltaY));
      setView((current) =>
        zoomAt(scene, current, current.zoom * Math.exp(-amount * 0.006), {
          x: event.clientX - box.left,
          y: event.clientY - box.top,
        }),
      );
    } else {
      setView((current) => ({
        ...current,
        pan: { x: current.pan.x - event.deltaX, y: current.pan.y - event.deltaY },
      }));
    }
  });
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // React's own wheel listeners can't stop the page from scrolling or zooming.
    const listener = (event: WheelEvent) => onWheel(event);
    canvas.addEventListener("wheel", listener, { passive: false });
    return () => canvas.removeEventListener("wheel", listener);
  }, []);
  useEffect(() => {
    if (moving !== "wheel") return;
    const timer = setTimeout(() => setMoving(null), 120);
    return () => clearTimeout(timer);
  }, [moving, view]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const canvas: HTMLDivElement = event.currentTarget;
    const { target, pointerId, clientX, clientY } = event;
    wasDragged.current = false;
    const isOnStage =
      target === canvas || (target instanceof Node && stageRef.current?.contains(target));
    if (event.button !== 0 || !isOnStage) return;

    const start = view.pan;
    const listeners = new AbortController();
    const { signal } = listeners;
    canvas.addEventListener(
      "pointermove",
      (move) => {
        const x = move.clientX - clientX;
        const y = move.clientY - clientY;
        if (!wasDragged.current) {
          if (Math.hypot(x, y) < DRAG_THRESHOLD) return;
          wasDragged.current = true;
          canvas.setPointerCapture(pointerId);
          setMoving("drag");
        }
        setView((current) => ({ ...current, pan: { x: start.x + x, y: start.y + y } }));
      },
      { signal },
    );
    const end = () => {
      listeners.abort();
      setMoving(null);
    };
    canvas.addEventListener("pointerup", end, { signal });
    canvas.addEventListener("pointercancel", end, { signal });
  };

  const zoomBy = (factor: number) => {
    if (scene) setView((current) => zoomAt(scene, current, current.zoom * factor));
  };
  const toggleFit = () =>
    setView((current) => ({
      ...initialView,
      isFitAll: !current.isFitAll || !place?.isFollowing,
    }));

  return (
    <div
      ref={canvasRef}
      className={cn("in-canvas select-none", moving === "drag" && "grabbing")}
      onPointerDown={onPointerDown}
      onClickCapture={(event) => {
        // The click that ends a drag selects nothing.
        if (!wasDragged.current) return;
        wasDragged.current = false;
        event.stopPropagation();
      }}
      onClick={(event) => {
        const isEmptySpot = event.target === canvasRef.current || event.target === stageRef.current;
        if (isEmptySpot && playback.node) onSelectNode(playback.node);
      }}
    >
      {place ? (
        <div
          ref={stageRef}
          className={cn("in-stage", moving && "panning", playback.mode === "sequence" && "seq")}
          style={{
            transformOrigin: "0 0",
            transform: `translate(${place.x.toFixed(1)}px,${place.y.toFixed(1)}px) scale(${place.scale.toFixed(4)})`,
          }}
        >
          <Stage flow={flow} playback={playback} onSelectNode={onSelectNode} timeAt={timeAt} />
        </div>
      ) : null}
      <div className="in-left select-text">{list}</div>
      <Legend flow={flow} />
      {controls}
      <div className="in-zoom" role="group" aria-label="Zoom">
        <button type="button" aria-label="Zoom out" onClick={() => zoomBy(0.8)}>
          <AssetIcon name="minus" size={13} />
        </button>
        <span>{Math.round(view.zoom * 100)}%</span>
        <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1.25)}>
          <AssetIcon name="plus" size={13} />
        </button>
        <button type="button" aria-label="Fit to screen" title="Fit to screen" onClick={toggleFit}>
          <AssetIcon name="fit" size={13} />
        </button>
      </div>
    </div>
  );
}

/** The card that shows the current hop's checks. */
function openNodeOf(hop: FlowHop | undefined, { isOpen, host }: Playback) {
  if (!hop?.checks) return null;
  return (isOpen && host) || hop.host;
}

function Stage({
  flow,
  playback,
  onSelectNode,
  timeAt,
}: Pick<FlowCanvasProps, "flow" | "playback" | "onSelectNode" | "timeAt">) {
  const { mode, node: selected, step, phase } = playback;
  const hop = hopAt(flow, playback.hop);
  if (!hop) return null;

  const isSequence = mode === "sequence";
  const past = flow.hops.slice(0, playback.hop);
  const upTo = isSequence ? playback.hop : flow.hops.length;
  const reached = new Set(past.flatMap((item) => item.nodes));
  const isPending = (key: string) => isSequence && !reached.has(key);
  const near = new Set(
    selected === null
      ? []
      : flow.hops.filter((item) => item.nodes.includes(selected)).flatMap((item) => item.nodes),
  );
  const ringed = ringedNodes(hop);
  const openNode = openNodeOf(hop, playback);

  // The person gets their tick once the sign-in check has played.
  const signIn = flow.hops.find((item) => item.kind === "sign-in")?.n ?? 0;
  const showsTick =
    !isSequence || playback.hop > signIn || (playback.hop === signIn && step === null);

  const isBad = isProblem(hop);
  const { stopped } = flow;
  const nodes = Object.entries(flow.nodes);

  return (
    <>
      <svg
        className="in-edges overflow-visible"
        width="2400"
        height="1200"
        viewBox="0 0 2400 1200"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {Object.entries(flow.edges).map(([key, edge]) =>
          edge.tone === "dashed" ? (
            <path
              key={key}
              d={edge.line}
              stroke="#D62000"
              strokeWidth="1.5"
              strokeDasharray="3 4.5"
            />
          ) : (
            <g key={key} stroke={edge.tone === "red" ? "#D62000" : "#C4C7CD"}>
              <path d={edge.line} strokeWidth={edge.tone === "red" ? 2 : 1.25} />
              <path d={edge.arrow} strokeWidth="1.5" />
            </g>
          ),
        )}
      </svg>
      {isSequence ? (
        <EdgeLines
          flow={flow}
          className="in-done"
          keys={past.slice(0, -1).flatMap((item) => item.edges)}
        />
      ) : null}
      <EdgeLines
        flow={flow}
        className="in-over"
        keys={isBad ? [] : hop.edges}
        lineClass={cn("ov", hop.status === "warning" && "wv")}
        arrowClass={cn("ova", hop.status === "warning" && "wv")}
      />
      {nodes.map(([key, node]) =>
        node.hasKey && !isPending(key) ? (
          <span
            key={key}
            className="in-key"
            style={{ left: node.x + CARD.width / 2 - 9.5, top: node.y + CARD.height + 8 }}
          >
            <AssetIcon name="key11" size={11} />
          </span>
        ) : null,
      )}
      {nodes.map(([key, node]) => (
        <NodeCard
          key={key}
          node={node}
          state={cardStateOf(flow, key, upTo)}
          showsTick={showsTick}
          isOn={ringed.includes(key)}
          isSelected={selected === key}
          isDim={selected !== null && !near.has(key)}
          isPending={isPending(key)}
          open={
            openNode === key
              ? { hop, step, time: timeAt(hop.seconds), isFolding: phase === "fold" }
              : undefined
          }
          onSelect={() => onSelectNode(key)}
        />
      ))}
      {stopped && (!isSequence || playback.hop >= stopped.hop) ? (
        <>
          <span
            className="in-ns"
            style={{
              left: stopped.labelAt.x,
              top: stopped.labelAt.y,
              transform: "translateX(-50%)",
            }}
          >
            {stopped.label}
          </span>
          <AssetIcon
            name="rejected-marker"
            size={20}
            className="in-rej"
            style={{ left: stopped.markerAt.x, top: stopped.markerAt.y }}
          />
        </>
      ) : null}
      {openNode === null ? <HopLabel flow={flow} hop={hop} /> : null}
    </>
  );
}

function EdgeLines({
  flow,
  keys,
  className,
  lineClass,
  arrowClass,
}: {
  flow: IntentFlow;
  keys: readonly string[];
  className: string;
  lineClass?: string;
  arrowClass?: string;
}) {
  return (
    <svg
      className={cn(className, "overflow-visible")}
      width="2400"
      height="1200"
      viewBox="0 0 2400 1200"
      aria-hidden="true"
    >
      {[...new Set(keys)].map((key) => {
        const edge = flow.edges[key];
        return edge ? (
          <g key={key}>
            <path d={edge.line} className={lineClass} />
            <path d={edge.arrow} className={arrowClass} />
          </g>
        ) : null;
      })}
    </svg>
  );
}

/** What happens on the current hop, next to its line. */
function HopLabel({ flow, hop }: { flow: IntentFlow; hop: FlowHop }) {
  const edge = hop.edges[0] === undefined ? undefined : flow.edges[hop.edges[0]];
  if (!edge || !hop.label) return null;
  const isBad = isProblem(hop);
  return (
    <div
      className={cn("in-hl", isBad ? "i-red" : hop.status === "warning" ? "warn" : "blue")}
      style={{
        left: edge.labelX,
        top: isBad ? edge.labelY - 10 : edge.labelY,
        transform: isBad ? "translateX(-50%)" : "translate(-50%,-50%)",
      }}
    >
      <b>{hop.label.n}</b>
      {hop.label.text}
    </div>
  );
}

function Legend({ flow }: { flow: IntentFlow }) {
  return (
    <div className="in-legend">
      <span>
        <i className="l call" />
        Call
      </span>
      <span>
        <i className="l i-cur" />
        Current hop
      </span>
      <span>
        <span className="i-k">
          <AssetIcon name="key9" size={9} />
        </span>
        Credential used
      </span>
      {flow.hops.some(isProblem) ? (
        <span>
          <i className="l rej" />
          Rejected
        </span>
      ) : null}
      {flow.result === "warning" ? (
        <span>
          <i className="l wrn" />
          Warning
        </span>
      ) : null}
    </div>
  );
}
