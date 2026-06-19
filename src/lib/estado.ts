/* ===========================================================================
 *  estado.ts — estado do servidor (fonte da verdade compartilhada)
 * ---------------------------------------------------------------------------
 *  Guarda, na memória do processo do servidor:
 *    - o CONTROLE comandado pela interface (chave-mestra + setpoint), que o
 *      NodeMCU lê periodicamente (GET /api/controle) para obedecer;
 *    - a ÚLTIMA LEITURA recebida do NodeMCU (POST /api/temperatura), com o
 *      instante em que chegou (para saber se o ESP ainda está "online").
 *
 *  É um estado em memória (some ao reiniciar o servidor) — suficiente para o
 *  monitor em tempo real; não é um banco de dados/histórico persistente.
 *
 *  Fica em globalThis para sobreviver ao hot-reload do Next.js em dev.
 * =========================================================================== */
import type { Controle, LeituraTemperatura } from "./tipos";

// Setpoint inicial e limites de segurança do comando.
const SETPOINT_INICIAL_C = 93;
const SETPOINT_MIN_C = 20;
const SETPOINT_MAX_C = 130;

// O ESP é considerado "online" se mandou uma leitura nos últimos N ms.
const ESP_TIMEOUT_MS = 5000;

type EstadoServidor = {
  controle: Controle;
  ultimaLeituraEsp: LeituraTemperatura | null;
  ultimaLeituraEspMs: number;
};

const globalParaEstado = globalThis as unknown as {
  __estadoServidor?: EstadoServidor;
};

function obter(): EstadoServidor {
  if (!globalParaEstado.__estadoServidor) {
    globalParaEstado.__estadoServidor = {
      // Começa DESLIGADO (seguro): a resistência não aquece sozinha.
      controle: { sistemaLigado: false, setpointC: SETPOINT_INICIAL_C },
      ultimaLeituraEsp: null,
      ultimaLeituraEspMs: 0,
    };
  }
  return globalParaEstado.__estadoServidor;
}

/* ---------------------------------------------------------------------------
 *  CONTROLE (interface define; NodeMCU lê)
 * ------------------------------------------------------------------------- */

export function obterControle(): Controle {
  return { ...obter().controle };
}

export function definirControle(comando: {
  sistemaLigado?: boolean;
  setpointC?: number;
}): Controle {
  const e = obter();
  if (typeof comando.sistemaLigado === "boolean") {
    e.controle.sistemaLigado = comando.sistemaLigado;
  }
  if (typeof comando.setpointC === "number" && Number.isFinite(comando.setpointC)) {
    e.controle.setpointC = Math.min(
      Math.max(comando.setpointC, SETPOINT_MIN_C),
      SETPOINT_MAX_C
    );
  }
  return obterControle();
}

/* ---------------------------------------------------------------------------
 *  TELEMETRIA (NodeMCU envia; interface lê)
 * ------------------------------------------------------------------------- */

/** Registra uma leitura vinda do ESP. O servidor carimba o timestamp. */
export function registrarLeituraEsp(dados: {
  temperaturaC: number;
  setpointC?: number;
  sistemaLigado?: boolean;
  releLigado: boolean;
}): LeituraTemperatura {
  const e = obter();
  const leitura: LeituraTemperatura = {
    timestamp: Date.now(),
    temperaturaC: dados.temperaturaC,
    // Se o ESP não mandar, usa o controle atual como referência.
    setpointC:
      typeof dados.setpointC === "number" ? dados.setpointC : e.controle.setpointC,
    sistemaLigado:
      typeof dados.sistemaLigado === "boolean"
        ? dados.sistemaLigado
        : e.controle.sistemaLigado,
    releLigado: dados.releLigado,
    fonte: "esp",
  };
  e.ultimaLeituraEsp = leitura;
  e.ultimaLeituraEspMs = Date.now();
  return leitura;
}

/** true se o ESP mandou uma leitura recentemente (dentro do timeout). */
export function espOnline(): boolean {
  const e = obter();
  return (
    e.ultimaLeituraEsp !== null && Date.now() - e.ultimaLeituraEspMs < ESP_TIMEOUT_MS
  );
}

export function obterLeituraEsp(): LeituraTemperatura | null {
  return obter().ultimaLeituraEsp;
}
