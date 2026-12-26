import { cargarBD } from "@/lib/datos";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim();
  if (q.length < 2) return Response.json({ data: [] });
  const bd = await cargarBD();
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const r = bd.jugadores.filter((j) => norm(j.nombre).includes(norm(q))).slice(0, 8)
    .map((j) => ({ id: j.id, nombre: j.nombre, equipo: bd.equipos.find((e) => e.id === j.equipoId)?.nombre ?? "" }));
  return Response.json({ data: r });
}
