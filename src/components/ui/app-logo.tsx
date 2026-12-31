/**
 * Which logo in `public/assets/logos/` belongs to a name or address. The first match wins, so products come
 * before their company. A space matches any separator or none: "google drive" finds "GoogleDrive" too.
 *
 * The SVGs are from the `logos` (CC0) and `devicon` (MIT) sets on Iconify, except `onedrive.svg`.
 */
const logoFiles: readonly (readonly [name: string, file: string])[] = [
  ["github", "github.png"],
  ["gitlab", "gitlab.svg"],
  ["bitbucket", "bitbucket.svg"],
  ["jira", "jira.png"],
  ["confluence", "confluence.png"],
  ["trello", "trello.svg"],
  ["atlassian", "atlassian.svg"],
  ["gmail", "gmail.png"],
  ["google drive", "drive.png"],
  ["google calendar", "google-calendar.svg"],
  ["google meet", "google-meet.svg"],
  ["google cloud", "google-cloud.svg"],
  ["gemini", "gemini.svg"],
  ["google", "google.svg"],
  ["onedrive", "onedrive.svg"],
  ["microsoft teams", "teams.svg"],
  ["power bi", "power-bi.svg"],
  ["azure", "azure.svg"],
  ["microsoft", "microsoft.svg"],
  ["outlook", "microsoft.svg"],
  ["sharepoint", "microsoft.svg"],
  ["office 365", "microsoft.svg"],
  ["slack", "slack.png"],
  ["stripe", "stripe.png"],
  ["workday", "workday.png"],
  ["salesforce", "salesforce.png"],
  ["hubspot", "hubspot.png"],
  ["snowflake", "snowflake.png"],
  ["dropbox", "dropbox.png"],
  ["zendesk", "zendesk.png"],
  ["notion", "notion.png"],
  ["airtable", "airtable.svg"],
  ["anthropic", "anthropic.svg"],
  ["asana", "asana.svg"],
  ["auth0", "auth0.svg"],
  ["clickup", "clickup.svg"],
  ["cloudflare", "cloudflare.svg"],
  ["databricks", "databricks.svg"],
  ["datadog", "datadog.svg"],
  ["discord", "discord.svg"],
  ["docker", "docker.svg"],
  ["elasticsearch", "elasticsearch.svg"],
  ["figma", "figma.svg"],
  ["grafana", "grafana.svg"],
  ["hugging face", "hugging-face.svg"],
  ["kubernetes", "kubernetes.svg"],
  ["linkedin", "linkedin.svg"],
  ["mongodb", "mongodb.svg"],
  ["mysql", "mysql.svg"],
  ["okta", "okta.svg"],
  ["openai", "openai.svg"],
  ["pagerduty", "pagerduty.svg"],
  ["paypal", "paypal.svg"],
  ["perplexity", "perplexity.svg"],
  ["postgres", "postgresql.svg"],
  ["servicenow", "servicenow.svg"],
  ["shopify", "shopify.svg"],
  ["supabase", "supabase.svg"],
  ["telegram", "telegram.svg"],
  ["twilio", "twilio.svg"],
  ["vercel", "vercel.svg"],
  ["whatsapp", "whatsapp.svg"],
  ["youtube", "youtube.svg"],
  ["zapier", "zapier.svg"],
];

/** Names that are also ordinary words, or part of them, so they only count as a word of their own. */
const wordLogoFiles: typeof logoFiles = [
  ["s3", "s3.svg"],
  ["aws", "aws.svg"],
  ["amazonaws", "aws.svg"],
  ["box", "box.svg"],
  ["brave", "brave.svg"],
  ["claude", "claude.svg"],
  ["drive", "drive.png"],
  ["intercom", "intercom.svg"],
  ["linear", "linear.svg"],
  ["miro", "miro.svg"],
  ["monday", "monday.svg"],
  ["n8n", "n8n.svg"],
  ["oracle", "oracle.svg"],
  ["redis", "redis.svg"],
  ["sentry", "sentry.svg"],
  ["teams", "teams.svg"],
  ["zoom", "zoom.svg"],
];

const anySeparator = (name: string) => name.replaceAll(" ", "[^a-z0-9]*");
const logos = [
  ...logoFiles.map(([name, file]) => ({ pattern: new RegExp(anySeparator(name), "i"), file })),
  ...wordLogoFiles.map(([name, file]) => ({
    pattern: new RegExp(`(?<![a-z0-9])${name}(?![a-z0-9])`, "i"),
    file,
  })),
];

/** "Postgres · customers" → "Postgres": the part after the dot names one database or account of the app. */
export const shortAppName = (app: string) => app.split(" · ")[0] ?? app;

/** The logo's path for an app's name or address, or `undefined` when there is none and the letter tile shows. */
export function appLogoSrc(name: string): string | undefined {
  const logo = logos.find(({ pattern }) => pattern.test(name));
  return logo && `/assets/logos/${logo.file}`;
}

export type AppLogoProps = {
  /** The app's name, e.g. `"Stripe"`. */
  name: string;
  /** Its address, for when the name doesn't say whose app it is. */
  host?: string;
  /** Width and height in px. */
  size?: number;
};

/**
 * An app's logo, or the first letter of its name in a tile when there is no logo: the prototype's `logo()` in
 * `intents.js` (`.ix-logo`, `.ix-lt`). Decorative: show the app's name next to it.
 */
export function AppLogo({ name, host, size = 18 }: AppLogoProps) {
  const src = appLogoSrc(name) ?? (host && appLogoSrc(host));
  if (!src) {
    return (
      <span className="ix-logo ix-lt" style={{ width: size, height: size }}>
        {name.charAt(0)}
      </span>
    );
  }
  return (
    // A fixed-size local image with no layout shift to avoid: `next/image` would change the markup.
    // eslint-disable-next-line @next/next/no-img-element
    <img className="ix-logo" src={src} width={size} height={size} alt="" />
  );
}
