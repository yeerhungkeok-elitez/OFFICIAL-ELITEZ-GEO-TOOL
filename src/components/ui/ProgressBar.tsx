'use client'

interface ProgressBarProps {
  score: number;
  color?: string;
  height?: number;
  showLabel?: boolean;
  animate?: boolean;
}

export function ProgressBar({ score, color = "#8b5cf6", height = 6, showLabel = false, animate = true }: ProgressBarProps) {
  const pct = Math.min(100, Math.max(0, Math.round(score)));

  return (
    <div className="flex items-center gap-2">
      <div
        className="flex-1 overflow-hidden rounded-full"
        style={{ height, backgroundColor: "rgba(255,255,255,0.06)" }}
      >
        <div
          className="h-full rounded-full"
          style={{
            width: `${pct}%`,
            backgroundColor: color,
            transition: animate ? "width 0.8s ease-out" : undefined,
          }}
        />
      </div>
      {showLabel && (
        <span className="w-8 text-right text-xs font-bold tabular-nums" style={{ color }}>
          {pct}
        </span>
      )}
    </div>
  );
}
