import { existeDatos } from "@/lib/excel";
export const dynamic = "force-dynamic";
export async function GET() { return Response.json({ ok: existeDatos() }); }
