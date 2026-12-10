# Simulador de caçadas — diário de trabalho

Plano: `docs/plans/2026-12-09-simulador-de-cacadas.md`. Decisões do dono (09/12 ~01:40): risco aceito 1 morte/24 h; entrega = simulador em `testes/simulador/`, rodado pelo Claude a pedido do dono; XundaBr é conta de teste (pode morrer — comprar bênçãos —, trocar de caçada, gastar até 3 M).

## Estrutura
- `testes/simulador/dados/` — monstros (wiki + forma do OpenTibia), caçadas, magias.
- `testes/simulador/jogo.js` — fórmulas oficiais carregadas do código do jogo (módulo 28606 do chunk 8606).
- `testes/simulador/cacada.js` — o motor (passo de 100 ms).
- `testes/simulador/validar.js` — compara com gravações e Histórico.

## Andamento
- 09/12 01:40 — início. Gravação de referência: `.playwright-mcp/grav-sn-09-12.json` (XundaBr, SN lure 3, 10 min, 2.096 frames).
- 09/12 ~02:00 — 3 agentes: dados (monstros+Canary, caçadas, magias → `testes/simulador/dados/`), fórmulas do jogo (`testes/simulador/jogo.js`),
  medidas da gravação com posições (`testes/simulador/dados/medidas-sn-09-12.*`).
- Lure do Shadow Nexus (tela do jogo): Normal 3 · Médio 5 · Difícil 7 · Extremo 8 criaturas.
- 2ª gravação: `.playwright-mcp/grav-sn-l4-09-12.json` (SN Extremo, 10 min, 2.581 frames, sem morte).
- Dono (09/12): entregar só testado; ele vai pedir lotes ("testa 50 caçadas com a XundaBr") e o Claude simula e analisa.
- 3ª gravação: `.playwright-mcp/grav-draken-l4-09-12.json` (Draken Walls 192, setup Satsuyuki, Extremo, 10 min, 2.056 frames, sem morte).
- Agente de dados PRONTO: `testes/simulador/dados/{monstros,cacadas,magias,contradicoes}.json` + `ferramentas/montar-dados.js` (+ teste 10/10).
  400 criaturas, 135 caçadas (lure → criaturas por turno bate com a wiki em todas), 1.364 ataques (787 forma exata, 452 Canary, 125 sem forma).
- Agente de medidas PRONTO: `testes/simulador/dados/medidas-sn-09-12.{json,md}`. ATENÇÃO: a 1ª gravação é quase toda lure 2 (5 criaturas)
  e o kit antigo. Achados com certeza alta: o jogo manda as casas de cada área; formas Canary batem casa a casa; criaturas nascem nas
  8 casas vizinhas do Knight; alvo = menor id; relógios de 2 s (magia e básico) compartilhados; escolha = 1ª do kit pronta com mana e
  criaturas ≥ mínimo; corpo a corpo = 0,753 × sorteio − 46 (≤0 = bloqueado); regen mana/s K10 P14 S14 D11, vida ~20/s; Mana Potion 75–125.
- 4ª gravação: `.playwright-mcp/grav-zao-l4-09-12.json` (Otherworld Zao 233, setup Vokimzinho, Extremo, 10 min, ~2.280 frames, SEM morte).
- Agente de fórmulas PRONTO: `testes/simulador/jogo.js` + `jogo.test.js` (16 ok). 5.305 golpes da gravação SN dentro da faixa; erro da média:
  básico +0,4 %, magia/runa +0,7 %, cura −2 %, corpo a corpo recebido +1,7 %, magia de criatura +1,1 %. Precisa: Legado (ligado), prey
  (dano soma round(dano×%) depois da resistência; defesa tira round(dano×%) depois da mitigação) e bestiário (de meta.huntBestiary).
- Histórico da XundaBr baixado: `.playwright-mcp/hist-xunda-09-12.json` (209 sessões + 38 detalhes: as ≥30 min e as mortes; detalhe traz
  membros com preset/equipamento/stats por elemento, lure, morte). Formato: `hist_list_get {kind, cursor?}` SEM requestId (schema estrito,
  senão `invalid_message`); `hist_detail_get {id}`.
- 2 agentes rodando: motor (`cacada.js`, `validar.js`) e itens (`itens.js`, `dados/itens.json`).
- Agente de itens PRONTO: `testes/simulador/itens.js` (vestir/tirar/candidatos/descrever; recusa peça de carga por padrão), `dados/itens.json`
  (412 peças com attrs iguais aos do servidor; tabelas da Forja), `ferramentas/montar-itens.js`, `itens.test.js` 13/13.
- Mercado ao vivo (XundaBr, só leitura): `.playwright-mcp/mercado-09-12.json` — `market_catalog` (667 itens, menor preço) e `market_copies`
  por categoria (4.111 cópias com forja: armas 1180, escudos 380, elmos 492, armaduras 585, pernas 439, botas 392, amuletos 496, anéis 147).
  Mensagens aceitas sem requestId.
