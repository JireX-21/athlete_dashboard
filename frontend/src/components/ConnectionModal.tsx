import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Database, KeyRound, ShieldAlert, X } from "lucide-react";
import { useState } from "react";
import type { SourceParam, StatusResponse } from "../types";

interface ConnectionModalProps {
  open: boolean;
  onClose: () => void;
  status: StatusResponse | null;
  sourceParam: SourceParam;
  onSourceParamChange: (s: SourceParam) => void;
}

const ENV_SNIPPET = `GARMIN_MODE=auto
GARMIN_PERSONAL_API_KEY=your_personal_api_key_here
ATHLETE_MAX_HR=190
ATHLETE_RESTING_HR=52`;

export function ConnectionModal({
  open,
  onClose,
  status,
  sourceParam,
  onSourceParamChange,
}: ConnectionModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(ENV_SNIPPET);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card w-full max-w-lg rounded-2xl p-6 text-slate-100"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/20 border border-sky-400/30 text-sky-300">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">
                    Garmin API & Data Source
                  </h2>
                  <p className="text-xs text-sky-200/65">
                    Configure `.env` credentials or switch preview mode
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-sky-200/60 hover:bg-sky-500/15 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Current Backend Status */}
            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-[#071326]/90 p-3.5 border border-sky-400/15 text-xs">
              <div>
                <span className="text-sky-200/55 block">Backend `.env` Mode</span>
                <span className="font-mono font-semibold text-sky-200 uppercase">
                  {status?.mode ?? "auto"} → {status?.effective_source ?? "demo"}
                </span>
              </div>
              <div>
                <span className="text-sky-200/55 block">Credentials Detected</span>
                <span className="font-semibold text-white">
                  {status?.garmin_configured ? "Yes (Configured)" : "Not Set (Using Demo)"}
                </span>
              </div>
              <div>
                <span className="text-sky-200/55 block">Last Synced</span>
                <span className="font-mono text-sky-200">
                  {status?.last_synced_at ? status.last_synced_at.replace("T", " ") : "Ready"}
                </span>
              </div>
              <div>
                <span className="text-sky-200/55 block">Athlete Profile</span>
                <span className="font-semibold text-white">{status?.athlete_name ?? "Demo Athlete"}</span>
              </div>
            </div>

            {status?.error && (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl bg-blue-950/80 border border-sky-400/30 p-3 text-xs text-sky-100">
                <ShieldAlert className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold block text-sky-200">Last Garmin Sync Note</span>
                  <span className="text-sky-100/80">{status.error}</span>
                </div>
              </div>
            )}

            {/* Source override selector */}
            <div className="mt-5">
              <label className="text-xs font-semibold uppercase tracking-wider text-sky-200/70 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" />
                <span>Dashboard View Source</span>
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(["auto", "demo", "garmin"] as SourceParam[]).map((opt) => (
                  <button
                    key={opt}
                    onClick={() => onSourceParamChange(opt)}
                    className={`rounded-xl px-3 py-2 text-xs font-semibold capitalize border transition-all cursor-pointer ${
                      sourceParam === opt
                        ? "bg-sky-500/25 border-sky-400/50 text-white shadow-[0_0_16px_rgba(14,165,233,0.2)]"
                        : "bg-[#071326]/70 border-sky-400/15 text-sky-200/70 hover:text-white"
                    }`}
                  >
                    {opt === "auto" ? "Auto (.env)" : opt === "demo" ? "Demo Data" : "Force Garmin"}
                  </button>
                ))}
              </div>
            </div>

            {/* .env setup snippet */}
            <div className="mt-5">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-sky-200/70">
                  Root `.env` Setup
                </span>
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copied" : "Copy snippet"}</span>
                </button>
              </div>
              <pre className="rounded-xl bg-[#040B16] border border-sky-400/20 p-3.5 text-xs font-mono text-sky-200 overflow-x-auto leading-relaxed">
                {ENV_SNIPPET}
              </pre>
              <p className="mt-2 text-[11px] text-sky-200/60">
                Place `.env` in the repository root (`athlete_dashboard/.env`) and click{" "}
                <strong className="text-sky-200">Sync</strong> to pull your Garmin Connect workouts.
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
