import { db } from "@/db";
import { ensureSeed } from "@/lib/seed";
import type { Opciones } from "@/lib/types";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** GET /api/filtros/opciones → datos para los selects del panel de filtros */
export async function GET() {
  try {
    await ensureSeed();
    const [ligas, temporadas, fases, equipos, arbitros, entrenadores] = await Promise.all([
      db.execute<{ id: number; nombre: string; pais: string }>(sql`SELECT id, nombre, pais FROM ligas ORDER BY nombre`),
      db.execute<{ anio: number; nombre: string }>(sql`SELECT DISTINCT anio, nombre FROM temporadas ORDER BY anio DESC`),
      db.execute<{ fase: string }>(sql`SELECT DISTINCT fase FROM partidos ORDER BY fase`),
      db.execute<{ id: number; nombre: string; liga_id: number; liga: string }>(
        sql`SELECT e.id, e.nombre, e.liga_id, l.nombre AS liga FROM equipos e JOIN ligas l ON l.id = e.liga_id ORDER BY l.nombre, e.nombre`,
      ),
      db.execute<{ nombre: string }>(sql`SELECT nombre FROM arbitros ORDER BY nombre`),
      db.execute<{ nombre: string }>(sql`SELECT DISTINCT nombre FROM entrenadores ORDER BY nombre`),
    ]);
    const out: Opciones = {
      ligas: ligas.rows,
      temporadas: temporadas.rows,
      fases: fases.rows.map((r) => r.fase),
      equipos: equipos.rows.map((r) => ({ id: r.id, nombre: r.nombre, ligaId: r.liga_id, liga: r.liga })),
      arbitros: arbitros.rows.map((r) => r.nombre),
      entrenadores: entrenadores.rows.map((r) => r.nombre),
    };
    return Response.json({ data: out });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Base de datos local no disponible" }, { status: 500 });
  }
}
