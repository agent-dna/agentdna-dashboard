import { Fragment, type ReactNode } from "react";

import { AppLogo, shortAppName } from "@/components/ui/app-logo";
import { Icon } from "@/components/ui/icon";
import type { Combo } from "@/lib/api/combos";
import { formatCount, formatNumber, percentOf } from "@/lib/format";
import { cn } from "@/lib/utils";

import { shareText } from "../_lib";
import { byUse, CHART_HEIGHT, flowLayout, spread } from "./combo-layout";

export type KeyedCombo = Combo & { key: string };

export type ComboChartProps = {
  /** Most intents first. */
  combos: readonly KeyedCombo[];
  /** Intents of all combinations, also the ones that aren't shown. */
  total: number;
  /** Keys of the combinations being pointed at. Only what belongs to them stays bright. */
  lit: readonly string[];
};

type Named = Combo["agents"][number];

/** Ties an element to combinations, for pointing. */
const belongsTo = (combos: readonly { key: string }[], lit: readonly string[], className = "") => ({
  "data-hl": combos.map(({ key }) => key).join(" "),
  className: cn(className, combos.some(({ key }) => lit.includes(key)) && "lit") || undefined,
});

/** The stylesheet and the tooltips take `title` on every element, but React's types don't for SVG. */
const svgTitle = (title: string): object => ({ title });

const joiner = (combo: Combo) => (combo.isHandOver ? " → " : " + ");
const tipOf = (combo: Combo, total: number) =>
  `${combo.agents.map(({ name }) => name).join(joiner(combo))} → ${
    combo.apps.map(({ name }) => name).join(" + ") || "no app"
  }: ${formatCount(combo.intents, "intent")}, ${shareText(combo.intents, total)} of theirs`;

/** At most `most` items. The last one says how many were left out. */
function cut<T>(items: readonly T[], most: number) {
  const shown = items.slice(0, most);
  return shown.map((item, index) => ({
    item,
    more: index === shown.length - 1 ? items.length - shown.length : 0,
  }));
}

const More = ({ count }: { count: number }) => (count ? <em>+{count}</em> : null);

function AgentName({ agent }: { agent: Named }) {
  return (
    <span className="usr-cn">
      <Icon name="agentsBot" />
      <b>{agent.name}</b>
    </span>
  );
}

function AppName({ app }: { app: Named }) {
  return (
    <span className="usr-cn">
      <AppLogo name={shortAppName(app.name)} size={16} />
      <b>{app.name}</b>
    </span>
  );
}

const Plus = () => <i className="usr-pl">+</i>;
/** Between two agents: an arrow for a hand-over, a plus when the order isn't known. */
const Between = ({ combo }: { combo: Combo }) =>
  combo.isHandOver ? <Icon name="arrow" className="usr-ar" /> : <Plus />;

/** The agents under each other. */
const AgentLines = ({ combo }: { combo: Combo }) =>
  cut(combo.agents, 2).map(({ item, more }, index) => (
    <span key={item.id} className="usr-qa">
      {index ? <Between combo={combo} /> : null}
      <AgentName agent={item} />
      <More count={more} />
    </span>
  ));

function AppsInLine({ apps }: { apps: readonly Named[] }) {
  if (!apps.length) return <em>No app</em>;
  return apps.map((app, index) => (
    <Fragment key={app.id}>
      {index ? <Plus /> : null}
      <AppName app={app} />
    </Fragment>
  ));
}

