import type { BuscarRespuesta, DetallePartido, Filtros, Opciones } from "@/lib/types";

// Cliente de la API local. Nunca llama a servicios externos.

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

  ingesta: () =>
    fetch("/api/ingesta", { method: "POST" }).then((r) =>
      json<{ data: { partidos: number; equipos: number; jugadores: number; eventos: number }; mensaje: string }>(r),
    ),
};
