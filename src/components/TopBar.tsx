"use client";

import { Download, Moon, RefreshCw, Sun, Trophy } from "lucide-react";

interface Props {
  mostrando: number;
  total: number;
  oscuro: boolean;
  actualizando: boolean;
  onActualizar: () => void;
  onExportar: () => void;
  onTema: () => void;
}

const btn =
  "h-7 w-7 grid place-items-center rounded border border-white/15 bg-white/5 text-white/85 hover:bg-white/15 hover:text-white cursor-pointer disabled:opacity-50";

export function TopBar({ mostrando, total, oscuro, actualizando, onActualizar, onExportar, onTema }: Props) {
  return (
    <header className="h-12 shrink-0 bg-brand text-white flex items-center px-4 gap-4 border-b border-black/20">
      <div className="flex items-center gap-2.5">
        <div className="h-7 w-7 rounded-md bg-white/10 border border-white/20 grid place-items-center">
          <Trophy size={15} className="text-amber-300" />
        </div>
        <div className="leading-tight">
          <div className="text-[13px] font-extrabold tracking-[0.08em]">
            BUSCADOR DE <span className="text-sky-300">FÚTBOL</span>
          </div>
          <div className="text-[8.5px] tracking-[0.22em] text-white/60">BASE DE DATOS DE PARTIDOS</div>
        </div>
      </div>
      <div className="flex-1" />
      <div className="text-[11px] text-white/75 mr-1">
        Mostrando <b className="text-white text-[12px]">{mostrando.toLocaleString("es")}</b> de{" "}
        <b className="text-white text-[12px]">{total.toLocaleString("es")}</b>
      </div>
      <button className={`${btn} !w-auto px-2.5 gap-1.5 flex items-center text-[11px]`} onClick={onActualizar} disabled={actualizando} title="Actualizar datos (ingesta)">
        <RefreshCw size={13} className={actualizando ? "animate-spin" : ""} />
        Actualizar datos
      </button>
      <button className={btn} onClick={onExportar} title="Exportar resultados a CSV" aria-label="Exportar CSV">
        <Download size={14} />
      </button>
      <button className={btn} onClick={onTema} title="Cambiar tema" aria-label="Cambiar tema">
        {oscuro ? <Sun size={14} /> : <Moon size={14} />}
      </button>
    </header>
  );
}
