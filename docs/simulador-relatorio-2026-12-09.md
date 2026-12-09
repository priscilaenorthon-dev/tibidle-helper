# Simulador de caçadas — relatório de entrega (09/12/2026)

Pronto e testado. Fica em `testes/simulador/`, fora do helper. Você pergunta, eu rodo e respondo com a simulação. O guia de uso está em `testes/simulador/LEIA.md`.

## O que ele responde

| você pergunta | eu rodo | tempo |
|---|---|---|
| "testa todas as caçadas com a XundaBr: onde ganho mais xp sem morrer?" | `consultas.js cacadas --conta xunda` | ~45 min (1.694 combinações) |
| "testa estas 50 caçadas" / "só o Shadow Nexus em todas as lures" | `cacadas --cacada 222,233,… --lures todas` | segundos a minutos |
| "melhor item do Mercado para a XundaBr aguentar a caçada X" | `item --conta xunda --cacada X --lure L` | 5–40 min |
| "onde cai o item Y e quanto tempo leva?" | `drop --item "Y" --conta xunda` | segundos |
| "e se eu usar o setup Z / a formação W / a lure 3?" | `cacada.js` com a entrada pedida | segundos |

Para cada combinação o simulador dá:
- xp/h e abates/h;
- lucro/h (loot esperado menos poções, runas e munição);
- dano tomado por personagem e por elemento;
- vida mínima;
- mortes a cada 24 h, com quem morre e de qual golpe.

A conta entra com tudo dela: equipamento com forja, skills, bestiário, prey (que só vale na caçada dele), bônus de xp, imbuements e o kit inteiro (barra, gatilhos, poções, formação).

## Quão certo ele é

Ele usa as fórmulas do próprio código do jogo (as mesmas da tela de Status). Os monstros vêm da wiki oficial, com a forma dos ataques tirada do OpenTibia. Conferi o simulador contra 7 gravações reais:

| gravação | abates/h | xp/h | dano tomado (Knight) | gasto |
|---|---|---|---|---|
| Shadow Nexus lure 2 (kit antigo) | −0,3 % | +2,5 % | −4,9 % | −2,8 % |
| Shadow Nexus Extremo | +1,6 % | +1,5 % | +0,1 % | −2,8 % |
| Draken Walls Extremo (Satsuyuki) | 0,0 % | 0,0 % | −2,2 % | −0,8 % |
| Otherworld Zao Extremo (2 blocos) | −0,6 % | −2,1 % | +1,7 % | −4,0 % |
| **Energy Portal Extremo — teste de hoje** | **+0,5 %** | **+0,6 %** | **+0,8 %** | −10 % |
| **Shadow Nexus lure 2, Pepsi Twist — teste de hoje** | **−0,1 %** | **−1,6 %** | **−3,5 %** | **0,0 %** |
| Salt Caves (morte do Druida) | — | — | o simulador repete a morte: o Druida, no gelo de área do Bashmu | — |

Outras conferências:
- Os ataques de área caem nas mesmas casas do jogo: 2.514 de 2.514.
- As magias da party caem nas mesmas casas em 2.633 de 2.634.
- Cada golpe do jogo, nos dois sentidos, ficou dentro da faixa prevista: 5.305 de 5.305.

### Risco de morte

Comparei com o seu Histórico: 11 sessões no Shadow Nexus (23,8 h), com 9 mortes reais. O simulador previa 5,4 mortes nessas mesmas sessões. Por isso todo risco que ele mostra já sai **dobrado** como margem de segurança.

Uma caçada só conta como "segura" (até 1 morte a cada 24 h, como você escolheu) depois de 144 h simuladas sem morte. Para risco baixo, a margem ainda é larga, porque 9 mortes reais é pouco dado. Cada morte nova que você tiver melhora isso.

### Testes de hoje no jogo (XundaBr)

- **Energy Portal, 10 min:** 360 abates e 7 gear wheels. Pelas chances da wiki, o esperado era 8,0, e os 19 soul orbs também bateram. A chance de drop da wiki é a chance real.
  - O gear wheel comum (500 no NPC) cai ~40 por hora lá.
  - Não confundir com o *Yalahar* gear wheel, que só cai de Elite e não entra no `drop`.
