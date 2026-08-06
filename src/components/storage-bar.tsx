import { type StorageUsage } from "~/lib/storage";

// Static maps, not template strings. Tailwind only ships classes it can find as
// complete literals in the source — a class assembled at runtime is purged.
const FILL_CLASS: Record<StorageUsage["level"], string> = {
  ok: "bg-emerald-500/70",
  warning: "bg-amber-500/80",
  full: "bg-red-500/80",
};

const STATUS_CLASS: Record<StorageUsage["level"], string> = {
  ok: "text-gray-500",
  warning: "text-amber-400",
  full: "text-red-400",
};

const STATUS_TEXT: Record<StorageUsage["level"], string | null> = {
  ok: null,
  warning: "Running low",
  full: "Storage full",
};

/**
 * Shows what the upload route already enforces. Purely presentational — every
 * number arrives precomputed from `storageUsage()`, so there is no arithmetic
 * here to drift out of step with the quota check in the UploadThing middleware.
 */
export function StorageBar({ usage }: { usage: StorageUsage }) {
  const status = STATUS_TEXT[usage.level];

  return (
    <div className="flex w-full flex-col gap-1.5 md:w-56">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-gray-500">{usage.label}</span>
        {status && (
          <span className={`text-xs font-medium ${STATUS_CLASS[usage.level]}`}>{status}</span>
        )}
      </div>

      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3"
        role="progressbar"
        aria-valuenow={usage.percentUsed}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Storage usage: ${usage.label}`}
      >
        <div
          className={`h-full rounded-full transition-all duration-200 ${FILL_CLASS[usage.level]}`}
          style={{ width: `${usage.percentUsed}%` }}
        />
      </div>
    </div>
  );
}