- 09/12 ~03:30 — Agente do motor PRONTO: `testes/simulador/cacada.js` (motor, passo 100 ms), `geometria.js` (áreas), `validar.js`
  (simulado × real nas 4 gravações), `cacada.test.js` (23 ok), `montar-loot.js` → `loot-por-cacada.json` (loot válido por caçada:
  `base` + `hunt:<id>`, `replaces` troca o ouro da base). Validação (8 sementes × 1 h, repetindo as ondas da gravação):
  | gravação | abates/h | xp/h | limpeza | dano tomado K / P / S / D | ouro gasto/h |
  |---|---|---|---|---|---|
  | SN lure 2 (kit antigo) | −0,3 % | +2,5 % | +0,9 % | −7,6 / −5,0 / −7,7 / −7,3 % | −2,8 % |
  | SN Extremo | +1,6 % | +1,5 % | −2,2 % | −2,4 / −7,0 / −8,5 / −7,2 % | −2,8 % |
  | Draken Extremo | 0,0 % | 0,0 % | +0,4 % | −2,5 / −4,4 / +2,8 / (Magic Shield) | −0,8 % |
  | Zao Extremo | −0,6 % | −2,1 % | +0,7 % | −1,1 / −17 (ruído ±13 %) / (MS) / (MS) | −4,0 % |
  Regras novas (todas com evidência nas gravações): a poção NÃO segura a runa (avalanche 0–1 s depois da poção, 677/h — a wiki
  diz o contrário); Sharpshooter NÃO bloqueia cura (132 Intense Healing do P no Draken com o buff renovado a cada 20 s);
  cada ataque de criatura tem relógio próprio (fases espalhadas; com todos juntos o Knight do Zao morria 6×/h); 1ª rolagem
  0,45–2,45 s após nascer (estimador dá 100 % nos ataques de chance 100); ataques de criatura batem casa a casa com a forma
  (1.800/1.800: feixe do OpenTibia com a âncora 1 casa à frente, círculos do TFS, gfb, largeredring); magias da party 1.530/1.531;
  XP = floor(xp × (100+%)/100) (+10 % na conta; +4 % do prey de xp do Paladino, que é da caçada 222); prey tem huntId (só vale
  na caçada dele); Heal Party = +20/2 s, Intense Recovery = +40/3 s por 60 s, Magic Shield 200 s; servidor manda frame a cada
  ~150 ms. Bug achado em `jogo.js` (não alterado): `selfModsDe` não acha o Blood Rage (id "rage") — cacada.js contorna
  (`selfModsPorNomes`/`fichaCorrigida`); sem isso o dano tomado do Knight do Zao saía −15 %.
  Em aberto: dano tomado ~5 % abaixo do real em quase todos (parte é o −1–2 % por golpe do jogo.test; o resto parece chance
  observada um pouco acima da wiki); vida mínima de P/S/D em 10 min mais funda no real (cai no p3–p17 do simulado) → o risco
  de morte do simulador é provavelmente OTIMISTA; loot ~10 % abaixo do Analyzer; composição do Shadow Nexus nas lures 1–3 é
  empírica. Histórico (`hist-xunda-09-12.json`): o campo `lure` é a lure do FIM da sessão (a de 09/12 03:32 diz 4 e passou por
  2→3→4), não serve para abates/h por lure; as barras das sessões dão os gatilhos exatos do kit antigo (usados em validar.js).
- 02:50 — Motor conferido por mim: 4 testes ok (jogo 16, itens 13, cacada 23, dados 10); 4 h simuladas em 4,6 s.
- Ficha da conta: `.playwright-mcp/shell-xunda-09-12.json` (unlockedIslands: forgotten_knowledge, pits_of_inferno, yalahar, gray_island,
  issavi, the_inquisition, otherworld, zao + tibidle_island; roster, character, account, loyalty, wallet).
- Próximo: (A) calibrar o risco de morte (o motor está otimista) e corrigir o Blood Rage no jogo.js; (B) camada de consultas
  (`consultas.js`: ranking de caçadas, melhor item do Mercado, onde dropa).
- 03:10 — 5ª e 6ª gravações: `grav-zao-l4b-09-12.json` (Zao Extremo, 2º bloco, sem morte; 20 min de Zao sem morte no total) e
  `grav-salt-morte-09-12.json` (Salt Caves 250, Northon, lure única: MORTE do Druida aos 174 s, Bashmu energia 1.200; tem `ended` e o
  `welcome` com meta). Bênçãos: `buy_all_blessings {requestId}` → 7 por 200.300 (ouro 6,91 M; gasto desde 01:40 ≈ 330 mil).
  XundaBr de volta ao Shadow Nexus Difícil com o setup do Cesanasz. Agentes rodando: risco (A) e consultas (B).
