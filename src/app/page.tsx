/* ===========================================================================
 *  page.tsx — Painel (dashboard) de monitoramento da cafeteira Mondial C-08
 * ---------------------------------------------------------------------------
 *  É um Client Component ("use client") porque precisa de estado e de um timer
 *  no navegador: a cada 500 ms ele consulta /api/temperatura (polling), guarda
 *  as últimas leituras e redesenha o número grande, o status do relé e o
 *  gráfico.
 *
 *  500 ms é DE PROPÓSITO a mesma cadência do firmware da Sprint 1, que imprime
 *  uma leitura a cada 500 ms no Monitor Serial.
 * =========================================================================== */
"use client";

import { useEffect, useRef, useState } from "react";
import GraficoTemperatura from "@/components/GraficoTemperatura";
import type { LeituraTemperatura } from "@/lib/tipos";

// Intervalo de consulta à API, em ms (padrão = igual ao firmware da Sprint 1).
const INTERVALO_POLLING_MS = 500;

// Limites do intervalo de visualização aceitos no campo (ms).
const INTERVALO_MIN_MS = 100;
const INTERVALO_MAX_MS = 10000;

// Quantos pontos manter no histórico exibido. A janela de tempo mostrada é
// MAX_LEITURAS × intervalo (ex.: 120 × 500 ms = 60 s).
const MAX_LEITURAS = 120;

