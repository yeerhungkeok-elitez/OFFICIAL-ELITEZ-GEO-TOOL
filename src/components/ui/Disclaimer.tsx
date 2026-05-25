import { AlertTriangle } from "lucide-react";

interface DisclaimerProps {
  compact?: boolean;
}

export function Disclaimer({ compact = false }: DisclaimerProps) {
  if (compact) {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2">
        <AlertTriangle size={12} className="mt-0.5 shrink-0 text-amber-400" />
        <p className="text-[11px] leading-relaxed text-amber-300/80">
          <strong className="text-amber-400">Framework-based estimates.</strong>{" "}
          These scores are diagnostic estimates derived from the GEO skills framework — not live AI search results. ChatGPT, Gemini, Perplexity, Copilot, and Google AI Mode have not been queried.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
      <div className="flex items-start gap-3">
        <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-400" />
        <div>
          <p className="text-sm font-semibold text-amber-400">Framework-Based Diagnostic Estimates</p>
          <p className="mt-1 text-xs leading-relaxed text-amber-300/80">
            All scores in this tool are calculated from the GEO skills framework (entity-optimizer,
            domain-authority-auditor, geo-content-optimizer, content-quality-auditor) based on your
            self-reported brand signals. These are <strong>diagnostic estimates</strong>, not live AI search results.
            We have not queried ChatGPT, Gemini, Perplexity, Copilot, or Google AI Mode on your behalf.
            AI engine scores reflect citation likelihood based on published signal weights — not observed citations.
            For live testing, use each platform directly.
          </p>
        </div>
      </div>
    </div>
  );
}
