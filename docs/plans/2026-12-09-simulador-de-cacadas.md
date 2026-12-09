# Simulador de caçadas — plano (09/12/2026)

Pedido do dono (09/12): um ambiente de teste para as caçadas, como o da Sobrevivência, que diga **onde ganhar mais xp sem
morrer**, **que arma ou peça comprar para cada personagem**, **quais caçadas dão os itens bons** e que **confira sempre buffs e
debuffs**. O dono: "o lucro é sorte do servidor, mas o xp, com todos os dados, dá para ter com exatidão"; "é só fazer engenharia
reversa".

## 1. O que dá para prever, e com que precisão

| Pergunta | Precisão esperada | Por quê |
|---|---|---|
| XP por abate | exata | xp do monstro (API) × bônus conhecidos (prey, boost, Selo `abundante`) |
| Abates/h → xp/h | média de 1 h dentro de ~3 % | o dano das magias é sorteado (curva normal) e a ordem dos monstros na onda muda; a média converge, uma sessão isolada varia |
| Risco de morte | probabilidade por hora (ex.: "1 morte a cada 12 h") | o dano dos monstros é sorteado a cada golpe; a morte é a cauda da distribuição |
| Gasto (poções, runas, munição) | dentro de ~5 % | segue a vida perdida e a mana gasta, que o motor calcula |
| Loot | média de longo prazo | sorteio do servidor; dá a média por hora e quanto tempo até um item raro |

"Exatidão perfeita" no xp vale para a **média**: com o motor certo, 1 hora simulada e 1 hora real ficam a poucos % uma da outra, e
quanto mais horas, mais perto. Uma sessão real de 20 min pode sair 5–10 % acima ou abaixo por pura sorte — no jogo também.

## 2. O que já temos (levantado pelos 5 agentes em 09/12)

**Do próprio jogo (engenharia reversa do código do navegador, módulo 28606 do chunk 8606):** as fórmulas oficiais — dano de
magia e cura (`formula.min/max` com nível, ML, skill, ataque; sorteio `normal`, não uniforme), ataque básico (melee
`0,085 × ataque × skill + nível/5`, distância `0,09 ×…`), crítico, armadura, resistências, bloqueio pelo escudo, mitigação
(`tH`), vida/mana por nível (`tb`), regen, bônus de party, loyalty, imbuements, bestiário, forja, e as tabelas do Selo
(buffs `abundante`, `rico_t1/t2`, `dano_grupo`, `reducao_dano`…; debuffs `ferozes`, `resilientes`, `resistentes`, `sedentos`,
`saqueados`). A tela de Status do jogo usa essas mesmas funções.

**Da wiki oficial (`tibidle.com/wiki`, base pública `/wiki/database`):** os **253 monstros das caçadas com os ataques completos**
(mín./máx., chance, intervalo, corpo a corpo / área / alvo), armadura, defesa, mitigação, cura, velocidade; 70 magias e runas
com recarga, trava de grupo, área e alcance; as regras do combate:
- até 8 criaturas por turno, nas casas em volta do Knight; a próxima leva só com a arena vazia + 10 s de portal;
- corpo a corpo e alvo único de criatura **sempre no Knight**; área fere quem está nas casas cobertas;
- cada personagem decide nesta ordem: básico a cada 2 s → 1º slot de ataque pronto (recarga + grupo 2 s + mínimo de criaturas
  ao alcance da forma) → suporte → cura (uma por vez, grupo 1 s) → poção de mana; poção e runa dividem 1 s de descanso;
- a mana vai primeiro ao ataque, depois ao suporte; a cura fica com o resto.
Tudo em `docs/regras-combate-wiki.md` (761 linhas, com a fonte de cada regra).

**Medido nas gravações (frames do servidor):**
- a party bate na criatura viva de **menor id** (a que nasceu primeiro) até ela morrer — 196 de 196 golpes;
- cada ataque de criatura tem relógio próprio de ~2 s, com a chance da wiki;
- no Shadow Nexus a onda é 3 Angry Demon + 1 de cada outra espécie (lure 4), 25 s para limpar, ~36 s por ciclo;
- golpe corpo a corpo no Knight ≈ 0,56 × o sorteio da wiki depois das defesas; nenhum crítico de monstro;
- as **áreas** dos monstros têm 3 formas diferentes (party inteira, só a fila de trás, só em volta do Knight).

**Dados para conferir o simulador:** 212 sessões ≥ 1 h da u2tag no Histórico, 560 sessões das 3 contas, 50 mortes com os
últimos golpes, 76 sessões reais do mural, e a gravação nova de 09/12 (abaixo).

## 2b. A geometria dos monstros é pública (OpenTibia) — achado de 09/12

O Tibidle usa as fichas de monstro do OpenTibia (Canary/TFS, públicas no GitHub) e muda os números de dano. Conferido em Fury e Demon:
mesma chance, intervalo e forma (`radius`, `length`, `spread`, `range`, `target`) da Canary, com o dano da wiki do Tibidle (igual ao
catálogo da Sobrevivência). Ataques próprios do Tibidle (`gfbfisico`, `largeredring`) e ataques tirados (lifedrain do Demon) aparecem
só na wiki. Regra do motor: dano/chance da wiki do Tibidle + forma da Canary pelo par tipo+chance; o que não casar, medir na gravação.
Com isso as gravações novas deixam de ser necessárias: servem só para conferir.

