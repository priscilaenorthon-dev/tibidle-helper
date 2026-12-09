# Regras de combate e loot das caçadas — o que a wiki oficial e o Compêndio publicam

Levantado em 09/12/2026, só leitura, por GET nas páginas públicas (sem login). Wiki: "Dados do jogo (versão 286)";
base JSON da wiki `wiki-database.json` versão `c7e7aed889bd` (`lootMult` 0.7; 397 criaturas, 1.253 itens, 70 magias).
Fora deste arquivo, por pedido: prey, bênçãos, imbuements, eventos, Selo, XP Boost e buffs/debuffs de caçada
(aparecem só onde a wiki os põe dentro de uma etapa do cálculo).

Convenção: **[W]** = regra escrita na wiki/Compêndio (com a URL). **[DB]** = campo da base JSON da wiki.
**[DEDUÇÃO]** = conta minha que bate com os exemplos da wiki, mas que a wiki NÃO escreve. **[NÃO DIZ]** = lacuna.

Siglas das fontes (todas `https://tibidle.com/wiki/...` salvo indicação):
- DANO = /como-o-dano-e-calculado · COMBATE = /configurando-o-combate · MAGIAS = /magias-e-runas · POCOES = /pocoes
- CACADAS = /cacadas · DURANTE = /durante-a-cacada · VOC = /suas-quatro-vocacoes · PERS = /seu-personagem
- GK, GP, GS, GD = /guia-do-knight, /guia-do-paladin, /guia-do-sorcerer, /guia-do-druid
- EQUIP = /equipamentos · FORJA = /forja · LEGADO = /legado · SKILLS = /skills-e-treino · BEST = /bestiario
- ELITES = /elites · BOSSES = /bosses · TORRE = /torre · CHAVES = /chaves-e-caixas · OURO = /ouro-e-ouro-travado
- FUNC = /como-o-tibidle-funciona · PRIMEIRA = /sua-primeira-cacada · AUTOUSO = /auto-uso
- DBC = /database/criaturas (e /database/criaturas/<nome>) · DBE = /database/equipamentos · DBM = /database/magias · DBR = /database/runas
- COMP = https://tibidle-community.com/compendio (e /cacadas/<nome>, /elites/<nome>, /bosses/<nome>, /compendio/equipamentos, /treino)

---

## 1. A party e a arena

- Conta = 4 personagens (Knight, Paladin, Sorcerer, Druid); nível e XP são da conta; skills, equipamento e barra são de cada um. [W VOC, PERS]
- A morte de **qualquer** personagem encerra a caçada da conta inteira. [W DURANTE, VOC]
- Sessão de caçada: máx. 12 h (24 h com Sessão 24h); a caçada roda no servidor, offline igual a online; se o servidor reinicia, ele "simula o tempo em que ficou fora". [W DURANTE]
- Subir de nível enche vida e mana dos quatro. [W PERS]
- **Formação**: o Knight é o centro e não se move. P, S e D ficam em duas caixas 3×3, uma de cada lado; o cerco nunca entra nelas. Padrão: Sorcerer à esquerda; Druid e Paladin à direita. MOVER troca o SQM dentro das caixas. [W CACADAS]
- **Cerco**: no máximo 8 criaturas por turno, todas nos SQMs em volta do Knight (os 8 vizinhos). [W CACADAS, MAGIAS]
- Golpe corpo a corpo de criatura: sempre no Knight. Magia de **alvo único** de criatura: no Knight. Magia de **área** de criatura: fere quem estiver num SQM coberto, com as defesas dele — é assim que P/S/D tomam dano. [W DANO, CACADAS, GK]
- Ataque da party: todos batem na **mesma** criatura, "a primeira criatura viva". [W DANO, CACADAS] — qual é a "primeira" (ordem de alvo): [NÃO DIZ].
- Pontos de calibração da geometria que a wiki dá [W MAGIAS, GS, GD, GP]:
  - da posição padrão, a **Scorch** do Sorcerer pega as 8 criaturas do cerco;
  - a **Divine Caldera** do Paladin (círculo de 37) pega 2 das 8;
  - a **Mass Healing** do Druid (círculo de 37) cobre Knight, Paladin e o próprio Druid; o Sorcerer fica de fora.
  - [DEDUÇÃO] Uma posição que satisfaz os três ao mesmo tempo, com Knight em (0,0), cerco em |dx|,|dy| ≤ 1 e caixas ocupando x = −4…−2 e x = +2…+4: **Sorcerer (−3,0)**, **Druid (+3,0)**, **Paladin (+4,±1)** (canto da caixa). Confira contra o jogo antes de usar.

## 2. Status do personagem

### 2.1 Vida, mana, capacidade [W VOC, GK, GP, GS, GD, PERS]
- Nível 8 (conta nova): **185 de vida e 35 de mana** em todas as vocações. Até o 8 todas ganham igual; do 9 em diante:

| Vocação | Vida/nível | Mana/nível | Exemplos (vida / mana) |
|---|---|---|---|
| Knight | +15 | +5 | 50: 815/245 · 100: 1.565/495 · 200: 3.065/995 |
| Paladin | +10 | +15 | 50: 605/665 · 100: 1.105/1.415 · 200: 2.105/2.915 |
| Sorcerer | +5 | +30 | 50: 395/1.295 · 100: 645/2.795 · 200: 1.145/5.795 |
| Druid | +5 | +30 | igual ao Sorcerer |

  Fórmula que bate com todos os exemplos: `vida = 185 + (nível−8)·vidaPorNível`, `mana = 35 + (nível−8)·manaPorNível` (sem Bestiário/Forja).
- Mochila (da conta) = a de um Knight: 470 oz no 8, +25 por nível. [W PERS]
- Bônus fixos somam por cima: Bestiário (vida, mana, capacidade, regen. de vida em HP/s, regen. de mana em MP/s, armadura, ataque da arma, skills; na mesma caçada vale o marco mais alto, caçadas diferentes somam) [W BEST]; atributos da Forja (seção 7).

### 2.2 Skills [W SKILLS, VOC, PERS]
- Quatro: Corpo a Corpo (espada, machado, clava, punho = uma skill), Distância, Escudo, Nível Mágico.
- Nascem: Corpo a Corpo, Distância e Escudo 10; ML 5 em Sorcerer/Druid, 0 em Knight/Paladin.
- Sobem: Corpo a Corpo e Distância só com o ataque básico; Escudo só com golpe corpo a corpo **recebido com escudo** (na caçada só o Knight); ML pela mana gasta (magias, curas, suporte e disparos de wand/rod; runa não conta). Caçando, quase param depois do 20 (luta) e do 15 (ML).
- Fator de custo (menor = mais barato): Knight 1,1/1,4/1,1/3,0 · Paladin 1,2/1,1/1,1/1,4 · Sorcerer 2,0/2,0/1,5/1,1 · Druid 1,8/1,8/1,5/1,1 (CaC/Dist/Escudo/ML). ML do Knight: 1.600 de mana para o 1, 4.800 para o 2, 14.400 para o 3, 43.200 para o 4.
- **Skill usada no combate** = treinada + bônus (imbuement, item vestido, magia de grupo, buff próprio, Bestiário, Loyalty). [W DANO]
- Os buffs próprios **multiplicam a skill treinada, sem os bônus**. [W MAGIAS]

### 2.3 Legado (bônus de dano por skill treinada) [W LEGADO; COMP /treino repete a tabela]
- Trilha: Knight = Corpo a Corpo; Paladin = Distância; Sorcerer e Druid = Nível Mágico. Conta só a skill **treinada** (sem item/buff).
- Marcos: ML 40, 45, 50… ou CaC/Dist 60, 65, 70… Bônus total: I +2 %, II +5 %, III +9 %, IV +14 %, V +20 %, VI +27 %, VII +35 %, VIII +44 %, IX +54 %, X +65 %, XI +77 %, XII +90 %, XIII +104 %; cada marco soma 1 ponto a mais que o anterior, sem teto.
- Aumenta: golpe da arma da trilha e magias de ataque (Paladin: parte física, elemental da arma e convertida); Druid também a cura (magia ou runa, qualquer alvo).
- Não aumenta: a parte crítica (entra sobre o golpe sem crítico — ex.: Legado V, golpe 100, crítico +50 % → 170, não 180), roubo de vida/mana (calculado sem o Legado), cura de K/P/S.
- É um multiplicador próprio, aplicado **depois** do bônus de dano da Forja; não soma ao "Dano mágico" da Forja.

## 3. Seu dano na criatura

### 3.1 Ataque básico [W DANO, GK, GP, GS, GD, EQUIP]
- **1 golpe a cada 2 s** por personagem, na primeira criatura viva. "O intervalo é fixo em 2 segundos, e nem haste nem arma rápida mudam isso." [W DANO]
  - Mas CACADAS diz: "O ciclo padrão é de 2 s e pode mudar com efeitos que alteram a velocidade de ataque." (contradição não resolvida na wiki).
- Faixa de dano (nível = da conta; skill = treinada + bônus):

| Vocação | Máximo | Mínimo |
|---|---|---|
| Knight | 0,085 × ataque da arma × Corpo a Corpo + nível ÷ 5 | nível ÷ 5 |
| Paladin | 0,09 × ataque (munição + arco + refino do arco) × Distância + nível ÷ 5 | 60 % do máximo |
| Sorcerer / Druid | dano fixo da wand/rod | dano fixo da wand/rod |

  Exemplos (nível 8, skills 10): Knight com Sword (14) 1–14; Knight desarmado (soco, ataque 6) 1–7; Paladin Bow+Arrow (25) 14–24; Wand of Vortex 8–18; Snakebite Rod 8–18.
- Knight: veste sword/axe/club/fist; desarmado = soco ataque 6. Não usa runas. [W GK, EQUIP]
- Paladin: só arco/besta (duas mãos, sem escudo). Ataque do disparo = munição + arco (+refino da Forja do arco); **elemento = só o da munição**; Bow e Crossbow sem ataque próprio. Sem arma de distância, sem ataque básico. [W GP, DANO]
  - Munição: escolhida no slot MUNIÇÃO, cobrada em ouro por disparo, não precisa estar na mochila. Sem escolha: Arrow (arco) / Bolt (besta), grátis. Sem ouro: atira com a grátis. Nível da munição é exigido. Trocar arco↔besta volta para a grátis. [W GP]
  - Burst Arrow (3×3 no alvo) e Diamond Arrow (5×5 sem cantos, no alvo): o disparo repete o golpe em cada criatura da forma, **uma cobrança e uma tentativa de skill** por disparo. [W GP, DANO] Tabela completa no Anexo B.