- 09/12 ~05:30 — **Calibração do risco** (agente do risco). Tudo em `jogo.js`, `cacada.js`, `validar.js`, `cacada.test.js` (31 ok).
  1. **Blood Rage** corrigido em `jogo.selfModsDe` (busca também pelo arquivo `support/blood_rage.lua`; id "rage"); contorno de
     cacada.js removido (`selfModsPorNomes` = `J.selfModsDe`). Teste novo em jogo.test e cacada.test.
  2. **Os −5 % de dano tomado eram da MEDIDA, não do motor**: `medirReal` somava o dano (e poções/curas) da última onda, que fica
     incompleta, mas as horas só contavam ciclos completos — 2–6 % do dano a mais no real (sn 3,6/6,4/5,4/5,9 % K/P/S/D; sn-l4
     3,2/5,2/5,5/5,5 %). Agora a janela para no nascimento da última onda. Conferido também, sem viés: lançamentos/s por criatura
     viva × chance da wiki = 1,02 ± 0,03 (1.532 lançamentos de chance < 100 nas 4 gravações); dano médio por golpe igual; tempo vivo
     por onda +1–5 % no simulado (não é otimista); curas das criaturas iguais (ex. Juggernaut 0,077 × 0,074/s, 632 × 646);
     **extras do Canary NÃO existem no Tibidle** (0 lifedrain/manadrain do Angry Demon em 1.500 s de criatura viva; ~150
     esperados) — o motor estava certo em ignorá-los; speed/firefield/invisible saem mas sem dano.
  3. **Relógio das criaturas (novo, G)**: uma fase por criatura e o ataque k da lista rola 300·k ms depois do corpo a corpo (mód 2 s),
     na ordem da wiki contando os sem dano (11 espécies: Juggernaut +300/+600/speed +900; Demon +300 … gfbfisico +1.500; Hellhound
     speed +2.100≡+100; Spellweaver, Warmaster, Zao). Antes cada ataque tinha fase própria. `primeirasRolagens()`.
  4. **Vale da vida medido errado no motor**: a vida mínima era lida DEPOIS da cura do mesmo tique (o frame do jogo mostra o vale).
     E a party reage no tique SEGUINTE (das curas logo após um golpe, 1/3 no mesmo frame de 150 ms e 2/3 no seguinte ≈ 100 ms;
     o evento mostra a cura antes do golpe no mesmo tique): a party age antes das criaturas em cada tique
     (`reacaoMesmoTique: true` volta ao antigo). No real a vida mínima agora usa também o hp dos eventos de golpe.
  5. Gravações novas no validar: `zao-l4b` (rates e risco) e `salt-morte` (só risco).
  | gravação | dano tomado K / P / S / D antes → depois | percentil da vida mín. real (K/P/S/D) antes → depois |
  |---|---|---|
  | SN lure 2 | −7,6/−5,0/−7,7/−7,3 → −4,9/+0,5/−3,6/−2,8 % | 36/22/8/25 → 50/68/79/50 |
  | SN Extremo | −2,4/−7,0/−8,5/−7,2 → +0,1/−3,3/−4,9/−3,3 % | 48/2/0/3 → 45/10/0/15 |
  | Draken | −2,5/−4,4/+2,8 → −2,2/−4,7/+1,0 % | 74/63/46 → 100/95/85 |
  | Zao (2 blocos) | −1,1/−17 → +1,7/−18,9 e +2,2/−18,7 % | 21/1 → 46/4 e 46/17 |
  Média dos percentis 26 → 47 (calibrado ≈ 50); sobra dispersão (Draken pessimista, P/S/D do SN Extremo otimistas). O P do Zao
  apanha −19 % nos 2 blocos (pouco dano, CV 11–13 %; a geometria confere casa a casa — sorte das rolagens do Reality Reaver a oeste).
  6. **Salt Caves** (morte real do Druida aos 174 s): motor dá 23 mortes/h bruto, Druida o que mais morre, por largeicering do
     Bashmu (1.170–1.350) — a mesma causa. Zao: bruto 0,5–1,9/h (real: 20 min sem morte no 204; Histórico 2 mortes em 1,6 h no 187).
  7. **Histórico × simulado** (`validar.historico()`, 11 sessões de SN, nível 203–205, 23,8 h, 9 mortes; cada sessão com o equip.
     do preset via itens.vestir, a barra, a formação da gravação; **prey do Knight = dano 28 % antes de 09/12 04:15 UTC, defesa
     32 % depois** — com defesa em todas o motor nunca matava o Knight, e 4 das 9 mortes reais são dele). A lure do Histórico é a
     do FIM: o tempo é repartido entre a lure final e a anterior pelos abates/h (parada 0,89 medida nas sessões de lure 2).
     Lure 2: 3 mortes reais × 0,56 esperadas (80 h simuladas por config.); lure 3 sem ambiguidade: 5 × 3,60; todas: 9 × 5,39
     (razão 1,67; se todo o tempo fosse na lure final, 9 × 17,9). Quem morre no motor bate: Knight e Druida.
  8. **FATOR_RISCO = 2** (`cacada.js`): `riscoBruto` e `riscoAjustado` (= bruto × 2) em `simular()` e `lote().estatisticas`, com
     `mortesHSup95` (limite de 95 % de Poisson), `pMorteEm24h`, `quaseMortesH` (vida < 10 %) e `mortesPorMembro` no lote. Quanto
     confiar: média do risco bem calibrada (fator 1,7–1,9 medido), mas com 9 mortes o IC do fator é ~1–3,5 e, na faixa de risco
     baixo (lure 2: motor 0,04/h, real 0,21/h), o viés medido foi 5× (3 mortes, IC 1–16). Para o filtro de 1 morte/24 h usar
     `riscoAjustado.mortesHSup95 ≤ 1/24` (pede ≥ 144 h simuladas sem morte) e desconfiar de caçada com quase-mortes frequentes.
