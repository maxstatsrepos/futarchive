"use client";

import { ArrowDownUp, SearchX, Star, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { PartidoItem } from "@/lib/types";
import { MatchCard } from "./MatchCard";

export interface Chip {
  tipo: string;
  label: string;
  onRemove: () => void;
}

interface Props {
  partidos: PartidoItem[];
  total: number;
  cargando: boolean;
  cargandoMas: boolean;
  error: string | null;
  chips: Chip[];
  favoritos: number[];
  soloFavoritos: boolean;
  orden: "recientes" | "antiguos";
  seleccionado: number | null;
  claveReset: string;
  onSelect: (id: number) => void;
  onFav: (id: number) => void;
  onSoloFav: () => void;
  onOrden: () => void;
  onMas: () => void;
}

export function MatchList(p: Props) {
  const ref = useRef<HTMLDivElement>(null);

  // Vuelve arriba cuando cambia la búsqueda
  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
  }, [p.claveReset]);

  const hayMas = p.partidos.length < p.total;

  return (
    <section className="h-full min-h-0 flex flex-col bg-panel border border-line rounded-md overflow-hidden">
      <div className="shrink-0 h-9 px-3 flex items-center gap-2 border-b border-line bg-panel">
        <h2 className="text-[11px] font-extrabold tracking-[0.06em] text-brand dark:text-sky-300">
          {p.total.toLocaleString("es")} PARTIDOS
        </h2>
        <div className="flex-1" />
        <button
          onClick={p.onSoloFav}
          className={`h-6 px-2 rounded border text-[10.5px] flex items-center gap-1 cursor-pointer ${
            p.soloFavoritos ? "bg-warn/15 border-warn text-warn" : "border-line text-muted hover:bg-hover"
          }`}
        >
          <Star size={11} fill={p.soloFavoritos ? "currentColor" : "none"} />
          {p.favoritos.length} Favoritos
        </button>
        <button onClick={p.onOrden} className="h-6 px-2 rounded border border-line text-[10.5px] text-muted flex items-center gap-1 hover:bg-hover cursor-pointer">
          <ArrowDownUp size={11} />
          {p.orden === "recientes" ? "Recientes" : "Antiguos"}
        </button>
      </div>

      {p.chips.length > 0 && (
        <div className="shrink-0 px-3 py-1.5 flex flex-wrap gap-1.5 border-b border-line bg-alt">
          {p.chips.map((c) => (
            <span key={c.tipo} className="inline-flex items-center gap-1 h-5 pl-1.5 pr-1 rounded-[3px] bg-soft border border-line text-[10.5px] anim-in">
              <span className="text-[8.5px] font-bold text-brand-2 tracking-wide">{c.tipo.toUpperCase()}</span>
              <span className="font-semibold">{c.label}</span>
              <button onClick={c.onRemove} className="text-muted hover:text-loss cursor-pointer" aria-label={`Quitar ${c.tipo}`}>
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div
        ref={ref}
        className="flex-1 min-h-0 overflow-y-auto"
        onScroll={(e) => {
          const el = e.currentTarget;
          if (hayMas && !p.cargandoMas && !p.cargando && el.scrollTop + el.clientHeight > el.scrollHeight - 300) p.onMas();
        }}
      >
        {p.error ? (
          <div className="p-6 text-center text-loss text-[12px]">{p.error}</div>
        ) : p.cargando && p.partidos.length === 0 ? (
          Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="px-3 py-2 border-b border-line/70 animate-pulse">
              <div className="h-2 w-1/2 bg-soft rounded mb-2" />
              <div className="h-4 w-full bg-soft rounded mb-1.5" />
              <div className="h-2 w-2/3 bg-soft rounded" />
            </div>
          ))
        ) : p.partidos.length === 0 ? (
          <div className="h-full grid place-items-center text-muted">
            <div className="text-center">
              <SearchX size={28} className="mx-auto mb-2 opacity-60" />
              <div className="text-[12px]">Ningún partido coincide con los filtros</div>
            </div>
          </div>
        ) : (
          <div className={p.cargando ? "opacity-60" : ""}>
            {p.partidos.map((m, i) => (
              <MatchCard
                key={m.id}
                p={m}
                indice={i}
                seleccionado={p.seleccionado === m.id}
                favorito={p.favoritos.includes(m.id)}
                onSelect={p.onSelect}
                onFav={p.onFav}
              />
            ))}
            {hayMas && <div className="py-3 text-center text-[10.5px] text-muted">{p.cargandoMas ? "Cargando más partidos…" : "Desplázate para cargar más"}</div>}
          </div>
        )}
      </div>
    </section>
  );
}
