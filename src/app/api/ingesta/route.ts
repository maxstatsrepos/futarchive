import { ejecutarIngesta } from "@/lib/ingesta";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST() {
  try {
    const r = await ejecutarIngesta();
    return Response.json({ data: r, mensaje: r.mensaje });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "No se pudo ejecutar la ingesta" }, { status: 500 });
  }
}
