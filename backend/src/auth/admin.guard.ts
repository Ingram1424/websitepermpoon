import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";
import { isAdmin } from "./auth.js";
import { fail } from "../common/http.js";

/** Rejects with 401 unless the request carries a valid admin session cookie. */
@Injectable()
export class AdminGuard implements CanActivate {
  async canActivate(ctx: ExecutionContext) {
    if (!(await isAdmin(ctx.switchToHttp().getRequest()))) fail("unauthorized", 401);
    return true;
  }
}