export default function Painel() {
  // Lista das últimas leituras (a mais recente fica no fim).
  const [leituras, setLeituras] = useState<LeituraTemperatura[]>([]);
  // Indica se estamos conseguindo falar com a API (para mostrar status).
  const [conectado, setConectado] = useState(true);
  // Estado da chave-mestra refletido na UI. É atualizado a cada leitura (fonte
  // da verdade é o dispositivo), mas também de forma otimista ao clicar.
  const [sistemaLigado, setSistemaLigado] = useState(false);
  // Texto do campo de setpoint. Fica separado das leituras para não atrapalhar
  // o usuário enquanto ele digita.
  const [setpointTexto, setSetpointTexto] = useState("93");
  // Intervalo de visualização (ms): de quanto em quanto tempo a interface
  // consulta a API e atualiza o gráfico. É uma configuração só da interface.
  const [intervaloMs, setIntervaloMs] = useState(INTERVALO_POLLING_MS);
  const [intervaloTexto, setIntervaloTexto] = useState(String(INTERVALO_POLLING_MS));

  // useRef para não recriar o "evita sobreposição" a cada render.
  const buscandoRef = useRef(false);

  useEffect(() => {
    let ativo = true;

    async function buscarLeitura() {
      // Evita acumular requisições se uma demorar mais que o intervalo.
      if (buscandoRef.current) return;
      buscandoRef.current = true;
      try {
        const resposta = await fetch("/api/temperatura", { cache: "no-store" });
        if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
        const leitura: LeituraTemperatura = await resposta.json();
        if (!ativo) return;
        setConectado(true);
        // Reflete na UI o estado real da chave-mestra reportado pelo dispositivo.
        setSistemaLigado(leitura.sistemaLigado);
        // Acrescenta a nova leitura e descarta as mais antigas além do limite.
        setLeituras((anteriores) => {
          // O ESP envia ~1×/s, mas a UI faz polling mais rápido — então a API
          // pode devolver a MESMA leitura (mesmo timestamp) várias vezes. Ignora
          // a repetição para não duplicar pontos nem colidir as keys do React.
          const ultima = anteriores[anteriores.length - 1];
          if (ultima && ultima.timestamp === leitura.timestamp) {
            return anteriores;
          }
          const proximas = [...anteriores, leitura];
          return proximas.slice(-MAX_LEITURAS);
        });
      } catch {
        if (ativo) setConectado(false);
      } finally {
        buscandoRef.current = false;
      }
    }

    buscarLeitura(); // primeira leitura imediata
    const id = setInterval(buscarLeitura, intervaloMs);

    // Limpeza: para o timer quando o componente sai de tela OU quando o
    // intervalo muda (o efeito roda de novo e recria o timer com o valor novo).
    // O histórico (leituras) é preservado — só o ritmo de atualização muda.
    return () => {
      ativo = false;
      clearInterval(id);
    };
  }, [intervaloMs]);

  // Leitura mais recente (pode não existir ainda no primeiro render).
  const atual = leituras[leituras.length - 1];
  const setpoint = atual?.setpointC ?? 93;

  // Envia um comando para a cafeteira (rota POST /api/controle).
  async function enviarControle(comando: {
    sistemaLigado?: boolean;
    setpointC?: number;
  }) {
    try {
      await fetch("/api/controle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(comando),
      });
    } catch {
      // Em caso de falha, o próximo polling reconcilia o estado mostrado.
    }
  }

  // Liga/desliga a chave-mestra do sistema de aquecimento.
  function alternarSistema() {
    const novoEstado = !sistemaLigado;
    setSistemaLigado(novoEstado); // atualização otimista (resposta imediata)
    enviarControle({ sistemaLigado: novoEstado });
  }

  // Aplica o setpoint digitado no campo.
  function aplicarSetpoint(evento: React.FormEvent) {
    evento.preventDefault();
    const valor = Number(setpointTexto);
    if (!Number.isFinite(valor)) return;
    enviarControle({ setpointC: valor });
  }

  // Aplica o intervalo de visualização digitado (só na interface — não vai ao
  // dispositivo). É "grampeado" entre o mínimo e o máximo aceitos.
  function aplicarIntervalo(evento: React.FormEvent) {
    evento.preventDefault();
    const valor = Number(intervaloTexto);
    if (!Number.isFinite(valor)) return;
    const grampeado = Math.min(Math.max(valor, INTERVALO_MIN_MS), INTERVALO_MAX_MS);
    setIntervaloMs(grampeado);
    setIntervaloTexto(String(grampeado));
  }

  // Janela de tempo atualmente exibida no gráfico, em segundos (nº de pontos ×
  // intervalo). Serve só para o rótulo do gráfico.
  const janelaSegundos = Math.round((MAX_LEITURAS * intervaloMs) / 1000);

  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-8 sm:py-12">
      {/* Cabeçalho */}
      <header className="mb-8">
        <p className="text-sm font-medium uppercase tracking-wide text-amber-700 dark:text-amber-500">
          Mondial C-08
        </p>
        <h1 className="text-2xl font-bold sm:text-3xl">
          Monitor de temperatura da extração
        </h1>
        <p className="mt-1 text-sm text-black/60 dark:text-white/60">
          Sprint 3 — interface gráfica. Dados simulados por enquanto (sem o ESP
          conectado); o formato já é o que o NodeMCU enviará na Sprint 4.
        </p>
      </header>

      {/* Cartões de indicadores */}
      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {/* Temperatura atual */}
        <div className="rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-white/[0.03]">
          <p className="text-xs font-medium uppercase tracking-wide text-black/50 dark:text-white/50">
            Temperatura atual
          </p>
          <p className="mt-1 text-4xl font-bold tabular-nums text-amber-700 dark:text-amber-500">
            {atual ? atual.temperaturaC.toFixed(1) : "--"}
            <span className="ml-1 text-xl font-medium text-black/40 dark:text-white/40">
              °C
            </span>
          </p>
        </div>

        {/* Setpoint (alvo) */}
        <div className="rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-white/[0.03]">
          <p className="text-xs font-medium uppercase tracking-wide text-black/50 dark:text-white/50">
            Alvo (setpoint)
          </p>
          <p className="mt-1 text-4xl font-bold tabular-nums">
            {setpoint.toFixed(0)}
            <span className="ml-1 text-xl font-medium text-black/40 dark:text-white/40">
              °C
            </span>
          </p>
        </div>

        {/* Estado do relé (SSR) */}
        <div className="rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-white/[0.03]">
          <p className="text-xs font-medium uppercase tracking-wide text-black/50 dark:text-white/50">
            Resistência (relé)
          </p>
          <p className="mt-3 flex items-center gap-2 text-lg font-semibold">
            <span
              className={`inline-block h-3 w-3 rounded-full ${
                atual?.releLigado
                  ? "animate-pulse bg-red-500"
                  : "bg-black/20 dark:bg-white/20"
              }`}
            />
            {atual?.releLigado ? "Aquecendo" : "Desligada"}
          </p>
        </div>
      </section>

      {/* Controles do sistema */}
      <section className="mb-6 flex flex-col gap-4 rounded-xl border border-black/10 p-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        {/* Chave-mestra: liga/desliga o sistema de aquecimento (relé) */}
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-black/50 dark:text-white/50">
            Sistema de aquecimento
          </p>
          <p className="mb-3 mt-1 text-sm text-black/60 dark:text-white/60">
            Desligado, o relé não aquece a caldeira. Ligado, o aquecimento é
            controlado e limitado ao setpoint.
          </p>
          <button
            type="button"
            onClick={alternarSistema}
            aria-pressed={sistemaLigado}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              sistemaLigado
                ? "bg-amber-600 text-white hover:bg-amber-700"
                : "bg-black/10 text-black/70 hover:bg-black/15 dark:bg-white/10 dark:text-white/80 dark:hover:bg-white/15"
            }`}
          >
            <span
              className={`inline-block h-2.5 w-2.5 rounded-full ${
                sistemaLigado ? "bg-white" : "bg-black/40 dark:bg-white/40"
              }`}
            />
            {sistemaLigado ? "Ligado" : "Desligado"}
          </button>
        </div>

        {/* Campo para definir o setpoint (temperatura-alvo) */}
        <form onSubmit={aplicarSetpoint} className="flex flex-col gap-2">
          <label
            htmlFor="setpoint"
            className="text-xs font-medium uppercase tracking-wide text-black/50 dark:text-white/50"
          >
            Setpoint (°C)
          </label>
          <div className="flex items-center gap-2">
            <input
              id="setpoint"
              type="number"
              min={20}
              max={130}
              step={1}
              value={setpointTexto}
              onChange={(e) => setSetpointTexto(e.target.value)}
              className="w-28 rounded-lg border border-black/15 bg-transparent px-3 py-2 text-sm tabular-nums outline-none focus:border-amber-600 dark:border-white/15"
            />
            <button
              type="submit"
              className="rounded-lg bg-black/10 px-4 py-2 text-sm font-semibold text-black/80 transition-colors hover:bg-black/15 dark:bg-white/10 dark:text-white/80 dark:hover:bg-white/15"
            >
              Aplicar
            </button>
          </div>
          <p className="text-xs text-black/40 dark:text-white/40">
            Em uso: {setpoint.toFixed(0)} °C
          </p>
        </form>

        {/* Campo para definir o intervalo de visualização (ms) */}
        <form onSubmit={aplicarIntervalo} className="flex flex-col gap-2">
          <label
            htmlFor="intervalo"
            className="text-xs font-medium uppercase tracking-wide text-black/50 dark:text-white/50"
          >
            Atualização (ms)
          </label>
          <div className="flex items-center gap-2">
            <input
              id="intervalo"
              type="number"
              min={INTERVALO_MIN_MS}
              max={INTERVALO_MAX_MS}
              step={100}
              value={intervaloTexto}
              onChange={(e) => setIntervaloTexto(e.target.value)}
              className="w-28 rounded-lg border border-black/15 bg-transparent px-3 py-2 text-sm tabular-nums outline-none focus:border-amber-600 dark:border-white/15"
            />
            <button
              type="submit"
              className="rounded-lg bg-black/10 px-4 py-2 text-sm font-semibold text-black/80 transition-colors hover:bg-black/15 dark:bg-white/10 dark:text-white/80 dark:hover:bg-white/15"
            >
              Aplicar
            </button>
          </div>
          <p className="text-xs text-black/40 dark:text-white/40">
            Em uso: {intervaloMs} ms · janela ~{janelaSegundos} s
          </p>
        </form>
      </section>

      {/* Gráfico */}
      <section className="rounded-xl border border-black/10 p-4 dark:border-white/10">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">
            Temperatura nos últimos ~{janelaSegundos} s
          </h2>
          <span
            className={`text-xs font-medium ${
              !conectado
                ? "text-red-500"
                : atual?.fonte === "esp"
                  ? "text-emerald-600"
                  : "text-amber-600"
            }`}
          >
            {!conectado
              ? "● sem conexão com a API"
              : atual?.fonte === "esp"
                ? "● NodeMCU conectado"
                : "● dados simulados (ESP offline)"}
          </span>
        </div>
        <GraficoTemperatura leituras={leituras} setpointC={setpoint} />
      </section>

      {/* Histórico recente (tabela) */}
      <section className="mt-6">
        <h2 className="mb-2 text-sm font-semibold">Leituras recentes</h2>
        <div className="overflow-hidden rounded-xl border border-black/10 dark:border-white/10">
          <table className="w-full text-sm">
            <thead className="bg-black/[0.03] text-left text-xs uppercase tracking-wide text-black/50 dark:bg-white/[0.04] dark:text-white/50">
              <tr>
                <th className="px-4 py-2 font-medium">Horário</th>
                <th className="px-4 py-2 font-medium">Temperatura</th>
                <th className="px-4 py-2 font-medium">Relé</th>
              </tr>
            </thead>
            <tbody>
              {/* Mostra as últimas 8 leituras, da mais nova para a mais antiga. */}
              {[...leituras]
                .slice(-8)
                .reverse()
                .map((l) => (
                  <tr
                    key={l.timestamp}
                    className="border-t border-black/5 dark:border-white/5"
                  >
                    <td className="px-4 py-2 tabular-nums text-black/70 dark:text-white/70">
                      {new Date(l.timestamp).toLocaleTimeString("pt-BR")}
                    </td>
                    <td className="px-4 py-2 tabular-nums font-medium">
                      {l.temperaturaC.toFixed(2)} °C
                    </td>
                    <td className="px-4 py-2">
                      {l.releLigado ? (
                        <span className="text-red-500">ligado</span>
                      ) : (
                        <span className="text-black/40 dark:text-white/40">
                          desligado
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              {leituras.length === 0 && (
                <tr>
                  <td
                    colSpan={3}
                    className="px-4 py-6 text-center text-black/40 dark:text-white/40"
                  >
                    Aguardando leituras…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
