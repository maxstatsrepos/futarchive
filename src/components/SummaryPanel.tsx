"use client";

import { BarChart3, ChartColumn } from "lucide-react";
import type { Resumen } from "@/lib/types";
import { Logo } from "./Logo";

interface Props {
  hayFiltros: boolean;
  cargando: boolean;
  total: number;
  resumen: Resumen | null;
  vista: "ficha" | "resumen";
}

const v = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString("es"));

function Titulo({ children }: { children: React.ReactNode }) {
  return <h3 className="text-[10.5px] font-extrabold tracking-[0.08em] text-ink/80 mb-1.5">{children}</h3>;
}

function Kpi({ valor, label, color }: { valor: string; label: string; color?: string }) {
  return (
    <div className="rounded border border-line bg-panel py-2 px-1 text-center">
      <div className={`text-[26px] leading-none font-bold tracking-tight ${color ?? "text-ink"}`}>{valor}</div>
      <div className="text-[8.5px] tracking-[0.08em] text-muted mt-1.5 uppercase">{label}</div>
    </div>
  );
}

function Vacio() {
  return (
    <div className="h-full grid place-items-center text-center px-8">
      <div className="anim-in">
        <div className="mx-auto h-12 w-12 rounded-lg bg-soft border border-line grid place-items-center mb-3">
          <ChartColumn size={22} className="text-brand-2/70" />
        </div>
        <div className="text-[12px] text-muted">Aplica un filtro de búsqueda para ver un resumen estadístico</div>
      </div>
    </div>
  );
}

