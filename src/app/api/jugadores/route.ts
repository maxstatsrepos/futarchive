import { db } from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

/** GET /api/jugadores?q=texto → sugerencias para autocompletar (solo BD local) */
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 40);
  if (q.length < 2) return Response.json({ data: [] });
  try {
    const r = await db.execute<{ id: number; nombre: string; equipo: string }>(sql`
      SELECT j.id, j.nombre, e.nombre AS equipo FROM jugadores j JOIN equipos e ON e.id = j.equipo_id
      WHERE j.nombre ILIKE ${`%${q.replace(/[%_\\]/g, "\\$&")}%`} ORDER BY j.nombre LIMIT 8`);
    return Response.json({ data: r.rows });
  } catch {
    return Response.json({ data: [] });
  }
}
