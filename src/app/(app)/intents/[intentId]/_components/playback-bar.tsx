import { AssetIcon } from "@/components/ui/asset-icon";
import type { IntentFlow } from "@/lib/intent-page/flow";
import { hopAt, type Playback, type PlaybackAction, speedLabels } from "@/lib/intent-page/playback";

export function PlaybackBar({
  flow,
  playback,
  dispatch,
}: {
  flow: IntentFlow;
  playback: Playback;
  dispatch: (action: PlaybackAction) => void;
}) {
  const { hop, isPlaying, speed, mode } = playback;
  return (
    <div className="in-play" role="group" aria-label="Playback">
      <button
        type="button"
        aria-label="Previous hop"
        onClick={() => dispatch({ type: "step", by: -1 })}
      >
        <AssetIcon name="cl" size={14} />
      </button>
      <button
        type="button"
        className="pp"
        aria-label={isPlaying ? "Pause" : "Play"}
        onClick={() => dispatch({ type: "play" })}
      >
        <AssetIcon name={isPlaying ? "pause" : "play"} size={14} />
      </button>
      <button type="button" aria-label="Next hop" onClick={() => dispatch({ type: "step", by: 1 })}>
        <AssetIcon name="cr14" size={14} />
      </button>
      <i className="i-sep" />
      <span className="hop">
        Hop <b>{hop}</b> of {flow.hops.length} · +{Math.floor(hopAt(flow, hop)?.seconds ?? 0)}s
      </span>
      <i className="i-sep" />
      <button
        type="button"
        className="spd"
        title="Playback pace. A finished intent is replayed to show the order, not in real time."
        onClick={() => dispatch({ type: "speed" })}
      >
        {speedLabels[speed]}
      </button>
      {mode === "sequence" ? (
        <>
          <i className="i-sep" />
          <button
            type="button"
            className="skp"
            title="Show every hop (Esc)"
            onClick={() => dispatch({ type: "showAll" })}
          >
            Skip
          </button>
        </>
      ) : null}
    </div>
  );
}
