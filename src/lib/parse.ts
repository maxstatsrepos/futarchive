import { FILTROS_VACIOS, type Filtros } from "@/lib/types";

const str = (v: unknown, max = 80) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.trunc(n) : null;
};

/** Valida y normaliza el cuerpo recibido; ignora campos desconocidos. */
export function parseFiltros(raw: unknown): Filtros {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const comp = b.comparador === "mayor" || b.comparador === "menor" ? b.comparador : "igual";
  const tipos = ["normal", "penalti", "falta", "cabeza", "propia"];
  return {
    ...FILTROS_VACIOS,
    q: str(b.q),
    ligaId: num(b.ligaId),
    anio: num(b.anio),
    fase: str(b.fase),
    ambosLados: b.ambosLados !== false,
    equipo1Id: num(b.equipo1Id),
    equipo2Id: num(b.equipo2Id),
    tipoGol: tipos.includes(str(b.tipoGol)) ? str(b.tipoGol) : "",
    goleador: str(b.goleador),
    asistente: str(b.asistente),
    comparador: comp,
    nGoles: str(b.nGoles, 3),
    ocasiones: Array.isArray(b.ocasiones)
      ? b.ocasiones.filter((o): o is string => typeof o === "string").slice(0, 6)
      : [],
    jugador: str(b.jugador),
    jugadorEquipoId: num(b.jugadorEquipoId),
    rivalId: num(b.rivalId),
    jugador2: str(b.jugador2),
    jugador3: str(b.jugador3),
    entrenador: str(b.entrenador),
    arbitro: str(b.arbitro),
    orden: b.orden === "antiguos" ? "antiguos" : "recientes",
    ids: Array.isArray(b.ids)
      ? b.ids.map(num).filter((n): n is number => n !== null).slice(0, 500)
      : null,
  };
}

export { num as parseNum };
