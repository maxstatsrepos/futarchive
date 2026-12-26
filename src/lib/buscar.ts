import { db } from "@/db";
import { sql, type SQL } from "drizzle-orm";
import {
  totalFiltros,
  type BuscarRespuesta,
  type EquipoMini,
  type FilaEquipo,
  type FilaJugador,
  type Filtros,
  type PartidoItem,
  type Resumen,
} from "@/lib/types";

const FROM = sql`FROM partidos p
  JOIN ligas l ON l.id = p.liga_id
  JOIN temporadas t ON t.id = p.temporada_id
  JOIN equipos el ON el.id = p.local_id
  JOIN equipos ev ON ev.id = p.visitante_id
  LEFT JOIN arbitros ar ON ar.id = p.arbitro_id`;

const has = (v: string | undefined | null) => !!v && v.trim().length > 0;
const like = (v: string) => `%${v.trim().replace(/[%_\\]/g, "\\$&")}%`;
const lista = (ids: number[]) => sql.join(ids.map((i) => sql`${i}`), sql`, `);

const OPERADORES = { igual: "=", mayor: ">=", menor: "<=" } as const;

/** Traduce los filtros del usuario a condiciones SQL parametrizadas. */
export function condiciones(f: Filtros): SQL[] {
  const c: SQL[] = [];

  if (has(f.q)) {
    const q = like(f.q);
    c.push(sql`(el.nombre ILIKE ${q} OR ev.nombre ILIKE ${q} OR l.nombre ILIKE ${q}
      OR p.estadio ILIKE ${q} OR ar.nombre ILIKE ${q}
      OR EXISTS (SELECT 1 FROM alineaciones a JOIN jugadores j ON j.id = a.jugador_id
                 WHERE a.partido_id = p.id AND a.minutos > 0 AND j.nombre ILIKE ${q}))`);
  }
  if (f.ligaId) c.push(sql`p.liga_id = ${f.ligaId}`);
  if (f.anio) c.push(sql`t.anio = ${f.anio}`);
  if (has(f.fase)) c.push(sql`p.fase = ${f.fase}`);

  if (f.ambosLados) {
    if (f.equipo1Id) c.push(sql`(p.local_id = ${f.equipo1Id} OR p.visitante_id = ${f.equipo1Id})`);
    if (f.equipo2Id) c.push(sql`(p.local_id = ${f.equipo2Id} OR p.visitante_id = ${f.equipo2Id})`);
  } else {
    if (f.equipo1Id) c.push(sql`p.local_id = ${f.equipo1Id}`);
    if (f.equipo2Id) c.push(sql`p.visitante_id = ${f.equipo2Id}`);
  }

  // GOLES: tipo de gol, goleador, asistente y nº de goles del goleador en el partido
  if (f.tipoGol || has(f.goleador) || has(f.asistente) || has(f.nGoles)) {
    const ev: SQL[] = [sql`e.partido_id = p.id`, sql`e.tipo = 'gol'`];
    if (f.tipoGol) ev.push(sql`e.detalle = ${f.tipoGol}`);
    else if (has(f.goleador) || has(f.nGoles)) ev.push(sql`e.detalle <> 'propia'`);
    if (has(f.goleador)) ev.push(sql`j.nombre ILIKE ${like(f.goleador)}`);
    if (has(f.asistente))
      ev.push(sql`e.asistente_id IN (SELECT id FROM jugadores WHERE nombre ILIKE ${like(f.asistente)})`);
    const where = sql.join(ev, sql` AND `);
    const n = parseInt(f.nGoles, 10);
    if (Number.isFinite(n)) {
      const op = sql.raw(OPERADORES[f.comparador] ?? "=");
      c.push(sql`EXISTS (SELECT 1 FROM eventos_partido e JOIN jugadores j ON j.id = e.jugador_id
        WHERE ${where} GROUP BY e.jugador_id HAVING count(*) ${op} ${n})`);
    } else {
      c.push(sql`EXISTS (SELECT 1 FROM eventos_partido e JOIN jugadores j ON j.id = e.jugador_id WHERE ${where})`);
    }
  }

  // OCASIONES
  for (const o of f.ocasiones) {
    if (o === "penalti")
      c.push(sql`EXISTS (SELECT 1 FROM eventos_partido e WHERE e.partido_id = p.id AND (e.detalle = 'penalti' OR e.tipo = 'penalti_fallado'))`);
    if (o === "roja")
      c.push(sql`EXISTS (SELECT 1 FROM eventos_partido e WHERE e.partido_id = p.id AND e.tipo = 'roja')`);
    if (o === "propia")
      c.push(sql`EXISTS (SELECT 1 FROM eventos_partido e WHERE e.partido_id = p.id AND e.detalle = 'propia')`);
    if (o === "goleada") c.push(sql`abs(p.goles_local - p.goles_visitante) >= 3`);
    if (o === "sin_goles") c.push(sql`(p.goles_local = 0 AND p.goles_visitante = 0)`);
  }

  // JUGADOR principal (+ equipo del jugador y rival)
  if (has(f.jugador) || f.jugadorEquipoId || f.rivalId) {
    const w: SQL[] = [sql`a.partido_id = p.id`, sql`a.minutos > 0`];
    if (has(f.jugador)) w.push(sql`j.nombre ILIKE ${like(f.jugador)}`);
    if (f.jugadorEquipoId) w.push(sql`a.equipo_id = ${f.jugadorEquipoId}`);
    if (f.rivalId)
      w.push(sql`(p.local_id = ${f.rivalId} OR p.visitante_id = ${f.rivalId}) AND a.equipo_id <> ${f.rivalId}`);
    c.push(sql`EXISTS (SELECT 1 FROM alineaciones a JOIN jugadores j ON j.id = a.jugador_id WHERE ${sql.join(w, sql` AND `)})`);
  }
  for (const nombre of [f.jugador2, f.jugador3]) {
    if (has(nombre))
      c.push(sql`EXISTS (SELECT 1 FROM alineaciones a JOIN jugadores j ON j.id = a.jugador_id
        WHERE a.partido_id = p.id AND a.minutos > 0 AND j.nombre ILIKE ${like(nombre)})`);
  }
  if (has(f.entrenador))
    c.push(sql`EXISTS (SELECT 1 FROM entrenadores en WHERE en.nombre ILIKE ${like(f.entrenador)}
      AND en.equipo_id IN (p.local_id, p.visitante_id) AND p.fecha >= en.desde AND (en.hasta IS NULL OR p.fecha <= en.hasta))`);

  if (has(f.arbitro)) c.push(sql`ar.nombre ILIKE ${like(f.arbitro)}`);

  if (f.ids) c.push(f.ids.length ? sql`p.id IN (${lista(f.ids)})` : sql`FALSE`);
  return c;
}

