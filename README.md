# Mondial C-08 — Interface (software)

Interface web de monitoramento da extração da cafeteira **Mondial C-08**
(Sprint 3 do projeto). Mostra, em tempo real, a temperatura da resistência, o
alvo (setpoint) e o estado do relé, com gráfico e histórico.

> Este é o repositório de **software**. O firmware do microcontrolador fica na
> pasta irmã [`../hardware`](../hardware) (PlatformIO / NodeMCU). Os dois serão
> versionados em repositórios Git separados.

## Stack

- [Next.js 16](https://nextjs.org/) (App Router) + React 19
- TypeScript
- Tailwind CSS v4
- Gráfico em SVG feito à mão (sem biblioteca de charts)

## Dados simulados (por enquanto)

Ainda **não há ESP conectado** (falta o cabo micro-USB para gravar o firmware).
Para conseguir desenvolver a interface, a rota de API
[`/api/temperatura`](src/app/api/temperatura/route.ts) devolve leituras geradas
por um **simulador** ([`src/lib/simulador.ts`](src/lib/simulador.ts)) que imita:

- a curva de aquecimento da resistência até o setpoint (~93 °C);
- o relé (SSR) ligando/desligando com histerese — uma prévia do controle que a
  Sprint 2 fará com PID;
- o ruído do ADC.

O **formato JSON** das leituras já é o que o NodeMCU enviará na Sprint 4 (Wi-Fi):

```json
{ "timestamp": 1781749277698, "temperaturaC": 24.9, "setpointC": 93, "releLigado": true }
```

Assim, quando o hardware estiver pronto, basta trocar a fonte dos dados — a
interface continua igual.

## Rodar em desenvolvimento

```bash
npm install      # primeira vez
npm run dev      # http://localhost:3000
```

A página faz *polling* em `/api/temperatura` a cada **500 ms** (a mesma cadência
do firmware da Sprint 1).

## Estrutura

```
software/
├── src/
│   ├── app/
│   │   ├── page.tsx                  # painel (dashboard)
│   │   ├── layout.tsx               # layout raiz (pt-BR)
│   │   └── api/temperatura/route.ts  # API mock (GET leitura atual)
│   ├── components/
│   │   └── GraficoTemperatura.tsx    # gráfico de linha em SVG
│   └── lib/
│       └── simulador.ts              # simulação da cafeteira + tipos
└── README.md
```
