"use client";

import { BarChart3, ChevronDown, FileText, RotateCcw } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { contarSeccion, SECCIONES, type Filtros, type Opciones, type Seccion } from "@/lib/types";

interface Props {
  filtros: Filtros;
  opciones: Opciones | null;
  vista: "ficha" | "resumen";
  onVista: (v: "ficha" | "resumen") => void;
  onCambio: (patch: Partial<Filtros>) => void;
  onLimpiar: () => void;
}

const TITULOS: Record<Seccion, string> = {
  libre: "BÚSQUEDA LIBRE",
  competicion: "COMPETICIÓN",
  edicion: "EDICIÓN / TEMPORADA",
  fase: "FASE / RONDA",
  equipos: "EQUIPOS",
  goles: "GOLES",
  ocasiones: "OCASIONES",
  jugador: "JUGADOR",
  arbitro: "ÁRBITRO",
};

const OCASIONES: { id: string; label: string }[] = [
  { id: "penalti", label: "Con penalti (marcado o fallado)" },
  { id: "roja", label: "Con tarjeta roja" },
  { id: "propia", label: "Con gol en propia puerta" },
  { id: "goleada", label: "Goleada (diferencia ≥ 3)" },
  { id: "sin_goles", label: "Empate sin goles" },
];

const campo =
  "w-full h-7 px-2 text-[11px] bg-soft border border-line rounded outline-none focus:border-brand-2 focus:bg-panel placeholder:text-muted/70";

function Etiqueta({ children }: { children: ReactNode }) {
  return <div className="text-[9.5px] text-muted font-semibold mb-0.5 mt-1.5 first:mt-0">{children}</div>;
}

