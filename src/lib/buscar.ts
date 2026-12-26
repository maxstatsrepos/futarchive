import { cargarBD, type BD } from "@/lib/datos";
import {
  totalFiltros, type BuscarRespuesta, type FilaEquipo, type Filtros, type PartidoItem, type Resumen, type Opciones,
} from "@/lib/types";

const has = (v: string | undefined | null) => !!v && v.trim().length > 0;
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const match = (texto: string | null | undefined, q: string) => !!texto && norm(texto).includes(norm(q));
const corto = (n: string) => { const i = n.indexOf(" "); return i < 0 ? n : `${n[0]}. ${n.slice(i + 1)}`; };

function filtrar(bd: BD, f: Filtros): number[] {
  const eq = new Map(bd.equipos.map((e) => [e.id, e]));
  const jug = new Map(bd.jugadores.map((j) => [j.id, j]));
  const alByPartido = new Map<number, typeof bd.alineaciones>();
  for (const a of bd.alineaciones) {
    if (a.minutos <= 0) continue;
    const arr = alByPartido.get(a.partidoId) ?? []; arr.push(a); alByPartido.set(a.partidoId, arr);
  }
  const evByPartido = new Map<number, typeof bd.eventos>();
  for (const e of bd.eventos) {
    const arr = evByPartido.get(e.partidoId) ?? []; arr.push(e); evByPartido.set(e.partidoId, arr);
  }
  return bd.partidos.filter((p) => {
    const local = eq.get(p.localId), vis = eq.get(p.visitanteId);
    if (!local || !vis) return false;
    if (has(f.q)) {
      const q = f.q!;
      const enJug = (alByPartido.get(p.id) ?? []).some((a) => match(jug.get(a.jugadorId)?.nombre, q));
      if (![local.nombre, vis.nombre, p.liga, p.estadio, p.arbitro].some((x) => match(x, q)) && !enJug) return false;
    }
    if (f.ligaId) { const l = bd.ligas.find((x) => x.id === f.ligaId); if (!l || l.nombre !== p.liga) return false; }
    if (f.anio && !p.temporada.startsWith(String(f.anio))) return false;
    if (has(f.fase) && norm(p.fase) !== norm(f.fase!)) return false;
    if (f.ambosLados) {
      if (f.equipo1Id && p.localId !== f.equipo1Id && p.visitanteId !== f.equipo1Id) return false;
      if (f.equipo2Id && p.localId !== f.equipo2Id && p.visitanteId !== f.equipo2Id) return false;
    } else {
      if (f.equipo1Id && p.localId !== f.equipo1Id) return false;
      if (f.equipo2Id && p.visitanteId !== f.equipo2Id) return false;
    }
    if (f.tipoGol || has(f.goleador) || has(f.asistente) || has(f.nGoles)) {
      const evs = (evByPartido.get(p.id) ?? []).filter((e) => e.tipo === "gol");
      const ok = evs.some((e) => {
        if (f.tipoGol && e.detalle !== f.tipoGol) return false;
        if (!f.tipoGol && (has(f.goleador) || has(f.nGoles)) && e.detalle === "propia") return false;
        if (has(f.goleador) && !match(jug.get(e.jugadorId ?? 0)?.nombre, f.goleador)) return false;
        if (has(f.asistente) && !match(jug.get(e.asistenteId ?? 0)?.nombre, f.asistente)) return false;
        return true;
      });
      if (!ok) return false;
      const n = parseInt(f.nGoles, 10);
      if (Number.isFinite(n)) {
        const porJug = new Map<number, number>();
        for (const e of evs) {
          if (has(f.goleador) && !match(jug.get(e.jugadorId ?? 0)?.nombre, f.goleador)) continue;
          if (f.tipoGol && e.detalle !== f.tipoGol) continue;
          if (!f.tipoGol && has(f.nGoles) && e.detalle === "propia") continue;
          if (e.jugadorId) porJug.set(e.jugadorId, (porJug.get(e.jugadorId) ?? 0) + 1);
        }
        const cumple = [...porJug.values()].some((c) =>
          f.comparador === "mayor" ? c >= n : f.comparador === "menor" ? c <= n : c === n);
        if (!cumple) return false;
      }
    }
    for (const o of f.ocasiones) {
      const evs = evByPartido.get(p.id) ?? [];
      if (o === "penalti" && !evs.some((e) => e.detalle === "penalti" || e.tipo === "penalti_fallado")) return false;
      if (o === "roja" && !evs.some((e) => e.tipo === "roja")) return false;
      if (o === "propia" && !evs.some((e) => e.detalle === "propia")) return false;
      if (o === "goleada" && Math.abs(p.golesLocal - p.golesVisitante) < 3) return false;
      if (o === "sin_goles" && !(p.golesLocal === 0 && p.golesVisitante === 0)) return false;
    }
    if (has(f.jugador) || f.jugadorEquipoId || f.rivalId) {
      const al = alByPartido.get(p.id) ?? [];
      const ok = al.some((a) => {
        const j = jug.get(a.jugadorId); if (!j) return false;
        if (has(f.jugador) && !match(j.nombre, f.jugador)) return false;
        if (f.jugadorEquipoId && a.equipoId !== f.jugadorEquipoId) return false;
        if (f.rivalId && !(p.localId === f.rivalId || p.visitanteId === f.rivalId)) return false;
        if (f.rivalId && a.equipoId === f.rivalId) return false;
        return true;
      });
      if (!ok) return false;
    }
    for (const nombre of [f.jugador2, f.jugador3]) {
      if (!has(nombre)) continue;
      const al = alByPartido.get(p.id) ?? [];
      if (!al.some((a) => match(jug.get(a.jugadorId)?.nombre, nombre))) return false;
    }
    if (has(f.arbitro) && !match(p.arbitro, f.arbitro)) return false;
    if (f.ids && !f.ids.includes(p.id)) return false;
    return true;
  }).map((p) => p.id);
}

