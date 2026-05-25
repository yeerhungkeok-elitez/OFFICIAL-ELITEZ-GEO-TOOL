'use client'

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ScoreGrade } from "@/types";

interface HeaderProps {
  title: string;
  subtitle?: string;
  score?: number;
  grade?: ScoreGrade;
  backHref?: string;
  action?: React.ReactNode;
}

const GRADE_COLOR: Record<ScoreGrade, string> = {
  A: "text-emerald-400",
  B: "text-sky-400",
  C: "text-amber-400",
  D: "text-orange-400",
  F: "text-red-400",
};

export function Header({ title, subtitle, score, grade, backHref, action }: HeaderProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/[0.06] bg-surface-900/80 px-6 backdrop-blur-sm">
      <div className="flex items-center gap-3">
        {backHref && (
          <Link
            href={backHref}
            className="flex items-center gap-1 rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-white/[0.04] hover:text-slate-300"
          >
            <ArrowLeft size={14} />
          </Link>
        )}
        <div>
          <h1 className="text-sm font-semibold text-white">{title}</h1>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {score !== undefined && grade && (
          <div className="flex items-center gap-1.5">
            <span className={`text-xl font-black tabular-nums ${GRADE_COLOR[grade]}`}>
              {Math.round(score)}
            </span>
            <span className={`text-xs font-bold ${GRADE_COLOR[grade]} opacity-70`}>/ 100</span>
          </div>
        )}
        {action}
      </div>
    </header>
  );
}