function Cargando({ total }: { total: number }) {
  return (
    <div className="h-full grid place-items-center">
      <div className="w-[420px] text-center anim-in">
        <div className="text-[44px] leading-none font-bold text-brand dark:text-sky-300">{total.toLocaleString("es")}</div>
        <div className="text-[9px] tracking-[0.3em] text-muted mt-1">PARTIDOS</div>
        <div className="text-[11px] text-muted mt-3">Calculando las estadísticas</div>
        <div className="mt-1.5 mx-auto w-40 h-[2px] bg-line overflow-hidden rounded">
          <div className="h-full w-1/3 bg-brand-2" style={{ animation: "indeterminado 1.1s ease-in-out infinite" }} />
        </div>
        <div className="mt-6 grid grid-cols-6 gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-10 rounded bg-soft border border-line animate-pulse" style={{ animationDelay: `${i * 80}ms` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function SummaryPanel({ hayFiltros, cargando, total, resumen: r, vista }: Props) {
  let cuerpo: React.ReactNode;
  if (!hayFiltros) cuerpo = <Vacio />;
  else if (cargando || !r) cuerpo = <Cargando total={total} />;
  else if (vista === "ficha") cuerpo = <Ficha r={r} />;
  else cuerpo = <Contenido r={r} />;

  return <section className="h-full min-h-0 overflow-y-auto bg-panel border border-line rounded-md">{cuerpo}</section>;
}

function Cabecera({ r }: { r: Resumen }) {
  return (
    <div className="px-5 pt-4 pb-3 border-b-2 border-brand text-center relative anim-in">
      <div className="text-[9.5px] tracking-[0.16em] text-muted flex items-center justify-center gap-1.5">
        <BarChart3 size={11} /> RESUMEN DE PARTIDOS
      </div>
      <div className="text-[21px] font-bold mt-1 leading-tight">{r.sujeto.nombre}</div>
      <div className="text-[11px] text-muted mt-0.5">{r.sujeto.subtitulo}</div>
      {r.sujeto.equipo && (
        <div className="absolute right-5 top-1/2 -translate-y-1/2">
          <Logo equipo={r.sujeto.equipo} size={30} />
        </div>
      )}
    </div>
  );
}

function Ficha({ r }: { r: Resumen }) {
  return (
    <div>
      <Cabecera r={r} />
      <div className="p-5 anim-in">
        <Titulo>FICHA</Titulo>
        {r.sujeto.detalles.length === 0 ? (
          <div className="text-[11.5px] text-muted">Selecciona un jugador o un equipo para ver su ficha.</div>
        ) : (
          <dl className="rounded border border-line divide-y divide-line">
            {r.sujeto.detalles.map((d, i) => (
              <div key={d.label} className={`flex px-3 py-2 text-[12px] ${i % 2 ? "bg-alt" : ""}`}>
                <dt className="w-32 text-muted">{d.label}</dt>
                <dd className="font-semibold">{d.valor}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="mt-5">
          <Titulo>RESUMEN RÁPIDO</Titulo>
          <div className="grid grid-cols-3 gap-2">
            <Kpi valor={v(r.kpis.partidos)} label="Partidos" />
            <Kpi valor={v(r.individuales.goles)} label="Goles" />
            <Kpi valor={v(r.individuales.asistencias)} label="Asistencias" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Contenido({ r }: { r: Resumen }) {
  const g = r.perspectiva === "global";
  const { kpis: k, individuales: i } = r;
  const pct = r.avanzada.total ? Math.round((r.avanzada.con / r.avanzada.total) * 100) : 0;
  const ind: { label: string; valor: number | null; color?: string }[] = [
    { label: "Goles", valor: i.goles },
    { label: "Goles de falta", valor: i.golesFalta },
    { label: "Goles de cabeza", valor: i.golesCabeza },
    { label: "Goles en propia", valor: i.golesPropia },
    { label: "Asistencias", valor: i.asistencias },
    { label: "Penaltis marcados", valor: i.penaltisMarcados },
    { label: "Penaltis fallados", valor: i.penaltisFallados },
    { label: "Penaltis provocados", valor: i.penaltisProvocados },
    { label: "Penaltis cometidos", valor: i.penaltisCometidos },
    { label: "Tiros al palo", valor: i.tirosPalo },
    { label: "Total tiros", valor: i.totalTiros },
    { label: "Tiros a puerta", valor: i.tirosPuerta },
    { label: "Fuera o bloqueados", valor: i.fuera },
    { label: "Amarillas", valor: i.amarillas, color: "text-warn" },
    { label: "Rojas", valor: i.rojas, color: "text-loss" },
  ];

  return (
    <div>
      <Cabecera r={r} />
      <div className="p-4 space-y-4">
        <div className="anim-in">
          <div className="flex items-center justify-between mb-1.5">
            <Titulo>RESUMEN GLOBAL</Titulo>
            <span className="text-[10px] text-muted px-2 h-5 grid place-items-center rounded border border-line bg-soft -mt-1.5">
              {r.perspectiva === "equipo" ? "Equipo seleccionado" : r.perspectiva === "jugador" ? "Equipos del jugador" : "Todos los equipos"}
            </span>
          </div>
          <div className="grid grid-cols-6 gap-2">
            <Kpi valor={v(k.partidos)} label="Partidos" />
            <Kpi valor={v(k.victorias)} label={g ? "V. local" : "Victorias"} color="text-win" />
            <Kpi valor={v(k.empates)} label="Empates" />
            <Kpi valor={v(k.derrotas)} label={g ? "V. visitante" : "Derrotas"} color="text-loss" />
            <Kpi valor={v(k.golesFavor)} label={g ? "Goles local" : "Goles a favor"} />
            <Kpi valor={v(k.golesContra)} label={g ? "Goles visit." : "Goles en contra"} />
          </div>
        </div>

        <div className="anim-in">
          <Titulo>ESTADÍSTICAS INDIVIDUALES{g ? " (TODOS LOS JUGADORES)" : ""}</Titulo>
          <div className="grid grid-cols-5 gap-2">
            {ind.map((x) => (
              <Kpi key={x.label} valor={v(x.valor)} label={x.label} color={x.valor ? x.color : x.valor === null ? "text-muted" : undefined} />
            ))}
          </div>
          <div className="text-[10px] text-muted mt-1.5">
            Partidos con estadística avanzada: {r.avanzada.con} de {r.avanzada.total} ({pct} %)
          </div>
        </div>

        <div className="rounded border border-line overflow-hidden anim-in">
          <div className="px-3 h-8 flex items-center bg-alt border-b border-line">
            <Titulo>ESTADÍSTICAS INDIVIDUALES POR EQUIPO</Titulo>
          </div>
          <table className="w-full text-[11.5px]">
            <thead>
              <tr className="text-[9.5px] tracking-[0.06em] text-muted border-b border-line">
                <th className="text-left font-semibold px-3 py-1.5">EQUIPO</th>
                {["PJ", "GAN.", "DG", "GOLES", "ASIST.", "AMAR.", "ROJAS"].map((h) => (
                  <th key={h} className="text-center font-semibold px-1 py-1.5 w-[52px]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.porEquipo.map((e, idx) => (
                <tr key={e.id} className={`${idx % 2 ? "bg-alt" : ""} hover:bg-hover`}>
                  <td className="px-3 py-1.5">
                    <span className="flex items-center gap-2">
                      <Logo equipo={e} size={16} />
                      <span className="font-medium truncate">{e.nombre}</span>
                    </span>
                  </td>
                  <td className="text-center">{e.pj}</td>
                  <td className="text-center font-bold">{e.gan}</td>
                  <td className={`text-center font-semibold ${e.dg > 0 ? "text-win" : e.dg < 0 ? "text-loss" : ""}`}>{e.dg > 0 ? `+${e.dg}` : e.dg}</td>
                  <td className="text-center">{e.goles}</td>
                  <td className="text-center">{e.asist}</td>
                  <td className={`text-center ${e.amar ? "text-warn font-semibold" : "text-muted"}`}>{e.amar}</td>
                  <td className={`text-center ${e.rojas ? "text-loss font-semibold" : "text-muted"}`}>{e.rojas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {r.goleadores.length > 0 && (
          <div className="rounded border border-line overflow-hidden anim-in">
            <div className="px-3 h-8 flex items-center bg-alt border-b border-line">
              <Titulo>MÁXIMOS GOLEADORES</Titulo>
            </div>
            <table className="w-full text-[11.5px]">
              <thead>
                <tr className="text-[9.5px] tracking-[0.06em] text-muted border-b border-line">
                  <th className="text-left font-semibold px-3 py-1.5">JUGADOR</th>
                  <th className="text-left font-semibold px-1">EQUIPO</th>
                  <th className="text-center font-semibold w-[52px]">GOLES</th>
                  <th className="text-center font-semibold w-[52px]">ASIST.</th>
                </tr>
              </thead>
              <tbody>
                {r.goleadores.map((j, idx) => (
                  <tr key={j.id} className={`${idx % 2 ? "bg-alt" : ""} hover:bg-hover`}>
                    <td className="px-3 py-1.5 font-medium">{j.nombre}</td>
                    <td className="text-muted px-1">{j.equipo}</td>
                    <td className="text-center font-bold">{j.goles}</td>
                    <td className="text-center">{j.asist}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="text-[10px] text-muted pb-1">
          Los valores «—» indican que la fuente gratuita no ofrece esa estadística para los partidos seleccionados.
        </div>
      </div>
    </div>
  );
}
