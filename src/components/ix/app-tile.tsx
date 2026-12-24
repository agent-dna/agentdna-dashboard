import { AppLogo } from "@/components/ui/app-logo";

/** App icon: its logo, or the first letter of its name. The name is on hover and read by screen readers. */
export function AppTile({ name }: { name: string }) {
  return (
    <span className="ix-ap" role="img" aria-label={name} title={name}>
      <AppLogo name={name} />
    </span>
  );
}
