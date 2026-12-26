"use client";

import { MapPin, UserRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { DetallePartido } from "@/lib/types";
import { Logo } from "./Logo";

interface Props {
  id: number | null;
  onClose: () => void;
}

const POS_COLOR: Record<string, string> = {
  POR: "bg-amber-500/20 text-warn",
  DEF: "bg-sky-500/15 text-brand-2",
  MED: "bg-emerald-500/15 text-win",
  DEL: "bg-rose-500/15 text-loss",
};

function Tarjeta({ color }: { color: string }) {
  return <span className={`inline-block h-2.5 w-[7px] rounded-[1px] ${color}`} />;
}

export function DetailDrawer({ id, onClose }: Props) {
  const [d, setD] = useState<DetallePartido | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargado, setCargado] = useState<number | null>(null);

  useEffect(() => {
    if (id === null) return;
    let vivo = true;
    api
      .detalle(id)
      .then((r) => {
        if (!vivo) return;
        setD(r);
        setError(null);
        setCargado(id);
      })
      .catch((e: Error) => {
        if (!vivo) return;
        setError(e.message);
        setCargado(id);
      });
    return () => {
      vivo = false;
    };
  }, [id]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  if (id === null) return null;
  const listo = cargado === id && d && d.id === id;

  const eventos = listo ? d.eventos.filter((e) => ["gol", "amarilla", "roja", "penalti_fallado"].includes(e.tipo)) : [];

  const renderEquipo = (lado: "local" | "visitante") => {
    if (!listo) return null;
    const eq = d[lado];
    const lista = d.alineaciones.filter((a) => a.equipoId === eq.id);
    const fila = (a: (typeof lista)[number]) => (
      <li key={a.jugadorId} className="flex items-center gap-1.5 py-[3px] text-[11px]">
        <span className="w-5 text-right text-muted tabular-nums">{a.dorsal}</span>
        <span className={`text-[8.5px] font-bold w-7 text-center rounded-[3px] ${POS_COLOR[a.posicion] ?? ""}`}>{a.posicion}</span>
        <span className="truncate flex-1 font-medium">{a.nombre}</span>
        {a.goles > 0 && <span className="text-[10px]">{"⚽".repeat(a.goles)}</span>}
        {a.asistencias > 0 && <span className="text-[9px] text-brand-2 font-bold">A{a.asistencias > 1 ? `×${a.asistencias}` : ""}</span>}
        {a.amarillas > 0 && <Tarjeta color="bg-amber-400" />}
        {a.rojas > 0 && <Tarjeta color="bg-red-600" />}
        {!a.titular && <span className="text-[9px] text-muted w-8 text-right">{a.minutos}′</span>}
      </li>
    );
    return (
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 mb-1">
          <Logo equipo={eq} size={16} />
          <span className="text-[11.5px] font-bold truncate">{eq.nombre}</span>
        </div>
        <div className="text-[10px] text-muted mb-1.5 flex items-center gap-1">
          <UserRound size={10} /> DT: {eq.entrenador ?? "—"}
        </div>
        <div className="text-[9px] font-extrabold tracking-[0.08em] text-muted border-b border-line pb-0.5">TITULARES ({lista.filter((a) => a.titular).length})</div>
        <ul>{lista.filter((a) => a.titular).map(fila)}</ul>
        <div className="text-[9px] font-extrabold tracking-[0.08em] text-muted border-b border-line pb-0.5 mt-2">SUPLENTES</div>
        <ul className="opacity-90">{lista.filter((a) => !a.titular).map(fila)}</ul>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Detalle del partido">
      <div className="absolute inset-0 bg-black/30 anim-in" onClick={onClose} />
      <aside className="absolute right-0 top-0 h-full w-[min(640px,100vw)] bg-panel border-l border-line shadow-2xl flex flex-col" style={{ animation: "aparecer 180ms ease-out both" }}>
        <div className="shrink-0 bg-brand text-white px-4 py-3 relative">
          <button onClick={onClose} aria-label="Cerrar" className="absolute right-3 top-3 text-white/70 hover:text-white cursor-pointer">
            <X size={16} />
          </button>
          {listo ? (
            <>
              <div className="text-[10px] text-white/70 tracking-wide">
                {d.liga} · {d.temporada} · {d.fase}
                {d.jornada != null ? ` · Jornada ${d.jornada}` : ""}
              </div>
              <div className="flex items-center justify-center gap-4 mt-2">
                <div className="flex-1 flex items-center justify-end gap-2 min-w-0">
                  <span className="text-[14px] font-bold truncate">{d.local.nombre}</span>
                  <Logo equipo={d.local} size={28} />
                </div>
                <div className="px-3 py-1 rounded bg-white/10 border border-white/20 text-[22px] font-bold tabular-nums">
                  {d.golesLocal} - {d.golesVisitante}
                </div>
                <div className="flex-1 flex items-center gap-2 min-w-0">
                  <Logo equipo={d.visitante} size={28} />
                  <span className="text-[14px] font-bold truncate">{d.visitante.nombre}</span>
                </div>
              </div>
              <div className="flex flex-wrap justify-center gap-x-4 gap-y-0.5 text-[10.5px] text-white/75 mt-2">
                <span>{d.fecha}</span>
                <span className="flex items-center gap-1">
                  <MapPin size={10} /> {d.estadio ?? "—"}
                </span>
                <span>
                  Árbitro: {d.arbitro ? `${d.arbitro.nombre}${d.arbitro.pais ? ` (${d.arbitro.pais})` : ""}` : "—"}
                </span>
              </div>
            </>
          ) : (
            <div className="h-20 grid place-items-center text-[12px] text-white/70">{error ?? "Cargando partido…"}</div>
          )}
        </div>

        {listo && (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-5">
            <section>
              <h3 className="text-[10.5px] font-extrabold tracking-[0.08em] mb-2">EVENTOS</h3>
              {eventos.length === 0 ? (
                <div className="text-[11px] text-muted">Sin eventos registrados (0 - 0 sin tarjetas).</div>
              ) : (
                <ul className="rounded border border-line divide-y divide-line">
                  {eventos.map((e, i) => {
                    const local = e.equipoId === d.local.id;
                    // El gol en propia se muestra del lado del equipo que lo marca en el marcador
                    const lado = e.detalle === "propia" ? !local : local;
                    const icono =
                      e.tipo === "gol" ? "⚽" : e.tipo === "amarilla" ? <Tarjeta color="bg-amber-400" /> : e.tipo === "roja" ? <Tarjeta color="bg-red-600" /> : <span className="text-loss font-bold">✕</span>;
                    const txt = (
                      <span className="text-[11.5px]">
                        <b>{e.jugador}</b>
                        {e.detalle === "penalti" && <span className="text-muted"> (penalti)</span>}
                        {e.detalle === "propia" && <span className="text-muted"> (en propia)</span>}
                        {e.detalle === "falta" && <span className="text-muted"> (falta)</span>}
                        {e.detalle === "cabeza" && <span className="text-muted"> (cabeza)</span>}
                        {e.tipo === "penalti_fallado" && <span className="text-muted"> (penalti fallado)</span>}
                        {e.asistente && <span className="text-muted"> · asist. {e.asistente}</span>}
                      </span>
                    );
                    return (
                      <li key={i} className={`grid grid-cols-[1fr_44px_1fr] items-center px-3 py-1 ${i % 2 ? "bg-alt" : ""}`}>
                        <div className="text-right">{lado ? txt : null}</div>
                        <div className="text-center text-[10.5px] font-bold text-brand-2 tabular-nums flex items-center justify-center gap-1">
                          {e.minuto}′ {icono}
                        </div>
                        <div>{!lado ? txt : null}</div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
            <section>
              <h3 className="text-[10.5px] font-extrabold tracking-[0.08em] mb-2">ALINEACIONES</h3>
              <div className="grid grid-cols-2 gap-5">
                {renderEquipo("local")}
                {renderEquipo("visitante")}
              </div>
              {!d.statsAvanzada && <div className="text-[10px] text-muted mt-3">Este partido no dispone de estadística avanzada en la fuente gratuita.</div>}
            </section>
          </div>
        )}
      </aside>
    </div>
  );
}
