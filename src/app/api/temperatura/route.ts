/* ===========================================================================
 *  GET /api/temperatura — leitura atual da cafeteira (MOCK)
 * ---------------------------------------------------------------------------
 *  A interface faz "polling" nesta rota a cada 500 ms (a mesma cadência do
 *  firmware da Sprint 1) e recebe uma leitura no formato que o ESP usará na
 *  Sprint 4. Hoje os dados vêm do simulador; amanhã virão do ESP via Wi-Fi.
 *
 *  Route Handlers do Next.js (App Router) não são cacheados por padrão, e como
 *  usamos Date.now()/Math.random() a resposta é sempre dinâmica — exatamente o
 *  que queremos para um stream de leituras "ao vivo".
 * =========================================================================== */

import { proximaLeitura } from "@/lib/simulador";

export async function GET() {
  const leitura = proximaLeitura();
  return Response.json(leitura);
}