/** One agent or more, one app or more: each square has its share of intents and its most used combination. */
export function QuadrantsChart({ combos, total, lit }: ComboChartProps) {
  const cell = (hasMoreAgents: boolean, hasMoreApps: boolean) => {
    const own = combos.filter(
      ({ agents, apps }) => agents.length > 1 === hasMoreAgents && apps.length > 1 === hasMoreApps,
    );
    const intents = own.reduce((sum, combo) => sum + combo.intents, 0);
    const [first] = own;
    return (
      <div
        className={cn("usr-qc", !intents && "none")}
        style={{ "--a": (0.05 + (percentOf(intents, total) / 100) * 0.26).toFixed(3) }}
      >
        <p>
          <b>{shareText(intents, total)}</b>
          <span>{formatCount(intents, "intent")}</span>
        </p>
        {first ? (
          <div {...belongsTo([first], lit, "usr-qt")} title={tipOf(first, total)}>
            <AgentLines combo={first} />
            <span className="usr-qa usr-qp">
              <AppsInLine apps={first.apps} />
            </span>
          </div>
        ) : null}
        {own.length > 1 ? <em>+{formatNumber(own.length - 1)} more</em> : null}
      </div>
    );
  };
  return (
    <div className="usr-q">
      <span />
      <span className="usr-qh">One app</span>
      <span className="usr-qh">Several apps</span>
      <span className="usr-qv">One agent</span>
      {cell(false, false)}
      {cell(false, true)}
      <span className="usr-qv">Several agents</span>
      {cell(true, false)}
      {cell(true, true)}
    </div>
  );
}

const MATRIX_HEAD = 88;

/** A column per combination, with a dot on every agent and app it used. */
export function MatrixChart({ combos, total, lit }: ComboChartProps) {
  const agents = byUse(combos, (combo) => combo.agents);
  const rows = [
    ...agents.map((item) => ({ item, isApp: false })),
    ...byUse(combos, (combo) => combo.apps).map((item) => ({ item, isApp: true })),
  ];
  const uses = (combo: Combo, { item, isApp }: (typeof rows)[number]) =>
    (isApp ? combo.apps : combo.agents).some(({ id }) => id === item.id);
  const highest = combos[0]?.intents ?? 1;
  const rowHeight = Math.min(24, Math.floor((CHART_HEIGHT - MATRIX_HEAD) / rows.length));

  return (
    <div
      className="usr-m"
      style={{
        gridTemplateColumns: `minmax(0, 156px) repeat(${combos.length}, minmax(0, 1fr))`,
        gridTemplateRows: `${MATRIX_HEAD}px repeat(${rows.length}, ${rowHeight}px)`,
      }}
    >
      {rows.map((row, index) => (
        <span
          key={row.item.id}
          {...belongsTo(
            combos.filter((combo) => uses(combo, row)),
            lit,
            cn("usr-mr", index === agents.length && "gap"),
          )}
          style={{ gridRow: index + 2 }}
          title={row.item.name}
        >
          {row.isApp ? <AppName app={row.item} /> : <AgentName agent={row.item} />}
        </span>
      ))}
      {combos.map((combo, column) => {
        const used = rows.flatMap((row, index) => (uses(combo, row) ? [index] : []));
        const first = used[0] ?? 0;
        const last = used.at(-1) ?? 0;
        const gridColumn = column + 2;
        return (
          <Fragment key={combo.key}>
            <span
              {...belongsTo([combo], lit, "usr-mb")}
              style={{ gridColumn, gridRow: 1 }}
              title={tipOf(combo, total)}
            >
              <em>{formatNumber(combo.intents)}</em>
              <i style={{ height: (combo.intents / highest) * 60 }} />
            </span>
            {last > first ? (
              <i
                {...belongsTo([combo], lit, "usr-ml")}
                style={{ gridColumn, gridRow: `${first + 2} / ${last + 3}` }}
              />
            ) : null}
            {rows.map((row, index) => (
              <i
                key={row.item.id}
                {...(used.includes(index)
                  ? belongsTo([combo], lit, "usr-md on")
                  : { className: "usr-md" })}
                style={{ gridColumn, gridRow: index + 2 }}
              />
            ))}
          </Fragment>
        );
      })}
    </div>
  );
}

/** One row per combination, filled to its share of intents. */
export function ListChart({ combos, total, lit }: ComboChartProps) {
  return (
    <div className="usr-rl">
      {combos.map((combo) => (
        <div
          key={combo.key}
          {...belongsTo([combo], lit, "usr-rr")}
          style={{ "--w": `${percentOf(combo.intents, total).toFixed(2)}%` }}
          title={tipOf(combo, total)}
        >
          <span className="usr-r1">
            {combo.agents.map((agent, index) => (
              <Fragment key={agent.id}>
                {index ? <Between combo={combo} /> : null}
                <AgentName agent={agent} />
              </Fragment>
            ))}
          </span>
          <b>{formatNumber(combo.intents)}</b>
          <span className="usr-r2">
            <AppsInLine apps={combo.apps} />
          </span>
          <em>{shareText(combo.intents, total)}</em>
        </div>
      ))}
    </div>
  );
}

