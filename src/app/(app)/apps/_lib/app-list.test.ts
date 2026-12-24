import { describe, expect, it } from "vitest";

import type { AppListItem } from "@/lib/api/apps";

import { defaultSort, listApps } from "./app-list";

const app = (name: string, credentialCount: number): AppListItem => ({
  id: `https://${name.toLowerCase()}.com`,
  name,
  host: `${name.toLowerCase()}.com`,
  trust: "Trusted",
  intentCount: 1,
  credentialCount,
});
const apps = [app("Slack", 1), app("Asana", 1), app("GitHub", 4)];
const names = (list: AppListItem[]) => list.map(({ name }) => name);

describe("listApps", () => {
  it("puts the most credentials first, then sorts by name", () => {
    expect(names(listApps(apps, "", defaultSort))).toEqual(["GitHub", "Asana", "Slack"]);
    expect(names(listApps(apps, "", { key: "name", direction: -1 }))).toEqual([
      "Slack",
      "GitHub",
      "Asana",
    ]);
  });

  it("finds apps by address", () => {
    expect(names(listApps(apps, " slack.com ", defaultSort))).toEqual(["Slack"]);
  });
});
