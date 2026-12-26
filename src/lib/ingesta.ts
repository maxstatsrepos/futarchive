import { db } from "@/db";
import * as s from "@/db/schema";
import { sql, eq, and } from "drizzle-orm";

const FD = "https://api.football-data.org/v4";
const AF = "https://v3.football.api-sports.io";

const fdToken = () => process.env.FOOTBALL_DATA_TOKEN ?? "";
const afKey = () => process.env.API_FOOTBALL_KEY ?? "";

async function getJson<T>(url: string, headers: Record<string, string>): Promise<T> {
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  return (await r.json()) as T;
}

const normalizar = (n: string) =>
  n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

// ---------- Football-Data.org ----------

type FDTeam = { id: number; name: string; shortName?: string; tla?: string; crest?: string };
type FDMatch = {
  id: number; utcDate: string; status: string; matchday: number | null;
  stage: string; season: { startDate: string; endDate: string };
  competition: { id: number; name: string; area: { name: string } };
  homeTeam: FDTeam; awayTeam: FDTeam;
  score: { fullTime: { home: number | null; away: number | null } };
  referees?: { name: string; nationality?: string }[];
};

async function ingestarFD(competicion: string, temporada: number) {
  const token = fdToken();
  if (!token) return { partidos: 0 };
  const data = await getJson<{ matches: FDMatch[] }>(
    `${FD}/competitions/${competicion}/matches?season=${temporada}`,
    { "X-Auth-Token": token },
  );
  let partidos = 0;
  for (const m of data.matches) {
    if (m.status !== "FINISHED") continue;
    const gl = m.score.fullTime.home;
    const gv = m.score.fullTime.away;
    if (gl === null || gv === null) continue;

    const ligaId = await upsertLiga(m.competition.name, m.competition.area.name);
    const tempId = await upsertTemporada(ligaId, temporada, m.season.startDate, m.season.endDate);
    const localId = await upsertEquipo(m.homeTeam, ligaId);
    const visitId = await upsertEquipo(m.awayTeam, ligaId);

    let arbId: number | null = null;
    const ref = m.referees?.[0];
    if (ref) arbId = await upsertArbitro(ref.name, ref.nationality ?? null);

    const existe = await db.execute<{ id: number }>(
      sql`SELECT id FROM partidos WHERE temporada_id = ${tempId} AND local_id = ${localId} AND visitante_id = ${visitId} AND fecha = ${m.utcDate.slice(0, 10)} LIMIT 1`,
    );
    if (existe.rows[0]) continue;

    await db.insert(s.partidos).values({
      temporadaId: tempId, ligaId, fase: m.stage ?? "Regular", jornada: m.matchday,
      localId, visitanteId: visitId, fecha: m.utcDate.slice(0, 10),
      golesLocal: gl, golesVisitante: gv, arbitroId: arbId, estadio: null,
      statsAvanzada: false,
    });
    partidos++;
  }
  return { partidos };
}

async function upsertLiga(nombre: string, pais: string): Promise<number> {
  const r = await db.execute<{ id: number }>(
    sql`INSERT INTO ligas (nombre, pais) VALUES (${nombre}, ${pais})
        ON CONFLICT (nombre) DO UPDATE SET pais = EXCLUDED.pais RETURNING id`,
  );
  return r.rows[0].id;
}

async function upsertTemporada(ligaId: number, anio: number, ini: string, fin: string): Promise<number> {
  const nombre = `${anio}/${String((anio + 1) % 100).padStart(2, "0")}`;
  const r = await db.execute<{ id: number }>(
    sql`INSERT INTO temporadas (liga_id, anio, nombre) VALUES (${ligaId}, ${anio}, ${nombre})
        ON CONFLICT (liga_id, anio) DO UPDATE SET nombre = EXCLUDED.nombre RETURNING id`,
  );
  return r.rows[0].id;
}

