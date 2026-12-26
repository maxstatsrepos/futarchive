import { opciones } from "@/lib/buscar";
export const dynamic = "force-dynamic";
export async function GET() {
  try { return Response.json({ data: await opciones() }); }
  catch (e) { console.error(e); return Response.json({ error: "No se pudieron leer los Excel" }, { status: 500 }); }
}
