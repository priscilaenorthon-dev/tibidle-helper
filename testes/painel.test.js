/* Painel das 3 contas — funções puras (docs/painel/painel-core.js). node puro, sem dependências. */
'use strict';
const assert = require('assert');
const path = require('path');
const P = require(path.join(__dirname, '..', 'docs', 'painel', 'painel-core.js'));
let ok = 0, falhas = 0;
function t(nome, fn) { try { fn(); ok++; console.log('ok   ' + nome); } catch (e) { falhas++; console.log('FAIL ' + nome + '\n    ' + (e && e.message)); } }

const peca = (o) => Object.assign({ iid: 'x', nome: 'peça', slot: 'armor', origem: 'depósito', dono: null, npc: 100, ficha: {}, raridade: 0, refino: 0, atributos: [], imbuements: [], veredito: 'reserva', porVoc: {} }, o);
const rel = (nome, nivel, itens, personagens) => ({ relatorio: 'tibidle-helper equipamento', formato: 1, conta: { nome, mundo: 'alfa' }, nivel, fase: 2, geradoEm: '2026-10-30T21:50:33.842Z', skills: {}, personagens: personagens || {}, itens });

/* réguas das contas de teste (pt por unidade): A KNIGHT armor 2,5 · regen_mana 4 · SORCERER armor 3 ; B KNIGHT armor 0,4 · SORCERER armor 0,4 · resist_fogo 0,5 */
const A = P.normConta(rel('A', 175, [
    peca({ iid: 'a1', nome: 'magma coat', slot: 'armor', origem: 'depósito', ficha: { armor: 10, 'elemental protection fire': 8 }, atributos: [{ id: 'resist_fogo', valor: 4 }], porVoc: { SORCERER: { pontos: 30, linhas: [{ id: 'armor', valor: 10, pt: 30 }] }, DRUID: { pontos: 30, linhas: [{ id: 'armor', valor: 10, pt: 30 }] } }, npc: 5000 }),
    peca({ iid: 'a2', nome: 'dragon scale mail', slot: 'armor', origem: 'corpo', dono: 'KNIGHT', ficha: { armor: 16, 'elemental protection fire': 3 }, porVoc: { KNIGHT: { pontos: 40, linhas: [{ id: 'armor', valor: 16, pt: 40 }] } }, veredito: 'vestida (é a melhor): KNIGHT armor' }),
    peca({ iid: 'a3', nome: 'blue robe', slot: 'armor', origem: 'corpo', dono: 'SORCERER', ficha: { armor: 11 }, porVoc: { SORCERER: { pontos: 33, linhas: [{ id: 'armor', valor: 11, pt: 33 }] } }, veredito: 'vestida (é a melhor): SORCERER armor' }),
    peca({ iid: 'a4', nome: 'old sword', slot: 'weapon', origem: 'depósito', ficha: { attack: 8 }, veredito: 'sobra: superada por magic sword (knight, −12 pt)', npc: 300, porVoc: { KNIGHT: { pontos: 10, linhas: [{ id: 'attack', valor: 8, pt: 10 }] } } }),
    peca({ iid: 'a5', nome: 'epic hat', slot: 'head', origem: 'depósito', raridade: 3, veredito: 'sobra: Épico sem linha útil: resist fogo — anuncie ou desmanche', npc: 800, porVoc: { SORCERER: { pontos: 2, linhas: [{ id: 'armor', valor: 1, pt: 3 }, { id: 'mana por tiro', valor: 1, pt: -1 }] } } }),
    peca({ iid: 'a6', nome: 'mana ring', slot: 'ring', origem: 'depósito', atributos: [{ id: 'regen_mana', valor: 1 }], porVoc: { KNIGHT: { pontos: 4, linhas: [{ id: 'regen_mana', valor: 1, pt: 4 }] } } })
], { KNIGHT: { armor: { veste: { iid: 'a2', nome: 'dragon scale mail', pontos: 40 } } }, SORCERER: { armor: { veste: { iid: 'a3', nome: 'blue robe', pontos: 33 } } } }));
const B = P.normConta(rel('B', 81, [
    peca({ iid: 'b1', nome: 'leather armor', slot: 'armor', origem: 'corpo', dono: 'SORCERER', ficha: { armor: 4 }, porVoc: { SORCERER: { pontos: 1.6, linhas: [{ id: 'armor', valor: 4, pt: 1.6 }] } }, veredito: 'vestida (é a melhor): SORCERER armor' }),
    peca({ iid: 'b2', nome: 'plate armor', slot: 'armor', origem: 'depósito', ficha: { armor: 20 }, porVoc: { KNIGHT: { pontos: 8, linhas: [{ id: 'armor', valor: 20, pt: 8 }] } } }),
    peca({ iid: 'b3', nome: 'chain armor', slot: 'armor', origem: 'depósito', ficha: { armor: 16 }, porVoc: { KNIGHT: { pontos: 6.4, linhas: [{ id: 'armor', valor: 16, pt: 6.4 }] } } }),
    peca({ iid: 'b4', nome: 'magma coat', slot: 'armor', origem: 'depósito', ficha: { armor: 12 }, atributos: [{ id: 'resist_fogo', valor: 4 }], porVoc: { SORCERER: { pontos: 6, linhas: [{ id: 'armor', valor: 12, pt: 4 }, { id: 'resist_fogo', valor: 4, pt: 2 }] } } }),
    peca({ iid: 'b5', nome: 'regen ring', slot: 'armor', origem: 'depósito', ficha: { armor: 10 }, atributos: [{ id: 'regen_mana', valor: 2 }], porVoc: { KNIGHT: { pontos: 4, linhas: [{ id: 'armor', valor: 10, pt: 4 }] } } }),
    peca({ iid: 'b6', nome: 'high armor', slot: 'armor', origem: 'depósito', ficha: { armor: 40, level: 180 }, porVoc: { KNIGHT: { pontos: 16, linhas: [{ id: 'armor', valor: 40, pt: 16 }] } } }),
    peca({ iid: 'b7', nome: 'charged armor', slot: 'armor', origem: 'depósito', ficha: { armor: 40, charges: 50 }, porVoc: { KNIGHT: { pontos: 16, linhas: [{ id: 'armor', valor: 40, pt: 16 }] } } })
], { SORCERER: { armor: { veste: { iid: 'b1', nome: 'leather armor', pontos: 1.6 } } }, DRUID: { armor: { veste: null } } }));

