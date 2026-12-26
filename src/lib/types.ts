// Tipos compartidos entre el frontend y las rutas API.

export interface Filtros {
  q: string;
  ligaId: number | null;
  anio: number | null;
  fase: string;
  ambosLados: boolean; // true = Local y Visitante
  equipo1Id: number | null;
  equipo2Id: number | null;
  tipoGol: string; // "" | normal | penalti | falta | cabeza | propia
  goleador: string;
  asistente: string;
  comparador: "igual" | "mayor" | "menor";
  nGoles: string;
  ocasiones: string[]; // penalti | roja | propia | goleada | sin_goles
  jugador: string;
  jugadorEquipoId: number | null;
  rivalId: number | null;
  jugador2: string;
  jugador3: string;
  entrenador: string;
  arbitro: string;
  orden: "recientes" | "antiguos";
  ids: number[] | null; // solo favoritos
}

export const FILTROS_VACIOS: Filtros = {
  q: "",
  ligaId: null,
  anio: null,
  fase: "",
  ambosLados: true,
  equipo1Id: null,
  equipo2Id: null,
  tipoGol: "",
  goleador: "",
  asistente: "",
  comparador: "igual",
  nGoles: "",
  ocasiones: [],
  jugador: "",
  jugadorEquipoId: null,
  rivalId: null,
  jugador2: "",
  jugador3: "",
  entrenador: "",
  arbitro: "",
  orden: "recientes",
  ids: null,
};

export type Seccion =
  | "libre"
  | "competicion"
  | "edicion"
  | "fase"
  | "equipos"
  | "goles"
  | "ocasiones"
  | "jugador"
  | "arbitro";

const t = (v: string) => v.trim().length > 0;

/** Nº de filtros activos por sección del acordeón. */
export function contarSeccion(f: Filtros, sec: Seccion): number {
  switch (sec) {
    case "libre":
      return t(f.q) ? 1 : 0;
    case "competicion":
      return f.ligaId ? 1 : 0;
    case "edicion":
      return f.anio ? 1 : 0;
    case "fase":
      return t(f.fase) ? 1 : 0;
    case "equipos":
      return (f.equipo1Id ? 1 : 0) + (f.equipo2Id ? 1 : 0);
    case "goles":
      return (
        (f.tipoGol ? 1 : 0) + (t(f.goleador) ? 1 : 0) + (t(f.asistente) ? 1 : 0) + (t(f.nGoles) ? 1 : 0)
      );
    case "ocasiones":
      return f.ocasiones.length;
    case "jugador":
      return (
        (t(f.jugador) ? 1 : 0) +
        (f.jugadorEquipoId ? 1 : 0) +
        (f.rivalId ? 1 : 0) +
        (t(f.jugador2) ? 1 : 0) +
        (t(f.jugador3) ? 1 : 0) +
        (t(f.entrenador) ? 1 : 0)
      );
    case "arbitro":
      return t(f.arbitro) ? 1 : 0;
  }
}

export const SECCIONES: Seccion[] = [
  "libre", "competicion", "edicion", "fase", "equipos", "goles", "ocasiones", "jugador", "arbitro",
];

export function totalFiltros(f: Filtros): number {
  return SECCIONES.reduce((a, s) => a + contarSeccion(f, s), 0);
}

export interface EquipoMini {
  id: number;
  nombre: string;
  siglas: string;
  color: string;
  logo: string | null;
}

export interface PartidoItem {
  id: number;
  fecha: string;
  liga: string;
  pais: string;
  temporada: string;
  fase: string;
  jornada: number | null;
  golesLocal: number;
  golesVisitante: number;
  local: EquipoMini;
  visitante: EquipoMini;
  golesDetalleLocal: string[];
  golesDetalleVisitante: string[];
}

export interface FilaEquipo {
  id: number;
  nombre: string;
  siglas: string;
  color: string;
  logo: string | null;
  pj: number;
  gan: number;
  dg: number;
  goles: number;
  asist: number;
  amar: number;
  rojas: number;
}

export interface FilaJugador {
  id: number;
  nombre: string;
  equipo: string;
  goles: number;
  asist: number;
}

export interface Resumen {
  perspectiva: "jugador" | "equipo" | "global";
  sujeto: {
    nombre: string;
    subtitulo: string;
    equipo: EquipoMini | null;
    detalles: { label: string; valor: string }[];
  };
  kpis: {
    partidos: number;
    victorias: number;
    empates: number;
    derrotas: number;
    golesFavor: number;
    golesContra: number;
  };
  individuales: {
    goles: number;
    golesFalta: number;
    golesCabeza: number;
    golesPropia: number;
    asistencias: number;
    penaltisMarcados: number;
    penaltisFallados: number;
    penaltisProvocados: number;
    penaltisCometidos: number;
    tirosPalo: number | null;
    totalTiros: number | null;
    tirosPuerta: number | null;
    fuera: number | null;
    amarillas: number;
    rojas: number;
  };
  porEquipo: FilaEquipo[];
  goleadores: FilaJugador[];
  avanzada: { con: number; total: number };
}

export interface BuscarRespuesta {
  data: PartidoItem[];
  meta: { total: number; totalGlobal: number; limit: number; offset: number };
  resumen?: Resumen | null;
}

export interface Opciones {
  ligas: { id: number; nombre: string; pais: string }[];
  temporadas: { anio: number; nombre: string }[];
  fases: string[];
  equipos: { id: number; nombre: string; ligaId: number; liga: string }[];
  arbitros: string[];
  entrenadores: string[];
}

export interface DetallePartido {
  id: number;
  fecha: string;
  liga: string;
  temporada: string;
  fase: string;
  jornada: number | null;
  estadio: string | null;
  arbitro: { nombre: string; pais: string | null } | null;
  golesLocal: number;
  golesVisitante: number;
  statsAvanzada: boolean;
  local: EquipoMini & { entrenador: string | null };
  visitante: EquipoMini & { entrenador: string | null };
  alineaciones: {
    equipoId: number;
    jugadorId: number;
    nombre: string;
    posicion: string;
    dorsal: number | null;
    titular: boolean;
    minutos: number;
    goles: number;
    asistencias: number;
    amarillas: number;
    rojas: number;
  }[];
  eventos: {
    tipo: string;
    minuto: number | null;
    detalle: string | null;
    equipoId: number | null;
    jugador: string | null;
    asistente: string | null;
  }[];
}
