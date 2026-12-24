"use client";

import { useState } from "react";

import { Icon } from "@/components/ui/icon";

import { MenuCheck } from "./menu";

export type Teammate = { id: string; name: string; role: string; initials: string };

export type AssignMenuProps = {
  teammates: readonly Teammate[];
  assigned: Teammate | undefined;
  /** `null` unassigns. */
  onPick: (teammate: Teammate | null) => void;
};

/** Contents of an "Assign to…" menu: search a teammate and pick one. */
export function AssignMenu({ teammates, assigned, onPick }: AssignMenuProps) {
  const [query, setQuery] = useState("");
  const matches = teammates.filter(({ name }) => name.toLowerCase().includes(query.toLowerCase()));
  const first = matches[0];

  return (
    <>
      <div className="search">
        <Icon name="search" />
        <input
          placeholder="Assign to…"
          aria-label="Assign to"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && first) onPick(first);
          }}
        />
      </div>
      <div className="list">
        {matches.map((teammate) => (
          <button
            key={teammate.id}
            type="button"
            className="mi tall"
            onClick={() => onPick(teammate)}
          >
            <span className="avatar">{teammate.initials}</span>
            <span className="txt">
              <b>{teammate.name}</b>
              <span>{teammate.role}</span>
            </span>
            {teammate.id === assigned?.id ? <MenuCheck /> : null}
          </button>
        ))}
        {first ? null : <div className="empty p-4">No one matches</div>}
      </div>
      {assigned ? (
        <>
          <hr />
          <button type="button" className="mi" onClick={() => onPick(null)}>
            <Icon name="x" />
            Unassign
          </button>
        </>
      ) : null}
    </>
  );
}
