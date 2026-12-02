import { Suspense } from "react";
import { connection } from "next/server";
import { isAdmin } from "@/lib/auth";
import { previewMode } from "@/lib/data";
import AdminApp from "@/components/admin/AdminApp";

export const metadata = { title: "หลังบ้าน | เพิ่มพูน", robots: { index: false } };

async function Gate() {
  await connection();
  return <AdminApp initialAuthed={await isAdmin()} preview={previewMode} />;
}
export default function Page() { return <Suspense><Gate /></Suspense>; }
