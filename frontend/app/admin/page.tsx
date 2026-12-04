import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { getSession } from "@/lib/data";
import AdminApp from "@/components/admin/AdminApp";

export const metadata = { title: "หลังบ้าน | เพิ่มพูน", robots: { index: false } };

async function Gate({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  await connection();
  const { reset } = await searchParams;
  const session = await getSession((await headers()).get("cookie") ?? "");
  return <AdminApp initialAuthed={session.authed} preview={session.preview} resetToken={typeof reset === "string" ? reset.slice(0, 100) : ""} />;
}
export default function Page(props: PageProps<"/admin">) { return <Suspense><Gate searchParams={props.searchParams} /></Suspense>; }
