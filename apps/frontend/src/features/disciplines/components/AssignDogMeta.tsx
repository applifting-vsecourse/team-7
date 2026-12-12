import { useTranslation } from "react-i18next";

import type { Dog } from "@/entities/dog/api/dogsQueryOptions";
import { dogAge } from "@/entities/dog/lib/dogAge";
import { pluralForm } from "@/lib/plural";
export function AssignDogMeta({ dog }: { dog: Dog }) {
  const { t } = useTranslation();
  const age = dogAge(dog.birthDate);
  const parts = [
    dog.breed,
    age &&
      (age.unit === "years"
        ? t(($) => $.dogs.ageYears[pluralForm(age.count)], { count: age.count })
        : t(($) => $.dogs.ageMonths[pluralForm(age.count)], {
            count: age.count,
          })),
  ].filter(Boolean);

  if (parts.length === 0) return null;
  return (
    <span className="text-xs leading-5 text-muted">{parts.join(" · ")}</span>
  );
}
