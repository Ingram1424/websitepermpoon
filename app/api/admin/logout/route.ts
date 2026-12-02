import { connection } from "next/server";
import { endSession } from "@/lib/auth";
import { ok } from "@/lib/http";
export async function POST() { await connection(); await endSession(); return ok(); }
