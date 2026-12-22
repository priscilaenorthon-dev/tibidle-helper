# Tibidle Helper — guia para o Claude Code

Userscript de arquivo único (`tibidle-helper.user.js`, Tampermonkey, `@run-at document-start`) para o jogo idle
**Tibidle** (https://play.tibidle.com). O dono fala português; responda e comente o código em português.

## Arquivos
- `tibidle-helper.user.js` — o script inteiro. Seções testáveis entre marcadores `/* @@NOME-INICIO */ … /* @@NOME-FIM */`
  (EQUIP-PURO, MAGIA, MODELOS, PROGRESSO, MERCADO, DIAGNOSTICO, ARMAZEM, PERFIS, ARENA-PURO, PVP-PURO, TREINADOR-PURO, NOMES-PURO, INVSIM-PURO…). A aba Evento (Halloween 2026) saiu na 2.42.0.
  Trilho (2.67.0): **▤ Progresso = o treinador** (10 especialistas + 3 próximos passos; era o Analisador) e **⚑ Rotina** (o Progresso
  antigo: Bestiário, Invasão, Offline, Prey).
- **Itens chegam como código (UUID) desde 15/12/2026** (2.77.0): `NOMES` traduz na entrada e na saída; no resto do helper, item é sempre nome.
- `docs/protocolo-treinador.md` — mensagens do socket das ações do treinador (prey, bênçãos, Selo, Silas, Invasão, ampulheta) e os
  `data-testid` das telas do jogo que ele abre.
- `TIBIDLE.md` — base de conhecimento do jogo e histórico de versões (§13 protocolo WebSocket, §15 regras atuais da wiki,
  seções "2.11.0"/"2.11.1" no fim). As §1–9 são de antes do wipe de 18–19/09.
- `docs/teste-ao-vivo-2.11.md` — **roteiro de teste com a conta logada**, em ordem segura. Siga-o.
- `docs/teste-ao-vivo-2.35.md` — **roteiro do Log na nuvem** (2.35): quando o dono chegar em casa e atualizar os 3 navegadores,
  o Claude confere no Supabase (projeto `ysuiabhylwafhdsjqdjd`, schema `tibidle`, só leitura) as 3 contas, a carga, a batalha
  por minuto e começa a análise pelas mortes do Druida. Pendente desde 29/10.
- `testes/simulador/` — **simulador de caçadas** (09/12; fora do helper, por decisão do dono): o dono pergunta, o Claude roda
  (`consultas.js cacadas|item|drop --conta xunda …`). Guia em `testes/simulador/LEIA.md`, relatório em `docs/simulador-relatorio-2026-12-09.md`,
  diário em `docs/plans/2026-12-09-simulador-progresso.md`. Os testes dele ficam fora do CI (precisam dos dados da conta em `.playwright-mcp/`).
- `testes/*.test.js` — cerca de 930 testes em node puro (sem dependências), fixtures públicas em `testes/fixtures/` (os 5 de `int-calibracao` usam `data/scans-30-09.json`, dado da conta fora do git — sem ele, pulam).

## Comandos
```sh
node --check tibidle-helper.user.js
for f in testes/*.test.js; do node "$f" || exit 1; done
npx --yes eslint@10 --no-config-lookup -c eslint.config.mjs tibidle-helper.user.js   # 0 erros esperado
```
O CI (`.github/workflows/testes.yml`) roda os três e confere `@version` do cabeçalho = `const VERSAO`.
Ao mudar comportamento: suba as duas versões juntas e registre no fim do `TIBIDLE.md`.

## Regras do dono (não quebrar)
- Nada que envia comando ao jogo dispara sozinho — só por botão (2 toques nas ações caras). Exceções: Auto Hunt, Scan e o TOP 100 da
  Invasão (2.72.0: inscrição, preset e compra de buffs) quando o dono liga. Abas Rotina (⚑) e Diagnóstico são só leitura; o ▤ Progresso (treinador, 2.67.0) age só por botão, com 2 toques no que
  custa ouro/coins, troca de mapa ou sobe a lure (dono, 27/11: "o treinador pode fazer tudo").
- **Teste ao vivo: carta branca** (decisão do dono em 30/09). O Claude pode testar sozinho no navegador do Playwright
  (MCP `playwright`, perfil `.playwright-mcp` com Tampermonkey) ou no Chrome do dono, e rodar qualquer item 🟡/🔴 do roteiro
  (aplicar magia, equipar, Auto Hunt, Scan, anunciar no mercado) sem pedir confirmação. Relatar depois o que fez e o que mudou.
- O jogo aceita **uma conexão por conta**: logar no Playwright derruba a sessão do Chrome do dono (e vice-versa). Isso é
  aceito; só avisar na resposta quando acontecer.
- Nunca peça nem digite a senha do Google do dono.
- Termos do jogo (seção 4) proíbem automação; o dono decidiu manter o Auto Hunt conscientemente.

## Estado do teste ao vivo (29/09)
Confirmado com a conta logada (Status → DIAGNÓSTICO): perfis do servidor, worldToken, skills `melee/distance/magic`,
`keyBag {nome:n}`, `meta.huntBestiary`, prey, `frame.analyzer`, `inventory[].protected`, `ended.summary`, e o painel de
venda (`sell-check-<nome>` = `<span class="s-sellp-check">✓</span>`). Itens 0–5 do roteiro ok.
**Itens 6, 7 e 8 feitos em 15/10** (`docs/resultado-2.18.md`): Auto Hunt desmarcou equipamento e voltou à caçada; Scan 2 mapas
devolveu mapa, lure e kits; anúncio + REVISAR + cancelar no Mercado conferidos no jogo. Falta só RESGATAR com venda real.
Venda no NPC e itens do depósito só na cidade — não tirar o dono da caçada para isso.
Regras do Mercado decididas pelo dono: mesmo item (forjado: mesma raridade, refino E os mesmos atributos nos encaixes —
06/10, "itens com status têm mais valor"); preço = menor anúncio de outro vendedor − 1; sem concorrente = média de 30 dias
(só empilhável; cópia sem igual = o dono digita); nunca abaixo do NPC após a taxa de 5 %; nada re-anuncia sozinho.
