# Tibidle Helper

Userscript para [Tampermonkey](https://www.tampermonkey.net/) que acrescenta um painel ao jogo idle **Tibidle** (play.tibidle.com). Ele lê o que o jogo mostra, faz as contas e sugere magias, equipamentos, mapas e melhorias. Algumas funções também agem no jogo.

Projeto de fã, em português, sem ligação com a equipe do Tibidle.

> ## ⚠️ Risco de banimento
> As regras do Tibidle proíbem bots e automação. **Contas que usaram este projeto, junto com scripts próprios para anunciar no Mercado, foram banidas por 5 anos** por "uso de bot/macro".
>
> As funções marcadas com 🤖 enviam comandos ao jogo. Até as que só agem por botão podem ser vistas como automação. O código está aqui para estudo; se usar, é por sua conta e risco.

## O que cada aba faz

| Aba | Para que serve | Age no jogo? |
|---|---|---|
| Status | Situação da caçada, venda rápida, diagnóstico | 🤖 por botão |
| Magia | Monta a barra dos 4 personagens por mapa, com modelos prontos e setups da comunidade | 🤖 por botão |
| Auto Hunt | Vende quando a mochila enche e volta à caçada | 🤖 sozinho, se ligado |
| Scan | Testa vários mapas e compara XP e ouro medidos | 🤖 sozinho, se ligado |
| Equip | Classifica o equipamento do corpo, da mochila e do depósito | 🤖 por botão |
| Progresso | Treinador: mostra os 3 próximos passos que mais rendem | 🤖 por botão |
| Rotina | Bestiário, Invasão, caçada offline e prey | 🤖 por botão; TOP 100 da Invasão e fila do Bestiário seguem sozinhos, se ligados |
| Mercado | Sugere preço, anuncia e acompanha as vendas | 🤖 por botão (**foi o motivo citado no banimento**) |
| Melhorias | Procura no Mercado peças melhores que as suas | 🤖 compra por botão |
| Forja | Simula os planos de forja e ordena por ganho | 🤖 por botão |
| Aguentar | O que vestir para sobreviver a um mapa ou boss | 🤖 por botão |
| Sobrevivência | Robô que joga o modo Sobrevivência | 🤖 sozinho, se ligado |
| PvP | Ranqueada e preset de PvP | 🤖 por botão |
| Radar | Ranking de mapas por XP, ouro e loot | não |

## Telas

Imagens feitas numa página de demonstração, com dados de exemplo.

| Status | Magia | Progresso |
|---|---|---|
| ![Status](docs/prints/estado.png) | ![Magia](docs/prints/magia.png) | ![Progresso](docs/prints/treinador.png) |

| Rotina | Auto Hunt | Scan |
|---|---|---|
| ![Rotina](docs/prints/progresso.png) | ![Auto Hunt](docs/prints/autohunt.png) | ![Scan](docs/prints/scan.png) |

| Equip | Forja | Melhorias |
|---|---|---|
| ![Equip](docs/prints/equip.png) | ![Forja](docs/prints/forja.png) | ![Melhorias](docs/prints/melhorias.png) |

| Mercado | Sobrevivência | Radar |
|---|---|---|
| ![Mercado](docs/prints/mercado.png) | ![Sobrevivência](docs/prints/arena.png) | ![Radar](docs/prints/radar.png) |

## Como funciona

- Um arquivo só: `tibidle-helper.user.js`, sem dependências.
- Lê as mensagens do WebSocket que o próprio jogo recebe e os catálogos públicos (magias, mapas, itens).
- Os cálculos ficam em trechos separados por marcadores `/* @@NOME-INICIO */ … /* @@NOME-FIM */`, testáveis fora do navegador.
- As configurações ficam no `localStorage` do navegador.

## Instalar

1. Instale o Tampermonkey.
2. Abra [`tibidle-helper.user.js`](tibidle-helper.user.js) e clique em **Raw**.
3. Confirme a instalação e abra o jogo.

## Testes

Precisa só do Node:

```sh
node --check tibidle-helper.user.js
for f in testes/*.test.js; do node "$f" || exit 1; done
npx --yes eslint@10 --no-config-lookup -c eslint.config.mjs tibidle-helper.user.js
```

## Créditos

Os setups da comunidade trazem o nome de quem os publicou. Tibidle, nomes e imagens do jogo pertencem aos seus donos.