## 3. O que ainda falta medir (engenharia reversa a completar)

1. **Forma exata de cada área de monstro** — a gravação de 09/12 já tem a posição de todos (`state.party[].pos`,
   `state.active[].pos`): resolve.
2. **Tamanho da onda por lure** (1 a 4) e a composição quando há várias espécies — gravar 5 min em cada lure.
3. **Fórmula da armadura/bloqueio do Knight** — a ficha de equipamento está na gravação; conferir contra o motor do jogo.
4. **Loot**: `chance/100.000` com ou sem o `lootMult 0,7` da base — separar pelo Analyzer de uma sessão longa.
5. **Regen natural** de vida/mana por vocação.
6. O servidor pode ter alguma regra que o cliente não tem: só a comparação com sessões reais mostra.

## 4. Etapas

**E0 — Coleta (1 sessão; opcional depois do achado 2b).** Gravações curtas, só escutando (nada é enviado ao jogo), na conta que já estiver logada no
Playwright: Shadow Nexus lure 1–4 (5 min cada), Paladino na caixa direita (5 min), 2 caçadas de nível médio. Gravar junto a
ficha completa (equipamento, skills, prey, Selo, boost, imbuements, bestiário). ✅ 1ª gravação feita: XundaBr, Shadow Nexus,
lure 3, 10 min, 2.096 frames, `.playwright-mcp/grav-sn-09-12.json`.

**E1 — Motor (2–3 sessões).** `testes/simulador/cacada.js` em node, passo de 100 ms, como o da Sobrevivência:
- fórmulas tiradas do código do jogo (o mesmo arquivo 8606, carregado como hoje no `sim.js`);
- monstros da wiki; caçadas, lures e loot da API; regras da barra pela wiki;
- entrada = a ficha real de cada conta (lida do jogo) + preset (barra + formação) + caçada + lure + modificadores;
- saída = xp/h, abates/h, dano tomado por personagem e elemento, gasto, vida mínima, mortes, loot esperado.

**E2 — Validação (1–2 sessões).** Repetir as gravações no motor e comparar golpe a golpe; depois as 212+ sessões do Histórico.
Meta: xp/h médio dentro de 3 %, dano tomado dentro de 10 %, mortes na mesma ordem de grandeza. Cada diferença vira um teste
(`testes/simulador/*.test.js`) e uma correção — é aqui que a engenharia reversa termina.

**E3 — Busca de caçada (1 sessão).** Para cada conta: todas as caçadas liberadas × lure × setups (Discord + mural + gerados) ×
formação. Ranking por xp/h com risco de morte abaixo de um limite (o dono escolhe: ex. 1 morte a cada 24 h, porque joga offline).

**E4 — Equipamento e compras (1 sessão).** Peças do Mercado e do catálogo: quanto cada uma muda xp/h e risco em cada conta, e o
preço. Resultado: "compre X para o Druida: +6 % de xp no Shadow Nexus, risco de morte cai pela metade, 300 mil". Regra do dono:
peças fixas, nada de item de carga.

**E5 — Drops (1 sessão).** Para um item desejado: em que caçada cai mais por hora no nível da conta, e quanto tempo leva.

**E6 — Sempre correto.** A cada abertura do helper: comparar `/hunts/select`, `/spells`, a base da wiki (`version`) e o código do
jogo (nome/hash dos arquivos) com a última vez; se mudou, avisar e rodar de novo a validação. O helper passa a **anotar os
modificadores ativos** (prey, Selo, boost, imbuements) junto com cada sessão, porque o Histórico do jogo não guarda isso.
Eventos globais (+50 % de skill etc.) só aparecem no Discord: entram pela varredura.

**E7 — Uso.** O simulador NÃO entra no helper (dono, 09/12): fica em `testes/simulador/` e o Claude roda quando o dono pede
(ex.: "melhor item do Mercado para a XundaBr aguentar a caçada X sem morrer"), respondendo com a simulação.

## 5. Como os agentes trabalham

- Coleta ao vivo: só eu, uma conta por vez (o jogo aceita uma conexão por conta; dois agentes no mesmo navegador se atrapalham).
- Em paralelo, sem tocar no jogo: um agente no motor, um na validação, um nos dados (wiki/API/diferenças), um na busca.
- Toda regra nova entra com a fonte (código do jogo, wiki ou medida) e um teste.

## 6. O que preciso do dono

1. Liberar as gravações curtas (E0) — só escutam; a conta logada no Playwright pode ser derrubada no Chrome dele.
2. Para medir a lure: subir e descer a lure na caçada durante as gravações (o dono não gosta de baixar lure — confirmar).
3. O limite de risco aceitável (ex.: 1 morte a cada 24 h).

## 7. Riscos

- O servidor pode ter regra própria que o código do navegador não mostra — a validação E2 pega isso.
- Os nomes das funções no código do jogo mudam a cada atualização — localizar pelo comportamento, como já fazemos no simulador da
  Sobrevivência.
- Termos do jogo (seção 4) proíbem automação; o simulador só lê, mas usa os mesmos dados.