function item(bd: BD, p: BD["partidos"][number]): PartidoItem {
  const eq = new Map(bd.equipos.map((e) => [e.id, e]));
  const jug = new Map(bd.jugadores.map((j) => [j.id, j]));
  const local = eq.get(p.localId)!, vis = eq.get(p.visitanteId)!;
  const gl: string[] = [], gv: string[] = [];
  for (const g of bd.eventos.filter((e) => e.partidoId === p.id && e.tipo === "gol")) {
    const nombre = jug.get(g.jugadorId ?? 0)?.nombre ?? "?";
    const marca = g.detalle === "penalti" ? ", p." : g.detalle === "propia" ? ", p.p." : "";
    const txt = `${corto(nombre)} (${g.minuto ?? 0}${marca})`;
    const esLocal = g.equipoId === p.localId;
    const lado = g.detalle === "propia" ? !esLocal : esLocal;
    (lado ? gl : gv).push(txt);
  }
  const [d, m, y] = p.fecha.split("-");
  return {
    id: p.id, fecha: `${d}/${m}/${y}`, liga: p.liga, pais: p.pais, temporada: p.temporada, fase: p.fase,
    jornada: p.jornada, golesLocal: p.golesLocal, golesVisitante: p.golesVisitante,
    local: { id: local.id, nombre: local.nombre, siglas: local.siglas, color: local.color, logo: local.logo },
    visitante: { id: vis.id, nombre: vis.nombre, siglas: vis.siglas, color: vis.color, logo: vis.logo },
    golesDetalleLocal: gl, golesDetalleVisitante: gv,
  };
}

export async function buscar(f: Filtros, limit: number, offset: number, incluirResumen: boolean): Promise<BuscarRespuesta> {
  const bd = await cargarBD();
  const ids = filtrar(bd, f);
  const orden = f.orden === "antiguos" ? [...ids].sort((a, b) => a - b) : [...ids].sort((a, b) => b - a);
  const pag = limit > 0 ? orden.slice(offset, offset + limit) : [];
  const byId = new Map(bd.partidos.map((p) => [p.id, p]));
  const data = pag.map((id) => item(bd, byId.get(id)!));
  const resumen = incluirResumen && totalFiltros(f) > 0 ? calcularResumen(bd, ids, f) : null;
  return { data, meta: { total: ids.length, totalGlobal: bd.partidos.length, limit, offset }, resumen };
}

