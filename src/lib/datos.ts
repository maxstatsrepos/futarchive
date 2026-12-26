import { leerLibro } from "@/lib/excel";
import type { Filtros } from "@/lib/types";

export interface Liga { id: number; nombre: string; pais: string; }
export interface Temporada { id: number; ligaId: number; anio: number; nombre: string; }
export interface Equipo { id: number; ligaId: number; nombre: string; siglas: string; color: string; logo: string | null; }
export interface Jugador { id: number; nombre: string; equipoId: number | null; posicion: string | null; nacionalidad: string | null; dorsal: number | null; fechaNacimiento: string | null; edad: number | null; }
export interface Arbitro { id: number; nombre: string; pais: string | null; }
export interface Partido {
  id: number; liga: string; pais: string; temporada: string; fase: string; jornada: number | null;
  fecha: string; localId: number; visitanteId: number; golesLocal: number; golesVisitante: number;
  arbitro: string | null; estadio: string | null; statsAvanzada: boolean; apiFixtureId: number | null;
}
export interface Evento { id: number; partidoId: number; tipo: string; minuto: number | null; detalle: string | null; jugadorId: number | null; equipoId: number | null; asistenteId: number | null; }
export interface Alineacion { id: number; partidoId: number; equipoId: number; jugadorId: number; titular: boolean; minutos: number; goles: number; asistencias: number; amarillas: number; rojas: number; tiros: number | null; tirosPuerta: number | null; tirosPalo: number | null; }
export interface EstadisticaPartido {
  partidoId: number; equipoId: number;
  posesion: number | null; tiros: number | null; tirosPuerta: number | null; tirosFuera: number | null; tirosBloqueados: number | null;
  corners: number | null; faltas: number | null; fueraJuego: number | null; amarillas: number | null; rojas: number | null;
  paradas: number | null; pases: number | null; pasesPrecision: number | null; pasosPct: number | null;
}

export interface BD {
  ligas: Liga[]; temporadas: Temporada[]; equipos: Equipo[]; jugadores: Jugador[];
  arbitros: Arbitro[]; partidos: Partido[]; eventos: Evento[]; alineaciones: Alineacion[];
  estadisticas: EstadisticaPartido[];
}

let cache: BD | null = null;
const n = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));
const s = (v: unknown) => (v === null || v === undefined ? null : String(v));

