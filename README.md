# Mondial C-08 — Interface (software)

Referência técnica da interface web de monitoramento da cafeteira **Mondial
C-08**. Mostra, em tempo real, a temperatura da resistência, o alvo (setpoint) e
o estado do relé, com gráfico e histórico, e permite ligar/desligar o
aquecimento e definir o setpoint.

> Para o passo a passo de instalação e uso, veja o
> [README principal](../README.md). O firmware fica em
> [`../hardware`](../hardware).

## Stack

- [Next.js 16](https://nextjs.org/) (App Router) + React 19
- TypeScript
- Tailwind CSS v4
- Gráfico em SVG feito à mão (sem biblioteca de charts)

## Como funciona

A interface é o "servidor do meio" entre o NodeMCU e o navegador:

- **Telemetria** (NodeMCU → interface): o ESP faz `POST /api/temperatura` com a
  leitura; o servidor guarda a última leitura em memória.
- **Controle** (interface → NodeMCU): a tela define setpoint e liga/desliga via
  `POST /api/controle`; o ESP lê isso com `GET /api/controle`.
- **Exibição** (navegador → interface): a página faz *polling* de
  `GET /api/temperatura` e desenha o gráfico.

Formato JSON de uma leitura:

```json
{
  "timestamp": 1781749277698,
  "temperaturaC": 92.4,
  "setpointC": 93,
  "sistemaLigado": true,
  "releLigado": true,
  "fonte": "esp"
}
```

O campo `fonte` indica a origem: `"esp"` (NodeMCU real) ou `"simulador"`. Quando
o ESP está **offline**, o servidor cai automaticamente para um **simulador** de
*fallback*, para a interface continuar funcionando sem hardware. A tela mostra
"● NodeMCU conectado" ou "● dados simulados (ESP offline)".

## Rodar em desenvolvimento

```bash
npm install      # primeira vez
npm run dev      # http://localhost:3000
```

O Next.js também mostra um endereço **Network:** — é por ele que o NodeMCU
acessa a interface (precisa bater com o `SERVIDOR_HOST` do firmware).

## Estrutura

```
software/
├── src/
│   ├── app/
│   │   ├── page.tsx                    # painel (dashboard)
│   │   ├── layout.tsx                  # layout raiz (pt-BR)
│   │   └── api/
│   │       ├── temperatura/route.ts    # GET leitura / POST do NodeMCU
│   │       └── controle/route.ts       # GET/POST do controle
│   ├── components/
│   │   └── GraficoTemperatura.tsx      # gráfico de linha em SVG
│   └── lib/
│       ├── tipos.ts                    # tipos compartilhados
│       ├── estado.ts                   # estado do servidor (controle + leitura do ESP)
│       └── simulador.ts                # simulação de fallback (ESP offline)
└── README.md
```
