import "react";

declare module "react" {
  /** Lets `style` set the CSS variables the design's stylesheets read, e.g. `--w`. */
  interface CSSProperties {
    [variable: `--${string}`]: string | number | undefined;
  }
}
