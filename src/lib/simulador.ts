/* ===========================================================================
 *  simulador.ts — Simulação da cafeteira (FALLBACK quando o ESP está offline)
 * ---------------------------------------------------------------------------
 *  Desde a Sprint 4, a fonte real dos dados é o NodeMCU (ver estado.ts e a rota
 *  POST /api/temperatura). Este simulador continua existindo apenas como
 *  FALLBACK: enquanto o ESP não estiver enviando leituras, a interface ainda
 *  funciona com dados simulados.
 *
 *  Ele NÃO guarda mais o controle (chave-mestra/setpoint) — isso virou
 *  responsabilidade de estado.ts. Aqui só lemos o controle atual para que a
 *  simulação obedeça aos mesmos comandos da interface.
 *
 *  Modelo: curva de aquecimento da resistência + relé liga-desliga com
 *  histerese (prévia do PID, que no hardware roda no próprio ESP) + ruído.
 * =========================================================================== */
import type { LeituraTemperatura } from "./tipos";
import { obterControle } from "./estado";

// Temperatura ambiente de onde a cafeteira parte ao "ligar".
const TEMPERATURA_AMBIENTE_C = 25;

// Histerese do relé (°C): faixa morta em torno do setpoint.
const HISTERESE_C = 1.0;

// Quão rápido a resistência aquece com o relé LIGADO (°C por segundo).
const GANHO_AQUECIMENTO_C_POR_S = 1.2;

// Coeficiente de perda de calor para o ambiente (por segundo).
const COEF_RESFRIAMENTO_POR_S = 0.012;

// Amplitude do ruído aleatório (°C) somado a cada leitura.
const RUIDO_C = 0.15;

type EstadoSimulacao = {
  temperaturaC: number;
  releLigado: boolean;
  ultimoTickMs: number;
};

const globalParaSimulacao = globalThis as unknown as {
  __estadoCafeteira?: EstadoSimulacao;
};

function obterEstado(): EstadoSimulacao {
  if (!globalParaSimulacao.__estadoCafeteira) {
    globalParaSimulacao.__estadoCafeteira = {
      temperaturaC: TEMPERATURA_AMBIENTE_C,
      releLigado: false,
      ultimoTickMs: Date.now(),
    };
  }
  return globalParaSimulacao.__estadoCafeteira;
}

/** Avança a simulação e devolve a leitura atual (usada só como fallback). */
export function proximaLeitura(): LeituraTemperatura {
  const estado = obterEstado();
  // Obedece ao mesmo controle que o ESP obedeceria.
  const { sistemaLigado, setpointC } = obterControle();

  const agoraMs = Date.now();
  const dt = Math.min((agoraMs - estado.ultimoTickMs) / 1000, 2);
  estado.ultimoTickMs = agoraMs;

  // Controle do relé.
  if (!sistemaLigado) {
    estado.releLigado = false;
  } else if (estado.temperaturaC <= setpointC - HISTERESE_C) {
    estado.releLigado = true;
  } else if (estado.temperaturaC >= setpointC + HISTERESE_C) {
    estado.releLigado = false;
  }

  // Modelo térmico (Euler): aquecimento (se ligado) menos perda para o ambiente.
  const aquecimento = estado.releLigado ? GANHO_AQUECIMENTO_C_POR_S * dt : 0;
  const resfriamento =
    COEF_RESFRIAMENTO_POR_S * (estado.temperaturaC - TEMPERATURA_AMBIENTE_C) * dt;
  estado.temperaturaC += aquecimento - resfriamento;

  const ruido = (Math.random() - 0.5) * 2 * RUIDO_C;

  return {
    timestamp: agoraMs,
    temperaturaC: estado.temperaturaC + ruido,
    setpointC,
    sistemaLigado,
    releLigado: estado.releLigado,
    fonte: "simulador",
  };
}