const whereSql = (c: SQL[]) => (c.length ? sql`WHERE ${sql.join(c, sql` AND `)}` : sql``);

type RowPartido = {
  id: number; fecha: string; liga: string; pais: string; temporada: string; fase: string;
  jornada: number | null; goles_local: number; goles_visitante: number;
  local_id: number; local_nombre: string; local_siglas: string; local_color: string; local_logo: string | null;
  visitante_id: number; visitante_nombre: string; visitante_siglas: string; visitante_color: string; visitante_logo: string | null;
};

const corto = (n: string) => {
  const i = n.indexOf(" ");
  return i < 0 ? n : `${n[0]}. ${n.slice(i + 1)}`;
};

export async function buscar(
  f: Filtros,
  limit: number,
  offset: number,
  incluirResumen: boolean,
): Promise<BuscarRespuesta> {
  const conds = condiciones(f);
  const where = whereSql(conds);
  const orden = f.orden === "antiguos" ? sql`ORDER BY p.fecha ASC, p.id ASC` : sql`ORDER BY p.fecha DESC, p.id DESC`;

  const [totalR, globalR, filas, resumen] = await Promise.all([
    db.execute<{ c: number }>(sql`SELECT count(*)::int AS c ${FROM} ${where}`),
    db.execute<{ c: number }>(sql`SELECT count(*)::int AS c FROM partidos`),
    limit > 0
      ? db.execute<RowPartido>(sql`
          SELECT p.id, to_char(p.fecha, 'DD/MM/YYYY') AS fecha, l.nombre AS liga, l.pais, t.nombre AS temporada,
                 p.fase, p.jornada, p.goles_local, p.goles_visitante,
                 el.id AS local_id, el.nombre AS local_nombre, el.siglas AS local_siglas, el.color AS local_color, el.logo_url AS local_logo,
                 ev.id AS visitante_id, ev.nombre AS visitante_nombre, ev.siglas AS visitante_siglas, ev.color AS visitante_color, ev.logo_url AS visitante_logo
          ${FROM} ${where} ${orden} LIMIT ${limit} OFFSET ${offset}`)
      : Promise.resolve({ rows: [] as RowPartido[] }),
    incluirResumen && totalFiltros(f) > 0 ? calcularResumen(f, conds) : Promise.resolve(null),
  ]);

  const ids = filas.rows.map((r) => r.id);
  const goles = ids.length
    ? await db.execute<{ partido_id: number; minuto: number; detalle: string; equipo_id: number; nombre: string }>(sql`
        SELECT e.partido_id, e.minuto, e.detalle, e.equipo_id, j.nombre
        FROM eventos_partido e JOIN jugadores j ON j.id = e.jugador_id
        WHERE e.tipo = 'gol' AND e.partido_id IN (${lista(ids)}) ORDER BY e.minuto, e.id`)
    : { rows: [] };

  const data: PartidoItem[] = filas.rows.map((r) => {
    const gl: string[] = [];
    const gv: string[] = [];
    for (const g of goles.rows.filter((x) => x.partido_id === r.id)) {
      const marca = g.detalle === "penalti" ? ", p." : g.detalle === "propia" ? ", p.p." : "";
      const txt = `${corto(g.nombre)} (${g.minuto}${marca})`;
      // Un gol en propia se anota en la lista del equipo beneficiado
      const esLocal = g.equipo_id === r.local_id;
      const lado = g.detalle === "propia" ? !esLocal : esLocal;
      (lado ? gl : gv).push(txt);
    }
    return {
      id: r.id, fecha: r.fecha, liga: r.liga, pais: r.pais, temporada: r.temporada, fase: r.fase,
      jornada: r.jornada, golesLocal: r.goles_local, golesVisitante: r.goles_visitante,
      local: { id: r.local_id, nombre: r.local_nombre, siglas: r.local_siglas, color: r.local_color, logo: r.local_logo },
      visitante: { id: r.visitante_id, nombre: r.visitante_nombre, siglas: r.visitante_siglas, color: r.visitante_color, logo: r.visitante_logo },
      golesDetalleLocal: gl,
      golesDetalleVisitante: gv,
    };
  });

  return {
    data,
    meta: { total: totalR.rows[0].c, totalGlobal: globalR.rows[0].c, limit, offset },
    resumen,
  };
}

