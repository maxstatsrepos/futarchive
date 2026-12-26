import { db } from "@/db";
import { ensureSeed } from "@/lib/seed";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * POST /api/ingesta
 * En esta versión web de demostración solo verifica/carga los datos locales y
 * devuelve el recuento. En el proyecto Python real lanzaría scripts/ingesta_*.py.
 */
export async function POST() {
  try {
    await ensureSeed();
    const r = await db.execute<{ partidos: number; equipos: number; jugadores: number; eventos: number }>(sql`
      SELECT (SELECT count(*) FROM partidos)::int AS partidos, (SELECT count(*) FROM equipos)::int AS equipos,
             (SELECT count(*) FROM jugadores)::int AS jugadores, (SELECT count(*) FROM eventos_partido)::int AS eventos`);
    return Response.json({ data: r.rows[0], mensaje: "Base de datos local verificada (datos de demostración)." });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "No se pudo acceder a la base de datos" }, { status: 500 });
  }
}
