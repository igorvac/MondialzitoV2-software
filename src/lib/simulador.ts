/* ===========================================================================
 *  simulador.ts — Simulação da cafeteira Mondial C-08 (lado do servidor)
 * ---------------------------------------------------------------------------
 *  POR QUE ISSO EXISTE
 *  -------------------
 *  Nesta etapa do projeto ainda NÃO temos o NodeMCU/ESP8266 conectado (falta o
 *  cabo micro-USB para gravar o firmware). Então, para conseguir desenvolver e
 *  testar a interface, este módulo SIMULA o comportamento da cafeteira:
 *
 *    - a temperatura da resistência subindo até um "setpoint" (alvo);
 *    - o relé de estado sólido (SSR) ligando/desligando para manter a
 *      temperatura (lógica liga-desliga com histerese — uma prévia do que a
 *      Sprint 2 fará de verdade, lá com PID).
 *
 *  CONTROLE PELA INTERFACE
 *  -----------------------
 *  A interface pode comandar dois parâmetros (que na Sprint 4 serão enviados ao
 *  ESP de verdade):
 *    - sistemaLigado: chave-mestra. Se DESLIGADO, o relé nunca aquece a caldeira
 *      (só resta o resfriamento natural até a temperatura ambiente). Se LIGADO,
 *      o aquecimento é controlado e LIMITADO ao setpoint.
 *    - setpointC: a temperatura-alvo desejada.
 *
 *  O formato dos dados retornados aqui é DE PROPÓSITO igual ao que o ESP vai
 *  enviar na Sprint 4 (Wi-Fi). Assim, quando o hardware estiver pronto, basta
 *  trocar a fonte dos dados: a interface continua igual.
 *
 *  IMPORTANTE: este é um simulador para desenvolvimento. O estado fica guardado
 *  na memória do processo do servidor (some quando o servidor reinicia). Isso é
 *  suficiente para um mock; não é um banco de dados.
 * =========================================================================== */

/** Uma leitura da cafeteira — MESMO formato que o ESP enviará na Sprint 4. */
export type LeituraTemperatura = {
  /** Momento da leitura, em milissegundos desde 1970 (Date.now()). */
  timestamp: number;
  /** Temperatura medida pela resistência/sensor, em graus Celsius. */
  temperaturaC: number;
  /** Temperatura-alvo que o controle tenta manter, em °C. */
  setpointC: number;
  /** Chave-mestra: true = sistema de aquecimento habilitado. */
  sistemaLigado: boolean;
  /** true = relé ligado neste instante (resistência aquecendo); false = não. */
  releLigado: boolean;
};

/** Estado de controle comandado pela interface (o que a UI pode mudar). */
export type Controle = {
  sistemaLigado: boolean;
  setpointC: number;
};

/* ---------------------------------------------------------------------------
 *  PARÂMETROS DA SIMULAÇÃO (ajuste fino aqui)
 * ------------------------------------------------------------------------- */

// Temperatura ambiente de onde a cafeteira parte ao "ligar".
const TEMPERATURA_AMBIENTE_C = 25;

// Setpoint inicial. ~93 °C é uma faixa típica para espresso.
const SETPOINT_INICIAL_C = 93;

// Limites aceitáveis para o setpoint (validação de segurança do comando).
const SETPOINT_MIN_C = 20;
const SETPOINT_MAX_C = 130;

// Histerese do relé (em °C): faixa morta em torno do setpoint para o relé não
// ficar chaveando freneticamente. Liga abaixo de (setpoint - histerese) e
// desliga acima de (setpoint + histerese).
const HISTERESE_C = 1.0;

// Quão rápido a resistência aquece quando o relé está LIGADO (°C por segundo).
const GANHO_AQUECIMENTO_C_POR_S = 1.2;

// Coeficiente de perda de calor para o ambiente (por segundo). A perda é
// proporcional à diferença entre a temperatura atual e a ambiente — quanto
// mais quente, mais rápido esfria. Isso dá a curva "achatada" perto do alvo.
const COEF_RESFRIAMENTO_POR_S = 0.012;

// Amplitude do ruído aleatório (°C) somado a cada leitura, imitando o ruído do
// ADC do ESP8266 (o firmware da Sprint 1 já tira média de 16 amostras por isso).
const RUIDO_C = 0.15;

/* ---------------------------------------------------------------------------
 *  ESTADO INTERNO DA SIMULAÇÃO
 * ---------------------------------------------------------------------------
 *  Guardamos o estado em globalThis para que ele SOBREVIVA ao "hot reload" do
 *  Next.js em desenvolvimento (que recarrega os módulos a cada alteração). Sem
 *  isso, a temperatura voltaria para a ambiente a cada salvar de arquivo.
 * ------------------------------------------------------------------------- */