- 09/12 ~05:00 — **Camada de consultas PRONTA**: `testes/simulador/contas.js`, `consultas.js`, `consultas.test.js` (10 ok; cacada.test 31 ok).
  - `contas.js`: XundaBr = equipamento/skills/vida do `roster` do shell (05:47, o mais novo: S e D com platinum/demonbone no lugar do
    collar of green plasma da gravação) + kit/cds/poções do último frame da gravação mais nova (Zao) + preset atual (Vokimzinho) e os
    3 presets gravados; bestiário/prey (huntId 222)/xp +10 % como o validar. u2tag = resume de 27/11 (fixture, APROXIMADA, bestiário
    parcial); ShamanBr recusa (só foto sintética). Resumo das gravações em cache no os.tmpdir().
  - `consultas.js` (CLI + biblioteca): `cacadas` (caçadas × lures × setups — preset, gravados e SETUPS_DISCORD via dcConfigDe do
    helper, com a formação do post; triagem curta e confirmação até 144 h só nas 20 melhores e na melhor de cada uma das 20 melhores
    caçadas; seguro = limite de 95 % do riscoAjustado ≤ 1/24 h; `--de` reaproveita uma triagem salva), `item` (cópias do Mercado ao
    vivo por vocação/slot; sem carga; cópia dominada e peça que não melhora nenhum número de combate saem antes de simular; triagem
    pareada, confirmação, combinações de 2–3, marca "≈" quando a diferença é ruído de Poisson), `drop` (chance por abate × abates/h
    simulados). Pool de `fork` (19 processos; lotes longos divididos em pedaços de 2 sementes; processo que morre é trocado — houve
    0xC0000096/0xC0000005 sob carga). Ranking inteiro: 1.694 combinações, ~45 min.
  - Resultado XundaBr (todas as lures, preset + gravados + comunidade): **nenhuma combinação do Shadow Nexus Extremo é segura** (a
    melhor, Padfoot, 702k xp/h, 1,0 morte/24 h estimada, limite 2,6; sempre o Druida pelo gfbfisico do Demon). Seguras no topo: SN
    lure 2 (Pepsi Twist 239 462k −95k/h; Padfoot 445k −85k/h — em +48 h com sementes novas Pepsi 310 e MRATiro morreram 1–2×, ficam
    no limite), Madareth Seal l1 (Satsuyuki, 397k −185k/h), Throne of Tafariel l4 (Satsuyuki, 344k −100k/h), Fire Portal l1 (post
    u2tag, 332k +50k/h), Green Belt l1, Throne of Bazir l1 (294k +108k/h), Draken Walls l4 (284k +74k/h).
  - Mercado no SN Extremo (preset próprio; base 148 h: 7,8 mortes/24 h, 22 de 24 do Druida): 3.274 peças de P/S/D simuladas; nenhuma
    troca nem combinação de 2–3 muda o risco além do ruído (melhor: demonbone amulet com dano_elem_terra, 39k, 6,5/24 h "≈"). O Druida
    tem 0 % de proteção física; as peças dele com proteção física (dwarven armor 5 %, legs 3 %, helmet 2 %) PIORAM em 144 h
    (7,7 → 11,0 → 22,3 mortes/24 h: perdem a resist. a fogo e as linhas do magma) — a saída é lure/formação/setup, não item.
  - Falta: rodar a u2tag com gravação nova; drop usa só a estimativa curta (sem limite de 95 %).
- 09/12 06:12 UTC — XundaBr MORREU no Shadow Nexus lure 3 (setup do Cesanasz), nível 204 → 203; ficou na cidade até 09:10. O ranking
  já dizia que SN lure 3 não é seguro para a conta. Bênçãos recompradas (7 por 199.725; gasto da noite ≈ 530 mil de 3 M).
- 09/12 ~09:20 — Conferido por mim: jogo 16, itens 13, dados 10, cacada 31, consultas 10 ok; `cacadas`, `item` e `drop` rodados à mão.
  Cache bruto (wiki, /hunts/select, /spells, Canary) movido do scratchpad para `.playwright-mcp/sim-cache/` (montar-dados e montar-loot
  apontam para lá; loot-por-cacada.json regenerado idêntico). Guia de uso: `testes/simulador/LEIA.md`.
