/** Apps with a logo in `public/assets/logos/` (the prototype's `LOGO` in `intents.js`). */
const logoFiles: Readonly<Record<string, string>> = {
  GitHub: "github.png",
  "GitHub MCP": "github.png",
  Slack: "slack.png",
  Stripe: "stripe.png",
  Gmail: "gmail.png",
  Workday: "workday.png",
  Jira: "jira.png",
  Confluence: "confluence.png",
  Salesforce: "salesforce.png",
  HubSpot: "hubspot.png",
  Snowflake: "snowflake.png",
  Dropbox: "dropbox.png",
  OneDrive: "onedrive.svg",
  Zendesk: "zendesk.png",
  Drive: "drive.png",
  "Google Drive": "drive.png",
  Notion: "notion.png",
};

/** "Postgres · customers" → "Postgres": the part after the dot names one database or account of the app. */
export const shortAppName = (app: string) => app.split(" · ")[0] ?? app;

/** The logo's path for an app, or `undefined` when there is none and the letter tile shows. */
export function appLogoSrc(name: string): string | undefined {
  const file = Object.hasOwn(logoFiles, name) ? logoFiles[name] : undefined;
  return file ? `/assets/logos/${file}` : undefined;
}

export type AppLogoProps = {
  /** The app's name, e.g. `"Stripe"`. */
  name: string;
  /** Width and height in px. */
  size?: number;
};

/**
 * An app's logo, or the first letter of its name in a tile when there is no logo: the prototype's `logo()` in
 * `intents.js` (`.ix-logo`, `.ix-lt`). Decorative: show the app's name next to it.
 */
export function AppLogo({ name, size = 18 }: AppLogoProps) {
  const src = appLogoSrc(name);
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
