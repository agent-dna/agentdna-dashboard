"use client";

import { useRouter } from "next/navigation";
import {
  type ReactNode,
  startTransition,
  useEffect,
  useEffectEvent,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";

import { Main } from "@/components/layout/main";
import { PageContent } from "@/components/layout/page-content";
import { TopBar } from "@/components/layout/top-bar";
import { Button, ButtonCount, LinkButton } from "@/components/ix/button";
import { Card, CardFooter, CardHeader, EmptyState } from "@/components/ix/card";
import { AddChip, Chip, ChipBar, ChipDivider } from "@/components/ix/chip";
import { DataTable } from "@/components/ix/data-table";
import { useOverlays } from "@/components/overlays/overlay-context";
import { AssetIcon } from "@/components/ui/asset-icon";
import { Icon } from "@/components/ui/icon";
import { PopoverButton, PopoverOption } from "@/components/ix/popover";
import { SearchInput } from "@/components/ix/search-input";
import { Tabs } from "@/components/ix/tabs";
import type { Intent, IntentFilter, IntentList } from "@/lib/api/intents";
import { downloadCsv, toCsv } from "@/lib/csv";
import { formatDateParts } from "@/lib/format";
import { intentHref } from "@/lib/routes";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";

import {
  creatorOf,
  filterTitles,
  type GroupBy,
  groupIntents,
  groupLabels,
  mainCodeOf,
  resultLabels,
  resultOf,
  severityLabels,
} from "../_lib";
import { loadIntents } from "../actions";
import { ClassicList, resultIcons } from "./classic-list";
import { EditView } from "./edit-view";
import { getColumns } from "./intent-columns";
import {
  cycleLayout,
  hideColumn,
  type HideableColumn,
  isHideable,
  layoutNames,
  setColumnOrder,
  showColumn,
  useTableView,
} from "./use-table-view";

/** Under this card width the columns get narrower. */
const TIGHT_BELOW = 1104;

const PANEL_ID = "intents-panel";
const format = (value: number) => value.toLocaleString("en-US");

// The list API only takes a page and a filter. Searching or sorting the loaded rows alone would
// give wrong answers ("No intents match"), so these controls wait for the API.
const notSupported = { disabled: true, title: "Waiting for the API to support this" };

type IntentsViewProps = {
  list: IntentList;
  filter: IntentFilter;
  /** When the list was loaded, as the "now" of relative times. */
  loadedAt: number;
};

export function IntentsView({ list, filter, loadedAt }: IntentsViewProps) {
  const router = useRouter();
  const { toast } = useOverlays();
  const view = useTableView();
  const isHydrated = useHydrated();
  const [groupBy, setGroupBy] = useState<GroupBy>("none");

  // Highlights the clicked tab right away, while its rows load.
  const [tab, setTab] = useOptimistic<IntentFilter | "warning">(filter);

  const [more, setMore] = useState({ page: list.page, intents: [] as Intent[], failed: false });
  const [isLoading, startLoading] = useTransition();

  // New intents push older ones onto the next page, so a page can repeat rows we already have.
  const intents = [
    ...new Map(
      [...list.intentsList, ...more.intents].map((intent) => [intent.intentID, intent]),
    ).values(),
  ];
  const hasMore = more.page * list.pageSize < list.total;

  const showMore = () =>
    startLoading(async () => {
      const page = more.page + 1;
      // Rejects when the server can't be reached at all.
      const result = await loadIntents({ page, filter }).catch(() => undefined);
      setMore((current) =>
        result?.ok
          ? { page, intents: [...current.intents, ...result.data.intentsList], failed: false }
          : { ...current, failed: true },
      );
    });

  const rowsRef = useRef<HTMLDivElement>(null);
  const [isTight, setIsTight] = useState(false);
  useEffect(() => {
    if (!rowsRef.current || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setIsTight(entry.contentRect.width < TIGHT_BELOW);
    });
    observer.observe(rowsRef.current);
    return () => observer.disconnect();
  }, [view.layout]);

  const openIntent = (intent: Intent) => router.push(intentHref(intent.intentID));

  /** Focuses the next or previous row, or the first one when none has focus. */
  const moveRow = (by: 1 | -1) => {
    const rows = [...(rowsRef.current?.querySelectorAll<HTMLElement>(".ix-r, .in-tr") ?? [])];
    const index = rows.findIndex((row) => row === document.activeElement);
    const next = index < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, index + by));
    rows[next]?.focus();
    return rows.length > 0;
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (
      event.target instanceof Element &&
      event.target.closest("input, textarea, select, [role=dialog], [role=tablist]")
    )
      return;
    const key = event.key.toLowerCase();
    if (key === "v") toast(`Layout: ${layoutNames[cycleLayout()]}`);
    else if (key === "j" || key === "arrowdown") {
      if (moveRow(1)) event.preventDefault();
    } else if (key === "k" || key === "arrowup") {
      if (moveRow(-1)) event.preventDefault();
    }
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  const changeTab = (next: IntentFilter | "warning") =>
    startTransition(() => {
      setTab(next);
      router.push(next === "all" ? "/intents" : `/intents?filter=${next}`);
    });

  const topBar = (
    <TopBar title="Intents" className="in-h">
      <Button
        title={`Export the ${format(intents.length)} intents loaded so far`}
        disabled={intents.length === 0}
        onClick={() => {
          exportCsv(intents);
          toast(
            `Exported ${format(intents.length)} ${intents.length === 1 ? "intent" : "intents"}`,
          );
        }}
      >
        <Icon family="ix-i" name="download" />
        Export CSV
      </Button>
    </TopBar>
  );
  const editButton = (
    <PopoverButton
      label="Edit view"
      aria-label="Edit view"
      title="Edit view (switch layout, columns, density)"
      className="icon"
      width={420}
      align="right"
      popoverClassName={cn("ix-edit", view.layout === "classic" && "classic")}
      content={(close) => <EditView close={close} />}
    >
      <Icon family="ix-i" name="pencil" />
    </PopoverButton>
  );
  const shown = (
    <span aria-live="polite">
      Showing {format(intents.length)} of {format(list.total)}
      {hasMore ? (
        <>
          {" · "}
          <LinkButton disabled={isLoading} onClick={showMore}>
            {more.failed && !isLoading
              ? "Couldn’t load more. Try again"
              : `Show ${Math.min(list.pageSize, list.total - more.page * list.pageSize)} more`}
          </LinkButton>
        </>
      ) : null}
    </span>
  );
  const empty =
    intents.length === 0 ? (
      <EmptyState title="No intents" description="Intents show here once agents start work." />
    ) : null;

  if (view.layout === "classic") {
    const { counts } = list;
    return (
      <Main variant="in">
        {topBar}
        <div className="in-list">
          <div className="in-find">
            <p className="s">Finished intents · all time</p>
            <p className="i-b">
              {format(counts.all)} intents · {format(counts.threats)} blocked
            </p>
          </div>
          <section className="in-card" aria-label={filterTitles[filter]}>
            <div className="in-ch">
              <div className="in-tabs" role="group" aria-label="Filter intents">
                {(
                  [
                    { value: "all", label: "All" },
                    { value: "safe", label: "Successful", icon: resultIcons.successful },
                    { value: "threats", label: "Blocked", icon: resultIcons.blocked },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    className={tab === item.value ? "on" : undefined}
                    aria-pressed={tab === item.value}
                    onClick={() => changeTab(item.value)}
                  >
                    {"icon" in item ? <AssetIcon name={item.icon} size={12} /> : null}
                    <b>{item.label}</b>
                    <span>{format(counts[item.value])}</span>
                  </button>
                ))}
              </div>
              <span className="i-sp" />
              <label className="in-search" title={notSupported.title}>
                <AssetIcon name="search" size={13} />
                <input
                  disabled
                  placeholder="Search prompt, app, agent or person"
                  aria-label="Search prompt, app, agent or person"
                />
              </label>
              <Button {...notSupported}>
                <Icon family="ix-i" name="filter" />
                Filter
              </Button>
              {editButton}
            </div>
            <div ref={rowsRef}>
              <ClassicList intents={intents} onOpen={openIntent} />
            </div>
            {empty ?? <div className="in-more">{shown}</div>}
          </section>
        </div>
      </Main>
    );
  }

  return (
    <Main variant="in">
      {topBar}
      <PageContent>
        <Tabs
          label="Filter intents"
          panelId={PANEL_ID}
          value={tab}
          tabs={[
            { value: "all", label: "All intents", count: list.counts.all },
            { value: "threats", label: "Blocked", count: list.counts.threats },
            { value: "warning", label: "Warning", ...notSupported },
            { value: "safe", label: "Successful", count: list.counts.safe },
          ]}
          onValueChange={changeTab}
        />
        <Card id={PANEL_ID} role="tabpanel" aria-label={filterTitles[filter]}>
          <CardHeader title={filterTitles[filter]}>
            <Button {...notSupported}>
              <Icon family="ix-i" name="filter" />
              Filter
            </Button>
            <Button {...notSupported}>
              <Icon family="ix-i" name="sort" />
              Sort
              <ButtonCount>{1}</ButtonCount>
            </Button>
            <PopoverButton
              label="Group by"
              width={232}
              content={(close) =>
                (Object.keys(groupLabels) as GroupBy[]).map((value) => (
                  <PopoverOption
                    key={value}
                    kind="radio"
                    selected={groupBy === value}
                    onClick={() => {
                      setGroupBy(value);
                      close();
                    }}
                  >
                    {groupLabels[value]}
                  </PopoverOption>
                ))
              }
            >
              <Icon family="ix-i" name="layers" />
              Group by: {groupLabels[groupBy]}
              <Icon family="ix-i" name="chevron-down" className="cv" />
            </PopoverButton>
            <SearchInput
              label="Search intents"
              value=""
              onValueChange={() => {}}
              shortcut="/"
              {...notSupported}
            />
            {editButton}
          </CardHeader>

          <ChipBar>
            <Chip icon="calendar" active {...notSupported}>
              All time
            </Chip>
            <Chip icon="arrow-down" active {...notSupported}>
              Newest first
            </Chip>
            <ChipDivider />
            <AddChip {...notSupported}>Filter</AddChip>
          </ChipBar>

          <div ref={rowsRef}>
            <DataTable
              label="Intents"
              columns={getColumns({
                view,
                now: loadedAt,
                // The server doesn't know the viewer's time zone, so the first render uses UTC.
                timeZone: isHydrated ? undefined : "UTC",
                isTight,
              })}
              groups={groupIntents(intents, groupBy)}
              getRowKey={(intent) => intent.intentID}
              onRowOpen={openIntent}
              density={view.density}
              minWidth={isTight ? 968 : TIGHT_BELOW}
              onColumnReorder={(ids) => setColumnOrder(ids.filter((id) => id !== "view"))}
              onColumnHide={(id) => {
                if (!isHideable(id)) return;
                hideColumn(id);
                toast(hiddenMessage(id), { undo: () => showColumn(id) });
              }}
            />
          </div>
          {empty}
          <CardFooter>{shown}</CardFooter>
        </Card>
      </PageContent>
    </Main>
  );
}

