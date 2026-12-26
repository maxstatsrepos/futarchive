import { db } from "@/db";
import * as s from "@/db/schema";
import { sql } from "drizzle-orm";

/**
 * Datos de DEMOSTRACIÓN (ficticios y deterministas).
 * En el proyecto real (Python) esta carga la hace scripts/ingesta_*.py
 * a partir de API-Football / Football-Data.org.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Pos = "POR" | "DEF" | "MED" | "DEL";
type TipoEv = (typeof s.tipoEvento.enumValues)[number];

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20260101);
const ri = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
const chance = (p: number) => rand() < p;
const choice = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
function poisson(l: number) {
  const L = Math.exp(-l);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rand();
  } while (p > L);
  return k - 1;
}
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function pick<T>(arr: T[], w: (x: T) => number): T | null {
  const total = arr.reduce((acc, x) => acc + w(x), 0);
  if (total <= 0 || arr.length === 0) return null;
  let r = rand() * total;
  for (const x of arr) {
    r -= w(x);
    if (r <= 0) return x;
  }
  return arr[arr.length - 1];
}
const normalizar = (n: string) =>
  n
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

const LIGAS: { nombre: string; pais: string; equipos: [string, string, string][] }[] = [
  {
    nombre: "Premier League",
    pais: "Inglaterra",
    equipos: [
      ["Manchester City", "MCI", "#6cabdd"],
      ["Arsenal", "ARS", "#d62828"],
      ["Liverpool", "LIV", "#c8102e"],
      ["Chelsea", "CHE", "#1d4ed8"],
      ["Manchester United", "MUN", "#da291c"],
      ["Tottenham", "TOT", "#132257"],
      ["Newcastle United", "NEW", "#2b2b2b"],
      ["Aston Villa", "AVL", "#7b0f3a"],
      ["Brighton", "BHA", "#0057b8"],
      ["West Ham United", "WHU", "#7a263a"],
    ],
  },
  {
    nombre: "La Liga",
    pais: "España",
    equipos: [
      ["Real Madrid", "RMA", "#6b7280"],
      ["FC Barcelona", "BAR", "#a50044"],
      ["Atlético de Madrid", "ATM", "#cb3524"],
      ["Real Sociedad", "RSO", "#0067b1"],
      ["Athletic Club", "ATH", "#e30613"],
      ["Sevilla FC", "SEV", "#d4001f"],
      ["Villarreal CF", "VIL", "#e0b400"],
      ["Real Betis", "BET", "#0bb363"],
      ["Valencia CF", "VAL", "#f58a07"],
      ["Girona FC", "GIR", "#cf1f2e"],
    ],
  },
  {
    nombre: "Serie A",
    pais: "Italia",
    equipos: [
      ["Inter de Milán", "INT", "#0a4a99"],
      ["AC Milan", "MIL", "#c00000"],
      ["Juventus", "JUV", "#111111"],
      ["Napoli", "NAP", "#12a0d7"],
      ["Atalanta", "ATA", "#1c4ea0"],
      ["Roma", "ROM", "#8e1f2f"],
      ["Lazio", "LAZ", "#4aa3df"],
      ["Fiorentina", "FIO", "#5b2a86"],
      ["Bologna", "BOL", "#a31621"],
      ["Torino", "TOR", "#7b1e1e"],
    ],
  },
  {
    nombre: "Bundesliga",
    pais: "Alemania",
    equipos: [
      ["Bayern München", "BAY", "#dc052d"],
      ["Bayer Leverkusen", "LEV", "#e32219"],
      ["Borussia Dortmund", "BVB", "#d9a900"],
      ["RB Leipzig", "RBL", "#cf1b3b"],
      ["VfB Stuttgart", "VFB", "#c8102e"],
      ["Eintracht Frankfurt", "SGE", "#2b2b2b"],
      ["Wolfsburg", "WOB", "#65b32e"],
      ["Friburgo", "SCF", "#c40000"],
      ["Hoffenheim", "TSG", "#1961ac"],
      ["Werder Bremen", "SVW", "#1d9053"],
    ],
  },
];

const NOMBRES = [
  "Lucas", "Mateo", "Hugo", "Marco", "Luca", "Daniel", "Pablo", "Adrián", "Thomas", "Jan",
  "Leon", "Mikel", "Sergio", "Diego", "Nicolás", "Andrea", "Federico", "Joao", "Rafael", "Bruno",
  "Kevin", "Samuel", "Enzo", "Ivan", "Martín", "Oscar", "Álvaro", "Gonzalo", "Felix", "Tomás",
];
const APELLIDOS = [
  "Moreno", "Rossi", "Keller", "Silva", "Navarro", "Duarte", "Fischer", "Bianchi", "Costa", "Herrera",
  "Lindqvist", "Marchetti", "Ortega", "Santos", "Weber", "Romano", "Vidal", "Castro", "Brandt", "Lombardi",
  "Pereira", "Salas", "Neumann", "Greco", "Ibarra", "Montoya", "Schulz", "Ferrer", "Dumas", "Aguirre",
  "Lopes", "Vargas", "Becker", "Conte", "Roldán", "Medina", "Hartmann", "Ricci", "Paredes", "Delgado",
  "Mendes", "Soto", "Krause", "Fabbri", "Carrasco", "Oliveira", "Haas", "Esposito", "Quiroga", "Lacroix",
];
const OTRAS_NAC = ["Brasil", "Argentina", "Francia", "Portugal", "Países Bajos", "Uruguay", "Bélgica", "Croacia", "Colombia"];
const ARBITROS = [
  ["Michael Oliver", "Inglaterra"], ["Anthony Taylor", "Inglaterra"], ["Mateu Lahoz", "España"],
  ["Gil Manzano", "España"], ["Daniele Orsato", "Italia"], ["Maurizio Mariani", "Italia"],
  ["Felix Zwayer", "Alemania"], ["Daniel Siebert", "Alemania"], ["Clément Turpin", "Francia"],
  ["Szymon Marciniak", "Polonia"], ["Slavko Vinčić", "Eslovenia"], ["Danny Makkelie", "Países Bajos"],
];

const POS_PLAN: Pos[] = ["POR", "POR", "DEF", "DEF", "DEF", "DEF", "DEF", "DEF", "MED", "MED", "MED", "MED", "MED", "MED", "DEL", "DEL", "DEL", "DEL"];
const FORMACION: Record<Pos, number> = { POR: 1, DEF: 4, MED: 3, DEL: 3 };
const W_GOL: Record<Pos, number> = { POR: 0, DEF: 0.8, MED: 2.2, DEL: 5 };
const W_ASI: Record<Pos, number> = { POR: 0.05, DEF: 1.2, MED: 3, DEL: 2.5 };
const W_TIRO: Record<Pos, number> = { POR: 0, DEF: 0.6, MED: 2, DEL: 4 };
const W_TARJ: Record<Pos, number> = { POR: 0.3, DEF: 3, MED: 2.5, DEL: 1 };

interface Jug { id: number; nombre: string; pos: Pos; dorsal: number }
interface Eq { id: number; ligaId: number; fuerza: number; jugadores: Jug[]; nombre: string }
interface Part {
  j: Jug; titular: boolean; entra: number; sale: number; juega: boolean;
  goles: number; asis: number; am: number; ro: number; tiros: number; puerta: number; palo: number;
}

function chunked<T>(rows: T[], size: number, fn: (c: T[]) => Promise<unknown>) {
  const tareas: T[][] = [];
  for (let i = 0; i < rows.length; i += size) tareas.push(rows.slice(i, i + size));
  return tareas.reduce<Promise<unknown>>((p, c) => p.then(() => fn(c)), Promise.resolve());
}

function armarAlineacion(eq: Eq): Part[] {
  const porPos = (p: Pos) => eq.jugadores.filter((j) => j.pos === p);
  const titulares: Jug[] = [];
  (Object.keys(FORMACION) as Pos[]).forEach((p) => {
    const lista = porPos(p);
    const n = FORMACION[p];
    const elegidos = lista.slice(0, n);
    // Rotación: 10% de probabilidad de cambiar un titular por un suplente de su posición
    if (lista.length > n && chance(p === "POR" ? 0.05 : 0.12)) {
      elegidos[ri(0, n - 1)] = lista[n + ri(0, lista.length - n - 1)];
    }
    titulares.push(...elegidos);
  });
  const ids = new Set(titulares.map((t) => t.id));
  const resto = shuffle(eq.jugadores.filter((j) => !ids.has(j.id)));
  const portero = resto.find((j) => j.pos === "POR");
  const banquillo = [...(portero ? [portero] : []), ...resto.filter((j) => j !== portero)].slice(0, 5);
  const partes: Part[] = [
    ...titulares.map((j) => nuevoPart(j, true)),
    ...banquillo.map((j) => nuevoPart(j, false)),
  ];
  // Cambios: entre 0 y 3
  const k = poisson(2.2) > 3 ? 3 : Math.min(3, poisson(2.2));
  const candidatos = shuffle(partes.filter((p) => p.titular && p.j.pos !== "POR"));
  const suplentes = shuffle(partes.filter((p) => !p.titular && p.j.pos !== "POR"));
  for (let i = 0; i < Math.min(k, candidatos.length, suplentes.length); i++) {
    const min = ri(46, 82);
    candidatos[i].sale = min;
    suplentes[i].entra = min;
    suplentes[i].sale = 90;
    suplentes[i].juega = true;
  }
  return partes;
}

function nuevoPart(j: Jug, titular: boolean): Part {
  return {
    j, titular, entra: 0, sale: titular ? 90 : 0, juega: titular,
    goles: 0, asis: 0, am: 0, ro: 0, tiros: 0, puerta: 0, palo: 0,
  };
}

export async function seed(tx: Tx) {
  let idLiga = 0, idTemp = 0, idEq = 0, idJug = 0, idEnt = 0, idArb = 0, idPart = 0, idEv = 0, idAl = 0;
  const ligasR: (typeof s.ligas.$inferInsert)[] = [];
  const tempR: (typeof s.temporadas.$inferInsert)[] = [];
  const eqR: (typeof s.equipos.$inferInsert)[] = [];
  const jugR: (typeof s.jugadores.$inferInsert)[] = [];
  const entR: (typeof s.entrenadores.$inferInsert)[] = [];
  const arbR: (typeof s.arbitros.$inferInsert)[] = [];
  const partR: (typeof s.partidos.$inferInsert)[] = [];
  const evR: (typeof s.eventosPartido.$inferInsert)[] = [];
  const alR: (typeof s.alineaciones.$inferInsert)[] = [];

  const usados = new Set<string>();
  const nombreUnico = () => {
    for (;;) {
      const n = `${choice(NOMBRES)} ${choice(APELLIDOS)}`;
      if (!usados.has(n)) {
        usados.add(n);
        return n;
      }
    }
  };

  const arbitros = ARBITROS.map(([nombre, pais]) => {
    arbR.push({ id: ++idArb, nombre, pais });
    return idArb;
  });

  const ligasData = LIGAS.map((L) => {
    const ligaId = ++idLiga;
    ligasR.push({ id: ligaId, nombre: L.nombre, pais: L.pais });
    const equipos: Eq[] = L.equipos.map(([nombre, siglas, color], idx) => {
      const eid = ++idEq;
      eqR.push({
        id: eid, ligaId, nombre, nombreNormalizado: normalizar(nombre), siglas, color, logoUrl: null,
      });
      const jugadores: Jug[] = POS_PLAN.map((pos, i) => {
        const jid = ++idJug;
        const nombreJ = nombreUnico();
        jugR.push({
          id: jid, nombre: nombreJ, equipoId: eid, posicion: pos,
          nacionalidad: chance(0.55) ? L.pais : choice(OTRAS_NAC),
          dorsal: i + 1,
          fechaNacimiento: `${ri(1989, 2005)}-${String(ri(1, 12)).padStart(2, "0")}-${String(ri(1, 28)).padStart(2, "0")}`,
        });
        return { id: jid, nombre: nombreJ, pos, dorsal: i + 1 };
      });
      entR.push({ id: ++idEnt, nombre: nombreUnico(), equipoId: eid, desde: "2019-07-01", hasta: "2023-06-30" });
      entR.push({ id: ++idEnt, nombre: nombreUnico(), equipoId: eid, desde: "2023-07-01", hasta: null });
      return { id: eid, ligaId, fuerza: 1.4 - idx * 0.07, jugadores, nombre };
    });
    return { ligaId, equipos, pais: L.pais };
  });

  for (const L of ligasData) {
    for (const anio of [2022, 2023, 2024]) {
      const tid = ++idTemp;
      tempR.push({ id: tid, ligaId: L.ligaId, anio, nombre: `${anio}/${String(anio + 1).slice(2)}` });
      const orden = shuffle(L.equipos);
      const n = orden.length;
      const rondas: [Eq, Eq][][] = [];
      let rot = [...orden];
      for (let r = 0; r < n - 1; r++) {
        const par: [Eq, Eq][] = [];
        for (let i = 0; i < n / 2; i++) {
          const a = rot[i];
          const b = rot[n - 1 - i];
          par.push((r + i) % 2 === 0 ? [a, b] : [b, a]);
        }
        rondas.push(par);
        rot = [rot[0], rot[n - 1], ...rot.slice(1, n - 1)];
      }
      const calendario = [...rondas, ...rondas.map((r) => r.map(([a, b]) => [b, a] as [Eq, Eq]))];

      calendario.forEach((ronda, rIdx) => {
        const jornada = rIdx + 1;
        for (const [loc, vis] of ronda) {
          const pid = ++idPart;
          const f = new Date(Date.UTC(anio, 7, 13) + (rIdx * 10 + ri(0, 2)) * 86400000);
          const fecha = f.toISOString().slice(0, 10);
          const avanzada = chance(0.4);
          const lambdaL = 1.45 * Math.pow(loc.fuerza / vis.fuerza, 0.8);
          const lambdaV = 1.15 * Math.pow(vis.fuerza / loc.fuerza, 0.8);
          const gl = Math.min(7, poisson(lambdaL));
          const gv = Math.min(7, poisson(lambdaV));

          const aliL = armarAlineacion(loc);
          const aliV = armarAlineacion(vis);
          const ev: { t: TipoEv; j: Part | null; eq: Eq; min: number; det?: string; asis?: Jug | null }[] = [];

          const enCampo = (lst: Part[], m: number) => lst.filter((p) => p.juega && p.entra <= m && m <= p.sale);

          const simularGoles = (n: number, propio: Eq, rival: Eq, aP: Part[], aR: Part[]) => {
            for (let i = 0; i < n; i++) {
              const min = ri(1, 90);
              const roll = rand();
              if (roll < 0.025) {
                const dueno = pick(enCampo(aR, min), (p) => (p.j.pos === "DEF" ? 3 : p.j.pos === "POR" ? 0.4 : 1));
                if (dueno) {
                  ev.push({ t: "gol", j: dueno, eq: rival, min, det: "propia" });
                  continue;
                }
              }
              const det = roll < 0.11 ? "penalti" : roll < 0.15 ? "falta" : roll < 0.23 ? "cabeza" : "normal";
              const goleador = pick(enCampo(aP, min), (p) => W_GOL[p.j.pos]);
              if (!goleador) continue;
              goleador.goles++;
              let asistente: Jug | null = null;
              if (det === "penalti") {
                const prov = pick(enCampo(aP, min), (p) => W_GOL[p.j.pos]);
                const com = pick(enCampo(aR, min), (p) => W_TARJ[p.j.pos]);
                if (prov) ev.push({ t: "penalti_provocado", j: prov, eq: propio, min });
                if (com) ev.push({ t: "penalti_cometido", j: com, eq: rival, min });
              } else if (chance(det === "falta" ? 0.15 : 0.62)) {
                const a = pick(enCampo(aP, min).filter((p) => p !== goleador), (p) => W_ASI[p.j.pos]);
                if (a) {
                  a.asis++;
                  asistente = a.j;
                }
              }
              ev.push({ t: "gol", j: goleador, eq: propio, min, det, asis: asistente });
            }
          };
          simularGoles(gl, loc, vis, aliL, aliV);
          simularGoles(gv, vis, loc, aliV, aliL);

          // Penaltis fallados
          const fallos = (propio: Eq, rival: Eq, aP: Part[], aR: Part[]) => {
            if (!chance(0.05)) return;
            const min = ri(5, 88);
            const tirador = pick(enCampo(aP, min), (p) => W_GOL[p.j.pos]);
            const com = pick(enCampo(aR, min), (p) => W_TARJ[p.j.pos]);
            const prov = pick(enCampo(aP, min), (p) => W_GOL[p.j.pos]);
            if (tirador) ev.push({ t: "penalti_fallado", j: tirador, eq: propio, min });
            if (prov) ev.push({ t: "penalti_provocado", j: prov, eq: propio, min });
            if (com) ev.push({ t: "penalti_cometido", j: com, eq: rival, min });
          };
          fallos(loc, vis, aliL, aliV);
          fallos(vis, loc, aliV, aliL);

          // Tarjetas
          const tarjetas = (eq: Eq, lst: Part[]) => {
            const amarillas = Math.min(5, poisson(1.7));
            const rojas = chance(0.05) ? 1 : 0;
            const marcados = new Set<Part>();
            for (let i = 0; i < amarillas + rojas; i++) {
              const roja = i >= amarillas;
              const min = roja ? ri(20, 90) : ri(5, 90);
              const p = pick(enCampo(lst, min).filter((x) => !marcados.has(x)), (x) => W_TARJ[x.j.pos]);
              if (!p) continue;
              marcados.add(p);
              if (roja) p.ro++;
              else p.am++;
              ev.push({ t: roja ? "roja" : "amarilla", j: p, eq, min });
            }
          };
          tarjetas(loc, aliL);
          tarjetas(vis, aliV);

          // Estadística avanzada (solo si la "fuente" la ofrece)
          if (avanzada) {
            const tiros = (eq: Eq, lst: Part[]) => {
              const jug = lst.filter((p) => p.juega);
              const golesEq = lst.reduce((a, p) => a + p.goles, 0);
              const total = Math.max(golesEq, poisson(11 * eq.fuerza));
              for (let i = 0; i < total; i++) {
                const p = pick(jug, (x) => W_TIRO[x.j.pos] + x.goles * 3);
                if (p) p.tiros++;
              }
              for (const p of jug) {
                if (p.tiros < p.goles) p.tiros = p.goles;
                let extra = 0;
                for (let i = 0; i < p.tiros - p.goles; i++) if (chance(0.3)) extra++;
                p.puerta = Math.min(p.tiros, p.goles + extra);
                for (let i = 0; i < p.tiros - p.puerta; i++) if (chance(0.08)) p.palo++;
              }
            };
            tiros(loc, aliL);
            tiros(vis, aliV);
          }

          partR.push({
            id: pid, temporadaId: tid, ligaId: L.ligaId,
            fase: jornada <= n - 1 ? "Primera vuelta" : "Segunda vuelta",
            jornada, localId: loc.id, visitanteId: vis.id, fecha,
            golesLocal: gl, golesVisitante: gv,
            arbitroId: choice(arbitros), estadio: `Estadio ${loc.nombre}`, statsAvanzada: avanzada,
          });

          ev.sort((a, b) => a.min - b.min).forEach((e) => {
            evR.push({
              id: ++idEv, partidoId: pid, jugadorId: e.j?.j.id ?? null, equipoId: e.eq.id,
              tipo: e.t, minuto: e.min, detalle: e.det ?? null, asistenteId: e.asis?.id ?? null,
            });
          });

          for (const [eq, lst] of [[loc, aliL], [vis, aliV]] as [Eq, Part[]][]) {
            for (const p of lst) {
              alR.push({
                id: ++idAl, partidoId: pid, equipoId: eq.id, jugadorId: p.j.id, titular: p.titular,
                minutos: p.juega ? p.sale - p.entra : 0,
                goles: p.goles, asistencias: p.asis, amarillas: p.am, rojas: p.ro,
                tiros: avanzada && p.juega ? p.tiros : null,
                tirosPuerta: avanzada && p.juega ? p.puerta : null,
                tirosPalo: avanzada && p.juega ? p.palo : null,
              });
            }
          }
        }
      });
    }
  }

  await tx.insert(s.ligas).values(ligasR);
  await tx.insert(s.temporadas).values(tempR);
  await tx.insert(s.equipos).values(eqR);
  await tx.insert(s.arbitros).values(arbR);
  await chunked(jugR, 1000, (c) => tx.insert(s.jugadores).values(c));
  await tx.insert(s.entrenadores).values(entR);
  await chunked(partR, 1000, (c) => tx.insert(s.partidos).values(c));
  await chunked(alR, 1500, (c) => tx.insert(s.alineaciones).values(c));
  await chunked(evR, 3000, (c) => tx.insert(s.eventosPartido).values(c));

  for (const t of ["ligas", "temporadas", "equipos", "jugadores", "entrenadores", "arbitros", "partidos", "eventos_partido", "alineaciones"]) {
    await tx.execute(
      sql.raw(`SELECT setval(pg_get_serial_sequence('${t}','id'), (SELECT max(id) FROM ${t}))`),
    );
  }
}

let promesa: Promise<void> | null = null;

/** Carga los datos de demostración una sola vez si la BD está vacía. */
export function ensureSeed(): Promise<void> {
  if (!promesa) {
    promesa = (async () => {
      const r = await db.execute(sql`select count(*)::int as c from partidos`);
      if ((r.rows[0] as { c: number }).c > 0) return;
      await db.transaction(async (tx) => {
        await seed(tx);
      });
    })().catch((e) => {
      promesa = null;
      throw e;
    });
  }
  return promesa;
}