- **Teste ao vivo do `drop` — Energy Portal (225) Extremo, 10,3 min** (`.playwright-mcp/grav-energy-l4-09-12.json`, setup do Cesanasz em
  uso): 360 abates, **7 gear wheels** (esperado pela wiki 8,0: Iron 3,388 % × 144 + Golden 0,658 % × 157 + Diamond 3,549 % × 59), soul orb
  19 (esperado ~18,6). Chance da wiki = chance real, sem o lootMult. O "gear wheel" comum (500 no NPC) cai ~40/h no Energy Portal; não é o
  "Yalahar gear wheel" da nota de 21/10 (Elites de Yalahar, ~100k no Mercado) — o aviso do agente de consultas confundiu os dois nomes. Motor com o setup real (`validar energy-l4`): abates/h +0,5 %, xp/h +0,6 %, limpeza −1,1 %,
  ciclo −0,4 %, K dano tomado +0,8 %, loot +0,1 %. EM ABERTO: fila de trás apanha mais no real (S 12 golpes de área em 10 min × ~5
  simulados; D 12, quase todos no Magic Shield) → poções de mana S/D −16 %, ouro −10 %; geometria 65/65 e posições uniformes nos dois.
  Entrou no cacada.test (35 ok, 6 gravações) sem cobrar P/S/D.
- 09/12 ~09:40 — XundaBr no **Shadow Nexus lure 2 com o Pepsi Twist (239)** — o 1º do ranking seguro — gravando para conferir xp/h e risco.
- **09/12 noite — conferência com 5 h reais + roubo de mana no motor.** Histórico 09:23–14:23 UTC (SN lure 2, Pepsi Twist, sem morte; a
  sessão seguinte segue sem morte, ~12 h no total) × `validar sn-l2-pepsi` (16 h simuladas): poções de mana/min K 40,0 × 40,5, P 24,8 ×
  25,0, S 8,9 × 9,0, D 39,7 × 38,0; dano tomado/h K 824k × 814k, P 218k × 218k, S 180k × 185k, D 182k × 186k; abates/h 641 × 648; gasto
  411k × 409k/h; loot 348k × 337k/h. O xp/h real (455k) é o simulado sem o prey de xp do Paladino (acabou; hoje P e S sem prey).
  - `cacada.js`: roubo de vida/mana dos imbuements (`leechDaFicha`, como o `a8` do chunk; % do dano que entrou, sem o Legado — regra 9 da
    wiki; chance 100 % nos 3 tiers do `/assets/v296/imbuements.json`). O crítico do Strike já vinha pelas funções do jogo (`th` no
    danoMagia/danoBasico/wand). Resumo por membro ganhou `rouboManaH`/`rouboVidaH`. Teste novo no cacada.test (40 ok).
  - Imbuements na XundaBr (SN l2, 64 h por variante): 2× Void T3 no Knight (elmo + espada) 2.404 → 732 poções/h, gasto −96k/h; Void T3
    no arco do Paladino −45k/h; Strike T3 +1 % de xp (ciclo 27,85 → 27,67 s); tudo T3 +2,5 % xp e −154k/h. Custo por carga de 20 h com o
    Mercado de 09/12 (25 rope belt 14,5k, 25 silencer claws 11,5k, 5 grimeleech wings 10k; proteção 100 %): Void T1 377k, T2 710k, T3
    950k (47,5k/h); Strike T3 ≈ 578k. **Nenhum se paga**: o Void T3 empata (96k economizados × 95k de custo no Knight), T1/T2 perdem.
    Encaixes que aceitam Void: Zaoan helmet, magic sword (2) e jungle bow; rod/wand/escudos dos magos não.
  - Prey (144 h por variante, semente 7): hoje (K defesa 32, D dano 36) 456k xp/h, 2 mortes; **K → xp 8: 12 mortes** (o treinador do
    helper sugere essa troca — errado aqui); D → xp 9: +12k xp/h, −33k/h de lucro, risco igual; P com xp 4: +17k xp/h de graça; sem prey
    nenhum: 431k, 16 mortes. A defesa do Knight é o que segura a conta no SN l2.
- **09/12 ~19:30 (local) — conta atualizada e ranking em duas versões.** Ficha nova: `shell-xunda-09-12-noite.json` (nível 206, mesmo
  equipamento) + `grav-sn-l2-noite-09-12.json` (2 min de SN l2, Pepsi Twist; presets copiados da grav-sn-l2-pepsi). `contas.js` usa a
  ficha mais nova e o prey por `SIM_PREY` (hoje = K defesa 32 + D dano 36, padrão; nenhum; manha). Bestiário: o de 09/12 manhã (nenhum
  marco fechou). Rankings (`.playwright-mcp/ranking-09-12-noite-{prey-hoje,sem-prey}.{txt,json}`, 1.172 combinações, ~10 min cada):
  - prey de hoje: o Pepsi Twist atual dá **455k** (o jogo mostrava 455,4k), −87k/h, 1 morte em 144 h (limite 1,58 → fora das seguras);
    1º seguro = **Palawar sem Magic Shield, SN l2: 453k, −47k/h, 0 em 144 h**; depois MRATiro SN l2 447k, Fire Portal l1 344k +56k.
  - sem prey: Pepsi morre já na triagem; 1º seguro = Paulo pitzer SN l2 419k −112k (7 quase-mortes); Palawar 1 morte em 144 h;
    Fire Portal l1 344k +56k sem quase-morte.
  - Aplicado às ~20:03 (local) pelo helper (Magia › Discord › shadownexus-palawar); frame conferido: kits e poções do post, formação e
    munição do preset.