type EstadoSimulacao = {
  temperaturaC: number;
  sistemaLigado: boolean;
  setpointC: number;
  releLigado: boolean;
  ultimoTickMs: number;
};

// Tipagem do "balde global" onde penduramos o estado.
const globalParaSimulacao = globalThis as unknown as {
  __estadoCafeteira?: EstadoSimulacao;
};

function obterEstado(): EstadoSimulacao {
  if (!globalParaSimulacao.__estadoCafeteira) {
    globalParaSimulacao.__estadoCafeteira = {
      temperaturaC: TEMPERATURA_AMBIENTE_C,
      sistemaLigado: false, // começa DESLIGADO (seguro): caldeira não aquece
      setpointC: SETPOINT_INICIAL_C,
      releLigado: false,
      ultimoTickMs: Date.now(),
    };
  }
  return globalParaSimulacao.__estadoCafeteira;
}

/* ---------------------------------------------------------------------------
 *  CONTROLE (comandos vindos da interface)
 * ------------------------------------------------------------------------- */

/** Lê o estado de controle atual (chave-mestra e setpoint). */
export function obterControle(): Controle {
  const estado = obterEstado();
  return { sistemaLigado: estado.sistemaLigado, setpointC: estado.setpointC };
}

/**
 * Aplica um comando da interface. Os dois campos são opcionais — manda só o que
 * mudou. O setpoint é validado e "grampeado" na faixa permitida. Retorna o
 * estado de controle resultante.
 */
export function definirControle(comando: {
  sistemaLigado?: boolean;
  setpointC?: number;
}): Controle {
  const estado = obterEstado();

  if (typeof comando.sistemaLigado === "boolean") {
    estado.sistemaLigado = comando.sistemaLigado;
  }

  if (typeof comando.setpointC === "number" && Number.isFinite(comando.setpointC)) {
    // Grampeia (clamp) o valor entre o mínimo e o máximo de segurança.
    estado.setpointC = Math.min(
      Math.max(comando.setpointC, SETPOINT_MIN_C),
      SETPOINT_MAX_C
    );
  }

  return obterControle();
}

/* ---------------------------------------------------------------------------
 *  proximaLeitura() — avança a simulação e devolve a leitura atual.
 *  Deve ser chamada a cada requisição da interface (polling).
 * ------------------------------------------------------------------------- */
export function proximaLeitura(): LeituraTemperatura {
  const estado = obterEstado();

  const agoraMs = Date.now();
  // dt = tempo decorrido desde a última leitura, em SEGUNDOS. Usar o tempo real
  // faz a simulação ficar correta independentemente da frequência do polling.
  // Limitamos o dt para evitar "saltos" enormes se a aba ficou parada.
  const dt = Math.min((agoraMs - estado.ultimoTickMs) / 1000, 2);
  estado.ultimoTickMs = agoraMs;

  // 1) Controle do relé.
  if (!estado.sistemaLigado) {
    // Chave-mestra DESLIGADA: o relé nunca aquece a caldeira.
    estado.releLigado = false;
  } else {
    // Sistema LIGADO: lógica liga-desliga (bang-bang) com histerese, limitando
    // o aquecimento ao setpoint. (Na Sprint 2 isto vira um PID no ESP.)
    if (estado.temperaturaC <= estado.setpointC - HISTERESE_C) {
      estado.releLigado = true;
    } else if (estado.temperaturaC >= estado.setpointC + HISTERESE_C) {
      estado.releLigado = false;
    }
    // Dentro da faixa morta: mantém o estado anterior do relé.
  }

  // 2) Modelo térmico simples (Euler): aquecimento (se relé ligado) menos a
  //    perda de calor para o ambiente.
  const aquecimento = estado.releLigado ? GANHO_AQUECIMENTO_C_POR_S * dt : 0;
  const resfriamento =
    COEF_RESFRIAMENTO_POR_S * (estado.temperaturaC - TEMPERATURA_AMBIENTE_C) * dt;
  estado.temperaturaC += aquecimento - resfriamento;

  // 3) Ruído de leitura (centrado em zero).
  const ruido = (Math.random() - 0.5) * 2 * RUIDO_C;

  return {
    timestamp: agoraMs,
    temperaturaC: estado.temperaturaC + ruido,
    setpointC: estado.setpointC,
    sistemaLigado: estado.sistemaLigado,
    releLigado: estado.releLigado,
  };
}
