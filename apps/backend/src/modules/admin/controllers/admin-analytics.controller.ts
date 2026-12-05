import {
  Controller,
  Get,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { ProductAnalyticsService } from "@/modules/admin/services/product-analytics.service";
import { AdminGuard } from "@/shared/auth/guards/admin.guard";
import { AnalyticsQueryDto } from "./dto/analytics-query.dto";
import {
  AnalyticsEventsDto,
  ProductAnalyticsDto,
} from "./dto/analytics-response.dto";

@ApiTags("admin")
@ApiCookieAuth()
@ApiForbiddenResponse({ description: "Not an admin" })
@ApiBadRequestResponse({ description: "Invalid period" })
// Not "analytics" or "events" in the path: ad and tracker blockers drop
// requests to URLs like /analytics/events.
@Controller("admin/reports")
@UseGuards(AdminGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class AdminAnalyticsController {
  constructor(private readonly analytics: ProductAnalyticsService) {}

  @Get("usage")
  @ApiOperation({
    summary:
      "Active users, weekly retention, Plus trial conversion and cancellations for a period (admins only, no personal data)",
  })
  @ApiOkResponse({ type: ProductAnalyticsDto })
  metrics(@Query() query: AnalyticsQueryDto): Promise<ProductAnalyticsDto> {
    return this.analytics.metrics(query);
  }

  @Get("usage-log")
  @ApiOperation({
    summary: "Latest analytics event types and times in a period (admins only)",
  })
  @ApiOkResponse({ type: AnalyticsEventsDto })
  events(@Query() query: AnalyticsQueryDto): Promise<AnalyticsEventsDto> {
    return this.analytics.events(query);
  }
}
