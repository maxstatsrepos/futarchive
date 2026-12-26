import {
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// Esquema equivalente al de MySQL pedido (futbol_db), adaptado a PostgreSQL.

export const tipoEvento = pgEnum("tipo_evento", [
  "gol",
  "asistencia",
  "amarilla",
  "roja",
  "penalti_fallado",
  "penalti_provocado",
  "penalti_cometido",
]);

export const ligas = pgTable(
  "ligas",
  {
    id: serial("id").primaryKey(),
    nombre: text("nombre").notNull(),
    pais: text("pais").notNull(),
  },
  (t) => [uniqueIndex("ligas_nombre_idx").on(t.nombre)],
);

export const temporadas = pgTable(
  "temporadas",
  {
    id: serial("id").primaryKey(),
    ligaId: integer("liga_id")
      .notNull()
      .references(() => ligas.id),
    anio: integer("anio").notNull(),
    nombre: text("nombre").notNull(),
  },
  (t) => [
    index("temporadas_liga_idx").on(t.ligaId),
    uniqueIndex("temporadas_liga_anio_idx").on(t.ligaId, t.anio),
  ],
);

export const equipos = pgTable(
  "equipos",
  {
    id: serial("id").primaryKey(),
    ligaId: integer("liga_id")
      .notNull()
      .references(() => ligas.id),
    nombre: text("nombre").notNull(),
    nombreNormalizado: text("nombre_normalizado").notNull(),
    siglas: text("siglas").notNull(),
    color: text("color").notNull().default("#0f3b6e"),
    logoUrl: text("logo_url"),
  },
  (t) => [
    index("equipos_liga_idx").on(t.ligaId),
    index("equipos_norm_idx").on(t.nombreNormalizado),
    uniqueIndex("equipos_nombre_idx").on(t.nombre),
  ],
);

export const jugadores = pgTable(
  "jugadores",
  {
    id: serial("id").primaryKey(),
    nombre: text("nombre").notNull(),
    equipoId: integer("equipo_id").references(() => equipos.id),
    posicion: text("posicion"),
    nacionalidad: text("nacionalidad"),
    dorsal: integer("dorsal"),
    fechaNacimiento: date("fecha_nacimiento", { mode: "string" }),
  },
  (t) => [
    index("jugadores_equipo_idx").on(t.equipoId),
    index("jugadores_nombre_idx").on(t.nombre),
    uniqueIndex("jugadores_nombre_equipo_idx").on(t.nombre, t.equipoId),
  ],
);

export const entrenadores = pgTable(
  "entrenadores",
  {
    id: serial("id").primaryKey(),
    nombre: text("nombre").notNull(),
    equipoId: integer("equipo_id")
      .notNull()
      .references(() => equipos.id),
    desde: date("desde", { mode: "string" }).notNull(),
    hasta: date("hasta", { mode: "string" }),
  },
  (t) => [index("entrenadores_equipo_idx").on(t.equipoId)],
);

export const arbitros = pgTable(
  "arbitros",
  {
    id: serial("id").primaryKey(),
    nombre: text("nombre").notNull(),
    pais: text("pais"),
  },
  (t) => [uniqueIndex("arbitros_nombre_idx").on(t.nombre)],
);

export const partidos = pgTable(
  "partidos",
  {
    id: serial("id").primaryKey(),
    temporadaId: integer("temporada_id")
      .notNull()
      .references(() => temporadas.id),
    ligaId: integer("liga_id")
      .notNull()
      .references(() => ligas.id),
    fase: text("fase").notNull(),
    jornada: integer("jornada"),
    localId: integer("local_id")
      .notNull()
      .references(() => equipos.id),
    visitanteId: integer("visitante_id")
      .notNull()
      .references(() => equipos.id),
    fecha: date("fecha", { mode: "string" }).notNull(),
    golesLocal: integer("goles_local").notNull(),
    golesVisitante: integer("goles_visitante").notNull(),
    arbitroId: integer("arbitro_id").references(() => arbitros.id),
    estadio: text("estadio"),
    statsAvanzada: boolean("stats_avanzada").notNull().default(false),
  },
  (t) => [
    index("partidos_fecha_idx").on(t.fecha),
    index("partidos_liga_idx").on(t.ligaId),
    index("partidos_temporada_idx").on(t.temporadaId),
    index("partidos_local_idx").on(t.localId),
    index("partidos_visitante_idx").on(t.visitanteId),
  ],
);

export const eventosPartido = pgTable(
  "eventos_partido",
  {
    id: serial("id").primaryKey(),
    partidoId: integer("partido_id")
      .notNull()
      .references(() => partidos.id),
    jugadorId: integer("jugador_id").references(() => jugadores.id),
    equipoId: integer("equipo_id").references(() => equipos.id),
    tipo: tipoEvento("tipo").notNull(),
    minuto: integer("minuto"),
    // normal | penalti | falta | cabeza | propia (solo para goles)
    detalle: text("detalle"),
    asistenteId: integer("asistente_id").references(() => jugadores.id),
  },
  (t) => [
    index("eventos_partido_idx").on(t.partidoId),
    index("eventos_jugador_idx").on(t.jugadorId),
    index("eventos_equipo_idx").on(t.equipoId),
  ],
);

export const alineaciones = pgTable(
  "alineaciones",
  {
    id: serial("id").primaryKey(),
    partidoId: integer("partido_id")
      .notNull()
      .references(() => partidos.id),
    equipoId: integer("equipo_id")
      .notNull()
      .references(() => equipos.id),
    jugadorId: integer("jugador_id")
      .notNull()
      .references(() => jugadores.id),
    titular: boolean("titular").notNull(),
    minutos: integer("minutos").notNull().default(0),
    goles: integer("goles").notNull().default(0),
    asistencias: integer("asistencias").notNull().default(0),
    amarillas: integer("amarillas").notNull().default(0),
    rojas: integer("rojas").notNull().default(0),
    // Estadística avanzada: null cuando la fuente gratuita no la ofrece
    tiros: integer("tiros"),
    tirosPuerta: integer("tiros_puerta"),
    tirosPalo: integer("tiros_palo"),
  },
  (t) => [
    index("alineaciones_partido_idx").on(t.partidoId),
    index("alineaciones_jugador_idx").on(t.jugadorId),
    index("alineaciones_equipo_idx").on(t.equipoId),
  ],
);
