/* ===========================================================================
 *  /api/temperatura — telemetria da cafeteira
 * ---------------------------------------------------------------------------
 *  - GET  : devolve a leitura mais recente. Se o NodeMCU está enviando dados
 *           (online), devolve a leitura REAL dele; senão, cai para o simulador.
 *  - POST : o NodeMCU envia uma leitura. Corpo JSON:
 *             { "temperaturaC": number, "setpointC"?: number,
 *               "sistemaLigado"?: boolean, "releLigado"?: boolean }
 *           O servidor carimba o timestamp ao receber.
 * =========================================================================== */
import { proximaLeitura } from "@/lib/simulador";
import { espOnline, obterLeituraEsp, registrarLeituraEsp } from "@/lib/estado";

export async function GET() {
  if (espOnline()) {
    const leitura = obterLeituraEsp();
    if (leitura) return Response.json(leitura);
  }
  // Fallback: ESP offline → dados simulados.
  return Response.json(proximaLeitura());
}

export async function POST(request: Request) {
  const corpo = (await request.json().catch(() => ({}))) as {
    temperaturaC?: number;
    setpointC?: number;
    sistemaLigado?: boolean;
    releLigado?: boolean;
  };

  if (typeof corpo.temperaturaC !== "number" || !Number.isFinite(corpo.temperaturaC)) {
    return Response.json(
      { erro: "Campo 'temperaturaC' (number) é obrigatório." },
      { status: 400 }
    );
  }

  const leitura = registrarLeituraEsp({
    temperaturaC: corpo.temperaturaC,
    setpointC: corpo.setpointC,
    sistemaLigado: corpo.sistemaLigado,
    releLigado: Boolean(corpo.releLigado),
  });

  return Response.json(leitura);
}