- Sorcerer/Druid: dano fixo da arma, não depende de skill nem nível. Gasta mana por disparo (Wand of Vortex 1, Snakebite Rod 2; outras armas: o Compêndio lista "N mana" por arma, ex. Naga Wand 90–120 energia, 21 mana). **Sem mana para o disparo, não sai o ataque básico.** [W GS, GD; COMP /compendio/equipamentos]

### 3.2 Etapas do golpe (ordem) [W DANO]
1. **Sorteio** entre mín e máx, "com mais chance de cair perto do meio" (forma da distribuição: [NÃO DIZ]).
2. **Crítico**: não há crítico de base; só imbuement Strike e encaixe da Forja (chance de somar % extra). Em magia/runa: um sorteio por conjuração, vale para todos os alvos.
3. **Físico e elemento**: arma com elemento divide o golpe em parte física + elemental; imbuement de conversão transforma parte do físico em elemento.
4. **Legado**: depois do bônus de dano da Forja, sobre o golpe sem o crítico.
5. **Defesa da criatura**: só a parte física passa pelo bloqueio e pela armadura da criatura. (Fórmula do bloqueio/armadura da criatura contra a party: [NÃO DIZ].)
6. **Resistência da criatura**: cada parte perde a % de resistência da criatura àquele tipo; resistência negativa = fraqueza, aumenta o dano.
7. **Buff próprio**: com Protector ativo, o Knight causa 35 % a menos (também no golpe da arma).
8. Prey e guilda (fora do escopo).
9. **Roubo de vida/mana** (imbuement, guilda, Forja): % do dano causado, calculado sem o Legado.
- Chance de acerto dos golpes da party: a wiki não fala em errar ([NÃO DIZ]; o texto sugere que todo golpe acerta).

### 3.3 Magias de ataque [W DANO, MAGIAS, COMBATE]
- Cada magia tem fórmula própria com nível da conta e ML; as do Knight usam Corpo a Corpo e ataque da arma (desarmado saem fracas); Ethereal Spears usam Distância; Divine Missile usa ML.
- **Único exemplo publicado**: Energy Strike = de `nível/5 + ML×1,403 + 8` até `nível/5 + ML×2,203 + 13`. As demais fórmulas: [NÃO DIZ] ("o cartão da magia na barra já mostra o dano calculado"). O JSON traz `base.min/max` sem dizer para qual nível/ML (Anexo A).
- Etapas: sorteio → Legado (após o bônus da Forja) → armadura da criatura **só em magia física** → resistência ao tipo da magia → buff próprio (Protector −35 %). Escudo de criatura nunca bloqueia magia.
- Magia de ataque não sobe skill de arma; só ML pela mana.

### 3.4 Forma das magias e quem é atingido [W MAGIAS, COMBATE, GS]
- Decidido pela forma real no mapa, não por contagem.
- Ondas e raios: começam **1 quadrado à frente** de quem lança, virados para o alvo, numa das **4 direções**. Alvo na diagonal pode deixar o raio sem ninguém, e a vez passa ao slot seguinte.
- Magias "em volta" (Berserk, Groundshaker, "mas"): centradas em quem lança. Runas de área: explodem no quadrado do alvo.

| Forma | Quadrados | Magias |
|---|---|---|
| À frente, curta | 3 | Lesser Front Sweep, Front Sweep |
| Raio | 5 | Energy Beam |
| Raio | 8 | Great Energy Beam |
| 3×3 em volta | 9 | Berserk, Fierce Berserk |
| Onda curta | 10 | Strong Ice Wave |
| Onda larga | 11 | Energy Wave, Terra Wave |
| Onda | 12 | Scorch, Chill Out, Fire Wave, Ice Wave |
| Onda grande | 17 | Great Fire Wave |
| Círculo | 37 | Groundshaker, Divine Caldera, Mass Healing, Avalanche, Great Fireball, Stone Shower, Thunderstorm |
| Círculo grande | 61 | Hell's Core, Eternal Winter |
| Círculo enorme | 85 | Rage of the Skies, Wrath of Nature |

- As matrizes exatas (`areaMatrix`) estão no Anexo A. A contagem de quadrados da wiki só bate se a casa-âncora (valor 3) contar como parte da área: nas ondas/raios ela é a 1ª casa à frente.
- "Mínimo de criaturas" do slot (1 a 8) conta só as criaturas que a forma alcança ("Criaturas ao alcance"). Alvo único alcança 1.
- Subir o lure só aumenta o dano de área se as criaturas novas caírem dentro da forma.

### 3.5 Runas [W MAGIAS, GP, GS, GD, DBR]
- P, S e D; Knight não usa. Vão num slot de ATAQUE.
- Custo: preço ÷ cargas, cobrado do ouro por uso (4 de área: 8 ouro/uso = 32/4; Sudden Death: 54 = 162/3). Não gastam mana, não sobem ML, não saem da mochila.
- Exigem nível da conta e **ML treinado** (sem bônus). O dano sobe com ML e nível (fórmula: [NÃO DIZ]).

| Runa | Nível | ML | Ouro/uso | Tipo | Área |
|---|---|---|---|---|---|
| Avalanche | 30 | 4 | 8 | Gelo | Círculo 37 no alvo |
| Great Fireball | 30 | 4 | 8 | Fogo | Círculo 37 no alvo |
| Stone Shower | 30 | 4 | 8 | Terra | Círculo 37 no alvo |
| Thunderstorm | 30 | 4 | 8 | Energia | Círculo 37 no alvo |
| Sudden Death | 45 | 15 | 54 | Morte | Alvo único |

- Recarga 2 s e entram na recarga de grupo do ataque. Dividem com as poções o **descanso de 1 s**: logo depois de uma poção, a runa espera e a vez passa ao slot seguinte. Sem ouro, não saem.

## 4. A barra de combate: decisão, recargas, gatilhos

### 4.1 Slots [W COMBATE]
| Grupo | Slots | O que vai | Quando é usado |
|---|---|---|---|
| VIDA | 1 | poção de vida | vida ≤ gatilho |
| DEFESA | 4 | magias de cura | vida ≤ gatilho de cada slot |
| MANA | 1 | poção de mana | mana < gatilho |
| ATAQUE | 4 | magias de ataque e runas | com o mínimo de criaturas ao alcance |
| SUPORTE | 2 | buffs próprios e de grupo | sempre que o buff acaba |
| MUNIÇÃO | 1 (Paladin) | flecha/virote | a cada disparo |

VIDA + DEFESA formam **uma fila só de 5 curas**, conferida na ordem.

### 4.2 Ordem de decisão "a cada momento" [W COMBATE, POCOES]
1. Ataque básico (a cada 2 s).
2. Magia de ataque: confere slots 1→4 e lança o **primeiro pronto**.
3. Suporte: relança o buff que acabou, se houver mana.
4. Cura: confere VIDA e DEFESA na ordem; vence o primeiro slot cujo gatilho foi atingido e que pode sair; **sai uma cura por vez**.
5. Poção de mana: a última de todas.
- **Divisão da mana**: primeiro o ataque, depois o suporte; a cura fica com o que sobrou. A poção de vida custa ouro e funciona com mana zerada.
- Os slots são fila de preferência, não revezamento: magia de recarga curta no slot 1 "ganha quase sempre".
- Granularidade do "momento" (tick do servidor): [NÃO DIZ].

### 4.3 Slot de ataque pronto [W COMBATE]
- Recarga própria e recarga de grupo livres (entre duas magias de ataque, ≥ 2 s);
- a forma alcança o mínimo de criaturas do slot (1–8);
- mana suficiente; se runa: ouro e o descanso de 1 s livre.

### 4.4 Recargas [W COMBATE, MAGIAS, GK, GS, GD]
| Regra | Tempo |
|---|---|
| Recarga de grupo do ataque (runas incluídas) | ≥ 2 s (4 s depois das quatro magias de 40 s) |
| Recarga de grupo das curas | 1 s |
| Recarga de grupo do suporte | 2 s (os 2 buffs saem com ≥ 2 s de diferença) |
| Descanso compartilhado poção de vida / poção de mana / runa | 1 s |

Magias que travam as irmãs [W MAGIAS] (campo `secondary` no JSON):

| Lançar uma destas | Trava as outras da linha por |
|---|---|
| Rage of the Skies, Hell's Core, Eternal Winter, Wrath of Nature | 40 s |
| Ultimate Flame/Energy/Terra/Ice Strike | 30 s |
| Protector, Blood Rage, Sharpshooter | 18 s |
| Lightning, Strong Flame/Energy/Terra/Ice Strike | 8 s |
| Great Energy Beam | 6 s |