/** Text in a band needs this much height. */
const BAND_LABEL = 15;
const middleOf = ({ y, height }: { y: number; height: number }) => y + height / 2;

/** Agents on the left, apps on the right, and bands as thick as the intents between them. */
export function FlowChart({ combos, total, lit }: ComboChartProps) {
  const { agents, apps, bands } = flowLayout(combos);
  const hasPairs = agents.some(({ items }) => items.length > 1);
  const agentTops = spread(agents.map(middleOf), hasPairs ? 36 : 22);
  const appTops = spread(apps.map(middleOf), 22);
  const keyed = (list: readonly Combo[]) =>
    combos.filter((combo) => list.some(({ id }) => id === combo.id));

  return (
    <div className="usr-fl">
      <div className="usr-fa">
        {agents.map((block, index) => {
          const [combo] = block.combos;
          return (
            <span
              key={block.key}
              {...belongsTo(keyed(block.combos), lit, "usr-fc")}
              style={{ top: agentTops[index] }}
              title={block.items.map(({ name }) => name).join(combo ? joiner(combo) : " + ")}
            >
              {cut(block.items, 2).map(({ item, more }, line) => (
                <span key={item.id} className="usr-cn">
                  {line && combo ? <Between combo={combo} /> : null}
                  <Icon name="agentsBot" />
                  <b>{item.name}</b>
                  <More count={more} />
                </span>
              ))}
            </span>
          );
        })}
      </div>
      <div className="usr-ff">
        <svg viewBox={`0 0 100 ${CHART_HEIGHT}`} preserveAspectRatio="none">
          {bands.map(({ combo, from, to, height }) => (
            <path
              key={combo.id}
              {...belongsTo(keyed([combo]), lit)}
              {...svgTitle(tipOf(combo, total))}
              d={`M0 ${from}C50 ${from} 50 ${to} 100 ${to}L100 ${to + height}C50 ${to + height} 50 ${from + height} 0 ${from + height}Z`}
            />
          ))}
        </svg>
        {agents.map((block) => (
          <i
            key={block.key}
            className="usr-fn"
            style={{ left: 0, top: block.y, height: block.height }}
          />
        ))}
        {apps.map((block) => (
          <i
            key={block.key}
            className="usr-fn"
            style={{ right: 0, top: block.y, height: block.height }}
          />
        ))}
        {bands.map(({ combo, to, height }) =>
          height >= BAND_LABEL ? (
            <em key={combo.id} style={{ top: to + height / 2 }}>
              {formatNumber(combo.intents)}
            </em>
          ) : null,
        )}
      </div>
      <div className="usr-fb">
        {apps.map((block, index) => (
          <span
            key={block.key}
            {...belongsTo(keyed(block.combos), lit, "usr-fc")}
            style={{ top: appTops[index] }}
            title={block.items.map(({ name }) => name).join(" + ") || "No app"}
          >
            <AppStack apps={block.items} />
          </span>
        ))}
      </div>
    </div>
  );
}

/** The logos of all apps, and the name of the first. */
function AppStack({ apps }: { apps: readonly Named[] }): ReactNode {
  const [first] = apps;
  if (!first) return <em>No app</em>;
  return (
    <>
      <span className="usr-ls">
        {apps.slice(0, 3).map((app) => (
          <span key={app.id} className="usr-lo">
            <AppLogo name={shortAppName(app.name)} size={16} />
          </span>
        ))}
      </span>
      <b>{first.name}</b>
      <More count={apps.length - 1} />
    </>
  );
}

const curve = (x0: number, y0: number, x1: number, y1: number) => {
  const middle = (x0 + x1) / 2;
  return `M${x0} ${y0}C${middle} ${y0} ${middle} ${y1} ${x1} ${y1}`;
};
const slot = (index: number, count: number) => (CHART_HEIGHT * (index + 0.5)) / count;

