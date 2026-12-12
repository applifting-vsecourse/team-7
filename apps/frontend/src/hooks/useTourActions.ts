import { createContext, useContext } from "react";

type TourActions = {
  isAssigningDiscipline: boolean;
  complete: (step: "addDog" | "assignDiscipline" | "schedule") => void;
};

export const TourActionsContext = createContext<TourActions>({
  isAssigningDiscipline: false,
  complete: () => {},
});

export function useTourActions() {
  return useContext(TourActionsContext);
}
