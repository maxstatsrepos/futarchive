"use client";

import { DatabaseZap, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DetailDrawer } from "@/components/DetailDrawer";
import { FilterPanel } from "@/components/FilterPanel";
import { IngestaModal, type EstadoIngesta } from "@/components/IngestaModal";
import { MatchList, type Chip } from "@/components/MatchList";
import { StatusBar } from "@/components/StatusBar";
import { SummaryPanel } from "@/components/SummaryPanel";
import { TopBar } from "@/components/TopBar";
import { api, ingestaStream } from "@/lib/api";
import {
  FILTROS_VACIOS, totalFiltros, type Filtros, type Opciones, type PartidoItem, type Resumen,
} from "@/lib/types";

const PAGINA = 40;

export default function Home() {
  const [filtros, setFiltros] = useState<Filtros>(FILTROS_VACIOS);
  const [aplicados, setAplicados] = useState<Filtros>(FILTROS_VACIOS);
  const [opciones, setOpciones] = useState<Opciones | null>(null);
  const [errorInicial, setErrorInicial] = useState<string | null>(null);

  const [partidos, setPartidos] = useState<PartidoItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalGlobal, setTotalGlobal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [errorLista, setErrorLista] = useState<string | null>(null);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [cargandoResumen, setCargandoResumen] = useState(false);

  const [vista, setVista] = useState<"ficha" | "resumen">("resumen");
  const [seleccionado, setSeleccionado] = useState<number | null>(null);
  const [favoritos, setFavoritos] = useState<number[]>([]);
  const [soloFav, setSoloFav] = useState(false);
  const [oscuro, setOscuro] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [ingestando, setIngestando] = useState(false);
  const [ingestaEstado, setIngestaEstado] = useState<EstadoIngesta>({
    abierto: false, fase: "", mensaje: "", porcentaje: 0, error: null, fin: false,
  });
  const ticket = useRef(0);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      setFavoritos(JSON.parse(localStorage.getItem("favoritos") ?? "[]"));
      const t = localStorage.getItem("tema") === "oscuro";
      setOscuro(t);
      document.documentElement.classList.toggle("dark", t);
    } catch { /* sin almacenamiento */ }
  }, []);

  const cargarOpciones = useCallback(() => {
    setErrorInicial(null);
    api.opciones().then(setOpciones).catch((e: Error) => setErrorInicial(e.message));
  }, []);
  useEffect(cargarOpciones, [cargarOpciones]);

  useEffect(() => {
    const t = setTimeout(() => setAplicados(filtros), 300);
    return () => clearTimeout(t);
  }, [filtros]);

  const efectivos = useMemo<Filtros>(() => ({ ...aplicados, ids: soloFav ? favoritos : null }), [aplicados, soloFav, favoritos]);
  const hayFiltros = totalFiltros(efectivos) > 0;
  const claveReset = JSON.stringify(efectivos);

  useEffect(() => {
    if (errorInicial) return;
    const mio = ++ticket.current;
    setCargando(true);
    setErrorLista(null);
    setResumen(null);
    setCargandoResumen(false);
    (async () => {
      try {
        const r = await api.buscar(efectivos, PAGINA, 0, false);
        if (mio !== ticket.current) return;
        setPartidos(r.data);
        setTotal(r.meta.total);
        setTotalGlobal(r.meta.totalGlobal);
        setCargando(false);
        if (totalFiltros(efectivos) > 0) {
          setCargandoResumen(true);
          const rr = await api.buscar(efectivos, 0, 0, true);
          if (mio !== ticket.current) return;
          setResumen(rr.resumen ?? null);
          setCargandoResumen(false);
        }
      } catch (e) {
        if (mio !== ticket.current) return;
        setErrorLista((e as Error).message);
        setCargando(false);
        setCargandoResumen(false);
      }
    })();
  }, [efectivos, errorInicial]);

  const cargarMas = useCallback(async () => {
    const mio = ticket.current;
    setCargandoMas(true);
    try {
      const r = await api.buscar(efectivos, PAGINA, partidos.length, false);
      if (mio !== ticket.current) return;
      setPartidos((prev) => [...prev, ...r.data.filter((n) => !prev.some((p) => p.id === n.id))]);
    } catch { /* se reintenta */ } finally {
      setCargandoMas(false);
    }
  }, [efectivos, partidos.length]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const cambiar = useCallback((patch: Partial<Filtros>) => setFiltros((f) => ({ ...f, ...patch })), []);
  const limpiar = () => {
    setFiltros((f) => ({ ...FILTROS_VACIOS, orden: f.orden }));
    setAplicados((f) => ({ ...FILTROS_VACIOS, orden: f.orden }));
  };

  const toggleFav = useCallback((id: number) => {
    setFavoritos((prev) => {
      const n = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem("favoritos", JSON.stringify(n));
      return n;
    });
  }, []);

  const cambiarTema = () => {
    const t = !oscuro;
    setOscuro(t);
    document.documentElement.classList.toggle("dark", t);
    localStorage.setItem("tema", t ? "oscuro" : "claro");
  };

  const exportar = async () => {
    setMensaje("Exportando resultados…");
    try {
      const r = await api.buscar(efectivos, 5000, 0, false);
      const filas = [
        ["Fecha", "Competición", "Temporada", "Fase", "Jornada", "Local", "Goles local", "Goles visitante", "Visitante"],
        ...r.data.map((p) => [p.fecha, p.liga, p.temporada, p.fase, p.jornada ?? "", p.local.nombre, p.golesLocal, p.golesVisitante, p.visitante.nombre]),
      ];
      const csv = filas.map((f) => f.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
      const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url; a.download = "partidos.csv"; a.click();
      URL.revokeObjectURL(url);
      setMensaje(`Exportados ${r.data.length} partidos a partidos.csv`);
    } catch (e) {
      setMensaje(`Error al exportar: ${(e as Error).message}`);
    }
  };

  const actualizar = async () => {
    setIngestaEstado({ abierto: true, fase: "inicio", mensaje: "Iniciando ingesta…", porcentaje: 0, error: null, fin: false });
    setIngestando(true);
    setMensaje("Actualizando datos en segundo plano…");
    try {
      await ingestaStream((e) => {
        if (e.tipo === "progreso") {
          setIngestaEstado((s) => ({ ...s, fase: e.fase, mensaje: e.mensaje, actual: e.actual, total: e.total, porcentaje: e.porcentaje ?? s.porcentaje }));
        } else if (e.tipo === "fin") {
          setIngestaEstado((s) => ({ ...s, fase: "fin", mensaje: e.mensaje, porcentaje: 100, fin: true }));
          setMensaje(e.mensaje);
        } else if (e.tipo === "error") {
          setIngestaEstado((s) => ({ ...s, error: e.mensaje }));
          setMensaje(`La ingesta se detuvo: ${e.mensaje}`);
        }
      });
      cargarOpciones();
    } catch (e) {
      setIngestaEstado((s) => ({ ...s, error: (e as Error).message }));
      setMensaje(`La ingesta se detuvo: ${(e as Error).message}`);
    } finally {
      setIngestando(false);
    }
  };

  const chips = useMemo<Chip[]>(() => {
    const out: Chip[] = [];
    const eq = (id: number | null) => opciones?.equipos.find((e) => e.id === id)?.nombre ?? "";
    if (aplicados.jugador.trim()) out.push({ tipo: "Jugador", label: aplicados.jugador.trim(), onRemove: () => cambiar({ jugador: "" }) });
    if (aplicados.equipo1Id) out.push({ tipo: "Equipo 1", label: eq(aplicados.equipo1Id), onRemove: () => cambiar({ equipo1Id: null }) });
    if (aplicados.equipo2Id) out.push({ tipo: "Equipo 2", label: eq(aplicados.equipo2Id), onRemove: () => cambiar({ equipo2Id: null }) });
    if (aplicados.ligaId) out.push({ tipo: "Liga", label: opciones?.ligas.find((l) => l.id === aplicados.ligaId)?.nombre ?? "", onRemove: () => cambiar({ ligaId: null }) });
    if (aplicados.anio) out.push({ tipo: "Temporada", label: `${aplicados.anio}/${String((aplicados.anio + 1) % 100).padStart(2, "0")}`, onRemove: () => cambiar({ anio: null }) });
    if (aplicados.goleador.trim()) out.push({ tipo: "Goleador", label: aplicados.goleador.trim(), onRemove: () => cambiar({ goleador: "" }) });
    if (aplicados.arbitro.trim()) out.push({ tipo: "Árbitro", label: aplicados.arbitro.trim(), onRemove: () => cambiar({ arbitro: "" }) });
    if (aplicados.entrenador.trim()) out.push({ tipo: "Entrenador", label: aplicados.entrenador.trim(), onRemove: () => cambiar({ entrenador: "" }) });
    return out;
  }, [aplicados, opciones, cambiar]);

  if (errorInicial) {
    return (
      <main className="h-screen grid place-items-center p-6">
        <div className="max-w-lg bg-panel border border-line rounded-md p-6 shadow-sm">
          <div className="flex items-center gap-2 text-loss font-bold text-[14px]">
            <DatabaseZap size={18} /> No se pudieron leer los datos locales
          </div>
          <p className="text-[12px] text-muted mt-2">{errorInicial}</p>
          <ol className="list-decimal pl-5 text-[12px] mt-3 space-y-1">
            <li>Comprueba que la carpeta <code className="bg-soft px-1 rounded">datos/</code> existe junto al programa.</li>
            <li>Pulsa «Actualizar datos» para generarlos desde las APIs (necesita tokens en <code className="bg-soft px-1 rounded">.env</code>).</li>
            <li>O coloca tus propios <code className="bg-soft px-1 rounded">.xlsx</code> en <code className="bg-soft px-1 rounded">datos/</code>.</li>
          </ol>
          <button onClick={cargarOpciones} className="mt-4 h-8 px-3 rounded bg-brand text-white text-[12px] flex items-center gap-1.5 cursor-pointer hover:bg-brand-2">
            <RefreshCw size={12} /> Reintentar
          </button>
        </div>
      </main>
    );
  }

  return (
    <div className="h-screen flex flex-col">
      <TopBar
        mostrando={total} total={totalGlobal || total} oscuro={oscuro} actualizando={ingestando}
        onActualizar={actualizar} onExportar={exportar} onTema={cambiarTema}
      />
      <main className="flex-1 min-h-0 grid gap-2 p-2 grid-cols-[280px_minmax(0,45fr)_minmax(0,55fr)]">
        <FilterPanel filtros={filtros} opciones={opciones} vista={vista} onVista={setVista} onCambio={cambiar} onLimpiar={limpiar} />
        <MatchList
          partidos={partidos} total={total} cargando={cargando} cargandoMas={cargandoMas}
          error={errorLista} chips={chips} favoritos={favoritos} soloFavoritos={soloFav}
          orden={filtros.orden} seleccionado={seleccionado} claveReset={claveReset}
          onSelect={setSeleccionado} onFav={toggleFav} onSoloFav={() => setSoloFav((s) => !s)}
          onOrden={() => cambiar({ orden: filtros.orden === "recientes" ? "antiguos" : "recientes" })}
          onMas={cargarMas}
        />
        <SummaryPanel hayFiltros={hayFiltros} cargando={cargando || cargandoResumen} total={total} resumen={resumen} vista={vista} />
      </main>
      <StatusBar mensaje={mensaje} ingestando={ingestando} totalGlobal={totalGlobal} />
      <DetailDrawer id={seleccionado} onClose={() => setSeleccionado(null)} />
      <IngestaModal estado={ingestaEstado} onCerrar={() => setIngestaEstado((s) => ({ ...s, abierto: false }))} />
    </div>
  );
}
