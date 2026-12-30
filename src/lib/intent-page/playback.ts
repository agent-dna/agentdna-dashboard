import { countSteps, type FlowHop, type IntentFlow, runsChecks } from "./flow";

export type Speed = 0.5 | 1 | 2;
export const speedLabels: Record<Speed, string> = { 0.5: "Slow", 1: "Normal", 2: "Fast" };
const nextSpeed: Record<Speed, Speed> = { 1: 2, 2: 0.5, 0.5: 1 };

/** What the timer is waiting for: the first hop, the next check, a pause to read, or the checks folding away. */
type Phase = "start" | "checks" | "pause" | "fold";

/**
 * Where the viewer is in the run. In `sequence` only what happened up to `hop` is drawn;
 * otherwise all of it is, with `hop` highlighted.
 */
export type Playback = {
  hop: number;
  mode: "all" | "sequence";
  isPlaying: boolean;
  speed: Speed;
  phase: Phase | null;
  /** How far the current hop's checks have played. `null`: they are all done. */
  step: number | null;
  /** The hop's details are open in the list. */
  isOpen: boolean;
  /** The selected node. */
  node: string | null;
  /** The node that shows the open hop's checks, when that isn't the one that ran them. */
  host: string | null;
  /** Playback just ended on this hop: the list flashes it. */
  flashed: number | null;
};

export type PlaybackAction =
  | { type: "tick" }
  | { type: "play" }
  | { type: "stop" }
  | { type: "speed" }
  | { type: "step"; by: number }
  | { type: "select"; hop: number }
  | { type: "open"; hop: number }
  | { type: "toggle"; hop: number }
  | { type: "node"; node: string }
  | { type: "close" }
  | { type: "showAll" };

/** The first visit plays the run. Later ones open on the hop that matters. */
export const startPlayback = (flow: IntentFlow, isFirstVisit: boolean): Playback => ({
  hop: isFirstVisit ? 1 : flow.mainHop,
  mode: isFirstVisit ? "sequence" : "all",
  isPlaying: false,
  speed: 1,
  phase: isFirstVisit ? "start" : null,
  step: null,
  isOpen: false,
  node: null,
  host: null,
  flashed: null,
});

/** `isStill`: the viewer prefers reduced motion, so checks show at once. */
export type PlaybackContext = { flow: IntentFlow; isStill: boolean };

export const hopAt = (flow: IntentFlow, n: number): FlowHop | undefined => flow.hops[n - 1];

const isBig = (hop: FlowHop | undefined) =>
  hop?.checks !== undefined && hop.checks.kind !== "grade";

export function reducePlayback(
  { flow, isStill }: PlaybackContext,
  state: Playback,
  action: PlaybackAction,
): Playback {
  const total = flow.hops.length;

  const goTo = (from: Playback, hop: number): Playback => ({
    ...from,
    hop: Math.max(1, Math.min(total, hop)),
    phase: null,
    step: null,
    host: null,
    flashed: null,
  });
  /** Plays the checks of the current hop. */
  const runChecks = (from: Playback): Playback => {
    const hasSteps = hopAt(flow, from.hop)?.checks !== undefined && !isStill;
    return hasSteps
      ? { ...from, phase: "checks", step: 0 }
      : { ...from, phase: from.isPlaying ? "checks" : null, step: null };
  };
  const stop = (from: Playback): Playback => ({
    ...from,
    isPlaying: false,
    phase: null,
    step: null,
  });
  const open = (hop: number, host: string | null): Playback =>
    runChecks({ ...goTo(stop(state), hop), isOpen: true, mode: "all", host });
  const showAll = (): Playback => ({
    ...goTo(stop(state), flow.mainHop),
    mode: "all",
    flashed: flow.mainHop,
  });
  const playNext = () => (state.hop >= total ? showAll() : runChecks(goTo(state, state.hop + 1)));

  switch (action.type) {
    case "tick":
      switch (state.phase) {
        case "start":
          return runChecks({ ...state, isPlaying: true });
        case "checks": {
          const steps = countSteps(hopAt(flow, state.hop)?.checks?.items ?? []);
          if (state.step !== null && state.step + 1 < steps)
            return { ...state, step: state.step + 1 };
          return { ...state, step: null, phase: state.isPlaying ? "pause" : null };
        }
        case "pause":
          return hopAt(flow, state.hop)?.checks ? { ...state, phase: "fold" } : playNext();
        case "fold":
          return playNext();
        default:
          return state;
      }
    case "play": {
      if (state.isPlaying) return stop(state);
      // Goes on after a pause, otherwise starts from the prompt.
      const from = state.mode === "all" || state.hop >= total ? 1 : state.hop + 1;
      return runChecks({
        ...goTo(state, from),
        isOpen: false,
        node: null,
        host: null,
        mode: "sequence",
        isPlaying: true,
      });
    }
    case "stop":
      return state.isPlaying || state.phase === "start" ? stop(state) : state;
    case "speed":
      return { ...state, speed: nextSpeed[state.speed] };
    case "step": {
      const moved = goTo(stop(state), state.hop + action.by);
      return state.mode === "sequence" ? runChecks(moved) : moved;
    }
    case "select": {
      const moved = goTo(stop(state), action.hop);
      return state.mode === "sequence" ? runChecks(moved) : moved;
    }
    case "open":
      return open(action.hop, null);
    case "toggle":
      return action.hop === state.hop && state.isOpen
        ? { ...stop(state), isOpen: false }
        : open(action.hop, null);
    case "node": {
      if (state.node === action.node)
        return { ...stop(state), node: null, host: null, isOpen: false };
      const hop = hopOfNode(flow, action.node);
      // The checks of a call that only passes through a node open in the card that ran them.
      const host = runsChecks(flow, action.node) ? action.node : null;
      return hop ? { ...open(hop.n, host), node: action.node } : { ...state, node: action.node };
    }
    case "close":
      return { ...stop(state), isOpen: false };
    case "showAll":
      return showAll();
  }
}

/** The hop to open for a node: the one whose checks matter most. */
function hopOfNode(flow: IntentFlow, node: string) {
  const isPerson = flow.nodes[node]?.kind === "person";
  const own = flow.hops.filter(
    (hop) =>
      hop.kind !== "prompt" &&
      (isPerson && flow.signIn ? hop.kind === "sign-in" : hop.host === node),
  );
  return (
    own.find((hop) => hop.status === "incident") ??
    own.find((hop) => hop.status === "warning") ??
    own.find(isBig) ??
    own.find((hop) => hop.status === "rejected") ??
    own[0] ??
    flow.hops.find((hop) => hop.nodes.includes(node))
  );
}

/** How long to wait before the next `tick`, in ms. `null`: nothing is running. */
export function tickDelay(flow: IntentFlow, state: Playback): number | null {
  const hop = hopAt(flow, state.hop);
  const speed = state.isPlaying ? state.speed : 1;
  switch (state.phase) {
    case "start":
      return 600;
    case "checks":
      if (state.step === null) return (hop?.checks ? 120 : 320) / speed;
      return (hop?.checks?.kind === "record" ? 110 : isBig(hop) ? 480 : 300) / speed;
    case "pause":
      return (isBig(hop) ? 1200 : hop?.checks ? 450 : 600) / speed;
    case "fold":
      return 320 / speed;
    default:
      return null;
  }
}
