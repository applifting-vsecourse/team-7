import {
  Controller,
  Post,
  HttpCode,
  ParseEnumPipe,
  Get,
  Header,
  Headers,
  Param,
  Req,
  Res,
} from "@nestjs/common";
import {
  ApiNotFoundResponse,
  ApiParam,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";
import type { Request, Response } from "express";
import { sendAvatar } from "@/modules/dogs/avatars/send-avatar";
import { SharedDogService } from "@/modules/sharing/services/shared-dog.service";
import {
  referralCookie,
  referralLifetimeMs,
} from "@/shared/analytics/shared-page";
import {
  type BetterAuth,
  InjectBetterAuth,
} from "@/shared/auth/providers/better-auth.provider";
import { getSessionFromRequest } from "@/shared/auth/utils/get-session-from-request";
import { SharedDogDto, SharedExerciseDetailDto } from "./dto/sharing.dto";

// The summary differs for the owner (viewer.isOwner, dogId), and a revoked
// link must stop working at once: no shared or browser cache may keep it.
const NO_STORE = "private, no-store";

const actions = { opened: "opened", clicked: "clicked" } as const;

/** Public: no auth guard. Unknown or revoked tokens are 404. */
@ApiTags("sharing")
@ApiNotFoundResponse({ description: "Not found" })
@Controller("shared/:token")
export class SharedDogController {
  constructor(
    private readonly shared: SharedDogService,
    @InjectBetterAuth private readonly betterAuth: BetterAuth,
  ) {}

  @Post("visits/:action")
  @HttpCode(200)
  @ApiParam({ name: "action", enum: actions })
  @ApiOkResponse({ type: Boolean })
  async visit(
    @Param("token") token: string,
    @Param("action", new ParseEnumPipe(actions)) action: keyof typeof actions,
    @Res({ passthrough: true }) response: Response,
  ): Promise<boolean> {
    const id = await this.shared.recordVisit(token, action);
    if (action === "clicked")
      response.cookie(referralCookie, id, {
        path: "/api/auth",
        httpOnly: true,
        sameSite: "lax",
        secure: response.req.secure,
        maxAge: referralLifetimeMs,
      });
    return true;
  }

  @Get()
  @ApiOperation({ summary: "Get a shared dog's progress (public link)" })
  @ApiOkResponse({ type: SharedDogDto })
  @Header("Cache-Control", NO_STORE)
  async getSummary(
    @Param("token") token: string,
    @Req() request: Request,
  ): Promise<SharedDogDto> {
    return this.shared.getSummary(token, await this.viewerId(request));
  }

  @Get("exercises/:exerciseId")
  @ApiOperation({
    summary: "Get a shared dog's exercise and its completed trainings",
  })
  @ApiOkResponse({ type: SharedExerciseDetailDto })
  @Header("Cache-Control", NO_STORE)
  getExercise(
    @Param("token") token: string,
    @Param("exerciseId") exerciseId: string,
  ): Promise<SharedExerciseDetailDto> {
    return this.shared.getExercise(token, exerciseId);
  }

  @Get("avatar")
  @ApiOperation({ summary: "Get a shared dog's avatar" })
  @ApiOkResponse({
    content: {
      "image/webp": { schema: { type: "string", format: "binary" } },
      "image/png": { schema: { type: "string", format: "binary" } },
      "image/jpeg": { schema: { type: "string", format: "binary" } },
    },
  })
  @ApiResponse({ status: 304, description: "Avatar unchanged" })
  async getAvatar(
    @Param("token") token: string,
    @Headers("if-none-match") ifNoneMatch: string | undefined,
    @Res() response: Response,
  ): Promise<void> {
    sendAvatar(response, await this.shared.getAvatar(token), ifNoneMatch);
  }

  /** The signed-in viewer, if any: the owner sees their link as a preview. */
  private async viewerId(request: Request): Promise<string | null> {
    try {
      const session = await getSessionFromRequest(request, this.betterAuth);
      return session?.user.id ?? null;
    } catch {
      return null;
    }
  }
}
