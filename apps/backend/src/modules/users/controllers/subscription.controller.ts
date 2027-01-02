import {
  Body,
  Controller,
  Get,
  Headers,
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
  PaymentDto,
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

  @Get("payments")
  @ApiOperation({
    summary: "List the signed-in user’s Plus payments, newest first",
  })
  @ApiOkResponse({ type: [PaymentDto] })
  payments(@User() user: Identity): Promise<PaymentDto[]> {
    return this.subscriptions.payments(user.id);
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

  @Post()
  @ApiOperation({ summary: "Simulate a subscription action (no real payment)" })
  @ApiCreatedResponse({ type: SubscriptionDto })
  @ApiBadRequestResponse({
    description: "Invalid action or subscription state",
  })
  update(
    @User() user: Identity,
    @Body() body: SubscriptionActionDto,
    @Headers("accept-language") language?: string,
  ): Promise<SubscriptionDto> {
    return this.subscriptions.update(user.id, body.action, body.billingPeriod, {
      language: /^en\b/i.test(language ?? "") ? "en" : "cs",
      method: body.method,
      reason: body.cancelReason,
      detail: body.cancelDetail,
    });
  }
}
