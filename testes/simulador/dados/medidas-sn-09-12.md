# Medidas da gravação Shadow Nexus de 09/12 (com posições)

Fonte: `.playwright-mcp/grav-sn-09-12.json`. Conta XundaBr, nível 204–205, caçada 222, 10 min e 2.096 frames (3,5 por segundo; intervalo mediano de 167 ms).
Os números que o simulador pode reaproveitar estão em `medidas-sn-09-12.json`, no mesmo diretório.

**A gravação está completa.** O dano somado nos eventos dá 262.626, igual à variação de `analyzer.damageTaken`. A cura soma 246.040 mais 2 `heal_tick` de 40, o que bate com `healingDone`. Nenhum evento foi perdido.

## Avisos antes de usar os números
- **A gravação quase toda é da lure 2, não da 3.** De 0 a 538 s a lure é 2 (20 ondas de 5 criaturas). Só os últimos 68 s são da lure 3 (2 ondas de 7).
- **A party usou o kit antigo o tempo todo.** Os kits vieram de `state.party[].kit`: Knight com Lesser Front Sweep, Paladino com avalanche, magos com Strong Strikes. O preset do cabeçalho só chega aos 603 s, pelo `update_battle_config`, e por isso os mínimos de criaturas do preset não foram testados.
- **Posições fixas.** A party fica em K [0,0], P [2,0], D [3,0] e S [4,0]. As criaturas nascem nas 8 casas vizinhas do Knight, cada uma numa casa diferente, e **nunca se movem** (119 de 119).

## 1. Áreas dos ataques das criaturas
O jogo manda `cells` em cada `mcast` de área. Em todos os 303 casos, quem foi atingido é exatamente a interseção das `cells` com a party. As formas abaixo foram conferidas casa por casa em 100 % dos lançamentos:

| forma | centro / direção | conferido |
|---|---|---|
| `length 8 spread 3` (feixe, 26 casas) | começa na casa ao lado da criatura e aponta para o Knight. Se a criatura está na diagonal, o feixe vai pelo **eixo X** | 48/48 |
| `radius 7 target` (Demon e Angry Demon, fogo) | círculo de 73 casas **centrado no Knight** (o alvo) e sempre pega os 4 | 83/83 |
| `radius 4 target` (Undead Dragon, físico e terra) | quadrado 5×5 sem os cantos, centrado no Knight. Pega K e P; o D, a 3 casas, fica fora | 9/9 |
| `radius 4` sem alvo (Fury, morte) | o mesmo 5×5 sem cantos, centrado **na própria Fury** | 7/7 |
| `radius 3` (Undead Dragon, lifedrain) | 3×3 centrado na própria criatura | 13/13 |
| `radius 1 target` (Hellhound, fogo) | só a casa do Knight | 5/5 |
| **`largeredring`** (Juggernaut, só no Tibidle) | losango de raio 6 (85 casas) centrado no Juggernaut. Pega sempre os 4 | 27/27 |
| **`gfbfisico`** (Demon, só no Tibidle) | F = a casa à frente do Demon, na direção do Knight. Dois losangos de raio 2 em F ± 3, na perpendicular, cada um sem a ponta voltada para F. **Nunca acerta o Knight** | 111/111 |
| alvo único (missile, sem `cells`) | sempre o Knight | 512 casados pelo HP, 0 em outro membro |

Quem é atingido, pela posição da criatura em relação ao Knight:
- **Feixe:** de [-1,0], pega KPSD; de [-1,±1], pega PSD; de [0,±1] ou [1,0], só K; de [1,±1], ninguém. Por isso a criatura a oeste é a perigosa para os magos.
- **gfbfisico:** de [0,±1] (norte ou sul do Knight), pega P, S e D com 240–440 de dano. Em qualquer outra posição, não pega ninguém. Foram 20 acertos em 111 lançamentos.
- **Fury raio 4:** de [1,y], pega K, P e D (ou K e P em [0,±1]); do lado oeste, só o K.

As formas do Canary se confirmam. A diferença do Tibidle está na direção do feixe na diagonal e nas duas formas próprias do jogo.

## 2. Ondas
- **Lure 2:** 5 criaturas. As espécies Fury, Juggernaut, Hellhound, Demon e Undead Dragon nunca se repetem numa onda; o resto é Angry Demon. Em 20 ondas, o número de Angry Demons foi 0 (3 ondas), 1 (5), 2 (5) e 3 (7).
- **Lure 3:** 7 criaturas, 1 de cada espécie mais 2 Angry Demons (2 de 2 ondas). Na lure 4, a análise de 04/11 tinha visto 1 de cada mais 3 Angry Demons.
- **Tempo para limpar:** na lure 2, mediana de 16,6 s (entre 14,4 e 18,8 s). Na lure 3, 16,5 e 18,6 s.
- **Portal:** o `wave_timer` de 10.000 ms dispara junto com o último abate (0–170 ms depois). A próxima onda vem entre 9,9 e 10,1 s depois do último abate. O ciclo completo tem mediana de 26,6 s.
- **Ritmo das criaturas:** a primeira ação vem 0,45–1,2 s depois de nascer. Depois disso, cada ataque é sorteado a cada 2 s, de forma independente. A taxa observada por janela fica perto da chance da wiki; por exemplo, o fogo do Angry Demon saiu em 0,204 das janelas, contra 20 % na wiki.