function calcularResumen(bd: BD, ids: number[], f: Filtros): Resumen {
  const eq = new Map(bd.equipos.map((e) => [e.id, e]));
  const jug = new Map(bd.jugadores.map((j) => [j.id, j]));
  const partidos = bd.partidos.filter((p) => ids.includes(p.id));
  const jugador = has(f.jugador) ? bd.jugadores.filter((j) => match(j.nombre, f.jugador)) : [];
  const perspectiva: Resumen["perspectiva"] = jugador.length ? "jugador" : f.equipo1Id || f.jugadorEquipoId ? "equipo" : "global";
  const k = { partidos: 0, victorias: 0, empates: 0, derrotas: 0, gf: 0, gc: 0 };
  const eqId = f.equipo1Id ?? f.jugadorEquipoId ?? null;
  for (const p of partidos) {
    if (perspectiva === "global") {
      k.partidos++; k.gf += p.golesLocal; k.gc += p.golesVisitante;
      if (p.golesLocal > p.golesVisitante) k.victorias++;
      else if (p.golesLocal === p.golesVisitante) k.empates++;
      else k.derrotas++;
    } else if (eqId) {
      const local = p.localId === eqId, vis = p.visitanteId === eqId;
      if (!local && !vis) continue;
      k.partidos++;
      const gf = local ? p.golesLocal : p.golesVisitante;
      const gc = local ? p.golesVisitante : p.golesLocal;
      k.gf += gf; k.gc += gc;
      if (gf > gc) k.victorias++; else if (gf === gc) k.empates++; else k.derrotas++;
    }
  }
  const al = bd.alineaciones.filter((a) => ids.includes(a.partidoId) && (!jugador.length || jugador.some((j) => j.id === a.jugadorId)));
  const evs = bd.eventos.filter((e) => ids.includes(e.partidoId));
  const stats = bd.estadisticas.filter((s) => ids.includes(s.partidoId) && (!eqId || s.equipoId === eqId));
  const individuales = {
    goles: al.reduce((a, x) => a + x.goles, 0),
    golesFalta: evs.filter((e) => e.tipo === "gol" && e.detalle === "falta").length,
    golesCabeza: evs.filter((e) => e.tipo === "gol" && e.detalle === "cabeza").length,
    golesPropia: evs.filter((e) => e.tipo === "gol" && e.detalle === "propia").length,
    asistencias: al.reduce((a, x) => a + x.asistencias, 0),
    penaltisMarcados: evs.filter((e) => e.tipo === "gol" && e.detalle === "penalti").length,
    penaltisFallados: evs.filter((e) => e.tipo === "penalti_fallado").length,
    penaltisProvocados: evs.filter((e) => e.tipo === "penalti_provocado").length,
    penaltisCometidos: evs.filter((e) => e.tipo === "penalti_cometido").length,
    tirosPalo: al.reduce((a, x) => a + (x.tirosPalo ?? 0), 0),
    totalTiros: stats.length ? stats.reduce((a, x) => a + (x.tiros ?? 0), 0) : al.reduce((a, x) => a + (x.tiros ?? 0), 0),
    tirosPuerta: stats.length ? stats.reduce((a, x) => a + (x.tirosPuerta ?? 0), 0) : al.reduce((a, x) => a + (x.tirosPuerta ?? 0), 0),
    fuera: null as number | null,
    amarillas: al.reduce((a, x) => a + x.amarillas, 0),
    rojas: al.reduce((a, x) => a + x.rojas, 0),
  };
  individuales.fuera = individuales.totalTiros - individuales.tirosPuerta;
  const porEquipoMap = new Map<number, FilaEquipo>();
  for (const a of al) {
    const e = eq.get(a.equipoId); if (!e) continue;
    const cur = porEquipoMap.get(e.id) ?? { id: e.id, nombre: e.nombre, siglas: e.siglas, color: e.color, logo: e.logo, pj: 0, gan: 0, dg: 0, goles: 0, asist: 0, amar: 0, rojas: 0 };
    cur.goles += a.goles; cur.asist += a.asistencias; cur.amar += a.amarillas; cur.rojas += a.rojas;
    porEquipoMap.set(e.id, cur);
  }
  for (const p of partidos) {
    for (const eid of [p.localId, p.visitanteId]) {
      const cur = porEquipoMap.get(eid); if (!cur) continue;
      cur.pj++;
      const gf = eid === p.localId ? p.golesLocal : p.golesVisitante;
      const gc = eid === p.localId ? p.golesVisitante : p.golesLocal;
      cur.dg += gf - gc; if (gf > gc) cur.gan++;
    }
  }
  const goleadoresMap = new Map<number, { id: number; nombre: string; equipo: string; goles: number; asist: number }>();
  for (const a of al) {
    const j = jug.get(a.jugadorId); const e = eq.get(a.equipoId); if (!j) continue;
    const cur = goleadoresMap.get(j.id) ?? { id: j.id, nombre: j.nombre, equipo: e?.nombre ?? "", goles: 0, asist: 0 };
    cur.goles += a.goles; cur.asist += a.asistencias;
    goleadoresMap.set(j.id, cur);
  }
  const goleadores = [...goleadoresMap.values()].filter((g) => g.goles + g.asist > 0).sort((a, b) => b.goles - a.goles || b.asist - a.asist).slice(0, 10);
  let sujeto: Resumen["sujeto"];
  if (perspectiva === "jugador" && jugador.length === 1) {
    const j = jugador[0]; const e = eq.get(j.equipoId ?? 0);
    sujeto = { nombre: j.nombre, subtitulo: `${e?.nombre ?? "—"} · ${f.anio ?? "Todas las temporadas"}`, equipo: e ? { id: e.id, nombre: e.nombre, siglas: e.siglas, color: e.color, logo: e.logo } : null, detalles: [
      { label: "Nacionalidad", valor: j.nacionalidad ?? "—" }, { label: "Nacimiento", valor: j.fechaNacimiento ?? "—" },
      { label: "Edad", valor: j.edad ? String(j.edad) : "—" }, { label: "Posición", valor: j.posicion ?? "—" },
      { label: "Dorsal", valor: j.dorsal ? String(j.dorsal) : "—" }, { label: "Equipo", valor: e?.nombre ?? "—" },
    ]};
  } else if (perspectiva === "equipo" && eqId) {
    const e = eq.get(eqId);
    sujeto = { nombre: e?.nombre ?? "Equipo", subtitulo: `${bd.ligas.find((l) => l.id === e?.ligaId)?.nombre ?? ""}`, equipo: e ? { id: e.id, nombre: e.nombre, siglas: e.siglas, color: e.color, logo: e.logo } : null, detalles: [] };
  } else {
    sujeto = { nombre: "Todos los equipos", subtitulo: "Selección actual", equipo: null, detalles: [] };
  }
  return {
    perspectiva, sujeto,
    kpis: { partidos: k.partidos, victorias: k.victorias, empates: k.empates, derrotas: k.derrotas, golesFavor: k.gf, golesContra: k.gc },
    individuales, porEquipo: [...porEquipoMap.values()].sort((a, b) => b.pj - a.pj || b.gan - a.gan).slice(0, 40),
    goleadores, avanzada: { con: stats.length, total: partidos.length },
  };
}