- **Shadow Nexus lure 2 com o setup do Pepsi Twist,** o 1º lugar do ranking: 480 mil xp/h real contra 462 mil previstos, sem morte. A vida mínima foi a mesma prevista (Druida a 36 %, longe dos 10 % que o simulador conta como quase-morte).

## Resultados para a XundaBr (nível 204)

### Onde ganhar mais xp sem morrer

1.694 combinações: todas as caçadas liberadas, todas as lures, o seu preset, os gravados e os setups do Discord e do mural.

| # | caçada · lure | setup | xp/h | lucro/h |
|---|---|---|---|---|
| 1 | Shadow Nexus · 2 | Pepsi Twist (nível 239) | 462k | −95k |
| 2 | Shadow Nexus · 2 | Padfoot | 445k | −85k |
| 3 | Madareth Seal · 1 | Satsuyuki | 397k | −185k |
| 4 | Throne of Tafariel · 4 | Satsuyuki | 344k | −100k |
| 5 | Fire Portal · 1 | post da u2tag | 332k | +50k |
| 6 | Green Belt · 1 | Dathena | 308k | −9k |
| 7 | Throne of Bazir · 1 | Cadu | 294k | **+108k** |
| 8 | Draken Walls · 4 | Satsuyuki | 284k | +74k |

- **Shadow Nexus Extremo não é seguro para a XundaBr com nenhum setup.** O melhor (Padfoot) dá 702 mil xp/h, mas ~1 morte por dia.
  - Quem morre é sempre o **Druida**, pelo golpe físico de área do Demon.
- **Shadow Nexus lure 3** também não é seguro.
  - Foi lá, com o setup do Cesanasz, que a XundaBr morreu às 03:12 desta madrugada (nível 204 → 203).
- Dois setups do Shadow Nexus lure 2 apareciam no topo, o Pepsi Twist do nível 310 e o MRATiro, mas morreram 1–2 vezes numa checagem extra de 48 h. Ficam de fora.

### Melhor item do Mercado para aguentar o Shadow Nexus Extremo

**Nenhum item resolve.** Simulei 3.274 peças do Mercado de hoje, em Paladino, Feiticeiro e Druida, sozinhas e em combinações de 2 e 3. Nenhuma tirou o risco do ruído.

As peças de proteção física que o Druida pode vestir até **pioram** o risco, porque ele perde a resistência a fogo e as linhas do set magma. Para o Extremo, a saída é lure, formação ou setup, não item.

## O que ainda não está perfeito

1. **A fila de trás no Energy Portal** apanha um pouco mais no real (o Feiticeiro levou 12 golpes de área em 10 min, contra ~5 no simulado). Isso puxou o gasto 10 % para baixo. A geometria confere casa a casa; falta uma gravação mais longa para saber se é sorte.
2. **O Feiticeiro se cura menos** no real do que no simulador no Shadow Nexus lure 2 (amostra pequena: 12 curas).
3. **u2tag está aproximada** (ficha de 27/11), e **a ShamanBr não tem ficha**. Para simular essas contas com a mesma precisão, preciso de 10 min de gravação de cada uma (logar no Playwright derruba a sessão no seu Chrome).
4. **Lucro**: o loot médio bate (+1 % no teste de hoje), mas uma sessão curta varia por sorte.
5. **O `drop`** cobre as caçadas comuns. Ainda não cobre Elites, bosses nem baús.
6. **Quando o jogo atualizar:** o simulador lê o código do jogo e a wiki. Numa atualização eu baixo de novo e rodo os testes. O passo a passo está no LEIA.md.

## A conta XundaBr nesta madrugada

- Morreu 1 vez no Shadow Nexus lure 3 (setup do Cesanasz). Recomprei as blessings: 7 de 7, 199.725 de ouro.
- Gasto total desde 01:40: ≈ 530 mil de ouro dos 3 milhões liberados.
- Agora está caçando no **Shadow Nexus lure 2 com o setup do Pepsi Twist**, o 1º lugar do ranking seguro.