const DRAKEN = { id: 192, title: 'Draken Walls', levelMin: 80, recommendedLevel: 150, monsters: [
    { name: 'Draken Spellweaver', health: 3000, weight: 1, elements: [['PHYSICAL', -10], ['EARTH', 100], ['FIRE', 100], ['ICE', -10]] },
    { name: 'Draken Warmaster', health: 4000, weight: 1, elements: [{ type: 'COMBAT_PHYSICALDAMAGE', percent: 30 }, { type: 'COMBAT_FIREDAMAGE', percent: 100 }, { type: 'COMBAT_EARTHDAMAGE', percent: 100 }] }] };

t('normConta aceita o relatório do helper e recusa outro JSON', () => {
    assert.strictEqual(A.nome, 'A'); assert.strictEqual(A.nivel, 175); assert.strictEqual(A.itens.length, 6);
    assert.throws(() => P.normConta({ foo: 1 }), /relatório/);
});
t('idDoItem: pelo nome em minúsculas sem acento; itemId do formato 2 vence; urlFigura pelo id/1000', () => {
    const mapa = { 'magic sword': 3288, 'zaoan legs': 10387 };
    assert.strictEqual(P.idDoItem('Magic Sword', mapa), 3288);
    assert.strictEqual(P.idDoItem({ nome: 'Zaoan legs' }, mapa), 10387);
    assert.strictEqual(P.idDoItem({ nome: 'nada', itemId: 5 }, mapa), 5);
    assert.strictEqual(P.idDoItem('nada', mapa), null);
    assert.strictEqual(P.urlFigura(3288, 242), 'https://play.tibidle.com/assets/v242/items/3/3288.webp');
});
t('elementosDoMapa: imune (≥100 %) = bate com isso; peso pela vida; físico sempre; os dois formatos do catálogo', () => {
    const m = P.elementosDoMapa(DRAKEN);
    assert.strictEqual(m.fisico, true); assert.strictEqual(m.estimativa, true);
    assert.deepStrictEqual(m.elementos.map(e => e.elem).sort(), ['fogo', 'terra']);
    assert.strictEqual(m.elementos[0].peso, 1); // os dois monstros são imunes aos dois
    assert.deepStrictEqual(m.elementos[0].monstros, ['Draken Spellweaver', 'Draken Warmaster']);
});
t('protecaoDe soma ficha (absorb + elemental protection), encaixe resist_* e proteção mágica; imbuement de proteção', () => {
    const p = peca({ ficha: { absorbpercentfire: 5, 'elemental protection fire': 8 }, atributos: [{ id: 'resist_fogo', valor: 4 }, { id: 'protecao_magica', valor: 2 }], imbuements: [{ nome: 'Dragon Hide', valor: 10 }] });
    assert.strictEqual(P.protecaoDe(p, 'fogo'), 29);
    assert.strictEqual(P.protecaoDe(p, 'fisico'), 0); // proteção mágica não vale para físico
    assert.strictEqual(P.protecaoDe(p, 'gelo'), 2);
});
t('aguentar: Feiticeiro da conta A está descoberto a fogo na Draken; a sugestão é a magma coat do depósito (ganho 12 %, custa 3 pt)', () => {
    const r = P.aguentar([A, B], 'A', DRAKEN);
    assert.deepStrictEqual(r.elems.slice().sort(), ['fisico', 'fogo', 'terra']);
    const s = r.vocs.SORCERER;
    assert.strictEqual(s.porElem.fogo, 0); assert(s.descobertos.includes('fogo'));
    const sug = s.sugestoes.find(x => x.elem === 'fogo');
    assert(sug && sug.peca.nome === 'magma coat' && sug.ganho === 12 && sug.custoPt === 3, JSON.stringify(sug));
    const k = r.vocs.KNIGHT; assert.strictEqual(k.armor, 16); assert.strictEqual(k.porElem.fogo, 3);
});
t('reguaDe: pt ÷ valor por (conta, vocação, id), mediana entre os itens; notaNoDestino pontua a peça da origem com os pesos do destino', () => {
    const R = P.reguaDe(A, 'KNIGHT');
    assert.strictEqual(R.pesos.armor, 2.5); assert.strictEqual(R.n.armor, 1);
    const S = P.reguaDe(A, 'SORCERER'); assert.strictEqual(S.pesos.armor, 3);
    assert.strictEqual(P.reguaDe(B, 'KNIGHT').pesos.armor, 0.4);
    /* plate armor da B (armor 20 = 8 pt na régua da B) vale 50 na régua da A */
    const pl = B.itens.find(i => i.iid === 'b2'), nd = P.notaNoDestino(pl, 'KNIGHT', A);
    assert.strictEqual(nd.nota, 50); assert.strictEqual(nd.notaOrigem, 8); assert.strictEqual(nd.preciso, true); assert.deepStrictEqual(nd.semRegua, []);
    /* linha que o destino nunca viu (resist_fogo) NÃO conta (02/11: o scarf +1 distância ficou com 9,6 da origem e o Equip do destino deu 2,7) */
    const mc = B.itens.find(i => i.iid === 'b4'), nd2 = P.notaNoDestino(mc, 'SORCERER', A);
    assert.strictEqual(nd2.nota, 36); assert.strictEqual(nd2.preciso, false); assert.deepStrictEqual(nd2.semRegua, ['resist_fogo']); assert(nd2.linhas.find(l => l.id === 'resist_fogo').fonte === 'ignorada');
    /* formato 3: a tabela `pesos` do relatório manda (e a linha ignorada passa a contar) */
    const A3 = P.normConta(Object.assign(rel('A3', 175, A.itens, A.personagens), { formato: 3, pesos: { SORCERER: { armor: 3, resist_fogo: 1.5, fichaDefesa: { x: 1 } }, PALADIN: { regen_mana: 1.37, distancia: 2.74 } } }));
    const R3 = P.reguaDe(A3, 'SORCERER'); assert.strictEqual(R3.tabela, true); assert.strictEqual(R3.pesos.resist_fogo, 1.5); assert.strictEqual(R3.pesos.fichaDefesa, undefined);
    const nd4 = P.notaNoDestino(mc, 'SORCERER', A3); assert.strictEqual(nd4.nota, 42); assert.strictEqual(nd4.preciso, true);
    /* reconstruindo, o piso da regra do Equip: Paladino distância = 2 × regen. de mana (o caso do scarf) */
    const C = P.normConta(rel('C', 182, [peca({ iid: 'c1', nome: 'ring', slot: 'ring', atributos: [{ id: 'regen_mana', valor: 2 }], porVoc: { PALADIN: { pontos: 2.74, linhas: [{ id: 'regen_mana', valor: 2, pt: 2.74 }] } } })]));
    const RC = P.reguaDe(C, 'PALADIN'); assert.strictEqual(RC.pesos.distancia, 2.74); assert.deepStrictEqual(RC.pisos, ['distancia', 'skilldist', 'dano_elem_sagrado']);
    const scarf = peca({ iid: 's1', nome: 'scarf', slot: 'necklace', ficha: { armor: 1 }, atributos: [{ id: 'distancia', valor: 1 }], porVoc: { PALADIN: { pontos: 9.6, linhas: [{ id: 'distancia', valor: 1, pt: 9.6 }] } } });
    const nd5 = P.notaNoDestino(scarf, 'PALADIN', C); assert.strictEqual(nd5.nota, 2.74); assert.deepStrictEqual(nd5.pisos, ['distancia']); assert.strictEqual(nd5.preciso, false);
    /* linha especial (id com espaço) fica com o pt da origem, aproximada */
    const eh = A.itens.find(i => i.iid === 'a5'), nd6 = P.notaNoDestino(eh, 'SORCERER', B); assert.strictEqual(nd6.nota, 0.4 - 1); assert.deepStrictEqual(nd6.aproximados, ['mana por tiro']);
    /* encaixe da forja que valia 0 na origem (fora das linhas) mas pesa no destino entra */
    const rg = B.itens.find(i => i.iid === 'b5'), nd3 = P.notaNoDestino(rg, 'KNIGHT', A);
    assert.strictEqual(nd3.nota, 10 * 2.5 + 2 * 4, JSON.stringify(nd3)); assert(nd3.linhas.some(l => l.id === 'regen_mana' && l.ptOrigem === 0 && l.pt === 8));
});
t('valePassar segue a regra do Equip: nota na régua do destino, troca a partir de 1 pt sobre a melhor peça que o destino já tem (vestida ou guardada); nível, carga e mesma conta ficam fora', () => {
    const r = P.valePassar([A, B]);
    const pl = r.find(x => x.peca.iid === 'b2');
    assert(pl && pl.para === 'A' && pl.voc === 'KNIGHT' && pl.nova === 50 && pl.atual === 40 && pl.ganho === 10 && pl.atualNome === 'dragon scale mail' && pl.firme === true && pl.preciso === true && pl.guardada === false, JSON.stringify(pl));
    assert(!r.some(x => x.peca.iid === 'b3'), 'chain armor: 16 × 2,5 = 40 = o que a A já veste → ganho 0 < 1, o Equip não trocaria');
    const mc = r.find(x => x.peca.iid === 'b4');
    assert(mc && mc.voc === 'SORCERER' && mc.nova === 36 && mc.atual === 33 && mc.ganho === 3 && mc.preciso === false && mc.notaOrigem === 6, JSON.stringify(mc));
    assert(!r.some(x => x.peca.iid === 'b6'), 'exige nível 180: A tem 175');
    assert(!r.some(x => x.peca.iid === 'b7'), 'peça de carga (charges) fica fora, como no Equip');
    assert(!r.some(x => x.de === x.para));
    const mcS = r.find(x => x.peca.iid === 'a1' && x.voc === 'SORCERER'); assert(mcS && mcS.nova === 6 && mcS.atual === 1.6 && mcS.ganho === 4.4 && mcS.preciso === true, 'magma coat da A no Feiticeiro da B: armor 10 × 0,4 + resist 4 × 0,5 = 6 contra leather 1,6: ' + JSON.stringify(mcS));
    assert(!r.some(x => x.peca.iid === 'a1' && x.voc === 'DRUID'), 'magma coat no Druida da B: a B não tem régua de Druida → a linha não conta (0) e nada é sugerido (o scarf de 02/11)');
    const rg = r.find(x => x.peca.iid === 'b5'); assert(!rg, 'regen ring: 33 < 40');
    /* a A guarda uma peça melhor que a vestida: o Equip compara com ela */
    const A2 = P.normConta(rel('A2', 175, A.itens.filter(i => i.origem === 'corpo').concat([peca({ iid: 'g1', nome: 'guard armor', slot: 'armor', origem: 'depósito', ficha: { armor: 19 }, porVoc: { KNIGHT: { pontos: 47.5, linhas: [{ id: 'armor', valor: 19, pt: 47.5 }] } } })]),
        { KNIGHT: { armor: { veste: { iid: 'a2', nome: 'dragon scale mail', pontos: 40 }, melhor: { iid: 'g1', nome: 'guard armor', pontos: 47.5 }, troca: true, ganho: 7.5 } } }));
    const r2 = P.valePassar([A2, B]), pl2 = r2.find(x => x.peca.iid === 'b2');
    assert(pl2 && pl2.atual === 47.5 && pl2.atualNome === 'guard armor' && pl2.guardada === true && pl2.ganho === 2.5 && pl2.firme === false, JSON.stringify(pl2));
});
t('valePassar: peças iguais viram uma linha com a contagem; no máximo 3 por espaço; ordenado pelo ganho', () => {
    const itens = []; for (let i = 0; i < 5; i++) itens.push(peca({ iid: 'h' + i, nome: 'Zaoan halberd', slot: 'weapon', origem: 'depósito', ficha: { attack: 48 }, porVoc: { KNIGHT: { pontos: 60, linhas: [{ id: 'attack', valor: 48, pt: 60 }] } } }));
    for (let i = 0; i < 4; i++) itens.push(peca({ iid: 'w' + i, nome: 'sword ' + i, slot: 'weapon', origem: 'depósito', ficha: { attack: 30 + i }, porVoc: { KNIGHT: { pontos: 50 + i, linhas: [{ id: 'attack', valor: 30 + i, pt: 50 + i }] } } }));
    const X = P.normConta(rel('X', 170, itens));
    const Y = P.normConta(rel('Y', 160, [peca({ iid: 'y1', nome: 'old axe', slot: 'weapon', origem: 'corpo', dono: 'KNIGHT', ficha: { attack: 20 }, porVoc: { KNIGHT: { pontos: 20, linhas: [{ id: 'attack', valor: 20, pt: 20 }] } } })],
        { KNIGHT: { weapon: { veste: { iid: 'y1', nome: 'old axe', pontos: 20 } } } }));
    const r = P.valePassar([X, Y]);
    assert.strictEqual(r.length, 3, 'só 3 por espaço: ' + r.length);
    assert(r[0].peca.nome === 'Zaoan halberd' && r[0].iguais === 5 && r[0].nova === 48 && r[0].ganho === 28, JSON.stringify(r[0]));
    assert(r[1].peca.nome === 'sword 3' && r[1].ganho === 13 && r[2].ganho === 12);
});
t('valePassar: arma de 2 mãos compara com arma + escudo; a mesma peça já vestida não entra', () => {
    const X = P.normConta(rel('X', 170, [
        peca({ iid: 'g1', nome: 'giant sword', slot: 'weapon', origem: 'depósito', duasMaos: true, ficha: { attack: 46 }, porVoc: { KNIGHT: { pontos: 150, linhas: [{ id: 'attack', valor: 46, pt: 150 }] } } }),
        peca({ iid: 'w1', nome: 'wand of everblazing', slot: 'weapon', origem: 'depósito', ficha: { toDamage: 40 }, porVoc: { SORCERER: { pontos: 7.4, linhas: [{ id: 'dano da wand', valor: 40, pt: 7.4 }] } } })]));
    const Y = P.normConta(rel('Y', 160, [
        peca({ iid: 'y1', nome: 'stonecutter axe', slot: 'weapon', origem: 'corpo', dono: 'KNIGHT', ficha: { attack: 50 }, porVoc: { KNIGHT: { pontos: 27, linhas: [{ id: 'attack', valor: 50, pt: 27 }] } } }),
        peca({ iid: 'y2', nome: 'necromancer shield', slot: 'shield', origem: 'corpo', dono: 'KNIGHT', ficha: { defense: 37 }, porVoc: { KNIGHT: { pontos: 250, linhas: [{ id: 'defense', valor: 37, pt: 250 }] } } }),
        peca({ iid: 'y3', nome: 'wand of everblazing', slot: 'weapon', origem: 'corpo', dono: 'SORCERER', ficha: { toDamage: 40 }, porVoc: { SORCERER: { pontos: 1.1, linhas: [{ id: 'dano da wand', valor: 40, pt: 1.1 }] } } })],
        { KNIGHT: { weapon: { veste: { iid: 'y1', nome: 'stonecutter axe', pontos: 27 } }, shield: { veste: { iid: 'y2', nome: 'necromancer shield', pontos: 250 } } }, SORCERER: { weapon: { veste: { iid: 'y3', nome: 'wand of everblazing', pontos: 1.1 } } } }));
    const r = P.valePassar([X, Y]);
    assert(!r.some(x => x.peca.iid === 'g1'), 'giant sword: 46 × 0,54 = 24,8 < 27 + 250 (perde o escudo)');
    assert(!r.some(x => x.peca.iid === 'w1'), 'a mesma varinha já vestida: fora');
    assert(P.trocaValeEquip(5, 0) && !P.trocaValeEquip(0, 0) && P.trocaValeEquip(41, 40) && !P.trocaValeEquip(40.9, 40));
});
t('limpeza: sobra, épico sem linha útil e NPC somado; tipoVeredito', () => {
    const l = P.limpeza(A);
    assert.strictEqual(l.grupos.sobra.length, 1); assert.strictEqual(l.grupos.epico.length, 1);
    assert.strictEqual(l.npc.sobra, 300); assert.strictEqual(l.npc.epico, 800);
    assert.strictEqual(P.tipoVeredito('vestida (é a melhor): KNIGHT armor'), 'vestida');
    assert.strictEqual(P.tipoVeredito('sobra: Épico sem linha útil: x'), 'épico sem linha');
    assert.strictEqual(P.tipoVeredito('encaixe nobre (vale no Mercado)'), 'encaixe nobre');
});
t('selo: idade, pesos exatos (formato 3) ou reconstruídos, figuras (formato 4); cmpVer', () => {
    const hoje = Date.parse('2026-11-02T22:00:00Z');
    const sA = P.selo(A, hoje); assert.strictEqual(sA.dias, 3); assert.strictEqual(sA.velho, false); assert.strictEqual(sA.pesosExatos, false); assert.strictEqual(sA.ok, false);
    assert(sA.avisos.some(a => /reconstruídos/.test(a)) && sA.avisos.some(a => /sem figuras/.test(a)) && !sA.avisos.some(a => /dias/.test(a)), sA.avisos.join(' | '));
    const A4 = P.normConta(Object.assign(rel('A4', 175, A.itens), { formato: 4, versao: '2.42.0', geradoEm: '2026-11-02T20:00:00Z', pesos: { KNIGHT: { armor: 2.5 } }, figuras: { 3288: 'UklGRg==' } }));
    const s4 = P.selo(A4, hoje); assert.strictEqual(s4.ok, true); assert.deepStrictEqual(s4.avisos, []); assert.strictEqual(s4.figuras, true); assert.strictEqual(A4.figuras[3288], 'UklGRg==');
    const velho = P.selo(P.normConta(Object.assign(rel('V', 10, []), { geradoEm: '2026-10-20T00:00:00Z', versao: '2.40.0' })), hoje);
    assert(velho.velho && velho.avisos[0].includes('13 dias') && velho.avisos[1].includes('este veio do 2.40.0'), velho.avisos.join(' | '));
    assert(P.cmpVer('2.42.0', '2.41.0') > 0 && P.cmpVer('2.9.1', '2.41.0') < 0 && P.cmpVer('2.41.0', '2.41') === 0);
});
t('imbuementsPara: peça do corpo com encaixe livre que aceita a categoria do elemento; já imbuída ou sem encaixe fica fora', () => {
    const elmo = peca({ iid: 'i1', nome: 'Zaoan helmet', slot: 'head', origem: 'corpo', dono: 'KNIGHT', ficha: { imbuementslot: 1, 'elemental protection fire': 3, 'mana leech': 3 } });
    const cheio = peca({ iid: 'i2', nome: 'magma coat', slot: 'armor', origem: 'corpo', dono: 'KNIGHT', ficha: { imbuementslot: 1, 'elemental protection fire': 3 }, imbuements: [{ nome: 'Dragon Hide', tier: 1, valor: 3 }] });
    const semFogo = peca({ iid: 'i3', nome: 'steel boots', slot: 'boots', origem: 'corpo', dono: 'KNIGHT', ficha: { imbuementslot: 1, 'skillboost shielding': 3 } });
    const dois = peca({ iid: 'i4', nome: 'legs', slot: 'legs', origem: 'corpo', dono: 'KNIGHT', ficha: { imbuementslot: 2, 'elemental protection fire': 3 }, imbuements: [{ nome: 'Vampirism', tier: 2, valor: 10 }] });
    const r = P.imbuementsPara([elmo, cheio, semFogo, dois], 'fogo');
    assert.deepStrictEqual(r.map(x => [x.peca.iid, x.nome, x.livres]), [['i1', 'Dragon Hide', 1], ['i4', 'Dragon Hide', 1]]);
    assert.deepStrictEqual(r[0].tiers, [3, 8, 15]); assert.deepStrictEqual(P.imbuementsPara([elmo], 'fisico'), []);
    /* dentro do aguentar: o Cavaleiro da A (dragon scale mail, sem encaixe na ficha) não tem onde imbuir; com a ficha do encaixe, aparece */
    const A5 = P.normConta(rel('A5', 175, A.itens.map(i => i.iid === 'a2' ? Object.assign({}, i, { ficha: { armor: 16, imbuementslot: 1, 'elemental protection fire': 3 } }) : i), A.personagens));
    const ag = P.aguentar([A5, B], 'A5', DRAKEN);
    assert.deepStrictEqual(P.aguentar([A, B], 'A', DRAKEN).vocs.KNIGHT.imbu, {});
    assert(ag.vocs.KNIGHT.imbu.fogo && ag.vocs.KNIGHT.imbu.fogo[0].peca.nome === 'dragon scale mail', JSON.stringify(ag.vocs.KNIGHT.imbu));
});
t('rotas: sugestões agrupadas por de → para com a chave estável e as já feitas', () => {
    const r = P.valePassar([A, B]);
    const pl = r.find(x => x.peca.iid === 'b2'); assert.strictEqual(pl.chave, 'B>A|KNIGHT|b2');
    const rt = P.rotas(r, { 'B>A|KNIGHT|b2': '2026-11-02T21:00:00Z' });
    const ba = rt.find(x => x.de === 'B' && x.para === 'A'); assert(ba && ba.feitas === 1 && ba.faltam === ba.itens.length - 1, JSON.stringify(rt.map(x => [x.de, x.para, x.faltam, x.feitas])));
    const it = ba.itens.find(x => x.chave === 'B>A|KNIGHT|b2'); assert(it.feita === true && it.quando === '2026-11-02T21:00:00Z');
    assert(rt.every(x => x.itens.every(y => y.chave.startsWith(x.de + '>' + x.para + '|'))));
    assert.deepStrictEqual(P.rotas([], {}), []);
});
t('diasDesde', () => { assert.strictEqual(P.diasDesde('2026-10-30T00:00:00Z', Date.parse('2026-11-02T12:00:00Z')), 3); assert.strictEqual(P.diasDesde(null), null); });

