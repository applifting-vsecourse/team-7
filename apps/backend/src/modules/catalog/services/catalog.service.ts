import { Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "@/core/prisma/prisma.service";
import { recordAnalyticsEventBestEffort } from "@/shared/analytics/analytics-events";
import {
  findCatalogDiscipline,
  type CatalogLanguage,
  localizeCatalog,
  type LocalizedCatalog,
} from "@/shared/domain/discipline-catalog";
import { localizeCatalogSamples } from "@/shared/domain/discipline-catalog/samples";

const isUniqueViolation = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === "P2002";

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  getCatalog(lng: CatalogLanguage): LocalizedCatalog {
    return localizeCatalog(lng);
  }

  getSamples(lng: CatalogLanguage): LocalizedCatalog {
    return localizeCatalogSamples(lng);
  }

  async copy(
    userId: string,
    key: string,
    lng: CatalogLanguage,
  ): Promise<{ id: string; created: boolean }> {
    const found = findCatalogDiscipline(key);
    if (!found) throw new NotFoundException("Catalog discipline not found");

    const existing = () =>
      this.prisma.discipline.findUnique({
        where: { userId_catalogKey: { userId, catalogKey: key } },
        select: { id: true },
      });
    const copy = await existing();
    if (copy) return { id: copy.id, created: false };

    const { category, discipline } = found;
    try {
      const { id } = await this.prisma.discipline.create({
        data: {
          userId,
          name: discipline.name[lng],
          description: discipline.description[lng],
          category: category.key,
          catalogKey: key,
          goals: {
            create: discipline.goals.map((goal) => ({
              name: goal.name[lng],
              criterion: goal.criterion[lng],
              exercises: {
                create: goal.exercises.map((exercise, position) => ({
                  name: exercise.name[lng],
                  procedure: exercise.procedure[lng],
                  position,
                })),
              },
            })),
          },
        },
        select: { id: true },
      });
      await recordAnalyticsEventBestEffort(
        this.prisma,
        userId,
        "catalog_discipline_added",
      );
      return { id, created: true };
    } catch (error) {
      // A parallel request copied it first.
      const copy = isUniqueViolation(error) ? await existing() : null;
      if (!copy) throw error;
      return { id: copy.id, created: false };
    }
  }
}
