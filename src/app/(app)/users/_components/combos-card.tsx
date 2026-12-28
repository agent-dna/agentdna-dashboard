"use client";

import { type ComponentType, type PointerEvent, type ReactNode, use, useState } from "react";

import type { Combo, Combos } from "@/lib/api/combos";
import type { ApiResult } from "@/lib/api/types";
import { formatCount } from "@/lib/format";
import { rangeLabels } from "@/lib/ranges";
import type { RangeKey } from "@/lib/routes";
import { cn } from "@/lib/utils";

import { shareText } from "../_lib";
import {
  CardsChart,
  type ComboChartProps,
  FlowChart,
  HubsChart,
  ListChart,
  MatrixChart,
  QuadrantsChart,
} from "./combo-charts";
import { CHART_HEIGHT, fitting } from "./combo-layout";
import { type ComboStyle, comboStyles, useComboStyle } from "./use-combo-style";

/** `pick`: the combinations a style has room for. */
const charts: Record<
  ComboStyle,
  { Chart: ComponentType<ComboChartProps>; pick: (combos: readonly Combo[]) => readonly Combo[] }
> = {
  Quadrants: { Chart: QuadrantsChart, pick: (combos) => combos },
  Matrix: { Chart: MatrixChart, pick: (combos) => fitting(combos, 6, 9) },
  List: { Chart: ListChart, pick: (combos) => combos.slice(0, 5) },
  Flow: { Chart: FlowChart, pick: (combos) => combos.slice(0, 6) },
  Hubs: { Chart: HubsChart, pick: (combos) => fitting(combos, 6, 14) },
  Cards: { Chart: CardsChart, pick: (combos) => combos.slice(0, 4) },
};

type Props = { range: RangeKey; combos: Promise<ApiResult<Combos>> };

/** Which agents and apps this person's intents used together, in the style the viewer picked. */
export function CombosCard({ range, combos }: Props) {
  const result = use(combos);
  const [style, setStyle] = useComboStyle();
  const [lit, setLit] = useState("");

  if (!result.ok)
    return (
      <CombosFrame range={range}>
        <p className="usr-none">Couldn’t load which agents and apps they used together.</p>
      </CombosFrame>
    );
  const { items, intents, isPartial } = result.data;
  if (!items.length)
    return (
      <CombosFrame range={range}>
        <p className="usr-none">No agents are recorded for these intents.</p>
      </CombosFrame>
    );

  const { Chart, pick } = charts[style];
  const shown = pick(items);
  const rest = items.slice(shown.length);
  const restIntents = rest.reduce((sum, combo) => sum + combo.intents, 0);
  const onPointerOver = ({ target }: PointerEvent) =>
    setLit(
      (target instanceof Element && target.closest("[data-hl]")?.getAttribute("data-hl")) || "",
    );

  return (
    <CombosFrame
      range={range}
      footer={
        <div className="usr-cf">
          <span>
            {rest.length
              ? `${formatCount(rest.length, "more combination")} · ${shareText(restIntents, intents)}`
              : `All ${formatCount(items.length, "combination")}`}
            {isPartial ? " · top 10 agents" : null}
          </span>
          <span className="usr-cs" role="group" aria-label="Chart style">
            <em>{style}</em>
            {comboStyles.map((name, index) => (
              <button
                key={name}
                type="button"
                aria-label={name}
                aria-pressed={name === style}
                title={`Style ${index + 1}: ${name}`}
                onClick={() => {
                  setLit("");
                  setStyle(name);
                }}
              >
                {index + 1}
              </button>
            ))}
          </span>
        </div>
      }
    >
      <div
        className={cn("usr-cb", lit && "hi")}
        style={{ "--h": `${CHART_HEIGHT}px` }}
        onPointerOver={onPointerOver}
        onPointerLeave={() => setLit("")}
      >
        <Chart
          combos={shown.map((combo, index) => ({ ...combo, key: `c${index}` }))}
          total={intents}
          lit={lit ? lit.split(" ") : []}
        />
      </div>
    </CombosFrame>
  );
}

/** The card while its data loads. */
export const CombosLoading = ({ range }: { range: RangeKey }) => (
  <CombosFrame range={range}>
    <p className="usr-none" role="status">
      Loading…
    </p>
  </CombosFrame>
);

function CombosFrame({
  range,
  footer,
  children,
}: {
  range: RangeKey;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="ag-box usr-pr" aria-label="Agents and apps used together">
      <div className="bh">
        <b>Agents and apps used together</b>
        <span className="faint">{rangeLabels[range].current.replace("in the ", "")}</span>
      </div>
      {children}
      {footer}
    </section>
  );
}
