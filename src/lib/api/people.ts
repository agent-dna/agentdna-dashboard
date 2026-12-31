import "server-only";

import { cache } from "react";
import { z } from "zod";

import { getActiveUsers } from "@/lib/api/activity";
import { getAllPages } from "@/lib/api/pages";
import type { ApiResult } from "@/lib/api/types";
import { realDid, shortenId } from "@/lib/format";
import { ALL_TIME } from "@/lib/ranges";

const personSchema = z.object({
  /** Empty for a person without a DID. */
  userID: z.string().transform(realDid),
  email: z.string(),
  userName: z.string(),
  createdAt: z.string(),
  totalIntents: z.number(),
  totalThreats: z.number(),
  accessAgentCount: z.number(),
});

export type Person = z.infer<typeof personSchema> & {
  /** Every DID we know they use. */
  dids: string[];
  /** Their name, or else their email address. */
  name: string;
};

/** Everyone in the organization, also those who never started an intent. */
export const getPeople = cache(async (): Promise<ApiResult<Person[]>> => {
  const [list, active] = await Promise.all([
    getAllPages("/users-list", "usersList", personSchema, { idOf: ({ email }) => email }),
    // `/users-list` has one DID per person. People who changed it have more.
    getActiveUsers(ALL_TIME),
  ]);
  if (!list.ok) return list;
  const users = active.ok ? active.data : [];
  return {
    ...list,
    data: list.data.items.map((person) => ({
      ...person,
      name: person.userName || person.email,
      dids: [
        ...new Set([
          ...(person.userID ? [person.userID] : []),
          ...users.filter(({ email }) => email === person.email).map(({ userDID }) => userDID),
        ]),
      ],
    })),
  };
});

/** Finds the person behind a DID. */
export function personByDid(people: readonly Person[]) {
  const byDid = new Map(people.flatMap((person) => person.dids.map((did) => [did, person])));
  return (did: string) => byDid.get(did);
}

/** What to call the owner of a DID: their name, or the shortened DID when nobody has it. */
export const nameOfDid = (person: Person | undefined, did: string) =>
  person?.name ?? shortenId(did);
