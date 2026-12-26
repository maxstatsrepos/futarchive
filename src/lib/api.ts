import type { BuscarRespuesta, DetallePartido, Filtros, Opciones } from "@/lib/types";

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Error ${res.status}`);
  return body as T;
}

export const api = {
  opciones: () =>
    fetch("/api/filtros/opciones").then((r) => json<{ data: Opciones }>(r)).then((r) => r.data),

  buscar: (filtros: Filtros, limit: number, offset: number, incluirResumen: boolean, signal?: AbortSignal) =>
    fetch("/api/partidos/buscar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ filtros, limit, offset, incluirResumen }),
      signal,
    }).then((r) => json<BuscarRespuesta>(r)),

  detalle: (id: number) =>
    fetch(`/api/partidos/${id}`).then((r) => json<{ data: DetallePartido }>(r)).then((r) => r.data),
};

export type EventoIngesta =
  | { tipo: "progreso"; fase: string; mensaje: string; actual?: number; total?: number; porcentaje?: number }
  | { tipo: "fin"; data: { partidos: number; equipos: number; jugadores: number; eventos: number; alineaciones: number; estadisticas: number }; mensaje: string }
  | { tipo: "error"; mensaje: string };

export async function ingestaStream(onEvento: (e: EventoIngesta) => void, signal?: AbortSignal) {
  const res = await fetch("/api/ingesta", { method: "POST", signal });
  if (!res.body) throw new Error("Sin stream");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const partes = buffer.split("\n\n");
    buffer = partes.pop() ?? "";
    for (const p of partes) {
      const linea = p.split("\n").find((l) => l.startsWith("data: "));
      if (!linea) continue;
      try {
        onEvento(JSON.parse(linea.slice(6)) as EventoIngesta);
      } catch { /* ignorar */ }
    }
  }
}
