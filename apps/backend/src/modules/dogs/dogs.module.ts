import { Module } from "@nestjs/common";
import { PrismaModule } from "@/core/prisma/prisma.module";
import { AuthModule } from "@/shared/auth/auth.module";
import { DogAvatarsController } from "./avatars/avatars.controller";
import { DogAvatarsService } from "./avatars/avatars.service";
import { DogExerciseDetailsController } from "./controllers/dog-exercise-details.controller";
import { DogSelectionController } from "./controllers/dog-selection.controller";
import { DogsController } from "./controllers/dogs.controller";
import { DogExerciseDetailsService } from "./services/dog-exercise-details.service";
import { DogSelectionService } from "./services/dog-selection.service";
import { DogsService } from "./services/dogs.service";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [
    DogsController,
    DogAvatarsController,
    DogSelectionController,
    DogExerciseDetailsController,
  ],
  providers: [
    DogsService,
    DogAvatarsService,
    DogSelectionService,
    DogExerciseDetailsService,
  ],
  // The public share link serves the shared dog's avatar.
  exports: [DogAvatarsService],
})
export class DogsModule {}
