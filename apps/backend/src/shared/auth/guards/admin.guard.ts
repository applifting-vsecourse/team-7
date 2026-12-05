import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { AuthenticatedUserGuard } from "./authenticated-user.guard";

/** A signed-in, verified user with the admin role; everyone else gets 403. */
@Injectable()
export class AdminGuard extends AuthenticatedUserGuard {
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    await super.canActivate(context);
    const { session } = context.switchToHttp().getRequest();
    if (session.user.role !== "admin") throw new ForbiddenException();
    return true;
  }
}
