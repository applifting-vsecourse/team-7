import { useTranslation } from "react-i18next";

import { cn } from "@/lib/utils";

import { LockedFeature } from "@/features/subscription/components/LockedFeature";

export function LockedWeeklyTrends() {
  const { t } = useTranslation();
  return (
    <div className="relative min-h-64 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none flex flex-col gap-6 opacity-35 blur-sm select-none"
      >
        {[false, true].map((success) => (
          <div key={String(success)} className="flex flex-col gap-3">
            <p className="text-sm font-medium">
              {success
                ? t(($) => $.limits.weeklySuccess)
                : t(($) => $.weeklyStats.weeklySatisfaction)}
            </p>
            <div className="flex h-20 items-end justify-around gap-3">
              {/* Static sample bars (40–75 % of h-20); Free never gets real trends. */}
              {["h-8", "h-9", "h-12", "h-11", "h-13", "h-15"].map(
                (height, i) => (
                  <div
                    key={i}
                    className={cn(
                      "w-6 rounded-md",
                      height,
                      success ? "bg-success-soft" : "bg-accent-soft",
                    )}
                  />
                ),
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="absolute inset-0 flex items-center justify-center px-3">
        <LockedFeature
          centered
          reason="stats"
          title={t(($) => $.limits.statsTitle)}
          description={t(($) => $.limits.statsDescription)}
        />
      </div>
    </div>
  );
}