t('helper 2.48.0: Cavaleiro de fase 2 no destino não recebe peça de defesa base menor (nem arma de 2 mãos de defesa menor que o escudo)', () => {
    const relF = (nome, nivel, fase, itens, personagens) => Object.assign(rel(nome, nivel, itens, personagens), { fase, formato: 3, pesos: { KNIGHT: { regen_mana: 4.8, armor: 0.07, defense: 0.08, attack: 0.3 } } });
    const O = P.normConta(relF('O', 150, 2, [
        peca({ iid: 'o1', nome: 'steel helmet', slot: 'head', origem: 'depósito', ficha: { armor: 6 }, atributos: [{ id: 'regen_mana', valor: 2.5 }], porVoc: { KNIGHT: { pontos: 12.4, linhas: [{ id: 'regen_mana', valor: 2.5, pt: 12 }, { id: 'armor', valor: 6, pt: 0.4 }] } } }),
        peca({ iid: 'o2', nome: 'royal helmet', slot: 'head', origem: 'depósito', ficha: { armor: 9 }, atributos: [{ id: 'regen_mana', valor: 1 }], porVoc: { KNIGHT: { pontos: 5.4, linhas: [{ id: 'regen_mana', valor: 1, pt: 4.8 }, { id: 'armor', valor: 9, pt: 0.6 }] } } }),
        peca({ iid: 'o3', nome: 'jungle flail', slot: 'weapon', origem: 'depósito', duasMaos: true, ficha: { attack: 90, defense: 31 }, porVoc: { KNIGHT: { pontos: 40, linhas: [{ id: 'attack', valor: 90, pt: 27 }, { id: 'defense', valor: 31, pt: 2.5 }] } } })
    ]));
    const vest = { KNIGHT: { head: { veste: { iid: 'd1', nome: 'Zaoan helmet', pontos: 0.6 } }, shield: { veste: { iid: 'd2', nome: 'necromancer shield', pontos: 3 } }, weapon: { veste: { iid: 'd3', nome: 'crude umbral mace', pontos: 9 } } } };
    const corpo = [peca({ iid: 'd1', nome: 'Zaoan helmet', slot: 'head', origem: 'corpo', dono: 'KNIGHT', ficha: { armor: 8 }, porVoc: { KNIGHT: { pontos: 0.6, linhas: [] } } }),
                   peca({ iid: 'd2', nome: 'necromancer shield', slot: 'shield', origem: 'corpo', dono: 'KNIGHT', ficha: { defense: 37 }, porVoc: { KNIGHT: { pontos: 3, linhas: [] } } }),
                   peca({ iid: 'd3', nome: 'crude umbral mace', slot: 'weapon', origem: 'corpo', dono: 'KNIGHT', ficha: { attack: 30 }, porVoc: { KNIGHT: { pontos: 9, linhas: [] } } })];
    const D2 = P.normConta(relF('D2', 121, 2, corpo, vest)), D1 = P.normConta(relF('D1', 90, 1, corpo, vest));
    const ids = (r, para) => r.filter(x => x.para === para).map(x => x.peca.iid).sort();
    assert.deepStrictEqual(ids(P.valePassar([O, D2]), 'D2'), ['o2'], 'fase 2: só o royal helmet (armadura 9 ≥ 8); steel helmet (6) e a 2 mãos (defesa 31 < 37) ficam fora');
    assert(ids(P.valePassar([O, D1]), 'D1').includes('o1'), 'fase 1: o steel helmet de regen. de mana entra como antes');
    assert(ids(P.valePassar([O, D1]), 'D1').includes('o3'), 'fase 1: a 2 mãos entra (prova que é a trava que segura na fase 2)');
});
/* 17/12 — elemento do mapa na ordem do helper (2.53.0/2.67.8): comunidade > ataques do jogo > imunidade */
t('elementosDoMapa: os ataques do jogo vencem a imunidade (Lizard City: imune a terra, bate de fogo); físico/dreno fora; ruído < 5 % fora', () => {
    const LIZ = { id: 999, title: 'Lizard teste', m: [
        ['Lizard Noble', 9000, 2, [['EARTH', 100]], [['PHYSICAL', 0, 400], ['FIRE', 100, 700], ['LIFEDRAIN', 0, 300]]],
        ['Lizard Chosen', 4000, 1, [['EARTH', 100]], [['PHYSICAL', 0, 300], ['ICE', 0, 20]]]] };
    const m = P.elementosDoMapa(LIZ);
    assert.strictEqual(m.fonte, 'ataques'); assert.strictEqual(m.estimativa, false);
    assert.deepStrictEqual(m.elementos.map(e => e.elem), ['fogo'], JSON.stringify(m.elementos)); // gelo = 0,4 % do dano mágico: fora
    assert.strictEqual(m.elementos[0].golpeMax, 700); assert.deepStrictEqual(m.elementos[0].monstros, ['Lizard Noble']);
    /* só ataque físico: nenhum elemento (não é mais "imune = bate") */
    const FIS = { id: 998, m: [['Orc', 300, 1, [['FIRE', 100]], [['PHYSICAL', 0, 90]]]] };
    const f = P.elementosDoMapa(FIS); assert.strictEqual(f.fonte, 'ataques'); assert.strictEqual(f.soFisico, true); assert.deepStrictEqual(f.elementos, []);
    /* catálogo antigo sem ataques: a imunidade de antes */
    assert.strictEqual(P.elementosDoMapa(DRAKEN).fonte, 'imunidade');
    /* formato do catálogo do jogo (objeto, COMBAT_*) — o boss */
    const bo = P.elementosDoMapa({ id: 'boss', boss: 'X', monsters: [{ name: 'X', health: 1, weight: 1, damage: [{ type: 'COMBAT_DEATHDAMAGE', min: 100, max: 500 }, { type: 'COMBAT_EARTHDAMAGE', min: 50, max: 150 }] }] });
    assert.deepStrictEqual(bo.elementos.map(e => e.elem), ['morte', 'terra']);
});
t('elementosDoMapa: o que a comunidade mediu vence os ataques (mapa por id, boss por "boss:<nome>")', () => {
    const com = { 62: { fogo: 0.8, terra: 0.2 }, 'boss:Hive Queen': { fogo: 1 } };
    const m = P.elementosDoMapa({ id: 62, m: [['A', 1, 1, [], [['ICE', 10, 20]]]] }, com);
    assert.strictEqual(m.fonte, 'comunidade'); assert.deepStrictEqual(m.elementos.map(e => [e.elem, e.peso]), [['fogo', 0.8], ['terra', 0.2]]);
    const b = P.elementosDoMapa({ id: 'boss', boss: 'Hive Queen', monsters: [{ name: 'Hive Queen', damage: [{ type: 'COMBAT_EARTHDAMAGE', min: 1, max: 2 }] }] }, com);
    assert.deepStrictEqual(b.elementos.map(e => e.elem), ['fogo']);
    const r = P.aguentar([A, B], 'A', { id: 62, title: 'Lizard', m: [] }, { comunidade: com });
    assert.deepStrictEqual(r.elems, ['fisico', 'fogo', 'terra']);
});
t('aguentar: Cavaleiro fraco no físico abaixo de 16 % (os outros, 12 %); item de carga nunca entra; anúncio do Mercado entra', () => {
    const Kfis = (v) => P.normConta(rel('K', 200, [
        peca({ iid: 'k1', nome: 'plate', slot: 'armor', origem: 'corpo', dono: 'KNIGHT', ficha: { armor: 10, absorbpercentphysical: v }, porVoc: { KNIGHT: { pontos: 10, linhas: [] } } }),
        peca({ iid: 'k2', nome: 'plate', slot: 'legs', origem: 'corpo', dono: 'SORCERER', ficha: { absorbpercentphysical: v }, porVoc: { SORCERER: { pontos: 1, linhas: [] } } })]));
    const r = P.aguentar([Kfis(14)], 'K', { id: 1, m: [] });
    assert(r.vocs.KNIGHT.fracos.includes('fisico')); assert(!r.vocs.SORCERER.fracos.includes('fisico'));
    /* item de carga: a charged armor da B (40 de armadura, físico 0) — dá física 20 % por ficha mas tem cargas */
    const C = P.normConta(rel('C', 200, [
        peca({ iid: 'c1', nome: 'leather', slot: 'armor', origem: 'corpo', dono: 'KNIGHT', ficha: { armor: 5 }, porVoc: { KNIGHT: { pontos: 5, linhas: [] } } }),
        peca({ iid: 'c2', nome: 'charged plate', slot: 'armor', origem: 'depósito', ficha: { armor: 5, absorbpercentphysical: 20, charges: 100 }, porVoc: { KNIGHT: { pontos: 5, linhas: [] } } })]));
    assert.strictEqual(P.aguentar([C], 'C', { id: 1, m: [] }).vocs.KNIGHT.sugestoes.length, 0);
    const jC = rel('M', 200, [peca({ iid: 'm0', nome: 'leather', slot: 'armor', origem: 'corpo', dono: 'KNIGHT', ficha: { armor: 5 }, porVoc: { KNIGHT: { pontos: 5, linhas: [] } } })]);
    jC.mercado = [{ ordem: 7, nome: 'guardian plate', peca: peca({ iid: 'm1', nome: 'guardian plate', slot: 'armor', origem: 'mercado', ficha: { armor: 12, absorbpercentphysical: 8 }, porVoc: { KNIGHT: { pontos: 9, linhas: [] } } }) }];
    const s = P.aguentar([P.normConta(jC)], 'M', { id: 1, m: [] }).vocs.KNIGHT.sugestoes;
    assert(s.length === 1 && s[0].peca.origem === 'mercado' && s[0].ganho === 8, JSON.stringify(s));
});
t('aguentar 18/12: a troca pesa todos os elementos do mapa (terra no lugar da magma sai) e a peça de outra conta tem a nota na régua de quem veste', () => {
    const jX = rel('X', 219, [
        peca({ iid: 'x1', nome: 'magma coat', slot: 'armor', origem: 'corpo', dono: 'SORCERER', ficha: { armor: 11, absorbpercentfire: 8, absorbpercentice: -8 }, porVoc: { SORCERER: { pontos: 2, linhas: [] } } })]);
    jX.formato = 3; jX.pesos = { SORCERER: { regen_mana: 5, armor: 0 } };
    const Y = P.normConta(rel('Y', 300, [
        peca({ iid: 'y1', nome: 'terra mantle', slot: 'armor', origem: 'depósito', ficha: { armor: 11, absorbpercentpoison: 8, absorbpercentfire: -8 }, porVoc: { SORCERER: { pontos: 1, linhas: [] } } }),
        peca({ iid: 'y2', nome: 'terra legs', slot: 'legs', origem: 'depósito', ficha: { armor: 8, absorbpercentpoison: 6 }, atributos: [{ id: 'regen_mana', valor: 2 }], porVoc: { SORCERER: { pontos: 50, linhas: [{ id: 'regen_mana', valor: 2, pt: 50 }] } } })]));
    const r = P.aguentar([P.normConta(jX), Y], 'X', { id: 99, m: [] }, { comunidade: { 99: { fogo: 0.8, terra: 0.2 } } });
    const s = r.vocs.SORCERER.sugestoes;
    assert(!s.some(q => q.peca.nome === 'terra mantle'), 'terra mantle tira 16 % de fogo: ' + JSON.stringify(s.map(q => q.peca.nome)));
    const legs = s.find(q => q.peca.nome === 'terra legs');
    assert(legs && legs.conta === 'Y' && legs.ptNova === 10 && !legs.ptAprox, 'régua de X (2 × 5), nunca os 50 pt de Y: ' + JSON.stringify(legs && [legs.ptNova, legs.ptAprox]));
    assert.deepStrictEqual(legs.perdas, []);
});
t('valePassar 18/12: peça que o Equip da origem marcou "vai vestir" não sai da origem', () => {
    const O = P.normConta(rel('O', 200, [peca({ iid: 'o1', nome: 'mana ring', slot: 'ring', origem: 'depósito', atributos: [{ id: 'regen_mana', valor: 1 }], veredito: 'vai vestir: KNIGHT ring', porVoc: { KNIGHT: { pontos: 4, linhas: [{ id: 'regen_mana', valor: 1, pt: 4 }] } } })]));
    assert(P.valePassar([A, O]).every(s => s.de !== 'O'));
    O.itens[0].veredito = 'reserva';
    assert(P.valePassar([A, O]).some(s => s.de === 'O'));
});
t('dados.js: catálogo do jogo de 17/12 com as ilhas novas, os ataques e os 147 bosses', () => {
    global.window = global.window || {}; require(path.join(__dirname, '..', 'docs', 'painel', 'dados.js'));
    const D = global.window.PAINEL_DADOS;
    assert(D.hunts.length >= 135 && D.bosses.length >= 147, D.hunts.length + ' / ' + D.bosses.length);
    for (const t of ['Green Belt', 'Seacrest Grounds', 'Dream Talisman']) assert(D.hunts.some(h => h.t === t), t);
    assert(D.hunts.filter(h => h.rec >= 60).every(h => h.m.some(m => Array.isArray(m[4]))), 'todo mapa ≥ 60 traz os ataques');
    assert(D.elemComunidade && D.elemComunidade[62], 'tabela da comunidade do helper');
    /* Lizard City (62) pela comunidade = fogo; Shadow Nexus (222) = fogo principal */
    const liz = D.hunts.find(h => h.id === 62); assert.strictEqual(P.elementosDoMapa(liz, D.elemComunidade).elementos[0].elem, 'fogo');
});
console.log(`${ok} testes ok${falhas ? ' (com falhas)' : ''}`);
if (falhas) process.exit(1);
