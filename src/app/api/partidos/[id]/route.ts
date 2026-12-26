import { db } from "@/db";
import { parseNum } from "@/lib/parse";
import type { DetallePartido } from "@/lib/types";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

/** GET /api/partidos/{id} → detalle + alineaciones + eventos + árbitro */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = parseNum((await ctx.params).id);
  if (id === null) return Response.json({ error: "ID inválido" }, { status: 400 });
  try {
    const pr = await db.execute<{
      id: number; fecha: string; liga: string; temporada: string; fase: string; jornada: number | null;
      estadio: string | null; gl: number; gv: number; av: boolean; arbitro: string | null; arbitro_pais: string | null;
      lid: number; lnombre: string; lsiglas: string; lcolor: string; llogo: string | null; lent: string | null;
      vid: number; vnombre: string; vsiglas: string; vcolor: string; vlogo: string | null; vent: string | null;
    }>(sql`SELECT p.id, to_char(p.fecha,'DD/MM/YYYY') AS fecha, l.nombre AS liga, t.nombre AS temporada, p.fase, p.jornada,
        p.estadio, p.goles_local AS gl, p.goles_visitante AS gv, p.stats_avanzada AS av, ar.nombre AS arbitro, ar.pais AS arbitro_pais,
        el.id AS lid, el.nombre AS lnombre, el.siglas AS lsiglas, el.color AS lcolor, el.logo_url AS llogo,
        (SELECT en.nombre FROM entrenadores en WHERE en.equipo_id = el.id AND p.fecha >= en.desde AND (en.hasta IS NULL OR p.fecha <= en.hasta) LIMIT 1) AS lent,
        ev.id AS vid, ev.nombre AS vnombre, ev.siglas AS vsiglas, ev.color AS vcolor, ev.logo_url AS vlogo,
        (SELECT en.nombre FROM entrenadores en WHERE en.equipo_id = ev.id AND p.fecha >= en.desde AND (en.hasta IS NULL OR p.fecha <= en.hasta) LIMIT 1) AS vent
      FROM partidos p JOIN ligas l ON l.id = p.liga_id JOIN temporadas t ON t.id = p.temporada_id
      JOIN equipos el ON el.id = p.local_id JOIN equipos ev ON ev.id = p.visitante_id
      LEFT JOIN arbitros ar ON ar.id = p.arbitro_id WHERE p.id = ${id}`);
    const p = pr.rows[0];
    if (!p) return Response.json({ error: "Partido no encontrado" }, { status: 404 });

    const [al, evs] = await Promise.all([
      db.execute<{
        equipo_id: number; jugador_id: number; nombre: string; posicion: string; dorsal: number | null;
        titular: boolean; minutos: number; goles: number; asistencias: number; amarillas: number; rojas: number;
      }>(sql`SELECT a.equipo_id, a.jugador_id, j.nombre, j.posicion, j.dorsal, a.titular, a.minutos, a.goles, a.asistencias, a.amarillas, a.rojas
        FROM alineaciones a JOIN jugadores j ON j.id = a.jugador_id WHERE a.partido_id = ${id}
        ORDER BY a.titular DESC, CASE j.posicion WHEN 'POR' THEN 1 WHEN 'DEF' THEN 2 WHEN 'MED' THEN 3 ELSE 4 END, j.dorsal`),
      db.execute<{ tipo: string; minuto: number | null; detalle: string | null; equipo_id: number | null; jugador: string | null; asistente: string | null }>(
        sql`SELECT e.tipo::text AS tipo, e.minuto, e.detalle, e.equipo_id, j.nombre AS jugador, a.nombre AS asistente
        FROM eventos_partido e LEFT JOIN jugadores j ON j.id = e.jugador_id LEFT JOIN jugadores a ON a.id = e.asistente_id
        WHERE e.partido_id = ${id} ORDER BY e.minuto, e.id`,
      ),
    ]);

    const out: DetallePartido = {
      id: p.id, fecha: p.fecha, liga: p.liga, temporada: p.temporada, fase: p.fase, jornada: p.jornada,
      estadio: p.estadio, golesLocal: p.gl, golesVisitante: p.gv, statsAvanzada: p.av,
      arbitro: p.arbitro ? { nombre: p.arbitro, pais: p.arbitro_pais } : null,
      local: { id: p.lid, nombre: p.lnombre, siglas: p.lsiglas, color: p.lcolor, logo: p.llogo, entrenador: p.lent },
      visitante: { id: p.vid, nombre: p.vnombre, siglas: p.vsiglas, color: p.vcolor, logo: p.vlogo, entrenador: p.vent },
      alineaciones: al.rows.map((r) => ({
        equipoId: r.equipo_id, jugadorId: r.jugador_id, nombre: r.nombre, posicion: r.posicion, dorsal: r.dorsal,
        titular: r.titular, minutos: r.minutos, goles: r.goles, asistencias: r.asistencias, amarillas: r.amarillas, rojas: r.rojas,
      })),
      eventos: evs.rows.map((r) => ({
        tipo: r.tipo, minuto: r.minuto, detalle: r.detalle, equipoId: r.equipo_id, jugador: r.jugador, asistente: r.asistente,
      })),
    };
    return Response.json({ data: out });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Error al leer el partido" }, { status: 500 });
  }
}
