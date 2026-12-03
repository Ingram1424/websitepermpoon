import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { getSession } from "@/lib/data";
import AdminApp from "@/components/admin/AdminApp";

export const metadata = { title: "หลังบ้าน | เพิ่มพูน", robots: { index: false } };

async function Gate() {
  await connection();
  const session = await getSession((await headers()).get("cookie") ?? "");
  return <AdminApp initialAuthed={session.authed} preview={session.preview} />;
}
export default function Page() { return <Suspense><Gate /></Suspense>; }
