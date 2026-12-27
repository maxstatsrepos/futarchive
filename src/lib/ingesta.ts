import { agregarFilas } from "@/lib/excel";

const FD = "https://api.football-data.org/v4";
const AF = "https://v3.football.api-sports.io";
const fdToken = () => process.env.FOOTBALL_DATA_TOKEN ?? "";
const afKey = () => process.env.API_FOOTBALL_KEY ?? "";
const normalizar = (n: string) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

async function getJson<T>(url: string, headers: Record<string, string>): Promise<T> {
  const r = await fetch(url, { headers });
  if (!r.ok) {
    const txt = await r.text().catch(() => "");
    throw new Error(`${url} → ${r.status} ${txt.slice(0, 120)}`);
  }
  return (await r.json()) as T;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type Progreso = {
  fase: string;
  mensaje: string;
  actual?: number;
  total?: number;
  porcentaje?: number;
};
export type OnProgreso = (p: Progreso) => void;

type FDTeam = { id: number; name: string; shortName?: string; tla?: string; crest?: string };
type FDMatch = {
  id: number; utcDate: string; status: string; matchday: number | null; stage: string;
  season: { startDate: string; endDate: string };
  competition: { id: number; name: string; area: { name: string } };
  homeTeam: FDTeam; awayTeam: FDTeam;
  score: { fullTime: { home: number | null; away: number | null } };
  referees?: { name: string; nationality?: string }[];
};

type AFFixture = {
  fixture: { id: number; date: string; venue: { name: string | null }; referee: string | null };
  league: { id: number; name: string; season: number; round: string };
  teams: { home: { id: number; name: string }; away: { id: number; name: string } };
  goals: { home: number | null; away: number | null };
};
type AFEvent = {
  time: { elapsed: number }; type: string; detail: string;
  player: { id: number; name: string } | null;
  assist: { id: number; name: string } | null;
  team: { id: number; name: string };
};
type AFLineup = {
  team: { id: number; name: string };
  formation: string;
  startXI: { player: { id: number; name: string; number: number; pos: string } }[];
  substitutes: { player: { id: number; name: string; number: number; pos: string } }[];
};
type AFStat = { type: string; value: string | number | null };
type AFStats = { team: { id: number; name: string }; statistics: AFStat[] };
type AFPlayer = { player: { id: number; name: string; firstname?: string; lastname?: string; age?: number; nationality?: string; position?: string }; };

export interface ResultadoIngesta {
  partidos: number; equipos: number; jugadores: number; eventos: number; alineaciones: number; estadisticas: number;
  mensaje: string;
}

export async function ejecutarIngesta(onProgreso?: OnProgreso): Promise<ResultadoIngesta> {
  const emit = (p: Progreso) => { try { onProgreso?.(p); } catch {} };
  const fd = fdToken();
  const af = afKey();
  if (!fd && !af) {
    emit({ fase: "error", mensaje: "Faltan tokens en .env", porcentaje: 0 });
    return { partidos: 0, equipos: 0, jugadores: 0, eventos: 0, alineaciones: 0, estadisticas: 0, mensaje: "Faltan FOOTBALL_DATA_TOKEN y API_FOOTBALL_KEY en .env" };
  }

  emit({ fase: "inicio", mensaje: "Iniciando ingesta…", porcentaje: 0 });

  const ligas = new Map<string, { ID: number; Nombre: string; País: string }>();
  const temporadas = new Map<string, { ID: number; "Liga ID": number; Año: number; Nombre: string }>();
  const equipos = new Map<string, { ID: number; "Liga ID": number; Nombre: string; Normalizado: string; Siglas: string; Color: string; Logo: string | null }>();
  const arbitros = new Map<string, { ID: number; Nombre: string; País: string | null }>();
  const jugadores = new Map<string, { ID: number; Nombre: string; "Equipo ID": number | null; Posición: string | null; Nacionalidad: string | null; Dorsal: number | null; Nacimiento: string | null; Edad: number | null }>();
  const partidos: Record<string, unknown>[] = [];
  const eventos: Record<string, unknown>[] = [];
  const alineaciones: Record<string, unknown>[] = [];
  const estadisticas: Record<string, unknown>[] = [];

  let idLiga = 0, idTemp = 0, idEq = 0, idArb = 0, idJug = 0, idPart = 0, idEv = 0, idAl = 0;

  const upsertLiga = (nombre: string, pais: string) => {
    if (!ligas.has(nombre)) ligas.set(nombre, { ID: ++idLiga, Nombre: nombre, País: pais });
    return ligas.get(nombre)!;
  };
  const upsertTemp = (ligaId: number, anio: number) => {
    const key = `${ligaId}-${anio}`;
    const nombre = `${anio}/${String((anio + 1) % 100).padStart(2, "0")}`;
    if (!temporadas.has(key)) temporadas.set(key, { ID: ++idTemp, "Liga ID": ligaId, Año: anio, Nombre: nombre });
    return temporadas.get(key)!;
  };
  const upsertEq = (nombre: string, ligaId: number, siglas: string, logo: string | null) => {
    if (!equipos.has(nombre)) equipos.set(nombre, { ID: ++idEq, "Liga ID": ligaId, Nombre: nombre, Normalizado: normalizar(nombre), Siglas: siglas, Color: "#0f3b6e", Logo: logo });
    return equipos.get(nombre)!;
  };
  const upsertArb = (nombre: string, pais: string | null) => {
    if (!arbitros.has(nombre)) arbitros.set(nombre, { ID: ++idArb, Nombre: nombre, País: pais });
    return arbitros.get(nombre)!;
  };
  const upsertJug = (nombre: string, equipoId: number | null, extra?: { posicion?: string | null; nacionalidad?: string | null; dorsal?: number | null; edad?: number | null }) => {
    const key = `${nombre}-${equipoId ?? 0}`;
    if (!jugadores.has(key)) {
      jugadores.set(key, {
        ID: ++idJug, Nombre: nombre, "Equipo ID": equipoId,
        Posición: extra?.posicion ?? null, Nacionalidad: extra?.nacionalidad ?? null,
        Dorsal: extra?.dorsal ?? null, Nacimiento: null, Edad: extra?.edad ?? null,
      });
    }
    return jugadores.get(key)!;
  };

  // ---------- 1. Football-Data.org ----------
  const competiciones = ["PL", "PD", "SA", "BL1"];
  const temporada = 2024;

  if (fd) {
    for (let i = 0; i < competiciones.length; i++) {
      const comp = competiciones[i];
      emit({ fase: "football-data", mensaje: `Descargando ${comp} ${temporada}…`, actual: i + 1, total: competiciones.length, porcentaje: Math.round(((i + 0.2) / competiciones.length) * 40) });
      try {
        const data = await getJson<{ matches?: FDMatch[]; error?: string }>(
          `${FD}/competitions/${comp}/matches?season=${temporada}`,
          { "X-Auth-Token": fd },
        );
        if (!data.matches) {
          console.warn(`FD ${comp}:`, data.error ?? "sin matches");
          emit({ fase: "football-data", mensaje: `FD ${comp}: sin datos`, actual: i + 1, total: competiciones.length });
          await sleep(6500);
          continue;
        }
        for (const m of data.matches) {
          if (m.status !== "FINISHED") continue;
          const gl = m.score?.fullTime?.home, gv = m.score?.fullTime?.away;
          if (gl === null || gl === undefined || gv === null || gv === undefined) continue;

          const liga = upsertLiga(m.competition.name, m.competition.area.name);
          const temp = upsertTemp(liga.ID, temporada);
          const loc = upsertEq(m.homeTeam.name, liga.ID, (m.homeTeam.tla ?? m.homeTeam.name.slice(0, 3)).toUpperCase(), m.homeTeam.crest ?? null);
          const vis = upsertEq(m.awayTeam.name, liga.ID, (m.awayTeam.tla ?? m.awayTeam.name.slice(0, 3)).toUpperCase(), m.awayTeam.crest ?? null);
          let arbNombre: string | null = null;
          const ref = m.referees?.[0];
          if (ref) { upsertArb(ref.name, ref.nationality ?? null); arbNombre = ref.name; }

          partidos.push({
            ID: ++idPart, Fecha: m.utcDate.slice(0, 10), Liga: liga.Nombre, Temporada: temp.Nombre,
            Fase: m.stage ?? "Regular", Jornada: m.matchday, Local: loc.Nombre, "Goles L": gl,
            "Goles V": gv, Visitante: vis.Nombre, "Árbitro": arbNombre, Estadio: null,
            "Stats Avanzada": false, "API Fixture ID": null,
          });
        }
        emit({ fase: "football-data", mensaje: `Football-Data ${comp}: ${partidos.length} partidos acumulados`, actual: i + 1, total: competiciones.length, porcentaje: Math.round(((i + 1) / competiciones.length) * 40) });
      } catch (e) {
        console.error(`FD ${comp}:`, (e as Error).message);
        emit({ fase: "football-data", mensaje: `Error en ${comp}: ${(e as Error).message}`, actual: i + 1, total: competiciones.length });
      }
      await sleep(6500);
    }
  }

  // ---------- 2. API-Football ----------
  if (af) {
    const afLeagues = [
      { id: 39, nombre: "Premier League" },
      { id: 140, nombre: "La Liga" },
      { id: 135, nombre: "Serie A" },
      { id: 78, nombre: "Bundesliga" },
    ];
    const fixtureIds: { fixtureId: number; ligaNombre: string; local: string; visitante: string; fecha: string; gl: number; gv: number; estadio: string | null; arbitro: string | null; ronda: string }[] = [];

    for (let i = 0; i < afLeagues.length; i++) {
      const L = afLeagues[i];
      emit({ fase: "api-football", mensaje: `Buscando fixtures de ${L.nombre}…`, actual: i + 1, total: afLeagues.length, porcentaje: 40 + Math.round(((i + 0.2) / afLeagues.length) * 10) });
      try {
        const r = await getJson<{ response?: AFFixture[] }>(
          `${AF}/fixtures?league=${L.id}&season=${temporada}&status=FT`,
          { "x-apisports-key": af },
        );
        for (const f of r.response ?? []) {
          const gl = f.goals.home, gv = f.goals.away;
          if (gl === null || gv === null) continue;
          fixtureIds.push({
            fixtureId: f.fixture.id, ligaNombre: L.nombre,
            local: f.teams.home.name, visitante: f.teams.away.name,
            fecha: f.fixture.date.slice(0, 10), gl, gv,
            estadio: f.fixture.venue?.name ?? null, arbitro: f.fixture.referee,
            ronda: f.league.round,
          });
        }
      } catch (e) { console.error(`AF fixtures ${L.nombre}:`, (e as Error).message); }
      await sleep(1200);
    }

    const maxFixtures = Math.min(fixtureIds.length, 30);
    for (let i = 0; i < maxFixtures; i++) {
      const fx = fixtureIds[i];
      emit({ fase: "api-football", mensaje: `Procesando ${fx.local} - ${fx.visitante}`, actual: i + 1, total: maxFixtures, porcentaje: 50 + Math.round(((i + 1) / Math.max(1, maxFixtures)) * 40) });
      const match = partidos.find((p) =>
        p["Local"] === fx.local && p["Visitante"] === fx.visitante && p["Fecha"] === fx.fecha);
      if (!match) continue;
      const partidoId = Number(match["ID"]);
      match["API Fixture ID"] = fx.fixtureId;
      match["Estadio"] = fx.estadio;
      if (fx.arbitro) {
        upsertArb(fx.arbitro, null);
        match["Árbitro"] = fx.arbitro;
      }
      const loc = equipos.get(String(match["Local"]))!;
      const vis = equipos.get(String(match["Visitante"]))!;

      try {
        const r = await getJson<{ response?: { events?: AFEvent[]; lineups?: AFLineup[]; statistics?: AFStats[] }[] }>(
          `${AF}/fixtures?id=${fx.fixtureId}`,
          { "x-apisports-key": af },
        );
        const data = r.response?.[0];
        if (!data) continue;

        for (const e of data.events ?? []) {
          let tipo: string | null = null;
          let detalle: string | null = null;
          if (e.type === "Goal") {
            tipo = "gol";
            detalle = e.detail === "Penalty" ? "penalti" : e.detail === "Own Goal" ? "propia" : e.detail === "Header" ? "cabeza" : e.detail === "Free-kick" ? "falta" : "normal";
          } else if (e.type === "Card") {
            tipo = e.detail === "Red Card" ? "roja" : e.detail === "Yellow Card" ? "amarilla" : null;
          }
          if (!tipo) continue;
          const equipoId = e.team.name === loc.Nombre ? loc.ID : vis.ID;
          const jug = e.player ? upsertJug(e.player.name, equipoId) : null;
          const asi = e.assist ? upsertJug(e.assist.name, equipoId) : null;
          eventos.push({
            ID: ++idEv, "Partido ID": partidoId, Tipo: tipo, Minuto: e.time.elapsed,
            Detalle: detalle, "Jugador ID": jug?.ID ?? null, "Equipo ID": equipoId, "Asistente ID": asi?.ID ?? null,
          });
        }

        for (const lu of data.lineups ?? []) {
          const equipoId = lu.team.name === loc.Nombre ? loc.ID : vis.ID;
          const add = (pl: AFLineup["startXI"][number]["player"], titular: boolean) => {
            const jug = upsertJug(pl.name, equipoId, { posicion: pl.pos, dorsal: pl.number });
            alineaciones.push({
              ID: ++idAl, "Partido ID": partidoId, "Equipo ID": equipoId, "Jugador ID": jug.ID,
              Titular: titular, Minutos: titular ? 90 : 0, Goles: 0, Asistencias: 0,
              Amarillas: 0, Rojas: 0, Tiros: null, "A puerta": null, "Al palo": null,
            });
          };
          for (const p of lu.startXI ?? []) add(p.player, true);
          for (const p of lu.substitutes ?? []) add(p.player, false);
        }

        const statMap = (stats: AFStat[]) => {
          const get = (t: string) => {
            const x = stats.find((s) => s.type === t);
            if (!x || x.value === null) return null;
            const str = String(x.value).replace("%", "").trim();
            const num = Number(str);
            return Number.isFinite(num) ? num : null;
          };
          return {
            posesion: get("Ball Possession"), tiros: get("Total Shots"), tirosPuerta: get("Shots on Goal"),
            tirosFuera: get("Shots off Goal"), tirosBloqueados: get("Blocked Shots"),
            corners: get("Corner Kicks"), faltas: get("Fouls"), fueraJuego: get("Offsides"),
            amarillas: get("Yellow Cards"), rojas: get("Red Cards"), paradas: get("Goalkeeper Saves"),
            pases: get("Total passes"), pasesPrecision: get("Passes accurate"), pasosPct: get("Passes %"),
          };
        };
        for (const st of data.statistics ?? []) {
          const equipoId = st.team.name === loc.Nombre ? loc.ID : vis.ID;
          estadisticas.push({ "Partido ID": partidoId, "Equipo ID": equipoId, ...statMap(st.statistics) });
        }
        match["Stats Avanzada"] = true;
      } catch (e) {
        console.error(`AF fixture ${fx.fixtureId}:`, (e as Error).message);
      }
      await sleep(1200);
    }

    const equiposMuestra = [...equipos.values()].slice(0, 8);
    for (let idx = 0; idx < equiposMuestra.length; idx++) {
      const eq = equiposMuestra[idx];
      emit({ fase: "api-football", mensaje: `Descargando plantillas (${eq.Nombre})…`, actual: idx + 1, total: equiposMuestra.length, porcentaje: 90 + Math.round(((idx + 1) / Math.max(1, equiposMuestra.length)) * 8) });
      try {
        const r = await getJson<{ response?: AFPlayer[] }>(`${AF}/players?team=${eq.ID}&season=${temporada}`, { "x-apisports-key": af });
        for (const p of r.response ?? []) {
          upsertJug(p.player.name, eq.ID, { edad: p.player.age ?? null, nacionalidad: p.player.nationality ?? null, posicion: p.player.position ?? null });
        }
      } catch (e) { console.error(`AF players ${eq.Nombre}:`, (e as Error).message); }
      await sleep(1200);
    }
  }

  // ---------- 3. Escribir Excel (append, sin borrar) ----------
  emit({ fase: "excel", mensaje: "Guardando en Excel…", porcentaje: 99 });

  const colLigas = [
    { header: "ID", key: "ID", width: 8 }, { header: "Nombre", key: "Nombre", width: 28 }, { header: "País", key: "País", width: 18 },
  ];
  const colTemporadas = [
    { header: "ID", key: "ID", width: 8 }, { header: "Liga ID", key: "Liga ID", width: 10 },
    { header: "Año", key: "Año", width: 10 }, { header: "Nombre", key: "Nombre", width: 14 },
  ];
  const colEquipos = [
    { header: "ID", key: "ID", width: 8 }, { header: "Liga ID", key: "Liga ID", width: 10 },
    { header: "Nombre", key: "Nombre", width: 28 }, { header: "Normalizado", key: "Normalizado", width: 28 },
    { header: "Siglas", key: "Siglas", width: 10 }, { header: "Color", key: "Color", width: 12 },
    { header: "Logo", key: "Logo", width: 40 },
  ];
  const colArbitros = [
    { header: "ID", key: "ID", width: 8 }, { header: "Nombre", key: "Nombre", width: 28 }, { header: "País", key: "País", width: 18 },
  ];
  const colJugadores = [
    { header: "ID", key: "ID", width: 8 }, { header: "Nombre", key: "Nombre", width: 28 },
    { header: "Equipo ID", key: "Equipo ID", width: 10 }, { header: "Posición", key: "Posición", width: 10 },
    { header: "Nacionalidad", key: "Nacionalidad", width: 16 }, { header: "Dorsal", key: "Dorsal", width: 8 },
    { header: "Nacimiento", key: "Nacimiento", width: 14 }, { header: "Edad", key: "Edad", width: 8 },
  ];
  const colPartidos = [
    { header: "ID", key: "ID", width: 8 }, { header: "Fecha", key: "Fecha", width: 12 },
    { header: "Liga", key: "Liga", width: 22 }, { header: "Temporada", key: "Temporada", width: 12 },
    { header: "Fase", key: "Fase", width: 18 }, { header: "Jornada", key: "Jornada", width: 9 },
    { header: "Local", key: "Local", width: 24 }, { header: "Goles L", key: "Goles L", width: 9 },
    { header: "Goles V", key: "Goles V", width: 9 }, { header: "Visitante", key: "Visitante", width: 24 },
    { header: "Árbitro", key: "Árbitro", width: 22 }, { header: "Estadio", key: "Estadio", width: 24 },
    { header: "Stats Avanzada", key: "Stats Avanzada", width: 14 }, { header: "API Fixture ID", key: "API Fixture ID", width: 14 },
  ];
  const colEventos = [
    { header: "ID", key: "ID", width: 8 }, { header: "Partido ID", key: "Partido ID", width: 10 },
    { header: "Tipo", key: "Tipo", width: 16 }, { header: "Minuto", key: "Minuto", width: 8 },
    { header: "Detalle", key: "Detalle", width: 12 }, { header: "Jugador ID", key: "Jugador ID", width: 10 },
    { header: "Equipo ID", key: "Equipo ID", width: 10 }, { header: "Asistente ID", key: "Asistente ID", width: 12 },
  ];
  const colAlineaciones = [
    { header: "ID", key: "ID", width: 8 }, { header: "Partido ID", key: "Partido ID", width: 10 },
    { header: "Equipo ID", key: "Equipo ID", width: 10 }, { header: "Jugador ID", key: "Jugador ID", width: 10 },
    { header: "Titular", key: "Titular", width: 8 }, { header: "Minutos", key: "Minutos", width: 8 },
    { header: "Goles", key: "Goles", width: 8 }, { header: "Asistencias", key: "Asistencias", width: 12 },
    { header: "Amarillas", key: "Amarillas", width: 10 }, { header: "Rojas", key: "Rojas", width: 8 },
    { header: "Tiros", key: "Tiros", width: 8 }, { header: "A puerta", key: "A puerta", width: 9 },
    { header: "Al palo", key: "Al palo", width: 9 },
  ];
  const colEstadisticas = [
    { header: "Partido ID", key: "Partido ID", width: 10 }, { header: "Equipo ID", key: "Equipo ID", width: 10 },
    { header: "Posesión", key: "posesion", width: 10 }, { header: "Tiros", key: "tiros", width: 8 },
    { header: "Tiros a puerta", key: "tirosPuerta", width: 13 }, { header: "Tiros fuera", key: "tirosFuera", width: 11 },
    { header: "Tiros bloqueados", key: "tirosBloqueados", width: 14 }, { header: "Córners", key: "corners", width: 9 },
    { header: "Faltas", key: "faltas", width: 8 }, { header: "Fuera de juego", key: "fueraJuego", width: 13 },
    { header: "Amarillas", key: "amarillas", width: 10 }, { header: "Rojas", key: "rojas", width: 8 },
    { header: "Paradas", key: "paradas", width: 8 }, { header: "Pases", key: "pases", width: 8 },
    { header: "Pases precisos", key: "pasesPrecision", width: 13 }, { header: "% Pases", key: "pasosPct", width: 9 },
  ];

  const nuevasLigas = await agregarFilas("ligas", colLigas, [...ligas.values()], ["Nombre"]);
  const nuevasTemp = await agregarFilas("temporadas", colTemporadas, [...temporadas.values()], ["Liga ID", "Año"]);
  const nuevosEq = await agregarFilas("equipos", colEquipos, [...equipos.values()], ["Nombre"]);
  const nuevosArb = await agregarFilas("arbitros", colArbitros, [...arbitros.values()], ["Nombre"]);
  const nuevosJug = await agregarFilas("jugadores", colJugadores, [...jugadores.values()], ["Nombre", "Equipo ID"]);
  const nuevosPart = await agregarFilas("partidos", colPartidos, partidos, ["Fecha", "Local", "Visitante"]);
  const nuevosEv = await agregarFilas("eventos", colEventos, eventos, ["Partido ID", "Minuto", "Tipo", "Jugador ID"]);
  const nuevasAl = await agregarFilas("alineaciones", colAlineaciones, alineaciones, ["Partido ID", "Equipo ID", "Jugador ID"]);
  const nuevasStats = await agregarFilas("estadisticas", colEstadisticas, estadisticas, ["Partido ID", "Equipo ID"]);

  emit({ fase: "fin", mensaje: "Ingesta completada", porcentaje: 100 });

  return {
    partidos: nuevosPart, equipos: nuevosEq, jugadores: nuevosJug,
    eventos: nuevosEv, alineaciones: nuevasAl, estadisticas: nuevasStats,
    mensaje: `Ingesta completada: +${nuevosPart} partidos, +${nuevosEq} equipos, +${nuevosJug} jugadores, +${nuevosEv} eventos, +${nuevasAl} alineaciones, +${nuevasStats} estadísticas.`,
  };
}
