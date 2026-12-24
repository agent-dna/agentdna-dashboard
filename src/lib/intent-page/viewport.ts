import { CARD, countSteps, type IntentFlow } from "./flow";
import { hopAt } from "./playback";

type Point = { x: number; y: number };

/** What the viewer did to the canvas. */
export type View = {
  zoom: number;
  pan: Point;
  /** Shows the whole flow, however small. */
  isFitAll: boolean;
};

export const initialView: View = { zoom: 1, pan: { x: 0, y: 0 }, isFitAll: false };

export type Scene = {
  flow: IntentFlow;
  hop: number;
  /** The node whose card is open. */
  openNode: string | null;
  size: { width: number; height: number };
};

/** The list covers this much of the canvas on the left. */
const LIST_WIDTH = 400;
/** Room for what an incident says, in lines of the open card. */
const INCIDENT_LINES = 6;
/** Cards stay readable: below this scale the canvas follows the current hop instead of shrinking more. */
const MIN_SCALE = 0.8;

const clamp = (value: number, min: number, max: number) =>
  min > max ? (min + max) / 2 : Math.max(min, Math.min(max, value));

/** Where the stage goes: moved to `x`, `y` and scaled. `center` is the middle of the free area. */
export function placeStage({ flow, hop, openNode, size }: Scene, { zoom, pan, isFitAll }: View) {
  const nodes = Object.values(flow.nodes);
  const minX = Math.min(...nodes.map((node) => node.x)) - 16;
  const maxX = Math.max(...nodes.map((node) => node.x)) + CARD.width + 48;
  const minY = Math.min(...nodes.map((node) => node.y)) - 40;
  const maxY = Math.max(...nodes.map((node) => node.y)) + CARD.height + 32;
  const area = {
    x: LIST_WIDTH + 24,
    y: 64,
    width: size.width - LIST_WIDTH - 48,
    height: size.height - 64 - 88,
  };
  const width = maxX - minX;
  const height = maxY - minY;

  const fit = Math.min(1, area.width / width, area.height / height);
  const isFollowing = !isFitAll && fit < MIN_SCALE;
  const scale = Math.max(0.05, (isFollowing ? MIN_SCALE : fit) * zoom);

  let x = area.x + (area.width - width * scale) / 2 - minX * scale;
  let y = area.y + (area.height - height * scale) / 2 - minY * scale;
  if (isFollowing) {
    const touched = (hopAt(flow, hop)?.nodes ?? []).flatMap((key) => flow.nodes[key] ?? []);
    const focus = touched.length > 0 ? touched : nodes;
    const middle = (values: readonly number[], length: number) =>
      (Math.min(...values) + Math.max(...values) + length) / 2;
    const focusX = middle(
      focus.map((node) => node.x),
      CARD.width,
    );
    const focusY = middle(
      focus.map((node) => node.y),
      CARD.height,
    );
    x = clamp(
      area.x + area.width / 2 - focusX * scale,
      area.x + area.width - maxX * scale,
      area.x - minX * scale,
    );
    y = clamp(
      area.y + area.height / 2 - focusY * scale,
      area.y + area.height - maxY * scale,
      area.y - minY * scale,
    );
  }

  // An open card grows downward: lift the canvas just enough to keep it on screen.
  const open = openNode === null || isFitAll ? undefined : flow.nodes[openNode];
  if (open) {
    const current = hopAt(flow, hop);
    const reason = current?.status === "incident" ? INCIDENT_LINES : 0;
    const lines = Math.min(14, countSteps(current?.checks?.items ?? []) + reason);
    const bottom = (open.y + CARD.height + 44 + 22 * lines) * scale + y;
    const excess = bottom - (area.y + area.height - 8);
    const room = (open.y - 44) * scale + y - area.y;
    if (excess > 0) y -= Math.min(excess, Math.max(0, room));
  }

  return {
    x: x + pan.x,
    y: y + pan.y,
    scale,
    isFollowing,
    center: { x: area.x + area.width / 2, y: area.y + area.height / 2 },
  };
}

/** Zooms so the point under `at` (canvas coordinates) stays where it is. */
export function zoomAt(scene: Scene, view: View, zoom: number, at?: Point): View {
  const before = placeStage(scene, view);
  const point = at ?? before.center;
  const zoomed = { ...view, zoom: clamp(zoom, 0.4, 3) };
  const after = placeStage(scene, zoomed);
  const stageX = (point.x - before.x) / before.scale;
  const stageY = (point.y - before.y) / before.scale;
  return {
    ...zoomed,
    pan: {
      x: view.pan.x + point.x - (stageX * after.scale + after.x),
      y: view.pan.y + point.y - (stageY * after.scale + after.y),
    },
  };
}
