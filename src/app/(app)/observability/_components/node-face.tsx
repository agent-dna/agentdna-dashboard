import { AppLogo, appLogoSrc } from "@/components/ui/app-logo";
import { Icon } from "@/components/ui/icon";
import type { GraphNode } from "@/lib/api/observability";

/** The icon, logo or letter of a node. */
export function NodeFace({ node }: { node: GraphNode }) {
  return (
    <span className="obs-ti">
      {node.kind === "user" ? (
        <Icon name="user" />
      ) : node.kind === "agent" ? (
        <Icon name="agentsBot" />
      ) : appLogoSrc(node.name) ? (
        <AppLogo name={node.name} size={16} />
      ) : (
        <span className="obs-lt">{node.name.charAt(0).toUpperCase()}</span>
      )}
    </span>
  );
}
