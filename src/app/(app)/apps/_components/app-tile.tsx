import { AppLogo, shortAppName } from "@/components/ui/app-logo";

/** The app's logo in a small box. */
export function AppTile({ name }: { name: string }) {
  return (
    <span className="apx-tile">
      <AppLogo name={shortAppName(name)} size={16} />
    </span>
  );
}
