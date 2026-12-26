import { db } from "@/db";
import { parseNum } from "@/lib/parse";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

/** GET /api/jugadores/{id} */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = parseNum((await ctx.params).id);
  if (id === null) return Response.json({ error: "ID inválido" }, { status: 400 });
  const r = await db.execute(sql`
    SELECT j.id, j.nombre, j.posicion, j.nacionalidad, j.dorsal, j.fecha_nacimiento, e.id AS equipo_id, e.nombre AS equipo,
      (SELECT coalesce(sum(a.goles),0)::int FROM alineaciones a WHERE a.jugador_id = j.id) AS goles,
      (SELECT coalesce(sum(a.asistencias),0)::int FROM alineaciones a WHERE a.jugador_id = j.id) AS asistencias,
      (SELECT count(*)::int FROM alineaciones a WHERE a.jugador_id = j.id AND a.minutos > 0) AS partidos
    FROM jugadores j LEFT JOIN equipos e ON e.id = j.equipo_id WHERE j.id = ${id}`);
  if (!r.rows[0]) return Response.json({ error: "Jugador no encontrado" }, { status: 404 });
  return Response.json({ data: r.rows[0] });
}