async function upsertEquipo(t: FDTeam, ligaId: number): Promise<number> {
  const siglas = (t.tla ?? t.name.slice(0, 3)).toUpperCase();
  const r = await db.execute<{ id: number }>(
    sql`INSERT INTO equipos (liga_id, nombre, nombre_normalizado, siglas, color, logo_url)
        VALUES (${ligaId}, ${t.name}, ${normalizar(t.name)}, ${siglas}, '#0f3b6e', ${t.crest ?? null})
        ON CONFLICT (nombre) DO UPDATE SET liga_id = EXCLUDED.liga_id, logo_url = COALESCE(EXCLUDED.logo_url, equipos.logo_url)
        RETURNING id`,
  );
  return r.rows[0].id;
}

async function upsertArbitro(nombre: string, pais: string | null): Promise<number> {
  const r = await db.execute<{ id: number }>(
    sql`INSERT INTO arbitros (nombre, pais) VALUES (${nombre}, ${pais})
        ON CONFLICT (nombre) DO UPDATE SET pais = EXCLUDED.pais RETURNING id`,
  );
  return r.rows[0].id;
}

// ---------- API-Football (eventos + alineaciones) ----------

type AFEvent = {
  time: { elapsed: number };
  type: string;
  detail: string;
  player: { id: number; name: string } | null;
  assist: { id: number; name: string } | null;
  team: { id: number; name: string };
};

async function ingestarEventosAF(fixtureId: number, partidoId: number, localId: number, visitId: number) {
  const key = afKey();
  if (!key) return 0;
  const data = await getJson<{ response: { events: AFEvent[] }[] }>(
    `${AF}/fixtures?id=${fixtureId}`,
    { "x-apisports-key": key },
  );
  const events = data.response[0]?.events ?? [];
  let n = 0;
  for (const e of events) {
    const equipoId = e.team.name === "home" ? localId : visitId;
    const jugadorId = e.player ? await upsertJugador(e.player.name, equipoId) : null;
    let tipo: (typeof s.tipoEvento.enumValues)[number] | null = null;
    let detalle: string | null = null;
    if (e.type === "Goal") {
      tipo = "gol";
      detalle = e.detail === "Penalty" ? "penalti" : e.detail === "Own Goal" ? "propia" : e.detail === "Header" ? "cabeza" : "normal";
    } else if (e.type === "Card") {
      tipo = e.detail === "Red Card" ? "roja" : e.detail === "Yellow Card" ? "amarilla" : null;
    }
    if (!tipo) continue;
    const asistenteId = e.assist ? await upsertJugador(e.assist.name, equipoId) : null;
    await db.insert(s.eventosPartido).values({
      partidoId, jugadorId, equipoId, tipo, minuto: e.time.elapsed, detalle, asistenteId,
    });
    n++;
  }
  return n;
}

async function upsertJugador(nombre: string, equipoId: number): Promise<number> {
  const r = await db.execute<{ id: number }>(
    sql`INSERT INTO jugadores (nombre, equipo_id) VALUES (${nombre}, ${equipoId})
        ON CONFLICT (nombre, equipo_id) DO UPDATE SET nombre = EXCLUDED.nombre RETURNING id`,
  );
  return r.rows[0].id;
}

// ---------- Orquestador ----------

export interface ResultadoIngesta {
  partidos: number;
  equipos: number;
  jugadores: number;
  eventos: number;
  mensaje: string;
}

export async function ejecutarIngesta(): Promise<ResultadoIngesta> {
  const competiciones = ["PL", "PD", "SA", "BL1"];
  const temporadas = [2024];
  let partidos = 0;
  for (const c of competiciones) {
    for (const t of temporadas) {
      try {
        const r = await ingestarFD(c, t);
        partidos += r.partidos;
      } catch (e) {
        console.error(`FD ${c} ${t}:`, (e as Error).message);
      }
    }
  }
  const counts = await db.execute<{ equipos: number; jugadores: number; eventos: number }>(sql`
    SELECT (SELECT count(*) FROM equipos)::int AS equipos,
           (SELECT count(*) FROM jugadores)::int AS jugadores,
           (SELECT count(*) FROM eventos_partido)::int AS eventos`);
  const c = counts.rows[0];
  return {
    partidos, equipos: c.equipos, jugadores: c.jugadores, eventos: c.eventos,
    mensaje: partidos > 0 ? "Ingesta completada." : "Sin tokens o sin partidos nuevos.",
  };
}
