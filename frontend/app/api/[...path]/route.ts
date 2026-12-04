import { connection } from "next/server";
import { proxy } from "@/lib/backend";

// Every /api/* call (public forms, admin actions, uploads) is forwarded to the backend service.
async function handle(req: Request, ctx: RouteContext<"/api/[...path]">) {
  await connection();
  const { path } = await ctx.params;
  return proxy(req, "/api/" + path.map(encodeURIComponent).join("/"));
}
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
