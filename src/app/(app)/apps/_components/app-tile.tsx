import { AppLogo, shortAppName } from "@/components/ui/app-logo";

/** The app's logo in a small box. */
export function AppTile({ name, host }: { name: string; host: string }) {
  return (
    <span className="apx-tile">
      <AppLogo name={shortAppName(name)} host={host} size={16} />
    </span>
  );
}