- **09/12 noite (agente do risco, 2ª rodada) — por que o motor prevê ~metade das mortes.** Medido em 8 gravações (+ a nova
  `grav-sn-l2-paulo-09-12.json`, setup Paulo pitzer, 23:19 UTC, entrou no validar como `sn-l2-paulo`, prey K defesa 32 + D dano 36,
  de 40 s) e nos 19 registros de morte do Histórico (`detalhes[].sessao.morte.logs`: os últimos ~10 s do morto com o tique EXATO do
  servidor — a melhor fonte de tempo que temos; os quadros da gravação têm ~150 ms).
  1. **Fase das criaturas sai do id (NOVO no motor).** A diferença de fase do corpo a corpo entre ids consecutivos da mesma onda tem
     mediana 700 ms (p10–p90 651–765 em sn-l4, 662–747 pepsi, 661–736 zao, 665–742 draken; id pulado = 1.400/100/800 = k·700 mód 2 s)
     e (fase − 700·id) mód 2 s cai em 300–700 ms em 100 % de ~950 criaturas (6 gravações). Média de (golpe − nascimento − 700·id) mód 2 s
     = 506–530 ms, a mesma medida que dá 506–534 ms para a 1ª magia da party → 1ª rolagem em 500 + (700·id mód 2000) ms (era 450 +
     sorteio). `cacada.js` nascer()/primeirasRolagens (ATRASO_1A_ROLAGEM = 500), opção `faseCriatura: 'sorteio'` volta ao antigo; na
     repetição de gravação usa o id real (validar guarda `id` nas ondasFixas). Explica, casa a casa, o vale de 5 % do Feiticeiro no sn-l4
     (150 s: gfbfisico 819 + terra 822 + fogo 821 no mesmo quadro, lifedrain 822 +300, largeredring 824 +450 — exatamente a grade
     700·id + 300·k). Efeito no risco médio: pequeno (rajadas e mergulhos quase iguais aos do sorteio — a grade é estruturada, mas em
     média tão "junta" quanto fases independentes).
  2. **Composição da lure 2** remedida com 69 ondas (sn + pepsi + paulo + noite): nº de Angry Demon 0/1/2/3 = 7/15/26/21 (era 3/5/5/7
     de 20). Demon em 61 % das ondas (era 64 %).
  3. **Regras de cura conferidas — o motor já estava certo (nada mudou):** reação = 1 tique (morte: golpe −2.014 → cura −1.914;
     −1.010 → −909; −2.007 → −1.907; −4.011 → −3.910); gatilho respeitado (Mass Healing: menor vida no círculo ≤ gatilho em 131/131;
     UH/poção só ≤ gatilho); MH sai no 1º quadro em que pode (33/33, ~150 ms); a fila NÃO trava na 1ª cura em recarga (35/35 Heal Friend
     com o MH — slot anterior, gatilho atingido — em recarga própria); poção de vida sai com o grupo de cura ocupado (5/12 pepsi, 14/14
     zao); poção de vida tem prioridade sobre a de mana (0 de 6.876 poções de mana bebidas com a vida ≤ gatilho da de vida); não há
     exaustão entre magia de ataque e cura (36 curas no MESMO quadro de um ataque do mesmo membro em sn-l4 + pepsi); as mortes do Druida
     do Histórico (12-08 13:36, 12-07 19:03, 12-09 01:06) se explicam pelas mesmas regras: o grupo de cura dele preso no Heal Friend do
     Knight e o descanso da poção preso numa poção de mana bebida logo antes, enquanto 3–4 golpes caem em 1–2 s.
  4. **Chance e dano das criaturas:** lançamentos reais / chance da wiki somando as 5 gravações do SN = 2.026 / 2.106 = 0,96 (Angry Demon
     fogo 1,05 ± 0,06, Fury 1,2 ± 0,2, Undead Dragon terra 0,80 ± 0,07, gfbfisico 0,95 ± 0,04); dano médio por golpe igual (S 194 × 195,
     gfbfisico 317–345 × 337); casas de nascimento uniformes nas 9 gravações. Hipótese "chance acima da wiki" rejeitada.
  5. **Rajadas:** a 1ª comparação (janela de 2,0 s) dava 2–3× mais rajadas grandes no real — ARTEFATO: no quadro, dois golpes da mesma
     criatura saem 1,90–1,98 s um do outro (jitter de ~150 ms; nos registros de morte o intervalo é 1.902–2.009 ms, média 2 s), e caem na
     mesma janela; no motor são 2.000 exatos. Com 2,1 s / 3 s / 1,9 s nos dois: sn-l4 S ≥ 70 % da vida em 2,1 s 147 × 143/h, D 106 × 119/h;
     paulo e pepsi também batem. Golpes/h e dano médio iguais.
  6. **Curas a mais no Feiticeiro (pepsi): não é regra, é a amostra.** Na paulo (10 min, mesmo tipo de barra) S Ultimate Healing real
     1,80/min × sim 1,80; poção de vida do S real 0,60/min × sim 0,32 (sentido contrário ao da pepsi). Na pepsi o motor deixa o S cair de
     70–80 % para ≤ 70 % mais vezes antes do Mass Healing (MH no S a 70–80 %: real 202/h × sim 140/h; UH do S 87 × 166/h) — 12 UH reais
     contra 21,6 esperadas (p ≈ 0,02); juntando pepsi + paulo, 30 × 39,5. As 5 h reais (S 0,61 poção/min) continuam abaixo do simulado
     (0,81 → 0,73 com a fase pelo id). Vida mínima do Druida na pepsi (real 53 % × sim 44 %) e na paulo (47 × 50 %): ruído.
  7. **O que sobra (em aberto, com número):**
     a) **fila de trás apanha ~6 % a mais no real nas sessões longas** do Histórico refeitas (12-08 02:34, 11 h, lure 2: P 213k × 200k,
        S 175k × 165k, D 178k × 167k/h; 12-07 14:10 lure 3: P −6 %, S −6 %) e na paulo (−8/−9/−12 %); o Knight bate (±2 %). Chance,
        dano por golpe, geometria e casas de nascimento conferem; não achei a causa. Para a morte do Druida (cauda), 6 % de dano é muito.
     b) **Poção do Knight ausente nas mortes:** nas 4 mortes do Knight com Supreme Health Potion na barra (12-07 02:48, 12-07 14:10,
        12-08 01:28, 12-08 18:49) a poção NÃO aparece nos últimos 10 s, com o Knight ≤ 40 % por 2,3 s (01:28) e 1,5 s (18:49) seguidos
        — impossível pelas regras medidas (nas gravações a poção sai em ≤ 0,9 s, a Supreme do sn-l4 em 131–148 ms). Nas mortes de Knight
        com Great/Ultimate Health Potion (Zao 12-01, SN 11-30) a poção aparece. Sensibilidade: sem a poção do Knight, o motor vai de 8
        para 79 mortes em 24 h na config. de 12-08 18:49 (lure 3) — é a alavanca mais forte que achei, mas sem regra medida não mexi.
        Teste sugerido: gravar o Knight ≤ 40 % com Supreme em lure 3 e ver se a poção sai.
     c) **Reconstrução do Histórico:** a formação das sessões de 07–08/12 não está no Histórico (o motor usa a do sn-l4); a sessão de
        12-07 02:48 tem o Druida com 155k de dano/h × 240k simulado e poção 0,05 × 0,55/min → formação diferente. E o motor com 80 h por
        config. da lure 2 dá 0–7 mortes: as "esperadas" da lure 2 variam ±50 % só de sorte (rodada antiga 0,56; com a fase pelo id 0,2).
  8. **Mergulhos nas gravações** (episódios de vida < X %, reabre acima de X+20 %; real × esperado pelo motor nas mesmas ondas):
     < 40 %: 27 × ~23,5; < 30 %: 8 × ~5,4; < 20 %: 3 × ~1,2; < 10 %: 2 × ~0,2 — quanto mais fundo, maior a razão (cauda gorda no real,
     mas amostra de 10 min por gravação). Igual com fase sorteada ou pelo id.
  9. **Antes × depois** (validar.js, 8 sementes × 1 h repetindo as ondas; "antes" = motor do commit 21a52c2):
     | gravação | abates/h | xp/h | gasto/h | dano K / P / S / D | curas/min S (real) | poção de vida S/min (real) | percentil vida mín. K/P/S/D |
     |---|---|---|---|---|---|---|---|
     | sn-l2-pepsi antes | −0,3 % | −1,7 % | −0,3 % | −3,1/−4,3/+3,8/+0,5 % | 2,60 (1,45) | 0,81 (0,84; 5 h: 0,61) | 50/73/43/88 |
     | sn-l2-pepsi depois | −0,6 % | −2,0 % | −0,4 % | −3,1/−5,1/+3,6/+0,4 % | 2,62 | 0,73 | 57/65/43/93 |
     | sn-l2-paulo antes | −0,3 % | −2,5 % | −1,5 % | +1,0/−7,4/−9,9/−12,7 % | 1,74 (1,81) | 0,36 (0,60) | 100/23/8/39 |
     | sn-l2-paulo depois | −0,3 % | −2,7 % | −1,5 % | +0,6/−7,6/−9,0/−12,5 % | 1,80 | 0,32 | 98/35/4/42 |
     | sn-l4 antes | +1,6 % | +1,5 % | −3,5 % | +0,1/−3,3/−4,9/−3,3 % | 11,5 (12,0) | — | 38/5/0/10 |
     | sn-l4 depois | +1,6 % | +1,5 % | −3,3 % | +0,3/−2,6/−3,9/−2,5 % | 11,6 | — | 34/10/0/13 |
     Salt Caves (morte real do Druida aos 174 s; 8 × 1 h): 24,0 → 21,3 mortes/h bruto, Druida 99 → 62 de 192 → 170 (largeicering 52 → 31);
     segue "risco alto, mesma causa". As outras gravações ficam dentro das tolerâncias (cacada.test 45 ok, 8 gravações). Histórico
     (horas {2: 120, 3: 36, 4: 36} × 2 sementes): antes 9 × 4,71 = **1,91**, depois 9 × 4,11 = **2,19** (rodada curta de 80 h, a do
     teste: antes 1,67, depois 2,11). **FATOR_RISCO continua 2** (causa não achada; a razão nova não se distingue de 2).
  - Testes: cacada.test 45 ok (novo: "fase pelo id" + 4 da sn-l2-paulo, tolerância P/S/D 15 %), consultas 10, itens 13, jogo 16,
    ferramentas 10. Ferramentas de análise usadas (fora do repo, no scratchpad): rajadas por janela, composição das rajadas, curas por
    faixa de vida, intervalos entre curas, oportunidades de MH/HF, poção × grupo de cura, poção de mana × gatilho de vida, mergulhos,
    chance real × wiki, sessões do Histórico refeitas com poções e dano por membro. Opções novas no motor para análise:
    `registrarDano` agora traz [ms, dano, criatura|ataque/tipo, id, vida depois]; `registrarCuras` → `logCura` [ms, quem, alvo, nome,
    vida antes, vida depois]; validar aceita `EXTRA='{"faseCriatura":"sorteio"}'` (regras em A/B).

