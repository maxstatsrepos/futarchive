import { ejecutarIngesta } from "@/lib/ingesta";
import { invalidarCache } from "@/lib/datos";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST() {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
      };
      try {
        send({ tipo: "progreso", fase: "inicio", mensaje: "Iniciando ingesta…", porcentaje: 0 });
        const r = await ejecutarIngesta((p) => send({ tipo: "progreso", ...p }));
        invalidarCache();
        send({ tipo: "fin", data: r, mensaje: r.mensaje });
      } catch (e) {
        console.error(e);
        send({ tipo: "error", mensaje: (e as Error).message || "No se pudo ejecutar la ingesta" });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
