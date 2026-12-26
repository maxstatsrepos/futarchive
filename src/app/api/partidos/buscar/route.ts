import { buscar } from "@/lib/buscar";
import { parseFiltros, parseNum } from "@/lib/parse";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const filtros = parseFiltros(body.filtros ?? body);
    const limit = Math.min(Math.max(parseNum(body.limit) ?? 40, 0), 5000);
    const offset = Math.max(parseNum(body.offset) ?? 0, 0);
    return Response.json(await buscar(filtros, limit, offset, body.incluirResumen === true));
  } catch (e) { console.error(e); return Response.json({ error: "Error al buscar" }, { status: 500 }); }
}