## 09/12, 22:36 BRT — teste ao vivo da Supreme (lure 3), pedido do dono

- **Como:** XundaBr no Shadow Nexus lure 2 com o Paulo pitzer; a barra do Knight trocada só na caçada (`update_battle_config`,
  sem mexer no preset) pela das mortes de 12-08 (IR100 / IWC40 / WC55 / **SHP40 em 4º**) e `set_lure 3`. Gravação:
  `.playwright-mcp/grav-sn-l3-supreme-09-12.json` (96 s; `validar.js` → `sn-l3-supreme`, com os `envios` aplicados à barra).
- **Resultado:** o Knight morreu aos 96 s (era nível 207 com 31 %; voltou a 206 com 76 %, −1,17 M de xp, 7 bênçãos usadas).
  Ficou ≤ 40 % em 4 trechos (até 1 %) e **não bebeu nenhuma Supreme**: em todas as 7 vezes que a recarga da poção liberou com
  a vida ≤ 40 % e a mana < 70 %, saiu a **Mana Potion** — sempre no mesmo quadro da **Wound Cleansing** (88,1 / 89,0 / 90,0 / 91,1 /
  92,0 / 93,1 / 94,1 / 95,0 s).
- **A regra:** uma cura por tique, na ordem da fila (a WC de 1 s com gatilho 55 % vem antes da poção); a poção de mana entra
  depois com a mesma recarga de 1 s. Quando a WC e a poção liberam no mesmo tique, ficam **travadas**: a WC pega a vez da cura e a
  recarga da poção vai para a mana, a cada 1 s, enquanto a vida ficar ≤ 55 % e a mana < 70 %. É a regra que o motor já segue
  (`tentarCura` → `tentarMana`); os 7 casos são um trecho só (n = 1 trava, não 7). Nas gravações:
  poção de vida em **1º** na fila ganhou da mana em **100 de 100** disputas; na sn-l4 (SHP em 4º) a Supreme saiu nas 2 vezes
  em que o grupo de cura estava em recarga (94–400 ms). No motor, as mesmas 3 ondas: K vida 324 × mana 221 nas disputas
  (opção nova `registrarDisputa` → `disputaPocao`). Não há relógio comum entre magia e poção: Knight da Zao, cura por magia
  junto com poção em 14 % (base 19 %).
