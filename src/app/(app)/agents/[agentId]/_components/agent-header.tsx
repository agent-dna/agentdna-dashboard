import Link from "next/link";

import { PeriodPicker } from "@/components/report/period-picker";
import { ButtonLink, IconButton } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { AgentDetail } from "@/lib/api/agents";
import { formatNumber } from "@/lib/format";
import { agentHref, agentsHref, type Period } from "@/lib/routes";

/** Bar at the top of an agent's page: back to the list, Previous and Next, and the range. */
export function AgentHeader({
  name,
  range,
  place,
}: {
  name: string;
  range: Period;
  place?: AgentDetail["place"];
}) {
  return (
    <header className="header ag-dh">
      <Link className="crumb" href={agentsHref({ range })}>
        Agents
      </Link>
      <Icon name="chevR" className="sep" />
      <b className="t">{name}</b>
      <div className="right">
        {place ? (
          <>
            <span className="faint num">
              {place.position} / {formatNumber(place.total)}
            </span>
            <StepLink label="Previous agent" icon="chevL" to={place.previous} range={range} />
            <StepLink label="Next agent" icon="chevR" to={place.next} range={range} />
          </>
        ) : null}
        <PeriodPicker period={range} />
      </div>
    </header>
  );
}

function StepLink({
  label,
  icon,
  to,
  range,
}: {
  label: string;
  icon: "chevL" | "chevR";
  to: string | null;
  range: Period;
}) {
  if (to === null) return <IconButton label={label} icon={icon} variant="ghost" disabled />;
  return (
    <ButtonLink
      className="icon"
      variant="ghost"
      icon={icon}
      aria-label={label}
      href={agentHref(to, { range })}
    />
  );
}
