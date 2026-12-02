import { connection } from "next/server";
import { getImage } from "@/lib/storage";

export async function GET(_req: Request, ctx: RouteContext<"/media/[name]">) {
  await connection();
  const { name } = await ctx.params;
  if (!/^[\w.-]+$/.test(name)) return new Response("not found", { status: 404 });
  const img = await getImage(name);
  if (!img) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(img.body), { headers: { "content-type": img.contentType, "cache-control": "public, max-age=86400" } });
}