- **Conclusão para as barras:** poção de vida **em 1º** na fila (como o helper já monta e como o Paulo pitzer usa). Barra de
  terceiro com a poção atrás de WC/UH de 1 s com gatilho maior = poção que some justo no aperto.
- **Mesmas ondas, motor × jogo:** dano/s K 366 × 420 (96 s, o Knight morrendo), P 157 × 158, S 150 × 155, D 151 × 152 — o "dobro na
  fila de trás" (motor com ondas sorteadas: 74–88) era a posição dos Demons (norte/sul do Knight) nessas 3 ondas. Motor nas mesmas
  ondas sem prey: 60 mortes do Knight em 24 h (≈ 1 a cada 24 min).
- **Prey:** o dano real no Knight (420/s) = motor **sem prey** (417/s; com defesa 32 %: 266/s). O welcome depois da morte: nenhum
  prey nos 4, **0 wildcards** (a trava gastou a última). Usei os 2 sorteios grátis do dia (Knight e Druida): os dois deram
  Loot 1 % (tier 1). A caçada voltou na lure 2 com a barra do preset (GHP50 em 1º). O Paulo pitzer foi escolhido por ser seguro
  também sem prey (ranking de 09/12 à noite).
- Testes: cacada.test 46 ok (novo: "fila de cura: poção em 1º sempre ganha…").
- **Depois, dono: "Esquece prey."** `SIM_PREY` agora tem padrão `nenhum` (contas.js); `hoje`/`manha` só se pedirem. O teste de
  contas confere o padrão sem prey e o filtro "prey só na caçada dele" com um prey injetado. consultas.test 10 ok.