type Sujeto = { tipo: "jugador"; ids: number[] } | { tipo: "equipo"; id: number } | { tipo: "global" };

async function resolverSujeto(f: Filtros): Promise<Sujeto> {
  if (has(f.jugador)) {
    const r = await db.execute<{ id: number }>(sql`
      SELECT id FROM jugadores WHERE nombre ILIKE ${like(f.jugador)}
      ${f.jugadorEquipoId ? sql`AND equipo_id = ${f.jugadorEquipoId}` : sql``} LIMIT 60`);
    return { tipo: "jugador", ids: r.rows.length ? r.rows.map((x) => x.id) : [0] };
  }
  if (f.equipo1Id) return { tipo: "equipo", id: f.equipo1Id };
  if (f.jugadorEquipoId) return { tipo: "equipo", id: f.jugadorEquipoId };
  return { tipo: "global" };
}

async function calcularResumen(f: Filtros, conds: SQL[]): Promise<Resumen> {
  const su = await resolverSujeto(f);
  const m = sql`m AS (SELECT p.id, p.local_id, p.visitante_id, p.goles_local AS gl, p.goles_visitante AS gv, p.stats_avanzada AS av
    ${FROM} ${whereSql(conds)})`;

  let pm: SQL;
  let subjA: SQL;
  let subjE: SQL;
  if (su.tipo === "jugador") {
    pm = sql`pm AS (SELECT DISTINCT a.partido_id AS pid, a.equipo_id AS eid FROM alineaciones a
      JOIN m ON m.id = a.partido_id WHERE a.minutos > 0 AND a.jugador_id IN (${lista(su.ids)}))`;
    subjA = sql`a.jugador_id IN (${lista(su.ids)})`;
    subjE = sql`e.jugador_id IN (${lista(su.ids)})`;
  } else if (su.tipo === "equipo") {
    pm = sql`pm AS (SELECT m.id AS pid, ${su.id}::int AS eid FROM m WHERE m.local_id = ${su.id} OR m.visitante_id = ${su.id})`;
    subjA = sql`a.equipo_id = ${su.id}`;
    subjE = sql`e.equipo_id = ${su.id}`;
  } else {
    pm = sql`pm AS (SELECT id AS pid, local_id AS eid FROM m UNION ALL SELECT id, visitante_id FROM m)`;
    subjA = sql`TRUE`;
    subjE = sql`TRUE`;
  }

  type Kpi = { partidos: number; victorias: number; empates: number; derrotas: number; gf: number; gc: number; av: number };
  const kpiQ =
    su.tipo === "global"
      ? sql`WITH ${m} SELECT count(*)::int AS partidos,
          count(*) FILTER (WHERE gl > gv)::int AS victorias, count(*) FILTER (WHERE gl = gv)::int AS empates,
          count(*) FILTER (WHERE gl < gv)::int AS derrotas,
          coalesce(sum(gl),0)::int AS gf, coalesce(sum(gv),0)::int AS gc,
          count(*) FILTER (WHERE av)::int AS av FROM m`
      : sql`WITH ${m}, ${pm} SELECT count(*)::int AS partidos,
          count(*) FILTER (WHERE (pm.eid = m.local_id AND m.gl > m.gv) OR (pm.eid = m.visitante_id AND m.gv > m.gl))::int AS victorias,
          count(*) FILTER (WHERE m.gl = m.gv)::int AS empates,
          count(*) FILTER (WHERE (pm.eid = m.local_id AND m.gl < m.gv) OR (pm.eid = m.visitante_id AND m.gv < m.gl))::int AS derrotas,
          coalesce(sum(CASE WHEN pm.eid = m.local_id THEN m.gl ELSE m.gv END),0)::int AS gf,
          coalesce(sum(CASE WHEN pm.eid = m.local_id THEN m.gv ELSE m.gl END),0)::int AS gc,
          count(*) FILTER (WHERE m.av)::int AS av
        FROM pm JOIN m ON m.id = pm.pid`;

  const evQ = sql`WITH ${m} SELECT
      count(*) FILTER (WHERE e.tipo = 'gol' AND e.detalle <> 'propia')::int AS goles,
      count(*) FILTER (WHERE e.tipo = 'gol' AND e.detalle = 'falta')::int AS falta,
      count(*) FILTER (WHERE e.tipo = 'gol' AND e.detalle = 'cabeza')::int AS cabeza,
      count(*) FILTER (WHERE e.tipo = 'gol' AND e.detalle = 'propia')::int AS propia,
      count(*) FILTER (WHERE e.tipo = 'gol' AND e.detalle = 'penalti')::int AS pen_ok,
      count(*) FILTER (WHERE e.tipo = 'penalti_fallado')::int AS pen_fail,
      count(*) FILTER (WHERE e.tipo = 'penalti_provocado')::int AS pen_prov,
      count(*) FILTER (WHERE e.tipo = 'penalti_cometido')::int AS pen_com
    FROM eventos_partido e JOIN m ON m.id = e.partido_id WHERE ${subjE}`;

  const alQ = sql`WITH ${m} SELECT coalesce(sum(a.asistencias),0)::int AS asist,
      coalesce(sum(a.amarillas),0)::int AS am, coalesce(sum(a.rojas),0)::int AS ro,
      sum(a.tiros)::int AS tiros, sum(a.tiros_puerta)::int AS puerta, sum(a.tiros_palo)::int AS palo
    FROM alineaciones a JOIN m ON m.id = a.partido_id WHERE ${subjA}`;

  const eqQ = sql`WITH ${m}, ${pm} SELECT e.id, e.nombre, e.siglas, e.color, e.logo_url AS logo,
      count(*)::int AS pj,
      count(*) FILTER (WHERE (pm.eid = m.local_id AND m.gl > m.gv) OR (pm.eid = m.visitante_id AND m.gv > m.gl))::int AS gan,
      coalesce(sum(CASE WHEN pm.eid = m.local_id THEN m.gl - m.gv ELSE m.gv - m.gl END),0)::int AS dg
    FROM pm JOIN m ON m.id = pm.pid JOIN equipos e ON e.id = pm.eid
    GROUP BY e.id ORDER BY pj DESC, gan DESC LIMIT 40`;

  const eqStatsQ = sql`WITH ${m} SELECT a.equipo_id AS id, coalesce(sum(a.goles),0)::int AS goles,
      coalesce(sum(a.asistencias),0)::int AS asist, coalesce(sum(a.amarillas),0)::int AS amar,
      coalesce(sum(a.rojas),0)::int AS rojas
    FROM alineaciones a JOIN m ON m.id = a.partido_id WHERE ${subjA} GROUP BY a.equipo_id`;

  const golQ =
    su.tipo === "jugador"
      ? null
      : sql`WITH ${m} SELECT j.id, j.nombre, e.nombre AS equipo, coalesce(sum(a.goles),0)::int AS goles,
          coalesce(sum(a.asistencias),0)::int AS asist
        FROM alineaciones a JOIN m ON m.id = a.partido_id JOIN jugadores j ON j.id = a.jugador_id
        JOIN equipos e ON e.id = a.equipo_id WHERE ${subjA}
        GROUP BY j.id, e.nombre HAVING sum(a.goles) + sum(a.asistencias) > 0
        ORDER BY goles DESC, asist DESC LIMIT 10`;

  const [kR, evR, alR, eqR, eqSR, golR] = await Promise.all([
    db.execute<Kpi>(kpiQ),
    db.execute<Record<string, number>>(evQ),
    db.execute<Record<string, number | null>>(alQ),
    db.execute<{ id: number; nombre: string; siglas: string; color: string; logo: string | null; pj: number; gan: number; dg: number }>(eqQ),
    db.execute<{ id: number; goles: number; asist: number; amar: number; rojas: number }>(eqStatsQ),
    golQ ? db.execute<FilaJugador & Record<string, unknown>>(golQ) : Promise.resolve({ rows: [] as FilaJugador[] }),
  ]);

  const k = kR.rows[0];
  const ev = evR.rows[0];
  const al = alR.rows[0];
  const stats = new Map(eqSR.rows.map((r) => [r.id, r]));
  const porEquipo: FilaEquipo[] = eqR.rows.map((r) => {
    const st = stats.get(r.id);
    return {
      id: r.id, nombre: r.nombre, siglas: r.siglas, color: r.color, logo: r.logo,
      pj: r.pj, gan: r.gan, dg: r.dg,
      goles: st?.goles ?? 0, asist: st?.asist ?? 0, amar: st?.amar ?? 0, rojas: st?.rojas ?? 0,
    };
  });

  const tiros = al.tiros as number | null;
  const puerta = al.puerta as number | null;
  const temporadaTxt = f.anio ? `${f.anio}/${String((f.anio + 1) % 100).padStart(2, "0")}` : "Todas las temporadas";

  // Información del sujeto del resumen (jugador, equipo o conjunto global)
  let sujeto: Resumen["sujeto"];
  if (su.tipo === "jugador" && su.ids.length === 1 && su.ids[0] > 0) {
    const r = await db.execute<{
      nombre: string; posicion: string; nacionalidad: string; dorsal: number; nac: string | null;
      eid: number; enombre: string; esiglas: string; ecolor: string; elogo: string | null;
    }>(sql`SELECT j.nombre, j.posicion, j.nacionalidad, j.dorsal, to_char(j.fecha_nacimiento,'DD/MM/YYYY') AS nac,
        e.id AS eid, e.nombre AS enombre, e.siglas AS esiglas, e.color AS ecolor, e.logo_url AS elogo
      FROM jugadores j JOIN equipos e ON e.id = j.equipo_id WHERE j.id = ${su.ids[0]}`);
    const j = r.rows[0];
    sujeto = {
      nombre: j.nombre,
      subtitulo: `${j.enombre} · ${temporadaTxt}`,
      equipo: { id: j.eid, nombre: j.enombre, siglas: j.esiglas, color: j.ecolor, logo: j.elogo },
      detalles: [
        { label: "Nacionalidad", valor: j.nacionalidad ?? "—" },
        { label: "Nacimiento", valor: j.nac ?? "—" },
        { label: "Posición", valor: j.posicion ?? "—" },
        { label: "Dorsal", valor: j.dorsal ? String(j.dorsal) : "—" },
        { label: "Equipo", valor: j.enombre },
      ],
    };
  } else if (su.tipo === "jugador") {
    sujeto = {
      nombre: f.jugador.trim(),
      subtitulo: `${su.ids[0] === 0 ? 0 : su.ids.length} jugadores coinciden · ${temporadaTxt}`,
      equipo: null,
      detalles: [],
    };
  } else if (su.tipo === "equipo") {
    const r = await db.execute<{
      id: number; nombre: string; siglas: string; color: string; logo: string | null; liga: string; pais: string; entrenador: string | null;
    }>(sql`SELECT e.id, e.nombre, e.siglas, e.color, e.logo_url AS logo, l.nombre AS liga, l.pais,
        (SELECT en.nombre FROM entrenadores en WHERE en.equipo_id = e.id AND en.hasta IS NULL LIMIT 1) AS entrenador
      FROM equipos e JOIN ligas l ON l.id = e.liga_id WHERE e.id = ${su.id}`);
    const e = r.rows[0];
    sujeto = {
      nombre: e.nombre,
      subtitulo: `${e.liga} · ${temporadaTxt}`,
      equipo: { id: e.id, nombre: e.nombre, siglas: e.siglas, color: e.color, logo: e.logo },
      detalles: [
        { label: "Liga", valor: e.liga },
        { label: "País", valor: e.pais },
        { label: "Estadio", valor: `Estadio ${e.nombre}` },
        { label: "Entrenador", valor: e.entrenador ?? "—" },
      ],
    };
  } else {
    sujeto = { nombre: "Todos los equipos", subtitulo: `Selección actual · ${temporadaTxt}`, equipo: null, detalles: [] };
  }

  return {
    perspectiva: su.tipo,
    sujeto,
    kpis: {
      partidos: k.partidos, victorias: k.victorias, empates: k.empates, derrotas: k.derrotas,
      golesFavor: k.gf, golesContra: k.gc,
    },
    individuales: {
      goles: ev.goles, golesFalta: ev.falta, golesCabeza: ev.cabeza, golesPropia: ev.propia,
      asistencias: al.asist as number,
      penaltisMarcados: ev.pen_ok, penaltisFallados: ev.pen_fail,
      penaltisProvocados: ev.pen_prov, penaltisCometidos: ev.pen_com,
      tirosPalo: al.palo as number | null,
      totalTiros: tiros,
      tirosPuerta: puerta,
      fuera: tiros === null || puerta === null ? null : tiros - puerta,
      amarillas: al.am as number, rojas: al.ro as number,
    },
    porEquipo,
    goleadores: golR.rows.map((r) => ({ id: r.id, nombre: r.nombre, equipo: r.equipo, goles: r.goles, asist: r.asist })),
    avanzada: { con: k.av, total: su.tipo === "global" ? k.partidos : k.partidos },
  };
}

export type { EquipoMini };
