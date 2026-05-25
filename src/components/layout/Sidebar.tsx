'use client'

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Brain,
  Shield,
  FileText,
  Cpu,
  BookOpen,
  Wrench,
  Settings,
  Zap,
  ScanSearch,
  BarChart2,
  FlaskConical,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard",      label: "Dashboard",          icon: LayoutDashboard },
  { href: "/entity",         label: "Entity Recognition", icon: Brain },
  { href: "/trust",          label: "CITE Trust",          icon: Shield },
  { href: "/content",        label: "GEO Content",         icon: FileText },
  { href: "/engines",        label: "AI Engines",          icon: Cpu },
  { href: "/report",         label: "Report",              icon: BookOpen },
  { href: "/fix-plan",       label: "Fix Plan",            icon: Wrench },
  { href: "/evidence-scan",  label: "Evidence Scan",       icon: ScanSearch },
  { href: "/competitors",    label: "Competitors",         icon: BarChart2    },
  { href: "/ai-tests",       label: "AI Prompt Tests",     icon: FlaskConical },
  { href: "/settings",       label: "Settings",            icon: Settings     },
];

const PILLAR_COLORS: Record<string, string> = {
  "/entity":         "text-entity-400",
  "/trust":          "text-trust-400",
  "/content":        "text-content-400",
  "/fix-plan":       "text-geo-400",
  "/evidence-scan":  "text-emerald-400",
  "/competitors":    "text-rose-400",
  "/ai-tests":       "text-violet-400",
};

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex h-full w-56 shrink-0 flex-col border-r border-white/[0.06] bg-surface-900">
      {/* Logo */}
      <div className="flex items-center gap-2.5 border-b border-white/[0.06] px-4 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-geo-gradient">
          <Zap size={16} className="text-white" />
        </div>
        <div>
          <p className="text-sm font-bold text-white leading-tight">GEO Visibility</p>
          <p className="text-[10px] text-slate-500 leading-tight">AI Search Intelligence</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-3">
        <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-widest text-slate-600">
          Analysis
        </p>
        <ul className="space-y-0.5">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const isActive = pathname === href || (href !== "/" && pathname.startsWith(href));
            const pillarColor = PILLAR_COLORS[href];
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={cn(
                    "nav-item",
                    isActive ? "nav-item-active" : "nav-item-inactive",
                    isActive && pillarColor ? pillarColor : ""
                  )}
                >
                  <Icon
                    size={15}
                    className={cn(
                      isActive ? pillarColor || "text-geo-400" : "text-slate-500"
                    )}
                  />
                  <span className="truncate">{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Skills Badge */}
      <div className="border-t border-white/[0.06] p-3">
        <div className="rounded-lg border border-geo-500/20 bg-geo-600/10 p-3">
          <p className="text-[10px] font-semibold text-geo-400 mb-1">Powered by Skills</p>
          <div className="space-y-0.5">
            {["geo-content-optimizer", "entity-optimizer", "domain-authority-auditor", "content-quality-auditor"].map((s) => (
              <p key={s} className="text-[9px] text-slate-500 font-mono truncate">{s}</p>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
