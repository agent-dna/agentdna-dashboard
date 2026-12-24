import { describe, expect, it } from "vitest";

import { cardStateOf, ringedNodes } from "./card";
import { toIntentFlow } from "./from-api";
import {
  type Playback,
  type PlaybackAction,
  reducePlayback,
  startPlayback,
  tickDelay,
} from "./playback";
import { testInfo } from "./test-info";
import { initialView, placeStage, zoomAt } from "./viewport";

const flow = toIntentFlow(testInfo);

describe("toIntentFlow", () => {
  it("describes the run and opens on the incident", () => {
    expect(flow).toMatchObject({ result: "blocked", mainHop: 3, notice: { hop: 3 } });
    expect(flow.hops.map((hop) => hop.status)).toEqual(["ok", "rejected", "incident", "ok"]);
  });

  it("leaves out what the API doesn't send", () => {
    expect(flow.signIn).toBeUndefined();
    expect(flow.stopped).toBeUndefined();
    expect(Object.values(flow.nodes).every((node) => node.lhi === undefined)).toBe(true);
  });
});

describe("hop checks", () => {
  const withCode = (code: number) =>
    toIntentFlow({
      ...testInfo,
      interactions: testInfo.interactions.map((item) =>
        item.threat ? { ...item, rawData: { status_code: code } } : item,
      ),
    });
  const resultsOf = (code: number, n: number) =>
    withCode(code).hops[n - 1]!.checks!.items.map(({ name, result }) => [name, result]);

  it("shows GRADE on every hop", () => {
    expect(flow.hops[0]!.checks).toMatchObject({ kind: "grade", summary: "GRADE passed" });
    expect(flow.hops.every((hop) => hop.checks?.items[0]?.name === "GRADE")).toBe(true);
  });

  it("names the check that raised the incident, and why", () => {
    expect(resultsOf(1001, 3)).toEqual([
      ["GRADE", "ok"],
      ["Safe listing", "fail"],
    ]);
    expect(withCode(1001).hops[2]!.checks!.items[1]!.detail).toBe(
      "Whitelist Error · Not what was asked",
    );
    expect(resultsOf(3101, 3)[1]).toEqual(["CBAC", "fail"]);
    expect(resultsOf(4001, 3)[1]).toEqual(["MCP Tool Exec Error", "fail"]);
  });

  it("fails GRADE on the incident and on the call that led to it", () => {
    expect(resultsOf(2001, 3)).toEqual([["GRADE", "fail"]]);
    expect(resultsOf(2001, 2)).toEqual([["GRADE", "fail"]]);
    expect(resultsOf(2001, 1)).toEqual([["GRADE", "ok"]]);
    expect(resultsOf(1001, 2)).toEqual([["GRADE", "ok"]]);
  });
});

describe("cardStateOf", () => {
  it("shows GRADE on an agent's card once it is reached", () => {
    const agent = flow.hops[0]!.host;
    expect(cardStateOf(flow, agent, 0).chips).toEqual([]);
    expect(cardStateOf(flow, agent, 4).chips[0]).toMatchObject({
      before: "GRADE ",
      strong: "Passed",
    });
  });

  const gateway = flow.hops[2]!.host;

  it("shows the incident only once it has happened", () => {
    expect(cardStateOf(flow, gateway, 1)).toMatchObject({ check: "none", hint: "Not reached yet" });
    expect(cardStateOf(flow, gateway, 4)).toMatchObject({ check: "fail", banner: { tone: "red" } });
  });

  it("marks the agent whose credential was rejected", () => {
    expect(cardStateOf(flow, flow.hops[1]!.from!, 4)).toMatchObject({ credential: "fail" });
  });

  it("rings both ends of a call, and nothing on a stopped one", () => {
    expect(ringedNodes(flow.hops[0]!)).toHaveLength(2);
    expect(ringedNodes(flow.hops[2]!)).toEqual([]);
  });
});

describe("playback", () => {
  const run = (state: Playback, ...actions: PlaybackAction[]) =>
    actions.reduce((next, action) => reducePlayback({ flow, isStill: false }, next, action), state);

  it("plays every hop on the first visit, then shows them all on the incident", () => {
    let state = startPlayback(flow, true);
    const seen = new Set<number>();
    for (let ticks = 0; tickDelay(flow, state) !== null && ticks < 100; ticks++) {
      seen.add(state.hop);
      state = run(state, { type: "tick" });
    }
    expect([...seen]).toEqual([1, 2, 3, 4]);
    expect(state).toMatchObject({ mode: "all", hop: 3, isPlaying: false, flashed: 3 });
  });

  it("doesn't play again on later visits", () => {
    const state = startPlayback(flow, false);
    expect(state).toMatchObject({ mode: "all", hop: 3 });
    expect(tickDelay(flow, state)).toBeNull();
  });

  it("stops while stepping, and stays inside the run", () => {
    const state = run(startPlayback(flow, false), { type: "play" }, { type: "step", by: 1 });
    expect(state).toMatchObject({ hop: 2, isPlaying: false, mode: "sequence" });
    expect(run(state, { type: "step", by: 9 }).hop).toBe(4);
    expect(run(state, { type: "step", by: -9 }).hop).toBe(1);
  });

  it("opens a node on the hop that matters, and closes it on a second press", () => {
    const node = flow.hops[2]!.host;
    const open = run(startPlayback(flow, false), { type: "step", by: -2 }, { type: "node", node });
    expect(open).toMatchObject({ node, hop: 3, isOpen: true });
    expect(run(open, { type: "node", node })).toMatchObject({ node: null, isOpen: false });
  });
});

describe("viewport", () => {
  const scene = { flow, hop: 1, openNode: null, size: { width: 1200, height: 700 } };

  it("keeps the point under the pointer in place while zooming", () => {
    const at = { x: 700, y: 300 };
    const under = (view: typeof initialView) => {
      const { x, y, scale } = placeStage(scene, view);
      return [(at.x - x) / scale, (at.y - y) / scale];
    };
    const zoomed = zoomAt(scene, initialView, 2, at);
    expect(zoomed.zoom).toBe(2);
    under(zoomed).forEach((value, index) => expect(value).toBeCloseTo(under(initialView)[index]!));
  });

  it("limits the zoom", () => {
    expect(zoomAt(scene, initialView, 99).zoom).toBe(3);
    expect(zoomAt(scene, initialView, 0).zoom).toBe(0.4);
  });
});
