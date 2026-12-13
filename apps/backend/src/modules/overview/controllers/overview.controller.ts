import {
  Controller,
  Get,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common";
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { OverviewResponseDto } from "@/modules/overview/controllers/dto/overview-response.dto";
import { OverviewService } from "@/modules/overview/services/overview.service";
import { User } from "@/shared/auth/decorators/user.decorator";
import { Identity } from "@/shared/auth/domain/identity";
import { AuthenticatedUserGuard } from "@/shared/auth/guards/authenticated-user.guard";
import { OverviewQueryDto } from "./dto/overview-query.dto";

@ApiTags("overview")
@ApiCookieAuth()
@Controller("overview")
@UseGuards(AuthenticatedUserGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class OverviewController {
  constructor(private readonly overview: OverviewService) {}

  @Get()
  @ApiOperation({
    summary:
      "Get weekly statistics, today, tomorrow, all overdue exercises and disciplines without training this week for owned active dogs",
  })
  @ApiOkResponse({ type: OverviewResponseDto })
  get(
    @User() user: Identity,
    @Query() query: OverviewQueryDto,
  ): Promise<OverviewResponseDto> {
    return this.overview.get(user.id, query);
  }
}