export async function cargarBD(forzar = false): Promise<BD> {
  if (cache && !forzar) return cache;
  const [ligas, temporadas, equipos, jugadores, arbitros, partidosRaw, eventos, alineaciones, estadisticasRaw] = await Promise.all([
    leerLibro("ligas"), leerLibro("temporadas"), leerLibro("equipos"), leerLibro("jugadores"),
    leerLibro("arbitros"), leerLibro("partidos"), leerLibro("eventos"), leerLibro("alineaciones"), leerLibro("estadisticas"),
  ]);
  const ligasM: Liga[] = ligas.map((r) => ({ id: Number(r["ID"]), nombre: String(r["Nombre"]), pais: String(r["País"]) }));
  const temporadasM: Temporada[] = temporadas.map((r) => ({ id: Number(r["ID"]), ligaId: Number(r["Liga ID"]), anio: Number(r["Año"]), nombre: String(r["Nombre"]) }));
  const equiposM: Equipo[] = equipos.map((r) => ({
    id: Number(r["ID"]), ligaId: Number(r["Liga ID"]), nombre: String(r["Nombre"]),
    siglas: String(r["Siglas"]), color: String(r["Color"] ?? "#0f3b6e"), logo: s(r["Logo"]),
  }));
  const jugadoresM: Jugador[] = jugadores.map((r) => ({
    id: Number(r["ID"]), nombre: String(r["Nombre"]), equipoId: n(r["Equipo ID"]),
    posicion: s(r["Posición"]), nacionalidad: s(r["Nacionalidad"]), dorsal: n(r["Dorsal"]),
    fechaNacimiento: s(r["Nacimiento"]), edad: n(r["Edad"]),
  }));
  const arbitrosM: Arbitro[] = arbitros.map((r) => ({ id: Number(r["ID"]), nombre: String(r["Nombre"]), pais: s(r["País"]) }));
  const eqByName = new Map(equiposM.map((e) => [e.nombre, e]));
  const partidosM: Partido[] = partidosRaw.map((r) => {
    const local = eqByName.get(String(r["Local"]));
    const vis = eqByName.get(String(r["Visitante"]));
    const liga = ligasM.find((l) => l.nombre === String(r["Liga"]));
    return {
      id: Number(r["ID"]), liga: String(r["Liga"]), pais: liga?.pais ?? "", temporada: String(r["Temporada"]),
      fase: String(r["Fase"]), jornada: n(r["Jornada"]), fecha: String(r["Fecha"]),
      localId: local?.id ?? 0, visitanteId: vis?.id ?? 0,
      golesLocal: Number(r["Goles L"] ?? 0), golesVisitante: Number(r["Goles V"] ?? 0),
      arbitro: s(r["Árbitro"]), estadio: s(r["Estadio"]),
      statsAvanzada: String(r["Stats Avanzada"]).toLowerCase() === "true" || r["Stats Avanzada"] === true,
      apiFixtureId: n(r["API Fixture ID"]),
    };
  });
  const jugById = new Map(jugadoresM.map((j) => [j.id, j]));
  const eqById = new Map(equiposM.map((e) => [e.id, e]));
  const eventosM: Evento[] = eventos.map((r) => ({
    id: Number(r["ID"]), partidoId: Number(r["Partido ID"]), tipo: String(r["Tipo"]), minuto: n(r["Minuto"]),
    detalle: s(r["Detalle"]),
    jugadorId: n(r["Jugador ID"]), equipoId: n(r["Equipo ID"]), asistenteId: n(r["Asistente ID"]),
  }));
  const alineacionesM: Alineacion[] = alineaciones.map((r) => ({
    id: Number(r["ID"]), partidoId: Number(r["Partido ID"]), equipoId: Number(r["Equipo ID"]), jugadorId: Number(r["Jugador ID"]),
    titular: r["Titular"] === true || String(r["Titular"]).toLowerCase() === "true",
    minutos: Number(r["Minutos"] ?? 0), goles: Number(r["Goles"] ?? 0), asistencias: Number(r["Asistencias"] ?? 0),
    amarillas: Number(r["Amarillas"] ?? 0), rojas: Number(r["Rojas"] ?? 0),
    tiros: n(r["Tiros"]), tirosPuerta: n(r["A puerta"]), tirosPalo: n(r["Al palo"]),
  }));
  const estadisticasM: EstadisticaPartido[] = estadisticasRaw.map((r) => ({
    partidoId: Number(r["Partido ID"]), equipoId: Number(r["Equipo ID"]),
    posesion: n(r["Posesión"]), tiros: n(r["Tiros"]), tirosPuerta: n(r["Tiros a puerta"]),
    tirosFuera: n(r["Tiros fuera"]), tirosBloqueados: n(r["Tiros bloqueados"]),
    corners: n(r["Córners"]), faltas: n(r["Faltas"]), fueraJuego: n(r["Fuera de juego"]),
    amarillas: n(r["Amarillas"]), rojas: n(r["Rojas"]), paradas: n(r["Paradas"]),
    pases: n(r["Pases"]), pasesPrecision: n(r["Pases precisos"]), pasosPct: n(r["% Pases"]),
  }));
  cache = { ligas: ligasM, temporadas: temporadasM, equipos: equiposM, jugadores: jugadoresM, arbitros: arbitrosM, partidos: partidosM, eventos: eventosM, alineaciones: alineacionesM, estadisticas: estadisticasM };
  return cache;
}

export function invalidarCache() { cache = null; }
