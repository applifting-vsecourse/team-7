import { Module } from "@nestjs/common";
import { PrismaModule } from "@/core/prisma/prisma.module";
import { AuthModule } from "@/shared/auth/auth.module";
import { DogAvatarsController } from "./avatars/avatars.controller";
import { DogAvatarsService } from "./avatars/avatars.service";
import { DogExerciseDetailsController } from "./controllers/dog-exercise-details.controller";
import { DogMilestonesController } from "./controllers/dog-milestones.controller";
import { DogSelectionController } from "./controllers/dog-selection.controller";
import { DogYearRecapController } from "./controllers/dog-year-recap.controller";
import { DogsController } from "./controllers/dogs.controller";
import { DogExerciseDetailsService } from "./services/dog-exercise-details.service";
import { DogMilestonesService } from "./services/dog-milestones.service";
import { DogSelectionService } from "./services/dog-selection.service";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [
    DogsController,
    DogAvatarsController,
    DogSelectionController,
    DogExerciseDetailsController,
    DogMilestonesController,
    DogYearRecapController,
  ],
  providers: [
    DogAvatarsService,
    DogSelectionService,
    DogExerciseDetailsService,
    DogMilestonesService,
  ],
})
export class DogsModule {}
