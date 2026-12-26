import { ejecutarIngesta } from "@/lib/ingesta";
import { invalidarCache } from "@/lib/datos";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
export async function POST() {
  try {
    const r = await ejecutarIngesta();
    invalidarCache();
    return Response.json({ data: r, mensaje: r.mensaje });
  } catch (e) { console.error(e); return Response.json({ error: "No se pudo ejecutar la ingesta" }, { status: 500 }); }
}
