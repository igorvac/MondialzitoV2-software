/* ===========================================================================
 *  GraficoTemperatura.tsx — gráfico de linha da temperatura ao longo do tempo
 * ---------------------------------------------------------------------------
 *  Desenhado "na mão" com SVG, de propósito: sem bibliotecas externas, fica
 *  didático (dá pra ver como os pontos viram coordenadas na tela) e leve.
 *
 *  Recebe a lista de leituras e o setpoint, e desenha:
 *    - a linha da temperatura medida;
 *    - uma linha tracejada no setpoint (alvo);
 *    - rótulos dos eixos (°C e janela de tempo).
 * =========================================================================== */
"use client";

import type { LeituraTemperatura } from "@/lib/simulador";

type Props = {
  leituras: LeituraTemperatura[];
  setpointC: number;
};

// Dimensões internas do "desenho" (coordenadas do SVG). O viewBox faz o SVG
// escalar para qualquer tamanho mantendo essas proporções.
const LARGURA = 800;
const ALTURA = 320;
const MARGEM = { topo: 20, direita: 16, baixo: 28, esquerda: 40 };

export default function GraficoTemperatura({ leituras, setpointC }: Props) {
  // Área útil de plotagem (descontando as margens onde ficam os rótulos).
  const larguraPlot = LARGURA - MARGEM.esquerda - MARGEM.direita;
  const alturaPlot = ALTURA - MARGEM.topo - MARGEM.baixo;

  // Faixa do eixo Y (°C). Precisa cobrir TANTO a temperatura QUANTO o setpoint
  // ao longo de todo o histórico — senão, ao baixar o setpoint, a parte mais
  // quente da curva sairia para fora do topo do gráfico. Por isso o topo é
  // dinâmico: pega o maior valor da janela (temperaturas + setpoints) e
  // arredonda para o próximo múltiplo de 10, com uma folga.
  const yMin = 20;
  const todosValores = [setpointC, ...leituras.flatMap((l) => [l.temperaturaC, l.setpointC])];
  const maiorValor = Math.max(...todosValores, yMin);
  const yMax = Math.max(Math.ceil((maiorValor + 8) / 10) * 10, yMin + 10);

  // Converte uma temperatura (°C) na coordenada Y do SVG (lembrando que no SVG
  // o Y cresce para baixo, por isso invertemos).
  const paraY = (tempC: number) => {
    const proporcao = (tempC - yMin) / (yMax - yMin);
    return MARGEM.topo + (1 - proporcao) * alturaPlot;
  };

  // Converte o índice da leitura na coordenada X. Espalhamos os pontos
  // uniformemente pela largura (o eixo X representa "tempo recente").
  const paraX = (indice: number) => {
    const total = Math.max(leituras.length - 1, 1);
    return MARGEM.esquerda + (indice / total) * larguraPlot;
  };

  // Monta o atributo "points" da polilinha da temperatura.
  const pontosLinha = leituras
    .map((l, i) => `${paraX(i).toFixed(1)},${paraY(l.temperaturaC).toFixed(1)}`)
    .join(" ");

  // Monta a polilinha do SETPOINT usando o valor de cada leitura. Como o
  // setpoint fica constante entre mudanças e o polling é denso (500 ms), a linha
  // fica reta na maior parte do tempo e "desce/sobe" no instante em que o valor
  // muda — exatamente o comportamento pedido.
  const pontosSetpoint = leituras
    .map((l, i) => `${paraX(i).toFixed(1)},${paraY(l.setpointC).toFixed(1)}`)
    .join(" ");

  // Setpoint mais recente (para posicionar o rótulo "alvo X °C").
  const setpointAtual =
    leituras.length > 0 ? leituras[leituras.length - 1].setpointC : setpointC;

  // Linhas de grade horizontais (a cada 10 °C) com seus rótulos.
  const linhasGrade: number[] = [];
  for (let t = yMin; t <= yMax; t += 10) linhasGrade.push(t);

  return (
    <svg
      viewBox={`0 0 ${LARGURA} ${ALTURA}`}
      className="w-full h-auto"
      role="img"
      aria-label="Gráfico da temperatura ao longo do tempo"
    >
      {/* Grade + rótulos do eixo Y (°C) */}
      {linhasGrade.map((t) => (
        <g key={t}>
          <line
            x1={MARGEM.esquerda}
            y1={paraY(t)}
            x2={LARGURA - MARGEM.direita}
            y2={paraY(t)}
            stroke="currentColor"
            strokeOpacity={0.12}
            strokeWidth={1}
          />
          <text
            x={MARGEM.esquerda - 8}
            y={paraY(t) + 4}
            textAnchor="end"
            fontSize={12}
            fill="currentColor"
            fillOpacity={0.6}
          >
            {t}
          </text>
        </g>
      ))}

      {/* Linha tracejada do setpoint (alvo) — agora segue o histórico do valor,
          descendo/subindo no instante em que o usuário altera o setpoint. */}
      {leituras.length > 1 ? (
        <polyline
          points={pontosSetpoint}
          fill="none"
          stroke="#ea580c"
          strokeWidth={1.5}
          strokeDasharray="6 5"
          strokeLinejoin="round"
        />
      ) : (
        // Antes de haver histórico, mostra uma reta no setpoint atual.
        <line
          x1={MARGEM.esquerda}
          y1={paraY(setpointAtual)}
          x2={LARGURA - MARGEM.direita}
          y2={paraY(setpointAtual)}
          stroke="#ea580c"
          strokeWidth={1.5}
          strokeDasharray="6 5"
        />
      )}
      <text
        x={LARGURA - MARGEM.direita}
        y={paraY(setpointAtual) - 6}
        textAnchor="end"
        fontSize={12}
        fill="#ea580c"
      >
        alvo {setpointAtual.toFixed(0)} °C
      </text>

      {/* Linha da temperatura medida */}
      {leituras.length > 1 && (
        <polyline
          points={pontosLinha}
          fill="none"
          stroke="#d97706"
          strokeWidth={2.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}

      {/* Ponto destacado na leitura mais recente */}
      {leituras.length > 0 && (
        <circle
          cx={paraX(leituras.length - 1)}
          cy={paraY(leituras[leituras.length - 1].temperaturaC)}
          r={4}
          fill="#d97706"
        />
      )}

      {/* Rótulo do eixo X */}
      <text
        x={MARGEM.esquerda}
        y={ALTURA - 6}
        fontSize={12}
        fill="currentColor"
        fillOpacity={0.6}
      >
        ← mais antigo
      </text>
      <text
        x={LARGURA - MARGEM.direita}
        y={ALTURA - 6}
        textAnchor="end"
        fontSize={12}
        fill="currentColor"
        fillOpacity={0.6}
      >
        agora →
      </text>
    </svg>
  );
}
