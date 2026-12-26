"use client";

import { Star } from "lucide-react";
import { memo } from "react";
import type { PartidoItem } from "@/lib/types";
import { Logo } from "./Logo";

interface Props {
  p: PartidoItem;
  indice: number;
  seleccionado: boolean;
  favorito: boolean;
  onSelect: (id: number) => void;
  onFav: (id: number) => void;
}

function Goles({ lista, derecha }: { lista: string[]; derecha?: boolean }) {
  return (
    <div className={`flex-1 min-w-0 text-[10px] text-muted leading-[1.35] ${derecha ? "text-right" : ""}`}>
      {lista.length > 0 && (
        <span className="inline-flex items-center gap-1 max-w-full">
          {!derecha && <span className="h-1.5 w-1.5 rounded-full bg-brand-2 shrink-0" />}
          <span className="truncate">{lista.join(", ")}</span>
          {derecha && <span className="h-1.5 w-1.5 rounded-full bg-brand-2 shrink-0" />}
        </span>
      )}
    </div>
  );
}

function Caja({ n }: { n: number }) {
  return (
    <span className="min-w-[19px] h-[19px] px-1 grid place-items-center rounded-[3px] bg-brand text-white text-[12px] font-bold">
      {n}
    </span>
  );
}

function MatchCardBase({ p, indice, seleccionado, favorito, onSelect, onFav }: Props) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(p.id)}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect(p.id)}
      className={`group relative px-3 py-1.5 border-b border-line/70 cursor-pointer hover:bg-hover ${
        seleccionado ? "bg-hover shadow-[inset_3px_0_0_#1d5fa8]" : indice % 2 ? "bg-alt" : "bg-panel"
      }`}
    >
      <div className="flex items-center gap-1.5 text-[10px] text-muted mb-1 pr-5">
        <span className="tabular-nums">{p.fecha}</span>
        <span className="font-semibold text-ink/80 truncate">
          {p.liga} <span className="text-muted font-normal">· {p.temporada}</span>
        </span>
        <span className="px-1 rounded-[3px] bg-soft border border-line text-[9px] whitespace-nowrap">{p.fase}</span>
        {p.jornada != null && <span className="text-brand-2 font-semibold">J{p.jornada}</span>}
      </div>
      <button
        aria-label={favorito ? "Quitar de favoritos" : "Añadir a favoritos"}
        onClick={(e) => {
          e.stopPropagation();
          onFav(p.id);
        }}
        className={`absolute right-2 top-1.5 cursor-pointer ${favorito ? "text-warn" : "text-muted/40 group-hover:text-muted"}`}
      >
        <Star size={12} fill={favorito ? "currentColor" : "none"} />
      </button>
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0 flex items-center gap-1.5">
          <Logo equipo={p.local} size={18} />
          <span className="truncate text-[12px] font-semibold">{p.local.nombre}</span>
        </div>
        <div className="flex items-center gap-[3px] shrink-0">
          <Caja n={p.golesLocal} />
          <Caja n={p.golesVisitante} />
        </div>
        <div className="flex-1 min-w-0 flex items-center gap-1.5 justify-end">
          <span className="truncate text-[12px] font-semibold text-right">{p.visitante.nombre}</span>
          <Logo equipo={p.visitante} size={18} />
        </div>
      </div>
      <div className="flex gap-6 mt-0.5 min-h-[14px]">
        <Goles lista={p.golesDetalleLocal} />
        <Goles lista={p.golesDetalleVisitante} derecha />
      </div>
    </div>
  );
}

export const MatchCard = memo(MatchCardBase);
