/* ===========================================================================
 *  /api/controle — comandos da interface PARA a cafeteira (MOCK)
 * ---------------------------------------------------------------------------
 *  Esta rota representa o caminho de COMANDO (interface → dispositivo), ao
 *  contrário de /api/temperatura, que é a TELEMETRIA (dispositivo → interface).
 *
 *  - GET  : devolve o estado de controle atual (chave-mestra + setpoint).
 *  - POST : aplica um comando. Corpo JSON com campos opcionais:
 *             { "sistemaLigado": boolean, "setpointC": number }
 *
 *  Hoje os comandos mexem no simulador. Na Sprint 4, esta mesma rota repassará
 *  o comando para o NodeMCU (que decide ligar/desligar o relé respeitando o
 *  setpoint). A interface não muda.
 * =========================================================================== */

import { definirControle, obterControle } from "@/lib/simulador";

export async function GET() {
  return Response.json(obterControle());
}

export async function POST(request: Request) {
  // Lê o corpo com tolerância: se vier vazio/ inválido, trata como objeto vazio.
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