function Texto({ valor, onChange, placeholder, lista }: { valor: string; onChange: (v: string) => void; placeholder: string; lista?: string[] }) {
  const id = useId();
  return (
    <>
      <input className={campo} value={valor} placeholder={placeholder} list={lista ? id : undefined} onChange={(e) => onChange(e.target.value)} />
      {lista && (
        <datalist id={id}>
          {lista.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      )}
    </>
  );
}

/** Campo de jugador con autocompletado desde la BD local */
function Jugador({ valor, onChange, placeholder }: { valor: string; onChange: (v: string) => void; placeholder: string }) {
  const [sug, setSug] = useState<string[]>([]);
  useEffect(() => {
    if (valor.trim().length < 2) return;
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/jugadores?q=${encodeURIComponent(valor.trim())}`);
        const j = (await r.json()) as { data: { nombre: string }[] };
        setSug(j.data.map((x) => x.nombre));
      } catch {
        setSug([]);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [valor]);
  return <Texto valor={valor} onChange={onChange} placeholder={placeholder} lista={valor.trim().length < 2 ? [] : sug} />;
}

function SelectEquipo({ valor, onChange, opciones, placeholder }: { valor: number | null; onChange: (v: number | null) => void; opciones: Opciones | null; placeholder: string }) {
  const grupos = opciones ? Array.from(new Set(opciones.equipos.map((e) => e.liga))) : [];
  return (
    <select className={campo} value={valor ?? ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      <option value="">{placeholder}</option>
      {grupos.map((g) => (
        <optgroup key={g} label={g}>
          {opciones!.equipos.filter((e) => e.liga === g).map((e) => (
            <option key={e.id} value={e.id}>
              {e.nombre}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

function Acordeon({ titulo, cuenta, abierto, onToggle, children }: { titulo: string; cuenta: number; abierto: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className={`border-b border-line ${abierto ? "shadow-[inset_2px_0_0_#1d5fa8]" : ""}`}>
      <button
        onClick={onToggle}
        aria-expanded={abierto}
        className="w-full h-8 px-3 flex items-center gap-2 text-[10.5px] font-extrabold tracking-[0.07em] text-ink/85 hover:bg-hover cursor-pointer"
      >
        <span className="flex-1 text-left">{titulo}</span>
        {cuenta > 0 && (
          <span className="h-4 min-w-4 px-1 rounded-full bg-brand-2 text-white text-[9px] grid place-items-center font-bold">{cuenta}</span>
        )}
        <ChevronDown size={13} className={`text-muted transition-transform duration-150 ${abierto ? "rotate-180" : ""}`} />
      </button>
      {abierto && <div className="px-3 pb-3 pt-0.5 anim-in">{children}</div>}
    </div>
  );
}

export function FilterPanel({ filtros: f, opciones, vista, onVista, onCambio, onLimpiar }: Props) {
  const [abiertos, setAbiertos] = useState<Set<Seccion>>(new Set(["equipos"]));
  const toggle = (s: Seccion) =>
    setAbiertos((prev) => {
      const n = new Set(prev);
      if (n.has(s)) n.delete(s);
      else n.add(s);
      return n;
    });
  const A = (s: Seccion, children: ReactNode) => (
    <Acordeon key={s} titulo={TITULOS[s]} cuenta={contarSeccion(f, s)} abierto={abiertos.has(s)} onToggle={() => toggle(s)}>
      {children}
    </Acordeon>
  );

  const contenido: Record<Seccion, ReactNode> = {
    libre: <Texto valor={f.q} onChange={(q) => onCambio({ q })} placeholder="Equipo, jugador, estadio, árbitro…" />,
    competicion: (
      <select className={campo} value={f.ligaId ?? ""} onChange={(e) => onCambio({ ligaId: e.target.value ? Number(e.target.value) : null })}>
        <option value="">Todas las competiciones</option>
        {opciones?.ligas.map((l) => (
          <option key={l.id} value={l.id}>
            {l.nombre} ({l.pais})
          </option>
        ))}
      </select>
    ),
    edicion: (
      <select className={campo} value={f.anio ?? ""} onChange={(e) => onCambio({ anio: e.target.value ? Number(e.target.value) : null })}>
        <option value="">Todas las temporadas</option>
        {opciones?.temporadas.map((t) => (
          <option key={t.anio} value={t.anio}>
            {t.nombre}
          </option>
        ))}
      </select>
    ),
    fase: (
      <select className={campo} value={f.fase} onChange={(e) => onCambio({ fase: e.target.value })}>
        <option value="">Todas las fases</option>
        {opciones?.fases.map((x) => (
          <option key={x} value={x}>
            {x}
          </option>
        ))}
      </select>
    ),
    equipos: (
      <>
        <label className="flex items-center gap-1.5 text-[10.5px] cursor-pointer">
          <input type="checkbox" className="accent-[#1d5fa8]" checked={f.ambosLados} onChange={(e) => onCambio({ ambosLados: e.target.checked })} />
          Local y Visitante
        </label>
        <Etiqueta>{f.ambosLados ? "Equipos" : "Local"}</Etiqueta>
        <SelectEquipo valor={f.equipo1Id} onChange={(v) => onCambio({ equipo1Id: v })} opciones={opciones} placeholder="Equipo 1…" />
        {!f.ambosLados && <Etiqueta>Visitante</Etiqueta>}
        <div className="mt-1.5">
          <SelectEquipo valor={f.equipo2Id} onChange={(v) => onCambio({ equipo2Id: v })} opciones={opciones} placeholder="Equipo 2…" />
        </div>
      </>
    ),
    goles: (
      <>
        <Etiqueta>Goleador</Etiqueta>
        <select className={campo} value={f.tipoGol} onChange={(e) => onCambio({ tipoGol: e.target.value })}>
          <option value="">Todo tipo de gol</option>
          <option value="normal">Gol de jugada</option>
          <option value="penalti">De penalti</option>
          <option value="falta">De falta</option>
          <option value="cabeza">De cabeza</option>
          <option value="propia">En propia puerta</option>
        </select>
        <div className="mt-1.5">
          <Jugador valor={f.goleador} onChange={(goleador) => onCambio({ goleador })} placeholder="Nombre goleador…" />
        </div>
        <div className="mt-1.5">
          <Jugador valor={f.asistente} onChange={(asistente) => onCambio({ asistente })} placeholder="Nombre asistente…" />
        </div>
        <div className="mt-1.5 flex gap-1.5">
          <select className={campo} value={f.comparador} onChange={(e) => onCambio({ comparador: e.target.value as Filtros["comparador"] })}>
            <option value="igual">Igual</option>
            <option value="mayor">Mayor o igual</option>
            <option value="menor">Menor o igual</option>
          </select>
          <input className={campo} inputMode="numeric" placeholder="Nº goles…" value={f.nGoles} onChange={(e) => onCambio({ nGoles: e.target.value.replace(/\D/g, "").slice(0, 2) })} />
        </div>
      </>
    ),
    ocasiones: (
      <div className="space-y-1.5">
        {OCASIONES.map((o) => (
          <label key={o.id} className="flex items-center gap-1.5 text-[11px] cursor-pointer">
            <input
              type="checkbox"
              className="accent-[#1d5fa8]"
              checked={f.ocasiones.includes(o.id)}
              onChange={(e) => onCambio({ ocasiones: e.target.checked ? [...f.ocasiones, o.id] : f.ocasiones.filter((x) => x !== o.id) })}
            />
            {o.label}
          </label>
        ))}
      </div>
    ),
    jugador: (
      <>
        <Etiqueta>Jugador principal</Etiqueta>
        <Jugador valor={f.jugador} onChange={(jugador) => onCambio({ jugador })} placeholder="Nombre del jugador…" />
        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <Etiqueta>Equipo</Etiqueta>
            <SelectEquipo valor={f.jugadorEquipoId} onChange={(v) => onCambio({ jugadorEquipoId: v })} opciones={opciones} placeholder="Equipo…" />
          </div>
          <div>
            <Etiqueta>Rival</Etiqueta>
            <SelectEquipo valor={f.rivalId} onChange={(v) => onCambio({ rivalId: v })} opciones={opciones} placeholder="Rival…" />
          </div>
        </div>
        <Etiqueta>Co-jugadores</Etiqueta>
        <Jugador valor={f.jugador2} onChange={(jugador2) => onCambio({ jugador2 })} placeholder="Jugador 2…" />
        <div className="mt-1.5">
          <Jugador valor={f.jugador3} onChange={(jugador3) => onCambio({ jugador3 })} placeholder="Jugador 3…" />
        </div>
        <Etiqueta>Entrenador</Etiqueta>
        <Texto valor={f.entrenador} onChange={(entrenador) => onCambio({ entrenador })} placeholder="Entrenador…" lista={opciones?.entrenadores} />
      </>
    ),
    arbitro: <Texto valor={f.arbitro} onChange={(arbitro) => onCambio({ arbitro })} placeholder="Nombre del árbitro…" lista={opciones?.arbitros} />,
  };

  return (
    <aside className="h-full min-h-0 flex flex-col bg-panel border border-line rounded-md overflow-hidden">
      <div className="shrink-0 p-2 border-b border-line space-y-1.5 bg-alt">
        <button
          onClick={onLimpiar}
          className="w-full h-7 rounded border border-line bg-panel text-[11px] text-muted hover:text-ink hover:bg-hover flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RotateCcw size={11} /> Limpiar todos los filtros
        </button>
        <div className="grid grid-cols-2 gap-1 p-0.5 rounded bg-soft border border-line">
          {(
            [
              ["ficha", "Ficha", FileText],
              ["resumen", "Resumen", BarChart3],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => onVista(id)}
              className={`h-6 rounded-[3px] text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                vista === id ? "bg-brand text-white" : "text-muted hover:text-ink"
              }`}
            >
              <Icon size={11} /> {label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto">{SECCIONES.map((s) => A(s, contenido[s]))}</div>
    </aside>
  );
}
