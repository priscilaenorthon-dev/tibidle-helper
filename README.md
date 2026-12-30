# Tibidle Helper: userscript para o jogo Tibidle

**Tibidle Helper** é um script gratuito para [Tampermonkey](https://www.tampermonkey.net/) que acrescenta um painel em português ao **Tibidle** (play.tibidle.com), o jogo idle de navegador inspirado em Tibia. Ele ajuda a escolher **magias por mapa, melhores caçadas (hunts), equipamentos, forja, imbuements, bosses, bestiário e preços do Mercado**.

*Tibidle Helper is a free Tampermonkey userscript for Tibidle, the Tibia-inspired idle browser game: hunt ranking, spell setups, gear, forge, market prices, bestiary and auto hunt. Interface in Portuguese.*

Projeto de fã, sem ligação com a equipe do Tibidle. As funções marcadas com 🤖 enviam comandos ao jogo.

**Ir para:** [O que faz](#o-que-cada-aba-faz) · [Telas](#telas-do-tibidle-helper) · [Instalar](#como-instalar-o-tibidle-helper) · [Perguntas](#perguntas-frequentes)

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
| Mercado | Sugere preço, anuncia e acompanha as vendas | 🤖 por botão |
| Melhorias | Procura no Mercado peças melhores que as suas | 🤖 compra por botão |
| Forja | Simula os planos de forja e ordena por ganho | 🤖 por botão |
| Aguentar | O que vestir para sobreviver a um mapa ou boss | 🤖 por botão |
| Sobrevivência | Robô que joga o modo Sobrevivência | 🤖 sozinho, se ligado |
| PvP | Ranqueada e preset de PvP | 🤖 por botão |
| Radar | Ranking de mapas por XP, ouro e loot | não |

## Telas do Tibidle Helper

Imagens feitas numa página de demonstração, com dados de exemplo.

| Status | Magia | Progresso |
|---|---|---|
| ![Status da caçada no Tibidle](docs/prints/estado.png) | ![Setup de magias por mapa no Tibidle](docs/prints/magia.png) | ![Próximos passos para subir de nível no Tibidle](docs/prints/treinador.png) |

| Rotina | Auto Hunt | Scan |
|---|---|---|
| ![Bestiário e Invasão no Tibidle](docs/prints/progresso.png) | ![Auto Hunt no Tibidle](docs/prints/autohunt.png) | ![Comparação de mapas do Tibidle por XP e ouro](docs/prints/scan.png) |

| Equip | Forja | Melhorias |
|---|---|---|
| ![Ranking de equipamentos do Tibidle](docs/prints/equip.png) | ![Simulador de forja do Tibidle](docs/prints/forja.png) | ![Melhorias de equipamento no Mercado do Tibidle](docs/prints/melhorias.png) |

| Mercado | Sobrevivência | Radar |
|---|---|---|
| ![Preços do Mercado do Tibidle](docs/prints/mercado.png) | ![Modo Sobrevivência do Tibidle](docs/prints/arena.png) | ![Ranking de hunts do Tibidle](docs/prints/radar.png) |

## Como funciona

- Um arquivo só: `tibidle-helper.user.js`, sem dependências.
- Lê as mensagens do WebSocket que o próprio jogo recebe e os catálogos públicos (magias, mapas, itens).
- Os cálculos ficam em trechos separados por marcadores `/* @@NOME-INICIO */ … /* @@NOME-FIM */`, testáveis fora do navegador.
- As configurações ficam no `localStorage` do navegador.

## Como instalar o Tibidle Helper

1. Instale o Tampermonkey.
2. Abra o [Tibidle Helper no Greasy Fork](https://greasyfork.org/pt-BR/scripts/613719-tibidle-helper) e clique em **Instalar este script**.
3. Confirme a instalação e abra o jogo.

## Perguntas frequentes

**Qual é a melhor hunt para o meu nível no Tibidle?**
A aba Radar ordena os mapas por XP, ouro e loot, usando o dano dos seus 4 personagens.

**Quais magias usar em cada mapa?**
A aba Magia traz setups prontos para Cavaleiro (Knight), Paladino (Paladin), Feiticeiro (Sorcerer) e Druida (Druid), incluindo os publicados pela comunidade.

**Como saber o que melhorar primeiro?**
A aba Progresso mostra os 3 próximos passos que mais rendem.

**Funciona em qual navegador?**
Foi feito para navegadores com Tampermonkey, como o Chrome.

## Testes

Precisa só do Node:

```sh
node --check tibidle-helper.user.js
for f in testes/*.test.js; do node "$f" || exit 1; done
npx --yes eslint@10 --no-config-lookup -c eslint.config.mjs tibidle-helper.user.js
```

## Créditos

Os setups da comunidade trazem o nome de quem os publicou. Tibidle, nomes e imagens do jogo pertencem aos seus donos.
