import { detalle } from "@/lib/buscar";
import { parseNum } from "@/lib/parse";
export const dynamic = "force-dynamic";
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = parseNum((await ctx.params).id);
  if (id === null) return Response.json({ error: "ID inválido" }, { status: 400 });
  const d = await detalle(id);
  if (!d) return Response.json({ error: "Partido no encontrado" }, { status: 404 });
  return Response.json({ data: d });
}
