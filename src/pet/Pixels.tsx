import { useMemo } from 'react';
import { parsePixels } from '../ui/pixels';

interface PixelsProps {
  rows: readonly string[];
  /** Whole pixels per art pixel. */
  scale: number;
  /** Replace black with this colour (for props in the colour look). */
  tint?: string;
  className?: string;
}

/** Pixel art as crisp SVG rects. Decorative: the window's text says what's happening. */
export function Pixels({ rows, scale, tint, className }: PixelsProps) {
  const art = useMemo(() => parsePixels(rows), [rows]);
  return (
    <svg
      className={className}
      width={art.width * scale}
      height={art.height * scale}
      viewBox={`0 0 ${art.width} ${art.height}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {art.runs.map((run) => (
        <rect
          key={`${run.x},${run.y}`}
          x={run.x}
          y={run.y}
          width={run.width}
          height={1}
          fill={tint && run.char === '#' ? tint : run.color}
        />
      ))}
    </svg>
  );
}
