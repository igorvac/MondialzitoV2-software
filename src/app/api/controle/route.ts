/* ===========================================================================
 *  /api/controle — comandos da interface PARA a cafeteira
 * ---------------------------------------------------------------------------
 *  - GET  : devolve o controle atual (chave-mestra + setpoint). O NodeMCU lê
 *           isto periodicamente para obedecer aos comandos da interface.
 *  - POST : a interface aplica um comando. Corpo JSON com campos opcionais:
 *             { "sistemaLigado": boolean, "setpointC": number }
 * =========================================================================== */
import { definirControle, obterControle } from "@/lib/estado";

export async function GET() {
  return Response.json(obterControle());
}

export async function POST(request: Request) {
  const corpo = (await request.json().catch(() => ({}))) as {
    sistemaLigado?: boolean;
    setpointC?: number;
  };

  const controleAtualizado = definirControle({
    sistemaLigado: corpo.sistemaLigado,
    setpointC: corpo.setpointC,
  });

  return Response.json(controleAtualizado);
}
