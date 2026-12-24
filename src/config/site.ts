import { env } from "@/env";

export const siteConfig = {
  name: "AgentDNA",
  description: "AgentDNA web application.",
  url: env.NEXT_PUBLIC_APP_URL,
} as const;

export type SiteConfig = typeof siteConfig;