/** A dot per combination, as big as its intents, joined to its agents and apps. Dashed: it handed the work over. */
export function HubsChart({ combos, total, lit }: ComboChartProps) {
  const place = (items: readonly Named[]) =>
    items.map((item, index) => ({ item, y: slot(index, items.length) }));
  const agents = place(byUse(combos, (combo) => combo.agents));
  const apps = place(byUse(combos, (combo) => combo.apps));
  const yOf = (list: typeof agents, id: string) => list.find(({ item }) => item.id === id)?.y ?? 0;
  const highest = combos[0]?.intents ?? 1;

  const hubs = combos
    .map((combo) => {
      const ends = [
        ...combo.agents.map(({ id }) => yOf(agents, id)),
        ...combo.apps.map(({ id }) => yOf(apps, id)),
      ];
      return { combo, middle: ends.reduce((sum, y) => sum + y, 0) / ends.length };
    })
    .sort((a, b) => a.middle - b.middle)
    .map(({ combo }, index) => ({
      combo,
      y: slot(index, combos.length),
      size: Math.round(14 + 20 * Math.sqrt(combo.intents / highest)),
    }));
  const having = (id: string) =>
    combos.filter((combo) => [...combo.agents, ...combo.apps].some((item) => item.id === id));

  return (
    <div className="usr-fl usr-hb">
      <div className="usr-fa">
        {agents.map(({ item, y }) => (
          <span
            key={item.id}
            {...belongsTo(having(item.id), lit, "usr-fc")}
            style={{ top: y }}
            title={item.name}
          >
            <AgentName agent={item} />
          </span>
        ))}
      </div>
      <div className="usr-ff">
        <svg viewBox={`0 0 100 ${CHART_HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
          {hubs.map(({ combo, y }) => (
            <Fragment key={combo.key}>
              {combo.agents.map(({ id }, index) => (
                <path
                  key={id}
                  {...belongsTo([combo], lit, combo.isHandOver && index === 0 ? "via" : "")}
                  d={curve(0, yOf(agents, id), 50, y)}
                />
              ))}
              {combo.apps.map(({ id }) => (
                <path key={id} {...belongsTo([combo], lit)} d={curve(50, y, 100, yOf(apps, id))} />
              ))}
            </Fragment>
          ))}
        </svg>
        {hubs.map(({ combo, y, size }) => (
          <span
            key={combo.key}
            {...belongsTo([combo], lit, "usr-hd")}
            style={{ top: y, width: size, height: size }}
            title={tipOf(combo, total)}
          >
            {size >= 24 ? shareText(combo.intents, total) : null}
          </span>
        ))}
      </div>
      <div className="usr-fb">
        {apps.map(({ item, y }) => (
          <span
            key={item.id}
            {...belongsTo(having(item.id), lit, "usr-fc")}
            style={{ top: y }}
            title={item.name}
          >
            <AppName app={item} />
          </span>
        ))}
      </div>
    </div>
  );
}

/** The most used combinations, each as a small flow: its agents, then a fork to every app. */
export function CardsChart({ combos, total, lit }: ComboChartProps) {
  return (
    <div className="usr-k2">
      {combos.map((combo) => {
        const apps = cut(combo.apps, 3);
        const count = Math.max(1, apps.length);
        return (
          <div key={combo.key} {...belongsTo([combo], lit, "usr-kc")} title={tipOf(combo, total)}>
            <p>
              <b>{formatNumber(combo.intents)}</b>
              <span>
                {combo.intents === 1 ? "intent" : "intents"} · {shareText(combo.intents, total)}
              </span>
            </p>
            <span className="usr-kr">
              <AgentLines combo={combo} />
            </span>
            <svg
              className="usr-kf"
              viewBox="0 0 100 16"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {Array.from({ length: count }, (_, index) => {
                const x = ((index + 0.5) / count) * 100;
                return <path key={index} d={`M50 0C50 10 ${x} 6 ${x} 16`} />;
              })}
            </svg>
            <span
              className="usr-ka"
              style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
            >
              {apps.length ? (
                apps.map(({ item, more }) => (
                  <span key={item.id}>
                    <AppLogo name={shortAppName(item.name)} size={16} />
                    <b>{item.name}</b>
                    <More count={more} />
                  </span>
                ))
              ) : (
                <span>
                  <em>No app</em>
                </span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}
