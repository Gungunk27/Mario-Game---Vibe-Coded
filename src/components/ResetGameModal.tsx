import { useEffect } from 'react';
import { RotateCcw, Trash2, X } from 'lucide-react';

interface ResetGameModalProps {
  onResetStoryOnly: () => void;
  onFullReset: () => void;
  onClose: () => void;
}

export function ResetGameModal({
  onResetStoryOnly,
  onFullReset,
  onClose,
}: ResetGameModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-game-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-slate-700/80 bg-[#111A2E] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="reset-game-title" className="font-display text-2xl font-bold text-white">
              Reset Game
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Choose whether to replay the story from Stage 1-1 or erase all saved data.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel reset"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          <button
            type="button"
            onClick={onResetStoryOnly}
            className="flex w-full items-start gap-3 rounded-lg border border-slate-700 bg-[#0A1120] p-4 text-left transition-colors hover:border-amber-500/60 hover:bg-slate-800/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <div>
              <div className="text-sm font-semibold text-white">Reset Story Progress Only</div>
              <div className="mt-0.5 text-xs text-slate-400">
                Lock chapters back to Stage 1-1 and clear saved run score. Keeps your achievements,
                best score, speedrun times, and outfits.
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onFullReset}
            className="flex w-full items-start gap-3 rounded-lg border border-rose-500/35 bg-rose-500/[0.06] p-4 text-left transition-colors hover:border-rose-400/70 hover:bg-rose-500/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            <Trash2 className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <div>
              <div className="text-sm font-semibold text-rose-200">Full Reset (Erase Everything)</div>
              <div className="mt-0.5 text-xs text-slate-400">
                Wipes saved chapters, best score, coins, speedrun records, achievements, and
                unlockable outfits back to brand new.
              </div>
            </div>
          </button>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-4 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
