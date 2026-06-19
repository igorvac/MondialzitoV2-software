/* ===========================================================================
 *  tipos.ts — tipos compartilhados entre o servidor e a interface
 * =========================================================================== */

/** Uma leitura da cafeteira — formato trafegado entre ESP, servidor e UI. */
export type LeituraTemperatura = {
  /** Momento da leitura, em ms desde 1970. O SERVIDOR carimba ao receber do ESP
   *  (o NodeMCU não tem relógio de tempo real). */
  timestamp: number;
  /** Temperatura medida pela resistência/sensor, em °C. */
  temperaturaC: number;
  /** Temperatura-alvo que o controle tenta manter, em °C. */
  setpointC: number;
  /** Chave-mestra: true = sistema de aquecimento habilitado. */
  sistemaLigado: boolean;
  /** true = relé ligado neste instante (resistência aquecendo). */
  releLigado: boolean;
  /** De onde veio a leitura: do NodeMCU real ou do simulador (fallback). */
  fonte: "esp" | "simulador";
};

/** Estado de controle comandado pela interface (o que a UI pode mudar). */
export type Controle = {
  sistemaLigado: boolean;
  setpointC: number;
};