- Recargas são por personagem (a Eternal Winter do Druid não trava a Hell's Core do Sorcerer).
- Recarga própria de cada magia: Anexo A (`cooldownMs`). Ex.: Annihilation 30 s, Intense Wound Cleansing 600 s, Strong Ethereal Spear 8 s, Mass Healing 2 s.

### 4.5 Gatilhos [W COMBATE, POCOES, GD]
- Vida (poção e curas): usa quando vida ≤ valor **e não está cheia**. Padrão 60 %.
- Mana: bebe quando mana < valor; 0 = nunca bebe. Só bebe quem gasta mana (magia na barra, wand/rod, Energy Ring vestido). Ex.: 50 % com 800 máx → bebe abaixo de 400.
- Mínimo de criaturas: as que a forma alcança.
- **Heal Friend** (Druid): cura o Knight; o gatilho é a **vida do Knight**.
- **Mass Healing**: sai se pelo menos um personagem dentro do círculo (em volta do Druid) estiver abaixo do gatilho; cura todos dentro da forma.
- Heal Friend e Mass Healing dividem a recarga de 1 s do grupo de cura; Mass Healing tem 2 s de recarga própria (Heal Friend: 1 s no JSON).
- Suporte e munição: sem gatilho.
- Quando a vida cai depois da poção de vida, a poção de mana fica para o "momento seguinte".

### 4.6 Suporte: magias de grupo e buffs próprios [W MAGIAS, GK, GP, GS, GD]
Magias de grupo: buff de **120 s** para todos, sem depender de posição; só saem com ≥ 2 personagens; relançar renova (não soma); buffs de grupo diferentes valem juntos.

| Magia | Vocação · nível | Mana com 2 / 3 / 4 | Efeito |
|---|---|---|---|
| Train Party | Knight · 32 | 108 / 146 / 175 | +3 Corpo a Corpo e +3 Distância |
| Protect Party | Paladin · 32 | 162 / 219 / 263 | +3 Escudo |
| Enchant Party | Sorcerer · 32 | 216 / 292 / 350 | +1 Nível Mágico |
| Heal Party | Druid · 32 | 216 / 292 / 350 | +20 de vida a cada 2 s |

Buffs próprios:

| Buff | Voc · nível | Mana | Duração | Efeito |
|---|---|---|---|---|
| Protector | Knight · 55 | 200 | 20 s | Escudo ×2,2; dano causado −35 %; dano recebido ×0,85 |
| Blood Rage | Knight · 60 | 290 | 20 s | Corpo a Corpo ×1,35; dano recebido ×1,15; defesa desligada |
| Sharpshooter | Paladin · 60 | 450 | 20 s | Distância ×1,4; defesa desligada; **toda cura bloqueada** (inclusive poção de vida; a de mana continua) |
| Magic Shield | Sorcerer e Druid · 14 | 50 | 200 s | dano vai para a mana |

- Protector e Blood Rage não convivem: lançar um apaga o outro; depois de um, o outro espera 18 s.
- "Defesa desligada" = sem bloqueio de escudo e sem mitigação; a armadura continua. Blood Rage também impede o Escudo de ganhar tentativa.
- **Magic Shield**: dano → mana, sem teto; o que a mana não cobre vai para a vida (400 de dano com 200 de mana = −200 mana, −200 vida). Mana zerada não derruba; dura até o fim dos 200 s. (JSON: `buffMs` 180.000 mas `base.durationMs` 200.000; `cooldownMs` 14 s.)
- Recovery e Intense Recovery: aparecem na lista de cura de K/P mas **não fazem nada**. Haste não existe. [W COMBATE, MAGIAS]
- Magias de condição (Envenom, Ignite…), curas de condição, criação de runa/flecha, Executioner's Throw, Divine Grenade, Ice Burst e Terra Burst estão fora do jogo. 67 magias + 5 runas (2 de prática sem vocação). [W MAGIAS]

### 4.7 Barra inicial [W COMBATE]
Knight: Small Health Potion 60 %, Lesser Front Sweep (mín. 2); Paladin: Health Potion 60 %, Lesser Ethereal Spear, Arrow grátis; Sorcerer: Health Potion 60 %, Scorch (mín. 1); Druid: Health Potion 60 %, Mud Attack. Poção de mana escolhida mas desligada (0 %). No nível 20 a Small do Knight vira Health Potion a 30 %.

## 5. Dano da criatura em você

### 5.1 Corpo a corpo (sempre no Knight) — ordem [W DANO]
1. **Acerto**: o golpe precisa passar na chance de acerto da criatura (valor: [NÃO DIZ] — não há campo de acerto no JSON).
2. **Sorteio** entre mín e máx da criatura (`attacks[].min/max` com `area:"melee"`).
3. **Proteção do equipamento** (%): anéis, amuletos, Forja (Resistência física) e imbuement de proteção.
4. **Bloqueio do escudo**: se houver carga, tira um valor sorteado entre **metade da defesa e a defesa**. Até **2 cargas**, volta **1 por segundo**. Sem escudo, bloqueio 0.
5. **Armadura**: armadura > 3 → tira um valor sorteado entre metade da armadura e "quase toda ela"; armadura 1–3 → tira 1.
6. **Mitigação**: tira uma pequena % do que sobrou.
7. Prey de defesa e Selo (fora do escopo).
8. **Escudo de mana do Energy Ring** (só K e P): dano → mana, o resto → vida.
- Buffs: Protector ×0,85; Blood Rage ×1,15 e desliga bloqueio e mitigação. Sharpshooter também desliga a defesa do Paladin.
- Exemplos publicados: Knight nível 8, Escudo 10, Wooden Shield (def 14) → bloqueio de **2 a 5** por golpe bloqueado e mitigação **0,34 %**; set de couro (armadura 7) → tira **3 a 5**; Escudo 80 com escudo de defesa 30 → mitigação **1,33 %**.
- Armadura total = elmo + armadura + calça + bota + anel + colar + refino da Forja (+ Bestiário). [W DANO, EQUIP, BEST]
- [DEDUÇÃO] Os dois exemplos batem exatamente com as fórmulas do OTServ/TFS:
  - armadura: `uniforme(⌊arm/2⌋, arm − (arm mod 2) − 1)` → armadura 7: 3…5 ✓;
  - defesa do bloqueio: `def = (Escudo/4 + 2,23) × defesaDoEscudo × 0,15 × 0,5` (fator 0,5 = modo ataque) → 4,97; bloqueio `uniforme(⌊def/2⌋, def)` → 2…5 ✓.
  A mitigação não fecha com fórmula conhecida só com 2 pontos (0,34 % e 1,33 %): medir.

### 5.2 Magia de criatura — ordem [W DANO]
- Alvo único (`area:"target"`): no Knight. Área (`area:"area"`): todo personagem num SQM coberto, cada um com as suas defesas.
1. Sorteio.
2. **Proteção contra o elemento** (equipamento: anel, amuleto, imbuement, Forja) e **Proteção mágica** da Forja.
3. Mitigação.
4. Prey de defesa / Selo (fora do escopo).
5. **Magic Shield**, se ativo: dano → mana.
6. Vida.
- Magia de criatura **não passa por escudo nem armadura**.
- **Dreno de mana** das criaturas tira mana direto: equipamento e mitigação não seguram.
- Proteção contra elemento = soma de todas as peças e imbuements, **teto 100 %, pode ficar negativa**. [W DANO, EQUIP]
- Mitigação (do escudo/skill Escudo) também corta "inclusive de magia". [W EQUIP]
- Proteções por anel/amuleto (tabelas completas em EQUIP): ex. Might Ring 20 % em físico e todos os elementos (20 cargas); Stone Skin 80 % físico + 80 % morte (5 cargas); Magma Amulet +20 % fogo / −10 % gelo (200 cargas); Garlic Necklace 20 % contra **dreno de vida**. Item por carga gasta 1 carga por golpe que a proteção reduziu; item por tempo só gasta na caçada. Com dois itens de regeneração, vale o do primeiro espaço.
- Formas das magias de área das criaturas (quais SQMs cobrem): [NÃO DIZ] — o JSON só diz `area`, sem forma.

### 5.3 Condições [W DANO, GD]
- Não há dano ao longo do tempo, paralisia nem lentidão: "Ataque de criatura desse tipo vira um golpe único". O JSON tem 30 ataques `CONDITION_POISON/ENERGY/BLEEDING/FIRE/CURSED` com min/max (elemento do golpe único: [NÃO DIZ]).
- Velocidade não muda nada: "a caçada é um cerco parado, e o ataque sai a cada 2 segundos para todos". [W DANO]

## 6. Cura, regeneração e poções

### 6.1 Curas por magia [W GK, GP, GS, GD, MAGIAS]
- Próprias: Knight (Wound Cleansing, Intense Wound Cleansing — 600 s de recarga), Paladin (Magic Patch, Light/Intense/Divine Healing, Salvation), Sorcerer e Druid (Magic Patch, Light/Intense/Ultimate Healing).
- Druid: **Heal Friend** (cura o Knight; gatilho = vida do Knight); **Mass Healing** (círculo de 37 em volta do Druid; cura todo personagem dentro); **Heal Party** (suporte, +20 HP/2 s para todos por 120 s, sem posição). Só o Druid cura outros personagens; poção cura só quem bebeu.
- Fórmulas de cura: [NÃO DIZ] (JSON `base` de referência: Heal Friend 96–134, Mass Healing 135–256…). O Legado do Druid aumenta a cura dele; "Cura própria" da Forja só vale quando o personagem cura a si mesmo.

### 6.2 Regeneração natural [W EQUIP, FORJA, BEST]
- Existe e tem um intervalo ("Regen. de vida e de mana somam na regeneração natural, sem mudar o intervalo"; "A regeneração do item soma à natural"). **Quanto e a cada quanto: [NÃO DIZ].**
- Life Ring: +2 de vida e +8 de mana a cada 6 s. Bestiário dá HP/s e MP/s fixos. Heal Party: +20 a cada 2 s.

### 6.3 Poções [W POCOES, GP]
- Cobradas em ouro a cada gole; não saem da mochila. A cura é sorteada entre mín e máx.
- Poção de vida errada (acima do nível ou de outra vocação) = slot vazio na prática; na de mana, o jogo usa a melhor disponível.
- Spirit Potions (Paladin) curam vida e mana no mesmo gole.
- Sem ouro: "Sem ouro: suprimentos pagos pausados" — poções e runas param; Paladin atira com munição grátis; Small Health Potion (grátis) continua.
- Não funcionam nos slots: Flask of Demonic Blood, Berserk, Mastermind, Bullseye, Antidote, Magic Shield e Transcendence Potion.

| Poção | Vida | Mana | Nível | Ouro/gole | Quem |
|---|---|---|---|---|---|
| Small Health | 3–5 | — | 1 a 19 | grátis | Knight |
| Health | 125–175 | — | 1+ | 50 | todas |
| Strong Health | 250–350 | — | 50+ | 115 | K, P |
| Great Spirit | 250–350 | 100–200 | 80+ | 254 | P |
| Great Health | 425–575 | — | 80+ | 225 | K |
| Ultimate Spirit | 420–580 | 250–350 | 130+ | 488 | P |
| Ultimate Health | 650–850 | — | 130+ | 379 | K |
| Supreme Health | 875–1.125 | — | 200+ | 650 | K |
| Mana | — | 75–125 | 1+ | 56 | todas |
| Strong Mana | — | 115–185 | 50+ | 108 | todas |
| Great Mana | — | 150–250 | 80+ | 158 | S, D, P |
| Ultimate Mana | — | 425–575 | 130+ | 488 | S, D |

Sorcerer e Druid só têm a Health Potion de vida em qualquer nível. (O JSON confere — Anexo C.)

## 7. Equipamento e Forja (só o que muda o combate) [W EQUIP, FORJA, DBE]
- Sem requisito de nível para vestir (só vocação). Pode trocar na caçada.
- Arma: tipo de dano e ataque (arco/besta = 0; wand/rod = dano fixo). Escudo: defesa (bloqueio + mitigação). Spellbook (S/D) no espaço do escudo: defesa e, em vários, ML. Elmo/armadura/calça/bota/anel/colar: armadura.
- Equipamento inicial: couro (armadura 1+4+1+1 = 7); Knight Sword (atq 14, def 12) + Wooden Shield (def 14); Paladin Bow + Arrow (25); Sorcerer Wand of Vortex (8–18 energia, 1 mana); Druid Snakebite Rod (8–18 terra, 2 mana).
- DB de equipamentos: lista `Atk`, `Def`, `Arm`, `Nível`, `Vocações`; a ficha de cada peça tem um bloco "Atributos" (ex.: Sword: critical hit 3, elemental damage 3, life leech 3, skillboost sword 3, imbuementslot 2) — parece ser a lista de imbuements possíveis com o tier máximo, não status da peça ([DEDUÇÃO]; a wiki não explica). Os status de arma de mago (dano, mana, alcance, absorção, ML) aparecem no COMP /compendio/equipamentos, não no JSON (o JSON de itens não tem ataque/armadura).
- **Refino** +0…+10: cada nível = +1 ataque na arma ou +1 armadura em qualquer outra peça (inclusive colar, anel, escudo) e +50 de potência. No arco, o refino soma no ataque do disparo.
- **Potência** = base + 50×refino + 5×tier (teto 1000); define a faixa I–VI e o valor dos atributos.
- **Atributos** (somam entre as peças do mesmo personagem, sem teto). Ofensivos (arma e colar): Dano elemental (fogo/gelo/energia/terra/morte/sagrado), Dano físico, Dano mágico (vale para magia de ataque, runa e wand), Roubo de vida (chance e quantia), Crítico (chance e dano), Corpo a Corpo/Distância/ML. Defensivos: Resistência por elemento, Proteção mágica (só golpe mágico de criatura), Max HP, Max Mana, Capacidade, Regen. de vida/mana, Cura própria, Roubo de vida, Resistência física, Escudo, Chance de loot (vale o maior entre os personagens na caçada, não a soma).
- Valores por faixa (I → VI): Crítico chance 1,1–1,8 % … 6,1 %; Crítico dano 5,7–9,7 % … 35 %; Dano elemental/físico 1,2–2,4 % … 9,8 %; Dano mágico 0,5–1,3 % … 4,2 %; Resist. elemental 0,6–1,2 % … 5,2 %; Proteção mágica 0,3–0,8 % … 4,0 %; Resist. física 0,2–0,4 % … 1,7 %; Escudo +1 … +3; Max HP 12–20 … 100; Max Mana 25–68 … 342; Regen. vida/mana 1,1–1,7 … 5,2; Cura própria 1,2–2,3 % … 9,0 %; Roubo chance 1,7–2,4 % … 6,8 %; Roubo quantia 0,6–1,1 % … 4,5 %; Chance de loot 0,1–0,5 % … 3,0 %. (Tabela completa em FORJA.)
- Como "Dano elemental X %" entra no golpe (soma ao dano ou converte): [NÃO DIZ] — só "bônus de dano da Forja" antes do Legado.

## 8. Criaturas: campos da base e como o turno funciona

### 8.1 Campos de cada criatura no JSON [DB] e o que a wiki diz deles
| Campo | Valores na base | O que a wiki diz | Lacuna |
|---|---|---|---|
| `kind` | monstro 253 · elite 135 · boss 9 | DBC: Tipo Comum/Elite/Boss | — |
| `hp`, `xp` | | DBC "Vida", "Experiência"; XP por abate = base × (100 % + bônus) [W PERS]; Elite não dá XP [W ELITES] | — |
| `elements[]` `{type, percent}` | 10 tipos (físico, energia, terra, fogo, gelo, sagrado, morte, dreno de vida, dreno de mana, afogamento) | Positivo = **resistência** (reduz o dano daquele tipo), negativo = fraqueza; 100 = imune. A ficha da wiki mostra "fisico +25% … gelo −12%"; o COMP mostra o mesmo invertido como "Resiste a Físico −25 %", "Fraco contra Gelo +12 %" [W DANO, DBC /demon; COMP] | — |
| `immunities` | invisible, paralyze, outfit, fire | DBC "Imunidades" | sem efeito no combate (não há condição) |
| `armor`, `defense` | Demon 44/55, Wolf 1/5 | "Só a parte física passa pelo bloqueio e pela armadura da criatura" [W DANO] | fórmula do bloqueio/armadura da criatura: [NÃO DIZ] |
| `mitigation` | 0 a 2,81 (7 sem valor) | — | [NÃO DIZ]; pela escala, parece a % de mitigação da criatura (como a do jogador) |
| `speed` | 0 a 2.099 | "Velocidade não muda nada" [W DANO] | provavelmente sem uso |
| `attacks[]` `{name, type, min, max, chance, intervalMs, area}` | `area`: melee 385, area 650, target 290; `intervalMs` 2000 em 1.109 de 1.325 (outros 1000–20000); melee quase sempre `chance` 100 e 2000 ms (3 monstros 1500 ms); 12 criaturas sem melee | `melee` → golpe corpo a corpo no Knight; `target` → magia de alvo único no Knight; `area` → magia de área em quem estiver nos SQMs cobertos [W DANO] | **semântica de `chance` + `intervalMs`: [NÃO DIZ]** (padrão OTServ: a cada `intervalMs` sorteia `chance` %); forma da área: [NÃO DIZ]; 9 ataques com `chance` 0; no melee, `min` é 0 na grande maioria dos monstros (só 39 têm `min` > 0) |
| `heals[]` `{min, max, chance, intervalMs}` | 196 entradas, quase todas 2000 ms | "Se o próximo turno demora, sobrou uma criatura viva, muitas vezes uma que se cura" [W CACADAS] | semântica igual à dos ataques: [NÃO DIZ] (ex.: Abyssador 0–300000 a 1 %/1 s) |
| `race`, `class`, `stars` | | — | `stars` parece ditar a chance dos fragmentos (refine t1 234…934) — [DEDUÇÃO] |
| `hunts[]` | id, título, nível, ilha | DBC "Onde aparece" | — |
| `entry` (elite/boss) | keyItemId, levelMin 1, levelRec, cooldownHours 0 | "Todo Elite aceita nível 1… sem cooldown" [W ELITES] | — |
| `loot[]` | grupos `base` (397), `hunt:<id>` (83), `island` (1) | ver seção 9 | — |

### 8.2 Lure, leva, turno e portal [W CACADAS, DURANTE, FUNC, PRIMEIRA]
- Lure: 1 a 4 níveis por caçada (nomes: Padrão; Normal/Difícil; Normal/Médio/Difícil; Normal/Médio/Difícil/Extremo).
- Cada nível: "N criaturas" (todo turno traz exatamente N) ou "X–Y" ("Garante X · Pode vir Y", o turno sorteia entre X e Y). Distribuição do sorteio X–Y: [NÃO DIZ].
- Máximo 8 por turno, nos SQMs em volta do Knight. O **próximo grupo só nasce quando a arena fica vazia**; o portal leva **10 s** para abrir depois disso. A troca de lure vale a partir do próximo turno; o lure fica salvo por caçada.
- "Leva" = grupo que entra quando o portal libera; "turno da box" = um ciclo de ataque básico do líder (2 s padrão). Na tela inicial, a barra "Lurando Monstros" conta os segundos até o primeiro turno.
- **Hunt Dinâmica** (Salt Caves, Ruins of Nuur, Seacrest Grounds, Emerald Gardens, Buried Cathedral, Dream Talisman): cada turno abaixo da referência tira 0,25 s do próximo lure, até 1,5 s (mínimo 8,5 s). Referência: 8 turnos (Salt Caves, Seacrest Grounds, Buried Cathedral) ou 9 (Ruins of Nuur, Emerald Gardens, Dream Talisman). Turnos contam do nascimento da box até a última criatura cair, pelos ataques do líder. Vale só para o lure seguinte; box que não termina não dá bônus; trocar de caçada volta aos 10 s. O Server log mostra "Box em 7 turnos → próximo lure 9,25 s".
- **Limite por criatura**: caçadas marcadas com ¹ têm limite por criatura em cada turno; quando uma criatura chega ao limite, as outras completam o turno. **Hoje nenhuma caçada da tabela tem a marca.**
- Composição da box em caçada com várias criaturas (quem vem, com que peso): [NÃO DIZ].
- Tabela de criaturas e lures das 135 caçadas: Anexo D.

### 8.3 Elites, bosses e torre [W ELITES, BOSSES, TORRE]
- Elite e boss: party inteira contra 1 criatura, depois de **10 s de "Nascendo"**; vitória quando ela morre; derrota se qualquer personagem morrer. Elite não dá XP; dos bosses só o Azerus dá (6.000 na wiki; o JSON diz 0).
- Vida dos bosses na wiki × JSON: Shen-long 160.180; Azerus 130.000; Jaul 70.000; The Inquisitor 360.000 (wiki) × 250.000 (JSON e COMP); The Last Lore Keeper 250.000 (wiki) × 100.000 (JSON). Novos: Eradicator 145.000, Urmahlullu 300.000, Timira 360.000, Izcandar 415.000 (JSON).
- Torre do Infinito: ainda não jogável; 844 andares em blocos de 4, uma criatura por bloco, andares com 2, 4, 6 e 8 criaturas.

## 9. Loot

### 9.1 O que a wiki diz [W FUNC, PERS, DURANTE, OURO, FORJA, CHAVES]
- O loot vai para a mochila da conta; **moedas viram ouro na hora** (gold 1, platinum 100, crystal 10.000) e não pesam.
- Mochila cheia: loot de criatura **é perdido**. O Filtro de loot decide o que pegar.
- Auto Selling vende a cada 10 min: paga 80 % do preço de venda (free) ou 90 % (Premium); a venda na cidade paga o preço cheio. LUCRO/H conta os itens pelo preço da tabela de venda.
- Equipamento cai **selado**. Ao purificar: raridade pela fonte — Caçada 86 / 11 / 2,5 / 0,45 / 0,05 % (Comum/Incomum/Raro/Épico/Lendário); Elite 76 / 18 / 5 / 0,85 / 0,15; Boss 54 / 30 / 13 / 2,6 / 0,4. Potência base: Caçada 0–350, Elite 50–420, Boss 250–500.
- "Chance de loot" da Forja: vale o maior valor entre os personagens na caçada; a Prey de loot **multiplica** a chance e multiplica junto com a da Forja ([W /prey]: +10 % → 1,1 × a chance).
- Premium não muda a chance de loot. [W /premium-o-que-muda-de-verdade]
- **A wiki não explica a rolagem do loot**: se cada item é sorteado de forma independente, como sai a quantidade, nem o que é o `lootMult` 0,7.

### 9.2 O que a base JSON mostra [DB]
- Cada linha: `{itemId, name, chance, maxCount, replaces}`; `chance` vai até **100.000** (100.000 = sempre; ex. a caixa do Elite).
- Grupos: `base` (vale em qualquer caçada) + `hunt:<id>` (linhas extras só naquela caçada — ex.: Hellhound em Throne of Infernatil ganha ruthless axe 42) + `island` (1). `replaces: true` aparece em 18 linhas, todas de gold coin dentro de grupos `hunt:` — [DEDUÇÃO] substituem a linha de ouro da `base` naquela caçada.
- Gold coin: `chance` mais comum 70.000; `maxCount` varia (Wolf 1, Demon 5, Werebear 146, uma linha 1.939).
- **Divergência de escala, a medir**:
  - Ficha da wiki (DBC) mostra, para itens comuns, `chance ÷ 700` (= chance/100.000 ÷ 0,7): Demon gold 42.000 → "60 %"; Hellhound amber staff 1.400 → "2 %"; Wolf gold 70.000 → "100 %".
  - Para fragmentos da Forja a ficha mostra `chance ÷ 1.400`: Demon refine fragment t1 584 → "0,417 %"; Wolf 234 → "0,167 %".
  - O Compêndio mostra `chance ÷ 700` para tudo (Shadow Nexus: refine fragment t1 "0,834 %").
  - Logo, há duas leituras possíveis da chance real por abate: `chance/100.000` (o JSON já teria o ×0,7) ou `chance/100.000 × 0,7` (o 0,7 seria aplicado no servidor). A diferença é exatamente 0,7. Medir com o Analyzer.
- Quantidade por drop: [NÃO DIZ] (hipótese OTServ: 1…`maxCount`).

### 9.3 Caixas [W CHAVES, ELITES, BOSSES; DB]
- Toda vitória em Elite dá a caixa dele (JSON: linha da caixa com `chance` 100.000). Abre só na cidade; não gasta chave nem ouro.
- Caixa = **um prêmio sorteado** por abertura: JSON `box = {kind:"sorteio", total:10000, loot:[{itemId, chance, count}]}` → probabilidade = `chance/10.000`, quantidade fixa `count` (ex.: Zao Island Box golden legs 600 = 6 %, igual à wiki).
- Bosses: 4 bosses largam 2 caixas por vitória (equipamento + pacote de fragmentos); The Last Lore Keeper não larga caixa — cada uma das 9 armas crude umbral tem 4 % por vitória. Pacotes: mesmo sorteio (refine t2 40 %, reroll/cleansing/order t2 13 % cada, rarity t1 7,5 %, reroll t1 7,5 %, rarity t2 6 %), muda a quantidade.
- Equipamento de caixa: selado, tabela de raridade Elite (ou Boss se a caixa é de boss).
- Sweep de chaves: cada chave extra = um sorteio da tabela do Elite, custo = ouro de suprimentos da última vitória × chaves; sem Prey nem Chance de loot da Forja; sem XP e sem Bestiário.
- Chaves de Elite: por **tempo**, não por sorte — em geral 1 a cada 60 min no lure mais alto e 240 nos outros (tabela por Elite em ELITES); trocar de lure zera; 2 min sem XP pausa; mochila de chaves cheia = chave perdida.

## 10. O que a wiki diz que é aleatório
- Dano do ataque básico (entre mín e máx, com mais chance perto do meio). [DANO]
- Crítico (chance; um sorteio por conjuração de magia/runa). [DANO]
- Dano de magia/runa (entre mín e máx da fórmula). [DANO]
- Acerto do golpe da criatura e o dano dela (mín–máx). [DANO]
- Bloqueio do escudo (entre metade da defesa e a defesa) e armadura (entre metade e quase toda). [DANO]
- Cura das poções (entre mín e máx). [POCOES]
- Quantidade de criaturas no lure "X–Y". [CACADAS]
- Prêmio das caixas e do Sweep; raridade, potência e atributos ao purificar. [CHAVES, FORJA]
- Implícito (sem descrição): o drop de cada item, a quantidade, a composição da box e o disparo das magias de criatura.
- NÃO é aleatório: a chave do Elite (relógio), a ordem de decisão da barra, o intervalo de 2 s.

## 11. Inconsistências encontradas entre as fontes
- Intervalo de ataque: "fixo em 2 s" (DANO) × "pode mudar com efeitos que alteram a velocidade de ataque" (CACADAS).
- Wolves Den: lure "4" (CACADAS e COMP "Padrão 4") × "3 no lure 1 e 4 no lure 2" (PRIMEIRA).
- Magic Shield: 200 s (wiki) × `buffMs` 180.000 (JSON; `base.durationMs` 200.000).
- Infernal Bolt: 13 ouro/disparo (GP) × 30 (JSON).
- The Inquisitor 360.000 (BOSSES) × 250.000 (JSON/COMP); The Last Lore Keeper 250.000 × 100.000; Azerus 6.000 XP × 0.
- Taxa de drop dos fragmentos: ficha da wiki = metade do Compêndio.

---
## Anexo A — Magias e runas (wiki-database.json, 70 entradas)

Fonte: base JSON da wiki (`wiki-database.json`, versão c7e7aed889bd). `cd` = cooldownMs próprio; `cdG` = groupCooldownMs; `trava` = campo `secondary` [grupo, ms] (trava as irmãs do mesmo grupo); `quad.` = casas com valor ≠0 no `areaMatrix` (o valor 3, desenhado `C`, é a casa-âncora e CONTA na área: nos círculos é quem lança, ou o alvo nas runas; nas ondas/raios/varreduras é a 1ª casa à frente de quem lança — é assim que as contagens batem com a wiki: Scorch 12, Energy Beam 5, Front Sweep 3); `base` = mín–máx de referência do JSON (a wiki NÃO diz para qual nível/ML ele foi calculado).

| Magia | Voc | Grupo | Elem | Nív | ML | Mana | Mana 4p | cd s | cdG s | trava | Área | quad. | Alcance | buff s | base |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Annihilation | K | attack | físico | 110 |  | 300 |  | 30.0 | 2.0 |  |  |  | 1 |  | damage 345–424 |
| Apprentice's Strike | DS | attack | fogo | 8 |  | 6 |  | 2.0 | 2.0 |  |  |  | 3 |  | damage 6–9 |
| avalanche rune (runa: 32 ouro/4 cargas) | DPS | attack | gelo | 30 | 4 |  |  | 2.0 | 2.0 |  | AREA_CIRCLE3X3 | 37 |  |  | damage 16–31 |
| Berserk | K | attack | físico | 35 |  | 115 |  | 4.0 | 2.0 |  | AREA_SQUARE1X1 | 9 |  |  | damage 37–98 |
| Brutal Strike | K | attack | físico | 16 |  | 30 |  | 6.0 | 2.0 |  |  |  | 1 |  | damage 16–30 |
| Buzz | S | attack | energia | 1 |  | 6 |  | 2.0 | 2.0 |  |  |  | 3 |  | damage 3–5 |
| Chill Out | D | attack | gelo | 1 |  | 8 |  | 4.0 | 2.0 |  | AREA_WAVE4 | 12 | 1 |  | damage 1–2 |
| Death Strike | S | attack | morte | 16 |  | 20 |  | 2.0 | 2.0 |  |  |  | 3 |  | damage 22–33 |
| Divine Caldera | P | attack | sagrado | 50 |  | 160 |  | 4.0 | 2.0 |  | AREA_CIRCLE3X3 | 37 |  |  | damage 30–40 |
| Divine Missile | P | attack | sagrado | 40 |  | 20 |  | 2.0 | 2.0 |  |  |  | 4 |  | damage 26–38 |
| Energy Beam | S | attack | energia | 23 |  | 40 |  | 4.0 | 2.0 |  | AREA_BEAM5 | 5 |  |  | damage 37–59 |
| Energy Strike | DS | attack | energia | 12 |  | 20 |  | 2.0 | 2.0 |  |  |  | 3 |  | damage 18–28 |
| Energy Wave | S | attack | energia | 50 |  | 170 |  | 8.0 | 2.0 |  | AREA_SQUAREWAVE5 | 11 |  |  | damage 122–235 |
| Eternal Winter | D | attack | gelo | 60 |  | 1050 |  | 40.0 | 4.0 | focus 40s | AREA_CIRCLE5X5 | 61 | 5 |  | damage 192–372 |
| Ethereal Spear | P | attack | físico | 23 |  | 25 |  | 2.0 | 2.0 |  |  |  | 7 |  | damage 21–56 |
| Fierce Berserk | K | attack | físico | 90 |  | 340 |  | 6.0 | 2.0 |  | AREA_SQUARE1X1 | 9 |  |  | damage 165–415 |
| Fire Wave | S | attack | fogo | 18 |  | 25 |  | 4.0 | 2.0 |  | AREA_WAVE4 | 12 |  |  | damage 18–33 |
| Flame Strike | DS | attack | fogo | 14 |  | 20 |  | 2.0 | 2.0 |  |  |  | 3 |  | damage 20–31 |
| Front Sweep | K | attack | físico | 70 |  | 200 |  | 6.0 | 2.0 |  | AREA_WAVE6 | 3 |  |  | damage 90–146 |
| Great Energy Beam | S | attack | energia | 29 |  | 110 |  | 6.0 | 2.0 | greatbeams 6s | AREA_BEAM8 | 8 |  |  | damage 65–110 |
| Great Fire Wave | S | attack | fogo | 50 |  | 120 |  | 4.0 | 2.0 |  | AREA_WAVE7 | 17 |  |  | damage 96–148 |
| great fireball rune (runa: 32 ouro/4 cargas) | DPS | attack | fogo | 30 | 4 |  |  | 2.0 | 2.0 |  | AREA_CIRCLE3X3 | 37 |  |  | damage 16–31 |
| Groundshaker | K | attack | físico | 33 |  | 160 |  | 8.0 | 2.0 |  | AREA_CIRCLE3X3 | 37 |  |  | damage 42–83 |
| Hell's Core | S | attack | fogo | 60 |  | 1100 |  | 40.0 | 4.0 | focus 40s | AREA_CIRCLE5X5 | 61 |  |  | damage 312–432 |
| Ice Strike | DS | attack | gelo | 15 |  | 20 |  | 2.0 | 2.0 |  |  |  | 3 |  | damage 22–33 |
| Ice Wave | D | attack | gelo | 18 |  | 25 |  | 4.0 | 2.0 |  | AREA_WAVE4 | 12 |  |  | damage 14–33 |
| Lesser Ethereal Spear | P | attack | físico | 1 |  | 6 |  | 2.0 | 2.0 |  |  |  | 7 |  | damage 6–20 |
| Lesser Front Sweep | K | attack | físico | 1 |  | 6 |  | 6.0 | 2.0 |  | AREA_WAVE6 | 3 |  |  | damage 10–21 |
| Lightning | S | attack | energia | 55 |  | 60 |  | 8.0 | 2.0 | special 8s |  |  | 4 |  | damage 84–127 |
| Mud Attack | D | attack | terra | 1 |  | 6 |  | 2.0 | 2.0 |  |  |  | 3 |  | damage 3–5 |
| Physical Strike | D | attack | físico | 16 |  | 20 |  | 2.0 | 2.0 |  |  |  | 3 |  | damage 22–33 |
| Rage of the Skies | S | attack | energia | 55 |  | 600 |  | 40.0 | 4.0 | focus 40s | AREA_CIRCLE6X6 | 85 |  |  | damage 207–403 |
| Scorch | S | attack | fogo | 1 |  | 8 |  | 4.0 | 2.0 |  | AREA_WAVE4 | 12 |  |  | damage 1–2 |
| stone shower rune (runa: 32 ouro/4 cargas) | DPS | attack | terra | 30 | 4 |  |  | 2.0 | 2.0 |  | AREA_CIRCLE3X3 | 37 |  |  | damage 16–31 |
| Strong Energy Strike | S | attack | energia | 80 |  | 60 |  | 8.0 | 2.0 | special 8s |  |  | 3 |  | damage 144–220 |
| Strong Ethereal Spear | P | attack | físico | 90 |  | 55 |  | 8.0 | 2.0 |  |  |  | 7 |  | damage 383–545 |
| Strong Flame Strike | S | attack | fogo | 70 |  | 60 |  | 8.0 | 2.0 | special 8s |  |  | 3 |  | damage 128–196 |
| Strong Ice Strike | D | attack | gelo | 80 |  | 60 |  | 8.0 | 2.0 | special 8s |  |  | 3 |  | damage 144–220 |
| Strong Ice Wave | D | attack | gelo | 50 |  | 170 |  | 8.0 | 2.0 |  | AREA_SHORTWAVE3 | 10 |  |  | damage 142–248 |
| Strong Terra Strike | D | attack | terra | 70 |  | 60 |  | 8.0 | 2.0 | special 8s |  |  | 3 |  | damage 128–196 |
| sudden death rune (runa: 162 ouro/3 cargas) | DPS | attack | morte | 45 | 15 |  |  | 2.0 | 2.0 |  |  |  |  |  | damage 60–91 |
| Terra Strike | DS | attack | terra | 13 |  | 20 |  | 2.0 | 2.0 |  |  |  | 3 |  | damage 20–31 |
| Terra Wave | D | attack | terra | 50 |  | 170 |  | 4.0 | 2.0 |  | AREA_SQUAREWAVE5 | 11 |  |  | damage 97–185 |
| thunderstorm rune (runa: 32 ouro/4 cargas) | DPS | attack | energia | 30 | 4 |  |  | 2.0 | 2.0 |  | AREA_CIRCLE3X3 | 37 |  |  | damage 16–31 |
| Ultimate Energy Strike | S | attack | energia | 100 |  | 100 |  | 30.0 | 2.0 | ultimatestrikes 30s |  |  | 3 |  | damage 280–440 |
| Ultimate Flame Strike | S | attack | fogo | 90 |  | 100 |  | 30.0 | 2.0 | ultimatestrikes 30s |  |  | 3 |  | damage 255–401 |
| Ultimate Ice Strike | D | attack | gelo | 100 |  | 100 |  | 30.0 | 2.0 | ultimatestrikes 30s |  |  | 3 |  | damage 280–440 |
| Ultimate Terra Strike | D | attack | terra | 90 |  | 100 |  | 30.0 | 2.0 | ultimatestrikes 30s |  |  | 3 |  | damage 255–401 |
| Whirlwind Throw | K | attack | físico | 28 |  | 40 |  | 6.0 | 2.0 |  |  |  | 5 |  | damage 28–69 |
| Wrath of Nature | D | attack | terra | 55 |  | 700 |  | 40.0 | 4.0 | focus 40s | AREA_CIRCLE6X6 | 85 |  |  | damage 151–291 |
| Divine Healing | P | healing | cura | 35 |  | 160 |  | 1.0 | 1.0 |  |  |  |  |  | heal 106–132 |
| Heal Friend | D | healing | cura | 18 |  | 120 |  | 1.0 | 1.0 |  |  |  |  |  | heal 96–134 |
| Intense Healing | DPS | healing | cura | 20 |  | 70 |  | 1.0 | 1.0 |  |  |  |  |  | heal 30–50 |
| Intense Recovery | KP | healing | — | 100 |  | 165 |  |  | 1.0 |  |  |  |  | 60.0 | selfBuff None×None% dano 100% recebido 100% |
| Intense Wound Cleansing | K | healing | cura | 80 |  | 200 |  | 600.0 | 1.0 |  |  |  |  |  | heal 1014–1296 |
| Light Healing | DPS | healing | cura | 8 |  | 20 |  | 1.0 | 1.0 |  |  |  |  |  | heal 11–14 |
| Magic Patch | DPS | healing | cura | 1 |  | 6 |  | 1.0 | 1.0 |  |  |  |  |  | heal 8–15 |
| Mass Healing | D | healing | — | 36 |  | 150 |  | 2.0 | 1.0 |  | AREA_CIRCLE3X3 | 37 |  |  | heal 135–256 |
| Recovery | KP | healing | — | 50 |  | 75 |  | 60.0 | 1.0 |  |  |  |  | 60.0 | selfBuff None×None% dano 100% recebido 100% |
| Salvation | P | healing | cura | 60 |  | 210 |  | 1.0 | 1.0 |  |  |  |  |  | heal 159–257 |
| Ultimate Healing | DS | healing | cura | 30 |  | 160 |  | 1.0 | 1.0 |  |  |  |  |  | heal 150–289 |
| Wound Cleansing | K | healing | cura | 8 |  | 40 |  | 1.0 | 1.0 |  |  |  |  |  | heal 30–60 |
| Blood Rage | K | support | — | 60 |  | 290 |  | 18.0 | 2.0 | focus 18s |  |  |  | 20.0 | selfBuff melee×135% dano 100% recebido 115% sem defesa |
| Enchant Party | S | support | — | 32 |  | 120 | 350 | 2.0 | 2.0 |  | AREA_CIRCLE5X5 | 61 |  | 120.0 | party {"magic": 1} hot=null |
| Heal Party | D | support | — | 32 |  | 120 | 350 | 2.0 | 2.0 |  | AREA_CIRCLE5X5 | 61 |  | 120.0 | party {} hot={"amount": 20, "everyMs": 2000} |
| Magic Shield | DS | support | — | 14 |  | 50 |  | 14.0 | 2.0 |  |  |  |  | 180.0 | manaShield |
| Protect Party | P | support | — | 32 |  | 90 | 263 | 2.0 | 2.0 |  | AREA_CIRCLE5X5 | 61 |  | 120.0 | party {"shielding": 3} hot=null |
| Protector | K | support | — | 55 |  | 200 |  | 18.0 | 2.0 | focus 18s |  |  |  | 20.0 | selfBuff shielding×220% dano 65% recebido 85% |
| Sharpshooter | P | support | — | 60 |  | 450 |  | 18.0 | 2.0 | focus 18s |  |  |  | 20.0 | selfBuff distance×140% dano 100% recebido 100% sem defesa |
| Train Party | K | support | — | 32 |  | 60 | 175 | 2.0 | 2.0 |  | AREA_CIRCLE5X5 | 61 |  | 120.0 | party {"melee": 3, "distance": 3} hot=null |

### Matrizes de área (areaMatrix do JSON)

`AREA_CIRCLE3X3` (37 casas) — ex.: avalanche rune
```
..###..
.#####.
#######
###C###
#######
.#####.
..###..
```
`AREA_SQUARE1X1` (9 casas) — ex.: Berserk
```
###
#C#
###
```
`AREA_WAVE4` (12 casas) — ex.: Chill Out
```
#####
.###.
.###.
..C..
```
`AREA_CIRCLE5X5` (61 casas) — ex.: Enchant Party
```
.....#.....
....###....
...#####...
..#######..
.#########.
#####C#####
.#########.
..#######..
...#####...
....###....
.....#.....
```
`AREA_BEAM5` (5 casas) — ex.: Energy Beam
```
#
#
#
#
C
```
`AREA_SQUAREWAVE5` (11 casas) — ex.: Energy Wave
```
###
###
###
.#.
.C.
```
`AREA_WAVE6` (3 casas) — ex.: Front Sweep
```
.....
.#C#.
.....
```
`AREA_BEAM8` (8 casas) — ex.: Great Energy Beam
```
#
#
#
#
#
#
#
C
```
`AREA_WAVE7` (17 casas) — ex.: Great Fire Wave
```
#####
#####
.###.
.###.
..C..
```
`AREA_CIRCLE6X6` (85 casas) — ex.: Rage of the Skies
```
......#......
.....###.....
....#####....
...#######...
..#########..
.###########.
######C######
.###########.
..#########..
...#######...
....#####....
.....###.....
......#......
```
`AREA_SHORTWAVE3` (10 casas) — ex.: Strong Ice Wave
```
###
###
###
.C.
```

## Anexo B — Munição (campo `ammo` dos itens)

| Munição | Tipo | Ataque | Nível | Ouro/disparo | Elemento | Área |
|---|---|---|---|---|---|---|
| arrow | arrow | 25 | 0 | 0 | — | alvo único |
| sniper arrow | arrow | 28 | 25 | 3 | — | alvo único |
| burst arrow | arrow | 27 | 30 | 9 | — | 9 casas |
| tarsal arrow | arrow | 33 | 40 | 6 | — | alvo único |
| onyx arrow | arrow | 38 | 50 | 7 | — | alvo único |
| crystalline arrow | arrow | 65 | 90 | 100 | — | alvo único |
| diamond arrow | arrow | 37 | 150 | 200 | — | 21 casas |
| bolt | bolt | 30 | 0 | 0 | — | alvo único |
| piercing bolt | bolt | 33 | 30 | 5 | — | alvo único |
| vortex bolt | bolt | 36 | 40 | 6 | — | alvo único |
| power bolt | bolt | 40 | 55 | 7 | — | alvo único |
| drill bolt | bolt | 56 | 70 | 12 | — | alvo único |
| prismatic bolt | bolt | 66 | 90 | 20 | — | alvo único |
| infernal bolt | bolt | 72 | 110 | 30 | — | alvo único |
| spectral bolt | bolt | 78 | 150 | 70 | — | alvo único |

## Anexo C — Poções (campo `potion` dos itens)

| Poção | Tipo | Cura mín–máx | Mana mín–máx | Ouro | Nível mín | Nível máx | Vocações |
|---|---|---|---|---|---|---|---|
| small health potion | health | 3–5 | — | 0 | 1 | 19 | knight |
| health potion | health | 125–175 | — | 50 | 1 | — | todas |
| mana potion | mana | 75–125 | — | 56 | 1 | — | todas |
| strong mana potion | mana | 115–185 | — | 108 | 50 | — | todas |
| strong health potion | health | 250–350 | — | 115 | 50 | — | knight,paladin |
| great mana potion | mana | 150–250 | — | 158 | 80 | — | paladin,druid,sorcerer |
| great health potion | health | 425–575 | — | 225 | 80 | — | knight |
| great spirit potion | health | 250–350 | 100–200 | 254 | 80 | — | paladin |
| ultimate health potion | health | 650–850 | — | 379 | 130 | — | knight |
| ultimate mana potion | mana | 425–575 | — | 488 | 130 | — | druid,sorcerer |
| ultimate spirit potion | health | 420–580 | 250–350 | 488 | 130 | — | paladin |
| supreme health potion | health | 875–1125 | — | 650 | 200 | — | knight |

## Anexo D — As 135 caçadas: criaturas e criaturas por turno em cada lure

Fonte: https://tibidle.com/wiki/cacadas (seção "Todas as caçadas"). "3 · 4" = 3 no lure 1 e 4 no lure 2; "2–3" = sorteio entre 2 e 3 (Garante 2 · Pode vir 3). Nenhuma caçada aparece hoje marcada com ¹ (limite por criatura).

| Ilha | Caçada | Mín | Rec | Criaturas | Criaturas por turno, por lure |
|---|---|---|---|---|---|
| Tibidle Island | Wolves Den | 1 | — | Wolf | 4 |
| Tibidle Island | Wasps Dungeons | 1 | — | Wasp | 4 |
| Tibidle Island | Carlin Raids | 12 | — | Wild Warrior | 3 |
| Tibidle Island | Salamander Cave | 12 | — | Dawnfly · Salamander · Marsh Stalker | 4 |
| Tibidle Island | Dwarven Mines | 15 | — | Dwarf | 4 |
| Tibidle Island | Goblins Femor Hills | 15 | — | Goblin | 4 |
| Tibidle Island | Larva Ankrahmuns | 15 | — | Larva | 3 |
| Tibidle Island | Daramian Minotaur Pyramid | 20 | — | Minotaur | 4 |
| Tibidle Island | Desert Quest | 20 | — | Fire Devil · Scorpion | 3 |
| Tibidle Island | Orcs Edron Cave | 20 | — | Orc · Orc Warrior · Orc Spearman | 4 |
| Tibidle Island | Rotworms Darashia | 20 | — | Rotworm | 3 |
| Tibidle Island | Tarpit Tomb First Floor | 20 | — | Skeleton · Skeleton Warrior | 3 |
| Tibidle Island | Amazon Camp | 25 | — | Amazon · Valkyrie | 4 |
| Tibidle Island | Chakoyas Svargrond | 25 | — | Chakoya Toolshaper · Chakoya Tribewarden | 4 |
| Tibidle Island | Dwarf Bridge | 25 | — | Dwarf Soldier | 4 |
| Tibidle Island | Dworcs Port Hope | 25 | — | Dworc Fleshhunter · Dworc Venomsniper | 5 |
| Tibidle Island | Crocodiles Port Hope | 30 | — | Crocodile | 5 |
| Tibidle Island | Cults Carlin | 30 | — | Cult Believer · Cult Enforcer | 6 |
| Tibidle Island | Elfs Shadowthorn | 30 | — | Elf Scout | 5 |
| Tibidle Island | Mad Mage Room | 30 | — | demon skelleton · Skelleton · Baby Drogon · Pioson Spider · beholder | 5 |
| Tibidle Island | Mintwallin | 30 | — | Minotaur Mage · Minotaur Guard · Minotaur Archer | 6 |
| Tibidle Island | Scarabs Cave | 30 | — | Scarab | 4 |
| Tibidle Island | Tortoise Meriana | 30 | — | Tortoise · Thornback Tortoise | 4 |
| Tibidle Island | Coryms Lair | 35 | — | Corym Charlatan · Corym Skirmisher | 5 |
| Tibidle Island | Cyclops Thais | 35 | — | Cyclops | 5 |
| Tibidle Island | Orc Fortress | 35 | — | Orc Berserker · Orc Leader · Orc Shaman | 5 |
| Tibidle Island | Terramites Ankrahmun | 35 | — | Terramite | 3 |
| Tibidle Island | Barbarian Camp | 40 | — | Barbarian Headsplitter · Barbarian Brutetamer | 7 |
| Tibidle Island | Black Knight Quest | 40 | — | Bonelord · Brittle Skeleton | 4 |
| Tibidle Island | Werebadgers Nest | 40 | — | Werebadger | 6 |
| Tibidle Island | Cults Goroma | 50 | — | Adept of the Cult · Acolyte of the Cult · Enlightened of the Cult | 4 · 5 |
| Tibidle Island | Gargoyles Meriana | 50 | — | Gargoyle | 6 · 7 |
| Tibidle Island | Vampire hell | 50 | — | Vampire · Demon Skeleton | 6 |
| Tibidle Island | Water Elementals Cavern | 50 | — | Water Elemental | 4 |
| Tibidle Island | Dragon Lair | 60 | — | Dragon Hatchling · Dragon | 5 · 6 · 7 · 8 |
| Tibidle Island | Ice Witch Tower | 60 | — | Ice Witch | 3 · 5 · 7 · 8 |
| Tibidle Island | Nargor Pirate island | 60 | — | Pirate Corsair · Pirate Buccaneer | 6 · 7 · 8 |
| Tibidle Island | Return of the beholder | 60 | — | Old Beholder · Elder Bonelord | 4 · 6 · 7 · 8 |
| Tibidle Island | Stonerefiners Cavern | 60 | — | Stonerefiner | 4 · 6 · 8 |
| Tibidle Island | The Banshee Quest | 60 | — | Banshee | 5 |
| Tibidle Island | Feyrist Surface | 70 | — | Pixie · Swan Maiden · Nymph | 3 · 4 · 5 · 6 |
| Tibidle Island | Giant Spiders POH | 80 | 80 | Giant Spider · Poison Spider | 5 · 6 · 7 · 8 |
| Tibidle Island | Hero Fortress Entrance | 80 | 80 | Bonebeast · Necromancer · Vicious Squire | 5 · 6 · 7 · 8 |
| Tibidle Island | The Behemoth Quest | 80 | 80 | Behemoth · Ogre Brute | 5 |
| Tibidle Island | Upper Spikes | 80 | 80 | Lost Basher · Dragon Lord · Gnome Trooper | 3 · 5 · 7 · 8 |
| Tibidle Island | Middle Spikes | 80 | 100 | Vulcongra · Gnome Trooper · Nightmare Scion · Drillworm | 3 · 4 · 6 · 8 |
| Tibidle Island | Petrified Hollow | 80 | 100 | Wyvern · Massive Earth Elemental | 3 · 5 · 7 · 8 |
| Tibidle Island | Thunderscar Peak | 80 | 100 | Wyrm · Energy Elemental | 3 · 5 · 6 · 8 |
| Tibidle Island | Inquisition Warlocks | 80 | 130 | Warlock · Stone Golem · Hero · Priestess | 8 |
| Tibidle Island | Lower Spikes | 80 | 130 | Lost Basher · Lost Husher · Lost Thrower · Drillworm | 3 · 5 · 7 · 8 |
| Tibidle Island | Inquisition Entrance | 80 | 150 | Hellfire Fighter · Fire Devil · Massive Fire Elemental | 8 |
| Tibidle Island | Werebeasts | 80 | 80 | Werebear · Wereboar | 2–3 · 4–5 · 6–7 · 8 |
| Tibidle Island | Putrid Mummies | 80 | 100 | Putrid Mummy | 6–7 · 8 |
| Tibidle Island | Hero Fortress Underground | 80 | 120 | Fortress Hero · Fortress Grandmaster · Fortress Renegade | 3 · 5 · 7 · 8 |
| Tibidle Island | Haunted Nexus Tomb | 80 | 150 | Haunted Burster | 8 |
| Tibidle Island | Haunted Nexus Temple | 80 | 170 | Haunted Gazer | 8 |
| Tibidle Island | Haunted Nexus Cellar | 80 | 190 | Haunted Ripper | 8 |
| Dream Courts | Carnivora's Rocks | 80 | 170 | Lumbering Carnivor · Spiky Carnivor · Menacing Carnivor | 6 · 8 |
| Dream Courts | Winter Court | 80 | 200 | Crazed Winter Rearguard · Crazed Winter Vanguard · Hibernal Moth | 8 |
| Dream Courts | Summer Court | 80 | 250 | Crazed Summer Rearguard · Crazed Summer Vanguard · Lacewing Moth | 8 |
| Dream Courts | Buried Cathedral | 80 | 300 | Burster Spectre · Gazer Spectre · Ripper Spectre | 8 |
| Dream Courts | Dream Talisman | 80 | 350 | Insane Siren · Soul-Broken Harbinger | 8 |
| Forgotten Knowledge | Death Portal | 80 | 100 | Renegade Knight · Undead Gladiator · Vile Grandmaster | 2–3 · 4–5 · 6–7 · 8 |
| Forgotten Knowledge | Earth Portal | 80 | 130 | Orclops Doomhauler · Orclops Ravager | 2–3 · 4–5 · 6–7 · 8 |
| Forgotten Knowledge | Energy Portal | 80 | 130 | Diamond Servant Replica · Golden Servant Replica · Iron Servant Replica | 2–3 · 4–5 · 6–7 · 8 |
| Forgotten Knowledge | Holy Portal | 80 | 150 | Broken Shaper · Shaper Matriarch · Twisted Shaper | 2–3 · 4–5 · 6–7 · 8 |
| Forgotten Knowledge | Fire Portal | 80 | 180 | Lizard Chosen | 8 |
| Forgotten Knowledge | Ice Portal | 80 | 200 | Juggernaut · Destroyer · Nightmare | 3 · 5 · 6 · 8 |
| Gray Island | Fiehonja Stairway | 80 | 80 | Deepling Scout · Deepling Guard · Deepling Brawler | 6 · 8 |
| Gray Island | The Hive Entrance | 80 | 80 | Crawler · Swarmer · Waspoid | 4 · 5 · 6 · 8 |
| Gray Island | Hive Tower | 80 | 100 | Spitter · Insectoid Worker · Spidris | 3 · 5 · 6 · 8 |
| Gray Island | Bottom of the Ocean | 80 | 130 | Deepling Tyrant · Deepling Spellsinger | 3 · 5 · 7 · 8 |
| Gray Island | Deepling Library | 80 | 130 | Deepling Elite · Deepling Warrior | 4 · 5 · 6 · 8 |
| Gray Island | Hive Queen Chamber | 80 | 130 | Kollos · Wiggler · Hive Larva | 4 · 5 · 6 · 8 |
| Issavi | Exotic Cave | 80 | 150 | Exotic Bat · Exotic Cave Spider | 8 |
| Issavi | Green Belt | 80 | 180 | Adult Goanna · Young Goanna | 8 |
| Issavi | Kilmaresh Catacombs | 80 | 230 | Sphinx · Crypt Warden | 8 |
| Issavi | Salt Caves | 80 | 280 | Bashmu · Juvenile Bashmu | 8 |
| Issavi | Ruins of Nuur | 80 | 330 | Girtablilu Warrior · Venerable Girtablilu | 8 |
| Marapur | Great Pearl Fan Reef | 80 | 160 | Two-Headed Turtle · Foam Stalker | 8 |
| Marapur | Sea Serpent Depths | 80 | 190 | Sea Serpent · Young Sea Serpent · Deep Makara | 8 |
| Marapur | Temple of the Moon Goddess | 80 | 240 | Moon Naga Warrior · Moon Naga Archer | 8 |
| Marapur | Seacrest Grounds | 80 | 290 | Seacrest Serpent · Young Sea Serpent | 8 |
| Marapur | Emerald Gardens | 80 | 340 | Rogue Naga · Corrupt Naga | 8 |
| Otherworld | Otherworld Kazordoon | 80 | 130 | Instable Breach Brood · Instable Sparkion | 7 · 8 |
| Otherworld | Otherworld Svargrond | 80 | 150 | Breach Brood · Dread Intruder · Sparkion | 8 |
| Otherworld | Otherworld Ankrahmun | 80 | 170 | Breach Brood · Dread Intruder · Sparkion | 8 |
| Otherworld | Otherworld Edron | 80 | 190 | Stabilizing Dread Intruder · Stabilizing Reality Reaver | 3 · 5 · 7 · 8 |
| Otherworld | Otherworld Zao | 80 | 250 | Reality Reaver · Dread Intruder · Breach Brood · Sparkion | 3 · 5 · 6 · 8 |
| Pits of Inferno | Pits of Inferno Entrance | 80 | 100 | Dragon Lord · Dragon Lord Hatchling | 2 · 4 · 6 · 8 |
| Pits of Inferno | Throne of Bazir | 80 | 130 | Nightmare · Phantasm | 8 |
| Pits of Inferno | Throne of Ashfalor | 80 | 150 | Lich · Undead Dragon | 2 · 4 · 6 · 8 |
| Pits of Inferno | Throne of Pumin | 80 | 150 | Spectre · Betrayed Wraith · Hand of Cursed Fate | 2 · 4 · 6 · 8 |
| Pits of Inferno | Throne of Verminor | 80 | 150 | Defiler · Plaguesmith · Son of Verminor · Blightwalker | 2 · 4 · 6 · 8 |
| Pits of Inferno | Throne of Apocalypse | 80 | 170 | Destroyer · Fury · Juggernaut | 8 |
| Pits of Inferno | Throne of Tafariel | 80 | 170 | Dark Torturer · Lost Soul | 2 · 4 · 6 · 8 |
| Pits of Inferno | Throne of Infernatil | 80 | 180 | Hellfire Fighter · Hellhound · Raging Fire | 2 · 4 · 6 · 8 |
| The Inquisition | Zugurosh Seal | 80 | 130 | Crystal Spider · Spectre · Ice Golem · Hand of Cursed Fate | 8 |
| The Inquisition | Annihilon Seal | 80 | 180 | Warlock · Undead Dragon · Diabolic Imp | 8 |
| The Inquisition | Latrivan & Golgordan Seal | 80 | 180 | Plaguesmith · Defiler · Blightwalker | 8 |
| The Inquisition | Madareth Seal | 80 | 180 | Dark Torturer · Lost Soul | 8 |
| The Inquisition | Ushuriel Seal | 80 | 180 | Behemoth · Juggernaut | 8 |
| The Inquisition | Hellgorak Seal | 80 | 200 | Juggernaut · Hellhound · Angry Demon · Weakened Demon | 8 |
| The Inquisition | Shadow Nexus | 80 | 250 | Fury · Juggernaut · Hellhound · Demon · Undead Dragon · Angry Demon | 3 · 5 · 7 · 8 |
| Warzone | Crystal Keeper | 80 | 130 | Crystalcrusher · Massive Earth Elemental · Enraged Crystal Golem | 2–3 · 4–5 · 6–7 · 8 |
| Warzone | Mushroom Gardens | 80 | 130 | Crystal Spider · Giant Spider · Crystalcrusher | 2–3 · 4–5 · 6–7 · 8 |
| Warzone | Lava Hot Spot | 80 | 150 | Dragon Lord · Massive Fire Elemental · Vulcongra | 2–3 · 4–5 · 6–7 · 8 |
| Warzone | Warzone I - Fungus | 80 | 160 | Hideous Fungus · Humongous Fungus | 8 |
| Warzone | Warzone - Lava Lurkers | 80 | 180 | Lava Lurker | 5 · 6 · 7 · 8 |
| Warzone | Warzone I - Rocky Mountain | 80 | 180 | stone-eater · Armadile | 8 |
| Warzone | Warzone II - Magma Dungeon | 80 | 200 | Lava Golem · Magma Crawler | 8 |
| Warzone | Warzone II - Parasite Nest | 80 | 220 | Weeper · Lost Berserker | 8 |
| Warzone | Warzone III - Crystal Caves | 80 | 250 | Cliff Strider · Ironblight · Orewalker | 6 · 8 |
| Yalahar | Elfs Yalahar | 15 | — | Elf | 4 |
| Yalahar | Pirates Yalahar | 35 | — | Pirate Skeleton · Pirate Marauder | 5 |
| Yalahar | Gladiators Arena Yalahar | 40 | — | Gladiator | 4 |
| Yalahar | Mutated Humans | 40 | — | Mutated Human · Slime | 5 |
| Yalahar | Cyclops Mistrock | 45 | — | Cyclops Drone · Cyclops Smith | 5 |
| Yalahar | Djinns Marid Territory | 50 | — | Blue Djinn | 5 · 7 |
| Yalahar | Zombies Yalahar Cemetery Quarter | 50 | — | Zombie | 5 |
| Yalahar | Foreign Quarter | 60 | — | Mutated Rat · Mutated Tiger | 5 |
| Yalahar | Quara's entrance Yalahar | 60 | — | Quara Constrictor Scout · Quara Hydromancer Scout · Quara Mantassin | 2 · 4 · 6 |
| Yalahar | Bog Raiders Yalahar | 70 | — | Bog Raider | 5 · 6 · 7 · 8 |
| Yalahar | Hellspawns yalahar | 70 | — | Hellspawn · Gozzler | 4 · 6 · 7 · 8 |
| Yalahar | Yalahar Worker Golem | 70 | — | Worker Golem | 5 · 6 · 7 · 8 |
| Yalahar | Quara's Domain Yalahar | 80 | 130 | Quara Pincher · Quara Predator · Quara Hydromancer | 2 · 4 · 6 · 8 |
| Yalahar | Grim Reapers Yalahar | 80 | 150 | Grim Reaper | 2–3 · 4–5 · 6–7 · 8 |
| Zao | Killer Caiman Caverns | 80 | 80 | Killer Caiman · Corcodile | 6 · 8 |
| Zao | Zao Entrance | 80 | 80 | Lizard Templar · Lizard Legionnaire · Lizard Sentinel | 3 · 5 · 6 · 7 |
| Zao | Frozen Hell | 80 | 100 | Ice Golem · Frost Dragon | 5 · 6 · 7 · 8 |
| Zao | Souleater's Canyon | 80 | 100 | Souleater · Lancer Beetle | 5 · 6 · 7 · 8 |
| Zao | Lizard Chosen's Dojo | 80 | 110 | Lizard Chosen · Lizard Snakecharmer | 2–3 · 4–5 · 6–7 · 8 |
| Zao | Lizard City | 80 | 130 | Lizard High Guard · Lizard Dragon Priest · Lizard Noble | 5 · 6 · 7 · 8 |
| Zao | Zao Caverns | 80 | 130 | Brimstone Bug · Wailing Widow | 3 · 4 · 5 · 6 |
| Zao | Draken Walls | 80 | 150 | Draken Spellweaver · Draken Warmaster | 3 · 5 · 7 · 8 |
