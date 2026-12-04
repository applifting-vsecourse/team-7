import { Module } from "@nestjs/common";
import { PrismaModule } from "@/core/prisma/prisma.module";
import { DogsModule } from "@/modules/dogs/dogs.module";
import { AuthModule } from "@/shared/auth/auth.module";
import { DogShareController } from "./controllers/dog-share.controller";
import { SharedDogController } from "./controllers/shared-dog.controller";
import { DogShareService } from "./services/dog-share.service";
import { SharedDogService } from "./services/shared-dog.service";

@Module({
  imports: [PrismaModule, AuthModule, DogsModule],
  controllers: [DogShareController, SharedDogController],
  providers: [DogShareService, SharedDogService],
})
export class SharingModule {}