## 3. Alvo da party
A party mira **a criatura viva de menor id**. Isso vale para o básico dos 4 (746 de 746), para os golpes de alvo único (19 de 19) e para o centro das runas (333 de 333). **Não é a mais perta:** para P, S e D, o menor id coincide com a criatura mais perto só em 33 % dos casos. As magias de área sempre pegaram todas as criaturas vivas.

## 4. Dano recebido
- **Corpo a corpo:** sempre no Knight. Por janela de 2 s, o golpe sai com a chance da wiki e o dano é `round(0,753·U(min,max) − 46)` (rmse de 16). Quando o resultado é ≤ 0, o golpe é bloqueado **e não gera evento**. Esse modelo prevê a taxa do Angry Demon (0,50 × 0,79 = 0,395; observada 0,395) e a do Demon (0,86; observada 0,91). Nas espécies com chance 100, a taxa ficou em 0,95–0,97 por efeito da borda da janela, então dá para tratar como sempre.
- **Magias:** a média observada dividida pela média da wiki, por membro:

| membro | fogo | físico | morte | terra | lifedrain | energia |
|---|---|---|---|---|---|---|
| K | 0,87 | 0,77 | 0,90 | 0,90 | 0,94 | 0,93 |
| P | 0,96 | 0,93 | ≈1,0 | 0,98 | 0,94 | – |
| S | 0,76 | 0,99 | – | 0,87 | ≈1,0 | – |
| D | 0,75 | 0,98 | ≈1,0 | 0,94 | ≈1,0 | – |

  Cada alvo tem o seu próprio sorteio. A dispersão é mais estreita que a de um sorteio uniforme na faixa.
- **Dano por segundo em combate:** K 408 (64 % disso corpo a corpo), P 94, S 80, D 82.

## 5. Regeneração, poções e curas
- **Mana:** sobe em ticks de 1 s. Por tick: K +10, P +14, S +14, D +11. Em combate, cada ataque básico gasta mana: 5 do wand do Sorc e 17 do rod do Druida. Com isso, o Druida em combate fica em só **+2,7 de mana por segundo**.
- **HP:** cerca de 20 por segundo nos 4, em ticks de +10. O Knight ganha cerca de 26/s em combate, por causa do life leech.
- **Mana Potion:** recupera entre 75 e 125 (sorteio uniforme; média de 99–101 em 1.170 usos). Os 4 bebem quando a mana fica abaixo de 30 %. Entre uma poção e outra passam no mínimo 0,9 s.
- **Poção de vida:** nenhuma foi usada. Mesmo assim, o Druida chegou a 28 % de HP.
- **Mass Healing:** é lançada quando alguém fica abaixo de 90 %. Cura 506–846 por alvo (média de 680).
- **Heal Friend** no Knight: entra quando ele fica abaixo de 80 % e cura 827–1065.
- **Curas do Sorc:** Intense Healing quando ele fica em ≤ 70 % (273–412); Ultimate Healing abaixo de 50 % (622).

## 6. Ataques da party
- **Dois relógios de 2,0 s**, os dois compartilhados pelos 4 membros:
  - **Magia de ataque:** a primeira sai cerca de 0,5 s depois que a onda nasce.
  - **Ataque básico:** o primeiro sai cerca de 1,5 s depois que a onda nasce.
- **Escolha da magia:** a party percorre o kit na ordem e lança a primeira que tem recarga pronta, mana suficiente e criaturas vivas ≥ ao mínimo. Houve 9 exceções em cerca de 700 lançamentos, todas no frame em que a última criatura morreu.
- **Mínimos observados:** área 2, ondas 1, Rage of the Skies 5, Eternal Winter 7. Os golpes de alvo único só saíram com 1 criatura viva.
- **Intervalos reais das magias:** Fierce Berserk 6,0 s; Energy Wave e Ice Wave 8,0 s; Divine Caldera e a avalanche do Paladino se alternam a cada 4 s.
- **Centro das magias:** as runas se centram no alvo. Berserk, Groundshaker, Caldera, Rage of the Skies e Eternal Winter se centram em quem lança. As ondas dos magos saem para oeste. O Lesser Front Sweep vira para o alvo.

## Grau de certeza
- **Alto:** formas, centro e direção das áreas; alvo de menor id; posições; portal; Mana Potion; gatilhos das curas; relógios da party.
- **Médio:** modelo do corpo a corpo e chances por janela. Muitas magias das criaturas têm menos de 10 lançamentos.
- **Baixo:** regra da composição da lure 3 (só 2 ondas); dano por elemento quando n < 10; gatilho da poção de vida, que nunca disparou.