const hiddenNames: Record<HideableColumn, string> = {
  prompt: "Prompt",
  n: "Interactions (#)",
  result: "Result",
  code: "Code",
  by: "Created by",
  time: "When",
};

const hiddenMessage = (id: HideableColumn): ReactNode => (
  <>
    Hid the {hiddenNames[id]} column <span className="muted">· show it again from Edit view</span>
  </>
);

function exportCsv(intents: readonly Intent[]) {
  const header = [
    "#",
    "Last active",
    "Interactions",
    "Result",
    "Code",
    "Severity",
    "Reason",
    "Prompt",
    "Apps",
    "Agents",
    "Created by",
  ];
  const rows = intents.map((intent, index) => {
    const code = mainCodeOf(intent);
    const { date, clock } = formatDateParts(intent.lastInteractionAt);
    return [
      index + 1,
      `${date}, ${clock}`,
      intent.interactionsCount,
      resultLabels[resultOf(intent)],
      code?.code ?? "",
      code ? severityLabels[code.level] : "",
      code?.title ?? "",
      intent.titleFull,
      intent.apps.map((app) => app.name || app.did).join("; "),
      intent.agentsCount,
      creatorOf(intent),
    ];
  });
  downloadCsv("intents.csv", toCsv([header, ...rows]));
}
