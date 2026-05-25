import type { ScoreGrade } from "@/types";

export function toGrade(score: number): ScoreGrade {
  if (score >= 85) return "A";
  if (score >= 70) return "B";
  if (score >= 55) return "C";
  if (score >= 40) return "D";
  return "F";
}

export function clamp(value: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Convert a boolean signal to a weighted score contribution */
export function signalPts(present: boolean, weight: number): number {
  return present ? weight : 0;
}
