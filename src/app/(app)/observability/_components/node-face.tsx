import { AppLogo } from "@/components/ui/app-logo";
import { Icon } from "@/components/ui/icon";
import type { GraphNode } from "@/lib/api/observability";

/** Apps of these products show the product's logo, e.g. "Github MCP". */
const products = ["GitHub", "Gmail", "Notion"];

/** The icon, logo or letter of a node. */
export function NodeFace({ node }: { node: GraphNode }) {
  const product = products.find((name) => node.name.toLowerCase().startsWith(name.toLowerCase()));
  return (
    <span className="obs-ti">
      {node.kind === "user" ? (
        <Icon name="user" />
      ) : node.kind === "agent" ? (
        <Icon name="agentsBot" />
      ) : product ? (
        <AppLogo name={product} size={16} />
      ) : (
        <span className="obs-lt">{node.name.charAt(0).toUpperCase()}</span>
      )}
    </span>
  );
}
