# Simulador de caçadas

Fica fora do helper, por decisão do dono em 09/12. O dono pergunta e o Claude roda. Node puro, sem dependências.

## Perguntas prontas

```sh
# 1. Onde ganhar mais xp sem morrer: todas as caçadas liberadas × lures × setups (preset, gravados e Discord/mural)
node testes/simulador/consultas.js cacadas --conta xunda                        # ~45 min, 1.700 combinações
node testes/simulador/consultas.js cacadas --conta xunda --cacada 222,233 --lures todas --setups tudo

# 2. Melhor peça do Mercado para aguentar uma caçada (peças de carga ficam de fora)
node testes/simulador/consultas.js item --conta xunda --cacada 222 --lure 4 [--vocacao DRUID] [--slot armor] [--orcamento 3000000]

# 3. Onde cai um item e quanto tempo leva
node testes/simulador/consultas.js drop --item "soul orb" --conta xunda

# Uma simulação avulsa
node testes/simulador/cacada.js --cacada 233 --lure 4 --horas 2 --sementes 5
```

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

1. Baixe o chunk novo (`b8606-*.js`) e rode o `jogo.test.js`. Se um nome minificado mudou, ajuste a tabela `GANCHOS`.
2. Baixe de novo `play.tibidle.com/wiki/database` em `sim-cache/` e rode `node testes/simulador/ferramentas/montar-dados.js` e `node testes/simulador/montar-loot.js`.
3. Para atualizar a conta: grave o shell (roster) e uma caçada nova, e aponte o `contas.js` para eles.

Diário completo: `docs/plans/2026-12-09-simulador-progresso.md`.
