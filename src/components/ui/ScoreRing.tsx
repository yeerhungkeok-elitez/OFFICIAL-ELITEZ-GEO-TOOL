'use client'

import { type ScoreGrade } from "@/types";

interface ScoreRingProps {
  score: number;
  grade?: ScoreGrade;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  color?: string;
}

const GRADE_COLOR: Record<ScoreGrade, string> = {
  A: "#34d399",
  B: "#38bdf8",
  C: "#fbbf24",
  D: "#fb923c",
  F: "#f87171",
};

function gradeFromScore(score: number): ScoreGrade {
  if (score >= 85) return "A";
  if (score >= 70) return "B";
  if (score >= 55) return "C";
  if (score >= 40) return "D";
  return "F";
}

export function ScoreRing({
  score,
  grade,
  size = 120,
  strokeWidth = 8,
  label,
  sublabel,
  color,
}: ScoreRingProps) {
  const g = grade ?? gradeFromScore(score);
  const ringColor = color ?? GRADE_COLOR[g];
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - score / 100);
  const cx = size / 2;
  const cy = size / 2;

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" viewBox={`0 0 ${size} ${size}`}>
          {/* Track */}
          <circle
            cx={cx} cy={cy} r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth={strokeWidth}
          />
          {/* Progress */}
          <circle
            cx={cx} cy={cy} r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 0.8s ease-out" }}
          />
        </svg>
        {/* Center content */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-black tabular-nums leading-none"
            style={{ fontSize: size * 0.22, color: ringColor }}
          >
            {Math.round(score)}
          </span>
          {g && (
            <span
              className="font-bold leading-none mt-0.5"
              style={{ fontSize: size * 0.13, color: ringColor, opacity: 0.8 }}
            >
              {g}
            </span>
          )}
        </div>
      </div>
      {label && (
        <div className="text-center">
          <p className="text-sm font-semibold text-slate-200">{label}</p>
          {sublabel && <p className="text-xs text-slate-500">{sublabel}</p>}
        </div>
      )}
    </div>
  );
}
