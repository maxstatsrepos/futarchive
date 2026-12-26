import { buscar } from "@/lib/buscar";
import { parseFiltros, parseNum } from "@/lib/parse";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** POST /api/partidos/buscar → { data, meta, resumen } */
export async function POST(req: Request) {
  try {
    await ensureSeed();
    const body = await req.json().catch(() => ({}));
    const filtros = parseFiltros(body.filtros ?? body);
    const limit = Math.min(Math.max(parseNum(body.limit) ?? 40, 0), 5000);
    const offset = Math.max(parseNum(body.offset) ?? 0, 0);
    const resp = await buscar(filtros, limit, offset, body.incluirResumen === true);
    return Response.json(resp);
  } catch (e) {
    console.error(e);
    return Response.json(
      { error: "No se pudo consultar la base de datos local. Verifica que el servicio esté activo." },
      { status: 500 },
    );
  }
}
