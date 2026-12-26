"use client";

import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useEffect, useState } from "react";

export interface EstadoIngesta {
  abierto: boolean;
  fase: string;
  mensaje: string;
  actual?: number;
  total?: number;
  porcentaje: number;
  error: string | null;
  fin: boolean;
}

interface Props {
  estado: EstadoIngesta;
  onCerrar: () => void;
}

export function IngestaModal({ estado, onCerrar }: Props) {
  const [visible, setVisible] = useState(false);
  useEffect(() => { if (estado.abierto) setVisible(true); }, [estado.abierto]);
  if (!visible) return null;

  const pct = Math.max(0, Math.min(100, estado.porcentaje));
  const indeterminado = !estado.total && !estado.fin && !estado.error;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 anim-in" role="dialog" aria-modal="true">
      <div className="w-[min(520px,92vw)] bg-panel border border-line rounded-md shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-line flex items-center gap-2">
          {estado.error ? (
            <XCircle size={16} className="text-loss" />
          ) : estado.fin ? (
            <CheckCircle2 size={16} className="text-win" />
          ) : (
            <Loader2 size={16} className="text-brand-2 animate-spin" />
          )}
          <div className="text-[13px] font-bold flex-1">
            {estado.error ? "Ingesta fallida" : estado.fin ? "Ingesta completada" : "Actualizando datos…"}
          </div>
          {(estado.fin || estado.error) && (
            <button onClick={() => { setVisible(false); onCerrar(); }} className="text-muted hover:text-ink cursor-pointer">
              Cerrar
            </button>
          )}
        </div>

        <div className="p-4 space-y-3">
          <div className="text-[11.5px] text-muted">{estado.mensaje || "Preparando…"}</div>

          <div className="h-2 rounded bg-soft border border-line overflow-hidden relative">
            {indeterminado ? (
              <div className="absolute inset-y-0 w-1/3 bg-brand-2" style={{ animation: "indeterminado 1.1s linear infinite" }} />
            ) : (
              <div className="h-full bg-brand-2 transition-[width] duration-300" style={{ width: `${pct}%` }} />
            )}
          </div>

          <div className="flex items-center justify-between text-[10.5px] text-muted">
            <span>
              {estado.fase ? estado.fase.toUpperCase() : ""}
              {estado.total ? ` · ${estado.actual ?? 0}/${estado.total}` : ""}
            </span>
            <span className="tabular-nums">{indeterminado ? "…" : `${pct}%`}</span>
          </div>

          {estado.error && <div className="text-[11.5px] text-loss">{estado.error}</div>}
        </div>
      </div>
    </div>
  );
}
