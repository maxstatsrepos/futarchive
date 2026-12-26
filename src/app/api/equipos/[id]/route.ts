import { db } from "@/db";
import { parseNum } from "@/lib/parse";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

/** GET /api/equipos/{id} → equipo + plantilla */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = parseNum((await ctx.params).id);
  if (id === null) return Response.json({ error: "ID inválido" }, { status: 400 });
  const e = await db.execute(sql`
    SELECT e.id, e.nombre, e.siglas, e.color, e.logo_url, l.nombre AS liga
    FROM equipos e JOIN ligas l ON l.id = e.liga_id WHERE e.id = ${id}`);
  if (!e.rows[0]) return Response.json({ error: "Equipo no encontrado" }, { status: 404 });
  const j = await db.execute(
    sql`SELECT id, nombre, posicion, nacionalidad, dorsal FROM jugadores WHERE equipo_id = ${id} ORDER BY dorsal`,
  );
  return Response.json({ data: { ...e.rows[0], plantilla: j.rows } });
}
