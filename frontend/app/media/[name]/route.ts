import { connection } from "next/server";
import { proxy } from "@/lib/backend";

export async function GET(req: Request, ctx: RouteContext<"/media/[name]">) {
  await connection();
  const { name } = await ctx.params;
  return proxy(req, "/api/media/" + encodeURIComponent(name));
}