export async function opciones(): Promise<Opciones> {
  const bd = await cargarBD();
  return {
    ligas: bd.ligas.map((l) => ({ id: l.id, nombre: l.nombre, pais: l.pais })),
    temporadas: [...new Map(bd.temporadas.map((t) => [t.anio, { anio: t.anio, nombre: t.nombre }])).values()].sort((a, b) => b.anio - a.anio),
    fases: [...new Set(bd.partidos.map((p) => p.fase))].sort(),
    equipos: bd.equipos.map((e) => ({ id: e.id, nombre: e.nombre, ligaId: e.ligaId, liga: bd.ligas.find((l) => l.id === e.ligaId)?.nombre ?? "" })),
    arbitros: bd.arbitros.map((a) => a.nombre),
    entrenadores: [],
  };
}

export async function detalle(id: number) {
  const bd = await cargarBD();
  const p = bd.partidos.find((x) => x.id === id);
  if (!p) return null;
  const eq = new Map(bd.equipos.map((e) => [e.id, e]));
  const jug = new Map(bd.jugadores.map((j) => [j.id, j]));
  const local = eq.get(p.localId)!, vis = eq.get(p.visitanteId)!;
  const [d, m, y] = p.fecha.split("-");
  const stats = bd.estadisticas.filter((s) => s.partidoId === id);
  return {
    id: p.id, fecha: `${d}/${m}/${y}`, liga: p.liga, temporada: p.temporada, fase: p.fase, jornada: p.jornada,
    estadio: p.estadio, golesLocal: p.golesLocal, golesVisitante: p.golesVisitante, statsAvanzada: p.statsAvanzada,
    arbitro: p.arbitro ? { nombre: p.arbitro, pais: null } : null,
    local: { id: local.id, nombre: local.nombre, siglas: local.siglas, color: local.color, logo: local.logo, entrenador: null },
    visitante: { id: vis.id, nombre: vis.nombre, siglas: vis.siglas, color: vis.color, logo: vis.logo, entrenador: null },
    alineaciones: bd.alineaciones.filter((a) => a.partidoId === id).map((a) => ({
      equipoId: a.equipoId, jugadorId: a.jugadorId, nombre: jug.get(a.jugadorId)?.nombre ?? "?",
      posicion: jug.get(a.jugadorId)?.posicion ?? "", dorsal: jug.get(a.jugadorId)?.dorsal ?? null,
      titular: a.titular, minutos: a.minutos, goles: a.goles, asistencias: a.asistencias, amarillas: a.amarillas, rojas: a.rojas,
    })),
    eventos: bd.eventos.filter((e) => e.partidoId === id).map((e) => ({
      tipo: e.tipo, minuto: e.minuto, detalle: e.detalle, equipoId: e.equipoId,
      jugador: jug.get(e.jugadorId ?? 0)?.nombre ?? null, asistente: jug.get(e.asistenteId ?? 0)?.nombre ?? null,
    })),
    estadisticas: stats.map((s) => ({ equipoId: s.equipoId, ...s })),
  };
}
