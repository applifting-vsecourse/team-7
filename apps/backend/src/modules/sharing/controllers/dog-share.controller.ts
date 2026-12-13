import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { DogShareService } from "@/modules/sharing/services/dog-share.service";
import { User } from "@/shared/auth/decorators/user.decorator";
import { Identity } from "@/shared/auth/domain/identity";
import { AuthenticatedUserGuard } from "@/shared/auth/guards/authenticated-user.guard";
import { DogShareDto, DogShareStateDto } from "./dto/sharing.dto";

@ApiTags("sharing")
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: "Authentication required" })
@ApiNotFoundResponse({ description: "Dog not found" })
@UseGuards(AuthenticatedUserGuard)
@Controller("dogs/:id/share")
export class DogShareController {
  constructor(private readonly shares: DogShareService) {}

  @Get()
  @ApiOperation({ summary: "Get an owned dog's public progress link, if any" })
  @ApiOkResponse({ type: DogShareStateDto })
  get(
    @User() user: Identity,
    @Param("id") id: string,
  ): Promise<DogShareStateDto> {
    return this.shares.get(user.id, id);
  }

  @Post()
  @ApiOperation({
    summary:
      "Share an owned dog's progress via a public read-only link (returns the existing link if there is one)",
  })
  @ApiConflictResponse({ description: "Dog is archived" })
  @ApiCreatedResponse({ type: DogShareDto })
  create(
    @User() user: Identity,
    @Param("id") id: string,
  ): Promise<DogShareDto> {
    return this.shares.create(user.id, id);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: "Stop sharing an owned dog; the link stops working",
  })
  @ApiNoContentResponse({ description: "Link revoked (or there was none)" })
  remove(@User() user: Identity, @Param("id") id: string): Promise<void> {
    return this.shares.remove(user.id, id);
  }
}
