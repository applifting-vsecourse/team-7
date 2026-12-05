import { Skeleton } from "@heroui/react";
import { useTranslation } from "react-i18next";

import { SharedLayout } from "./SharedLayout";

/** SH11: the skeleton keeps SH4's shape, so nothing jumps once it loads. */
export function SharedSkeleton() {
  const { t } = useTranslation();
  return (
    <SharedLayout>
      <div role="status" className="flex flex-col gap-10">
        <span className="sr-only">{t(($) => $.sharing.loading)}</span>
        <Skeleton className="h-11 rounded-2xl" />
        <div className="flex items-center gap-6">
          <Skeleton className="size-20 shrink-0 rounded-full md:size-24" />
          <div className="flex flex-1 flex-col gap-3">
            <Skeleton className="h-9 w-2/5 rounded-lg" />
            <Skeleton className="h-4 w-3/5 rounded-lg" />
          </div>
        </div>
        <div className="flex flex-wrap gap-x-10 gap-y-4">
          {[0, 1, 2].map((item) => (
            <div key={item} className="flex items-center gap-3">
              <Skeleton className="size-12 rounded-full" />
              <div className="flex flex-col gap-2">
                <Skeleton className="h-5 w-12 rounded-lg" />
                <Skeleton className="h-4 w-24 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-8 w-1/3 rounded-lg" />
          <Skeleton className="h-4 w-1/2 rounded-lg" />
          <Skeleton className="h-56 rounded-2xl" />
        </div>
      </div>
    </SharedLayout>
  );
}
