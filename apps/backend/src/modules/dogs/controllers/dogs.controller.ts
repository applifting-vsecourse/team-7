import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiExtraModels,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  getSchemaPath,
} from "@nestjs/swagger";
import type {} from "multer";
import { AVATAR_UPLOAD_LIMIT } from "@/modules/dogs/avatars/avatars.constants";
import type {
  DogDetails,
  DogListItem,
  DogProfile,
} from "@/modules/dogs/domain/dog-details";
import { DogsService } from "@/modules/dogs/services/dogs.service";
import { User } from "@/shared/auth/decorators/user.decorator";
import { Identity } from "@/shared/auth/domain/identity";
import { AuthenticatedUserGuard } from "@/shared/auth/guards/authenticated-user.guard";
import type { LibraryDiscipline } from "@/shared/domain/library";
import { DisciplineInputDto } from "@/shared/http/dto/library-input.dto";
import { LibraryDisciplineDto } from "@/shared/http/dto/library-response.dto";
import { DogInputDto } from "./dto/dog-input.dto";
import {
  DogDetailsDto,
  DogProfileDto,
  LockedDogDto,
} from "./dto/dog-response.dto";

const dogListSchema = {
  type: "array",
  items: {
    oneOf: [
      { $ref: getSchemaPath(DogDetailsDto) },
      { $ref: getSchemaPath(LockedDogDto) },
    ],
  },
};

@ApiTags("dogs")
@ApiExtraModels(DogDetailsDto, LockedDogDto)
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: "Authentication required" })
@Controller("dogs")
@UseGuards(AuthenticatedUserGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class DogsController {
  constructor(private readonly dogs: DogsService) {}

  @Get()
  @ApiOperation({ summary: "List dogs owned by the signed-in user" })
  @ApiOkResponse({ schema: dogListSchema })
  getDogs(@User() user: Identity): Promise<DogListItem[]> {
    return this.dogs.getDogs(user.id);
  }

  // Declared before ":id" so "archived" is not captured as a dog ID.
  @Get("archived")
  @ApiOperation({
    summary: "List archived dogs owned by the signed-in user, newest first",
  })
  @ApiOkResponse({ schema: dogListSchema })
  getArchivedDogs(@User() user: Identity): Promise<DogListItem[]> {
    return this.dogs.getArchivedDogs(user.id);
  }

  @Get(":id")
  @ApiOperation({ summary: "Get an owned dog and its discipline progress" })
  @ApiNotFoundResponse({ description: "Dog not found" })
  @ApiOkResponse({ type: DogProfileDto })
  getDog(@User() user: Identity, @Param("id") id: string): Promise<DogProfile> {
    return this.dogs.getDog(user.id, id);
  }

  @Post(":id/disciplines")
  @ApiOperation({
    summary: "Create a library discipline and assign it to an owned dog",
  })
  @ApiCreatedResponse({ type: LibraryDisciplineDto })
  createDiscipline(
    @User() user: Identity,
    @Param("id") id: string,
    @Body() body: DisciplineInputDto,
  ): Promise<LibraryDiscipline> {
    return this.dogs.createDiscipline(user.id, id, body);
  }

  @Post(":id/archive")
  @ApiOperation({ summary: "Archive an owned dog, keeping all its data" })
  @ApiNotFoundResponse({ description: "Dog not found" })
  @ApiConflictResponse({ description: "Dog is already archived" })
  @ApiCreatedResponse({ type: DogDetailsDto })
  archiveDog(
    @User() user: Identity,
    @Param("id") id: string,
  ): Promise<DogDetails> {
    return this.dogs.archiveDog(user.id, id);
  }

  @Post(":id/restore")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Restore an archived dog; its scheduled exercises reappear",
  })
  @ApiNotFoundResponse({ description: "Dog not found" })
  @ApiConflictResponse({ description: "Dog is not archived" })
  @ApiOkResponse({ type: DogDetailsDto })
  restoreDog(
    @User() user: Identity,
    @Param("id") id: string,
  ): Promise<DogDetails> {
    return this.dogs.restoreDog(user.id, id);
  }

  @Post()
  @ApiOperation({ summary: "Create a dog owned by the signed-in user" })
  @ApiBadRequestResponse({ description: "Invalid dog data" })
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: AVATAR_UPLOAD_LIMIT, files: 1, fields: 3 },
    }),
  )
  @ApiCreatedResponse({ type: DogDetailsDto })
  createDog(
    @User() user: Identity,
    @Body() body: DogInputDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<DogDetails> {
    return this.dogs.createDog(user.id, body, file?.buffer);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update a dog owned by the signed-in user" })
  @ApiBadRequestResponse({ description: "Invalid dog data" })
  @ApiNotFoundResponse({ description: "Dog not found" })
  @ApiConflictResponse({ description: "Dog is archived" })
  @ApiOkResponse({ type: DogDetailsDto })
  updateDog(
    @User() user: Identity,
    @Param("id") id: string,
    @Body() body: DogInputDto,
  ): Promise<DogDetails> {
    return this.dogs.updateDog(user.id, id, body);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Delete a dog owned by the signed-in user" })
  @ApiNoContentResponse({ description: "Dog deleted" })
  @ApiNotFoundResponse({ description: "Dog not found" })
  deleteDog(@User() user: Identity, @Param("id") id: string): Promise<void> {
    return this.dogs.deleteDog(user.id, id);
  }
}
