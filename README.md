# Mondial C-08 — Interface (web)

Interface web de monitoramento da cafeteira espresso **Mondial C-08**. Mostra,
em tempo real, a temperatura da resistência, o alvo (setpoint) e o estado do
relé, com gráfico e histórico, e permite **ligar/desligar o aquecimento** e
**definir o setpoint**.

> ### 🧩 Este é 1 de 2 repositórios
> O **firmware** do microcontrolador (NodeMCU/ESP8266) fica em outro repositório:
>
> 👉 **Firmware:** https://github.com/igorvac/MondialzitoV2-hardware
>
> 💡 Você pode rodar **esta interface sozinha** para conhecê-la: sem o NodeMCU,
> ela mostra **dados simulados**. Para ver dados reais, grave o firmware e
> conecte (veja abaixo).

## Como funciona

A interface é o "servidor do meio" entre o NodeMCU e o navegador:

- **Telemetria** (NodeMCU → interface): o ESP faz `POST /api/temperatura` com a
  leitura; o servidor guarda a última em memória.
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
*fallback*. A tela mostra "● NodeMCU conectado" ou "● dados simulados (ESP
offline)".

## Pré-requisitos

- [Node.js](https://nodejs.org/) versão **LTS** (já inclui o `npm`).
  Confira com `node -v` e `npm -v`.
- **Git** (para clonar o repositório).

## Rodar a interface

```bash
git clone https://github.com/igorvac/MondialzitoV2-software
cd MondialzitoV2-software
npm install      # só na primeira vez
npm run dev
```

Abra **http://localhost:3000** — a interface já funciona com **dados simulados**.

O Next.js também imprime um endereço **Network:**, por exemplo:

```
- Local:    http://localhost:3000
- Network:  http://192.168.0.42:3000
```

Esse IP de **Network** é o que o NodeMCU usa para alcançar a interface.

## ▶️ Conectar ao NodeMCU (dados reais)

Para sair dos dados simulados e ver a cafeteira de verdade:

1. Grave o **firmware** no NodeMCU (outro repositório):
   👉 https://github.com/igorvac/MondialzitoV2-hardware
2. No firmware, configure `SERVIDOR_HOST` com o **IP de Network** mostrado acima
   (e `SERVIDOR_PORTA = 3000`).
3. Garanta que o PC e o NodeMCU estão na **mesma rede Wi-Fi**.

Quando o ESP começar a enviar, o status muda para **"● NodeMCU conectado"**.

## Stack

- [Next.js 16](https://nextjs.org/) (App Router) + React 19
- TypeScript · Tailwind CSS v4
- Gráfico em SVG feito à mão (sem biblioteca de charts)

## Estrutura

```
.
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

## Solução de problemas

- **Fica em "dados simulados (ESP offline)":** o NodeMCU não está alcançando a
  interface. Verifique: `SERVIDOR_HOST` no firmware = IP de **Network**, mesma
  rede Wi-Fi, e **firewall** do PC liberando a porta **3000** (pode aparecer um
  pedido para "permitir conexões de entrada" do Node — aceite).
- **O IP de Network mudou:** o IP do PC vem do DHCP e pode mudar ao reconectar;
  atualize o `SERVIDOR_HOST` no firmware ou reserve um IP fixo no roteador.
