# Simulador de caçadas

Fica fora do helper, por decisão do dono em 09/12. O dono pergunta e o Claude roda. Node puro, sem dependências.

## Perguntas prontas

```sh
# 1. Onde ganhar mais xp sem morrer: todas as caçadas liberadas × lures × setups (preset, gravados e Discord/mural)
node testes/simulador/consultas.js cacadas --conta xunda                        # ~45 min, 1.700 combinações
node testes/simulador/consultas.js cacadas --conta xunda --cacada 222,233 --lures todas --setups tudo
node testes/simulador/consultas.js cacadas --conta xunda --por lucro          # ordena e confirma pelo lucro/h (18/12)

# 2. Melhor peça do Mercado para aguentar uma caçada (peças de carga ficam de fora)
node testes/simulador/consultas.js item --conta xunda --cacada 222 --lure 4 [--vocacao DRUID] [--slot armor] [--orcamento 3000000]

# 3. Onde cai um item e quanto tempo leva
node testes/simulador/consultas.js drop --item "soul orb" --conta xunda

# Uma simulação avulsa
node testes/simulador/cacada.js --cacada 233 --lure 4 --horas 2 --sementes 5
node testes/simulador/cacada.js --conta shamanbr --cacada 255 --lure 1 --horas 0.5 --sementes 3
```

## Qualquer conta: o relatório do helper (18/12, 2.81.0)

Na aba **Status** do helper, o botão **RELATÓRIO P/ SIMULADOR** baixa `tibidle-sim-<conta>-AAAA-MM-DD-HHMM.json`. Gere caçando, para o arquivo levar a ficha do frame e os últimos 10 min (a fita recomeça quando muda a caçada, a lure ou as magias, ou quando a contagem de ondas volta — 2.81.3). O arquivo traz:
- o `state.party` cru do frame: equipamento com Forja e imbuements, skills com bônus, kit com mana e recarga, cds, poções, posição;
- o roster do shell, os presets, o battleConfigs e o meta (bestiário, prey, xpBoost);
- Legado, Loyalty e as medidas do helper (danos, regen, dano por mapa);
- uma gravação no formato `grav-*.json`.

O `contas.js` procura o mais novo de cada conta em `.playwright-mcp/`, em `~/Downloads` e em `TIBIDLE_RELATORIOS`, e prefere esse relatório às fontes antigas. `SIM_FONTE=antiga` volta às fontes antigas. `--conta caminho.json` usa um arquivo específico. O `relatorio.test.js` confere que o relatório da XundaBr dá a mesma party e a mesma simulação que as fontes antigas.

O chunk de regras é o mais novo de `.playwright-mcp/b<id>-DD-MM.js`. Em 18/12 a biblioteca saiu do chunk 8606 (módulo 28606) e foi para o chunk 9547 (módulo 19547): o `jogo.js` acha o id sozinho. O build de 18/12 trouxe duas mudanças:
- a comida (`comidaBonus`: skills, dano/redução por elemento, proteção mágica, vida, mana, regen), que a ficha passa adiante quando o frame traz;
- os selfMods (Blood Rage e Sharpshooter desligam a mitigação; Protector 65/85 %).

Todas aceitam `--json` e `--saida arquivo.json`. O `cacadas` aceita `--de arquivo.json`, que refaz só a confirmação em cima de uma triagem salva.

## Quando uma caçada conta como segura

Uma caçada é segura quando o limite de 95 % de `riscoAjustado` (as mortes simuladas × 2) fica em até 1 morte a cada 24 h, o limite que o dono escolheu. Isso pede pelo menos 144 h simuladas sem morte, então o `cacadas` trabalha em duas etapas:
1. uma triagem curta;
2. uma confirmação longa só nas combinações do topo.

O fator 2 vem do Histórico real: houve 9 mortes em 23,8 h, e o motor previu 4,1–5,4 nas mesmas condições (razão 1,7–2,2, conforme as horas simuladas; remedido em 09/12 à noite). A causa não foi achada; o diário lista o que foi conferido e o que ficou em aberto.

## Arquivos

| arquivo | o que faz |
|---|---|
| `jogo.js` | Fórmulas oficiais, carregadas do código do jogo (módulo 28606 do chunk 8606). Os nomes minificados ficam isolados em `GANCHOS`. |
| `cacada.js` | O motor, com passo de 100 ms. Expõe `simular`, `lote`, `entradaDaGravacao` e `risco`. |
| `geometria.js` | Formas das áreas: as do OpenTibia e as magias da party. |
| `itens.js` | Vestir e tirar peças, e listar os candidatos. Peça de carga fica fora por padrão. |
| `contas.js` | Monta a ficha das contas (XundaBr; u2tag aproximada). |
| `consultas.js` | As 3 perguntas, rodadas em vários processos. |
| `validar.js` | Compara o simulado com as gravações e com o Histórico. |
| `montar-loot.js` | Gera o `loot-por-cacada.json`. |
| `dados/` | Monstros (wiki + forma do OpenTibia), caçadas, magias e itens. Regenerados por `ferramentas/`. |

Os dados das contas ficam fora do git, em `.playwright-mcp/`:
- gravações `grav-*.json`;
- `shell-xunda-09-12.json`, `hist-xunda-09-12.json` e `mercado-09-12.json`;
- o chunk `b8606-08-12.js`;
- o cache bruto da wiki e do OpenTibia em `sim-cache/`.

Sem esses arquivos, os testes que dependem deles são pulados.

## Testes

```sh
for f in testes/simulador/*.test.js testes/simulador/ferramentas/*.test.js; do node "$f" || break; done
HISTORICO=1 node testes/simulador/cacada.test.js      # refaz as 11 sessões do Histórico (~20 min)
```

## Quando o jogo atualizar

1. Baixe o chunk novo (o da biblioteca de regras: o que tem `bloodRageProtector`; salve como `.playwright-mcp/b<id>-DD-MM.js`) e rode o `jogo.test.js`. Se um nome minificado mudou, ajuste a tabela `GANCHOS`.
2. Baixe de novo `play.tibidle.com/wiki/database` em `sim-cache/` e rode `node testes/simulador/ferramentas/montar-dados.js` e `node testes/simulador/montar-loot.js`.
3. Para atualizar a conta: grave o shell (roster) e uma caçada nova, e aponte o `contas.js` para eles.

Diário completo: `docs/plans/2026-12-09-simulador-progresso.md`.

## Prova ao vivo (18/12)

1. `node testes/simulador/prever.js <relatório.json> <caçada> <lure> lista`: lista os setups (o preset do relatório e os do Discord/mural).
   Depois rode com o número do setup. Sai a média por hora (8 × 1 h) e a faixa de 80 % em 4 min (40 rodadas).
2. Cace e baixe o relatório de novo (a fita guarda até 10 min). `node testes/simulador/vivo.js <relatório.json>` compara o real
   com o motor nas MESMAS ondas e dá a exatidão por grupo (ritmo, gasto, dano, mana).
- Gasto real = Σ `suppliesGold` da party entre a 1ª e a última onda da janela. Até 18/12 usava o `analyzer.suppliesGold`, que começa
  antes da 1ª onda e saía 3–7 % acima. Em sessões de 20 h do Histórico da ShamanBr o motor bate com ±0,2 %.
- Risco: o fator 2 foi conferido também no Histórico da ShamanBr (149 h, 0 mortes, 0,9 esperada bruta); ver o comentário de FATOR_RISCO.
