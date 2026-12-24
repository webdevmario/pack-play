import type { CSSProperties } from "react";

import { cn } from "./cn";

interface Props {
  className?: string;
  /** For skeletons whose size is computed at runtime. */
  style?: CSSProperties;
}

/**
 * Shimmering placeholder block. The shimmer is a transform on an overlay so it
 * composites, and prefers-reduced-motion flattens it to a static block.
 */
function Skeleton({ className, style }: Props) {
  return (
    <div
      aria-hidden
      style={style}
      className={cn("rounded-control bg-surface-raised relative overflow-hidden", className)}
    >
      <div className="animate-shimmer via-border/10 absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent to-transparent" />
    </div>
  );
}

export default Skeleton;
