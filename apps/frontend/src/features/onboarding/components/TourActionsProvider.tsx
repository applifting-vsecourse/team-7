import type { PropsWithChildren } from "react";

import { TourActionsContext } from "@/hooks/useTourActions";

import { useTour } from "@/features/onboarding/hooks/useTour";

export function TourActionsProvider({ children }: PropsWithChildren) {
  const tour = useTour();
  return (
    <TourActionsContext
      value={{
        isAssigningDiscipline: tour.step === "assignDiscipline",
        complete: tour.complete,
      }}
    >
      {children}
    </TourActionsContext>
  );
}
