import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import type { Response } from "express";
import { CatalogService } from "@/modules/catalog/services/catalog.service";
import { User } from "@/shared/auth/decorators/user.decorator";
import { Identity } from "@/shared/auth/domain/identity";
import { AuthenticatedUserGuard } from "@/shared/auth/guards/authenticated-user.guard";
import {
  CatalogCopyDto,
  CatalogDto,
  CatalogLanguageDto,
} from "./dto/catalog.dto";

@ApiTags("catalog")
@Controller("catalog")
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  // Public: the landing page shows it before sign-in.
  @Get()
  @ApiOperation({ summary: "Ready-made disciplines by category (public)" })
  @ApiOkResponse({ type: CatalogDto })
  @ApiBadRequestResponse({ description: "Unsupported language" })
  getCatalog(@Query() query: CatalogLanguageDto): CatalogDto {
    return this.catalog.getCatalog(query.lng);
  }

  @Get("samples")
  @ApiOperation({ summary: "Public landing samples in display order" })
  @ApiOkResponse({ type: CatalogDto })
  @ApiBadRequestResponse({ description: "Unsupported language" })
  getSamples(@Query() query: CatalogLanguageDto): CatalogDto {
    return this.catalog.getSamples(query.lng);
  }

  @Post(":key/copy")
  @UseGuards(AuthenticatedUserGuard)
  @ApiCookieAuth()
  @ApiOperation({
    summary: "Copy a catalog discipline into the signed-in user's library",
    description: "Returns the existing copy (200) instead of a second one.",
  })
  @ApiCreatedResponse({ type: CatalogCopyDto, description: "Copy created" })
  @ApiOkResponse({ type: CatalogCopyDto, description: "Already copied" })
  @ApiNotFoundResponse({ description: "Unknown catalog discipline" })
  @ApiUnauthorizedResponse({ description: "Authentication required" })
  async copy(
    @User() user: Identity,
    @Param("key") key: string,
    @Body() { lng }: CatalogLanguageDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CatalogCopyDto> {
    const copy = await this.catalog.copy(user.id, key, lng);
    if (!copy.created) response.status(200);
    return copy;
  }
}
