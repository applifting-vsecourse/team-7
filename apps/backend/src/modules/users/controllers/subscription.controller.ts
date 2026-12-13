import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { SubscriptionService } from "@/modules/users/services/subscription.service";
import { User } from "@/shared/auth/decorators/user.decorator";
import { Identity } from "@/shared/auth/domain/identity";
import { AuthenticatedUserGuard } from "@/shared/auth/guards/authenticated-user.guard";
import {
  ActiveDogDto,
  DogChoiceDto,
  SubscriptionActionDto,
  SubscriptionDto,
} from "./dto/subscription.dto";

@ApiTags("subscription")
@ApiCookieAuth()
@ApiUnauthorizedResponse({ description: "Authentication required" })
@Controller("users/me/subscription")
@UseGuards(AuthenticatedUserGuard)
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class SubscriptionController {
  constructor(private readonly subscriptions: SubscriptionService) {}

  @Get()
  @ApiOperation({ summary: "Get the signed-in user's mock subscription" })
  @ApiOkResponse({ type: SubscriptionDto })
  get(@User() user: Identity): Promise<SubscriptionDto> {
    return this.subscriptions.current(user.id);
  }

  @Get("dog-choices")
  @ApiOperation({
    summary: "List the minimal dog choices required after Plus expires",
  })
  @ApiOkResponse({ type: [DogChoiceDto] })
  dogChoices(@User() user: Identity): Promise<DogChoiceDto[]> {
    return this.subscriptions.dogChoices(user.id);
  }

  @Post("active-dog")
  @ApiOperation({
    summary:
      "Choose the single active dog after Plus expires; selection lasts until Plus is restored",
  })
  @ApiCreatedResponse({ type: SubscriptionDto })
  chooseDog(
    @User() user: Identity,
    @Body() body: ActiveDogDto,
  ): Promise<SubscriptionDto> {
    return this.subscriptions.chooseDog(user.id, body.dogId);
  }

  @Post("reconcile-goals")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      "Pause in-progress goals when the active dog exceeds the Free limit",
  })
  @ApiOkResponse({ type: SubscriptionDto })
  reconcileGoals(@User() user: Identity): Promise<SubscriptionDto> {
    return this.subscriptions.reconcileGoals(user.id);
  }

  @Post()
  @ApiOperation({ summary: "Simulate a subscription action (no real payment)" })
  @ApiCreatedResponse({ type: SubscriptionDto })
  @ApiBadRequestResponse({
    description: "Invalid action or subscription state",
  })
  update(
    @User() user: Identity,
    @Body() body: SubscriptionActionDto,
  ): Promise<SubscriptionDto> {
    return this.subscriptions.update(user.id, body.action, body.billingPeriod);
  }
}
