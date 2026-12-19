// Roda: node testes/melhorias.test.js
// Aba Melhorias (2.18.0): extrai EQUIP-PURO + MELHORIAS do userscript e testa a comparação com o mercado.
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8');
const trecho = (a, b) => { const i = src.indexOf(a), f = src.indexOf(b); assert(i > 0 && f > i, 'marcador ausente: ' + a); return src.slice(i, f); };
const M = new Function(trecho('/* @@EQUIP-PURO-INICIO */', '/* @@EQUIP-PURO-FIM */') + trecho('/* @@MELHORIAS-INICIO', '/* @@MELHORIAS-FIM */') +
    '\nreturn { mlCandidatosMeusAnuncios, mlCandidatosMercado, mlAvaliar, mlPerdas, distribuirEquip, ML_GANHO_MIN, mlForjar, mlForjaMaisBarata, mlChecklist };')();
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };
const F = (r, ...at) => ({ raridade: r, atributos: at.map(([id, valor]) => ({ id, valor })) });
const BASE = {
    'leather boots': { attrs: { slot: 'feet', armor: 1 } },
    'steel boots': { attrs: { slot: 'feet', armor: 3 } }, // 2.19.6: nível acima da leather (armadura base maior)
    'hat of the mad': { attrs: { slot: 'head', armor: 1, magiclevelpoints: 1, vocation: 'sorcerer, druid' } },
    'vampire shield': { attrs: { weaponType: 'shield', defense: 34 } },
    'dwarven shield': { attrs: { weaponType: 'shield', defense: 26 } },
    'crystal ring': { attrs: { slot: 'ring' } },
    'steel helmet': { attrs: { slot: 'head', armor: 6 } },
    'wand of vortex': { attrs: { weaponType: 'wand', wandType: 'energy', level: 6, fromDamage: 8, toDamage: 18, mana: 1, vocation: 'sorcerer' } },
    'two handed sword': { attrs: { weaponType: 'sword', slotType: 'two-handed', attack: 30 } },
    'stone skin amulet': { attrs: { slot: 'necklace', charges: 5, armor: 3 } },
    /* fichas reais (/item/info, testes/fixtures/itens.json) */
    'wand of inferno': { attrs: { weaponType: 'wand', level: 33, mana: 8, fromDamage: 56, toDamage: 74, wandType: 'fire', vocation: 'Sorcerer;true, Master Sorcerer', slot: 'hand' } },
    'snakebite rod': { attrs: { primarytype: 'rods', weaponType: 'wand', level: 6, mana: 2, fromDamage: 8, toDamage: 18, wandType: 'earth', vocation: 'Druid;true, Elder Druid', slot: 'hand' } },
    'terra rod': { attrs: { primarytype: 'rods', weaponType: 'wand', level: 26, mana: 8, fromDamage: 37, toDamage: 53, wandType: 'earth', vocation: 'Druid;true, Elder Druid', slot: 'hand' } },
    'underworld rod': { attrs: { primarytype: 'rods', weaponType: 'wand', level: 42, mana: 13, fromDamage: 56, toDamage: 74, wandType: 'death', vocation: 'Druid;true, Elder Druid', slot: 'hand' } }
};
const corpo = (iid, nome, slot, dono, forja) => ({ iid, nome, slot, attrs: BASE[nome].attrs, forja: forja || F(0), origem: 'corpo', dono });
const copia = (orderId, nome, preco, forja, extra) => Object.assign({ orderId, unitPrice: preco, sellerName: 'Outro', instance: { iid: 'i' + orderId, name: nome, forja: forja || F(0) } }, extra || {});
function cenario(pecas) { return M.distribuirEquip(pecas).porVoc; }
const vestidos = () => ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID'].flatMap(v => [
    corpo(v + 'b', 'leather boots', 'boots', v, F(1, ['regen_mana', 2.0])),
    corpo(v + 'r', 'crystal ring', 'ring', v, F(1, ['regen_mana', 1.5]))]);

t('candidatos: cópias viram peças com slot, preço e ordem; ignora a sua, a sem ficha e a temporária', () => {
    const c = M.mlCandidatosMercado({ botas: [copia(1, 'leather boots', 900, F(1, ['regen_mana', 3])), copia(2, 'leather boots', 500)],
                                       amuletos: [copia(3, 'stone skin amulet', 50)], aneis: [copia(4, 'item que nao existe', 10)] }, BASE, new Set([2]));
    assert.deepStrictEqual(c.map(x => [x.orderId, x.slot, x.preco]), [[1, 'boots', 900]]);
    assert.strictEqual(c[0].forja.atributos[0].id, 'regen_mana');
});
t('2.67.7 seus anúncios: ordem aberta de VENDA de equipamento vira peça (preço 0, meu, forja da ordem); compra, fechada, pilha sem ficha ficam de fora', () => {
    const ord = (id, nome, extra) => Object.assign({ id, itemName: nome, status: 'OPEN', side: 'SELL', asset: 'ITEM', quantityRemaining: 1, unitPrice: 4200 }, extra || {});
    const c = M.mlCandidatosMeusAnuncios([ord('a', 'steel boots', { forja: F(1, ['regen_mana', 3.4]) }), ord('b', 'steel boots', { side: 'BUY' }), ord('c', 'steel boots', { status: 'CLOSED' }),
        ord('d', 'item que nao existe'), ord('e', 'steel boots', { quantityRemaining: 0 }), ord('f', 'steel boots', { asset: 'COINS' })], BASE);
    assert.deepStrictEqual(c.map(x => [x.orderId, x.slot, x.preco, x.precoAnuncio, x.meu, x.origem]), [['a', 'boots', 0, 4200, true, 'meu-anuncio']]);
    assert.strictEqual(c[0].forja.atributos[0].id, 'regen_mana');
    const r = M.mlAvaliar(cenario(vestidos()), c, null, { ouro: null });
    const o = r.porVoc.KNIGHT.boots.ofertas[0];
    assert(o && o.meu === true && o.precoAnuncio === 4200 && o.preco === 0 && o.ganho > 0 && o.recomendada, JSON.stringify(o && [o.meu, o.precoAnuncio, o.ganho, o.recomendada]));
    assert.strictEqual(M.mlCandidatosMercado({ botas: [copia(9, 'steel boots', 900)] }, BASE)[0].meu, undefined, 'cópia de outro vendedor não é "meu"');
});
t('regen. de mana maior à venda (bota de nível acima) vira melhoria; regen. menor só entra como TROCA se a régua ainda ganha ≥ 1 pt (2.34.2)', () => {
    const porVoc = cenario(vestidos());
    const c = M.mlCandidatosMercado({ botas: [copia(10, 'steel boots', 2000, F(1, ['regen_mana', 3.4])), copia(11, 'steel boots', 100, F(1, ['regen_mana', 1.9]))] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, { ouro: 5000 });
    for (const v of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) {
        const of = r.porVoc[v].boots.ofertas;
        assert.strictEqual(of[0].orderId, 10, v + ': ' + JSON.stringify(of.map(o => [o.orderId, o.ganho])));
        assert(of[0].seguro && of[0].cabe === true && of[0].ganho > 0 && of[0].pagaH > 0 && !of[0].trocas.length);
        for (const o of of.slice(1)) assert(o.orderId === 11 && o.seguro && o.ganho >= 1 && o.trocas.length === 1 && o.trocas[0].id === 'regen_mana' && o.trocas[0].de === 2 && o.trocas[0].para === 1.9, v + ': ' + JSON.stringify(o));
    }
    assert(r.top.length >= 1 && r.top.filter(o => o.orderId === 10).length === 1, 'a mesma cópia aparece uma vez só nas melhores compras');
});
t('SEGURANÇA (2.34.2): regen. de mana que sai só passa como TROCA quando a régua ainda ganha ≥ 1 pt; no Knight (regen. 1,5 ≈ 13,5 pt) o anel de loot/HP continua fora', () => {
    const porVoc = cenario(vestidos());
    /* anel com chance de loot alta + max HP: no Knight a regen. 1,5 vale mais que tudo isso → fora; nos outros a régua decide */
    const c = M.mlCandidatosMercado({ aneis: [copia(20, 'crystal ring', 300, F(3, ['chance_de_loot', 3], ['max_hp', 100], ['capacidade', 530]))] }, BASE);
    const seguro = M.mlAvaliar(porVoc, c, null, {});
    assert.strictEqual(seguro.porVoc.KNIGHT.ring.ofertas.length, 0, 'Knight viu oferta que perde regen. sem compensar');
    for (const v of Object.keys(seguro.porVoc)) for (const o of seguro.porVoc[v].ring.ofertas) {
        assert(o.seguro && o.ganho >= 1 && o.trocas.some(p => p.id === 'regen_mana' && p.de === 1.5) && !o.perdas.length, v + ': ' + JSON.stringify(o));
    }
    const tudo = M.mlAvaliar(porVoc, c, null, { verPerdas: true });
    const inseg = Object.values(tudo.porVoc).flatMap(x => x.ring.ofertas).filter(o => !o.seguro);
    for (const o of inseg) assert(o.perdas.some(p => p.id === 'regen_mana' && p.de === 1.5) && o.ganho < 1, JSON.stringify(o));
    assert(tudo.top.every(o => o.seguro), 'oferta insegura nunca entra nas melhores compras');
    /* o caso do dono: calça do Knight com regen. 1,5 × Zaoan com resist. física 2 % e +2 de refino (armadura): ganha → troca */
    BASE['zaoan legs'] = { attrs: { slot: 'legs', armor: 8, vocation: 'knight, paladin' } };
    BASE['knight legs'] = { attrs: { slot: 'legs', armor: 8, vocation: 'knight' } };
    const porVoc2 = cenario(vestidos().concat([corpo('kl', 'knight legs', 'legs', 'KNIGHT', F(1, ['regen_mana', 1.5]))]));
    const c2 = M.mlCandidatosMercado({ pernas: [copia(40, 'zaoan legs', 5000, Object.assign(F(1, ['resist_fisica', 2]), { refino: 2, potenciaBase: 400 }))] }, BASE);
    const r2 = M.mlAvaliar(porVoc2, c2, { nivel: 160 }, {});
    const of = r2.porVoc.KNIGHT.legs.ofertas;
    assert(of.length === 1 && of[0].seguro && of[0].recomendada && of[0].trocas.length === 1 && of[0].trocas[0].id === 'regen_mana', 'Zaoan +2 resist. física: ' + JSON.stringify(of.map(o => [o.nome, o.ganho, o.perdas, o.trocas, o.potenciaBaixa])));
    assert.strictEqual(r2.porVoc.KNIGHT.legs.escondidas.mesmoNivel, 0, 'mesma armadura (8 = 8) não esconde mais quando a régua ganha');
    /* sem o refino: até a 2.37 a Zaoan de resist. 2 % perdia para a regen. 1,5 (55 × 57 pt). 2.38.0 (dono, 31/10: no Knight 110+
     * a resistência vem antes da regen. de mana) — agora ela ganha e aparece como troca */
    const c3 = M.mlCandidatosMercado({ pernas: [copia(41, 'zaoan legs', 5000, Object.assign(F(1, ['resist_fisica', 2]), { potenciaBase: 400 }))] }, BASE);
    const r3 = M.mlAvaliar(porVoc2, c3, { nivel: 160 }, {});
    const of3 = r3.porVoc.KNIGHT.legs.ofertas;
    assert(of3.length === 1 && of3[0].seguro && of3[0].trocas[0].id === 'regen_mana', JSON.stringify(of3.map(o => [o.nome, o.ganho])));
    /* no nível 90 (fase 1) a regra antiga continua: a regen. de mana do Knight vale 2,5× e a Zaoan sem refino não aparece */
    const r4 = M.mlAvaliar(porVoc2, c3, { nivel: 90 }, {});
    assert.strictEqual(r4.porVoc.KNIGHT.legs.ofertas.length, 0, JSON.stringify(r4.porVoc.KNIGHT.legs.ofertas.map(o => [o.nome, o.ganho])));
});
t('2.23.2 magos: regen. de mana que sai para entrar nível mágico NÃO é perda (spellbook +2 ML no lugar do escudo com regen.); sem ML a mais, continua perda', () => {
    BASE['spellbook of mind control'] = { attrs: { weaponType: 'spellbook', defense: 18, magiclevelpoints: 2, vocation: 'sorcerer, druid' } };
    BASE['spellbook of enlightenment'] = { attrs: { weaponType: 'spellbook', defense: 18, magiclevelpoints: 1, vocation: 'sorcerer, druid' } };
    const pecas = vestidos().concat(['SORCERER', 'DRUID', 'KNIGHT'].map(v => corpo(v + 's', 'dwarven shield', 'shield', v, F(1, ['regen_mana', 2.3]))));
    const porVoc = cenario(pecas);
    /* 60 mil: na régua sem medida (+2 ML ≈ 11 pt, menos a regen. 2,3) 200 mil levaria > 48 h para se pagar e não seria recomendada */
    const c = M.mlCandidatosMercado({ escudos: [copia(30, 'spellbook of mind control', 60000), copia(31, 'vampire shield', 100000)] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, {});
    for (const v of ['SORCERER', 'DRUID']) {
        const of = r.porVoc[v].shield.ofertas;
        assert.strictEqual(of.length, 1, v + ': o spellbook +2 ML deveria aparecer: ' + JSON.stringify(of.map(o => o.nome)));
        assert(of[0].nome === 'spellbook of mind control' && of[0].seguro && of[0].recomendada, v + ': ' + JSON.stringify(of[0].perdas));
    }
    assert.strictEqual(r.porVoc.KNIGHT.shield.ofertas.length, 0, 'Knight: o vampire shield sem regen. continua escondido (perde regen. de mana)');
    /* o mesmo spellbook com +1 ML contra um de +1 ML vestido com regen.: sem ML a mais, a regen. que sai é perda */
    const p2 = vestidos().concat(['SORCERER'].map(v => corpo(v + 's', 'spellbook of enlightenment', 'shield', v, F(1, ['regen_mana', 2.3]))));
    const r2 = M.mlAvaliar(cenario(p2), M.mlCandidatosMercado({ escudos: [copia(32, 'spellbook of enlightenment', 50000)] }, BASE), null, {});
    assert.strictEqual(r2.porVoc.SORCERER.shield.ofertas.length, 0, 'mesmo ML, menos regen.: escondida');
});
t('2.23.2 a mesma peça anunciada N vezes aparece UMA vez (a mais barata) com o total à venda; raridade e linha que não conta não separam, linha que vale separa', () => {
    const pecas = vestidos().concat(['SORCERER', 'DRUID'].map(v => corpo(v + 's', 'dwarven shield', 'shield', v, F(1, ['regen_mana', 2.3]))));
    const porVoc = cenario(pecas);
    const c = M.mlCandidatosMercado({ escudos: [copia(40, 'spellbook of mind control', 150000), copia(41, 'spellbook of mind control', 100000), copia(42, 'spellbook of mind control', 125000),
                                                 copia(43, 'spellbook of mind control', 130000, F(1, ['max_mana', 52])), copia(44, 'spellbook of mind control', 135000, F(2, ['regen_mana', 2.0]))] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, {});
    const of = r.porVoc.SORCERER.shield.ofertas;
    assert.strictEqual(of.length, 2, '3 iguais + a de max mana (não conta) viram 1; a de regen. 2,0 (vale) fica separada: ' + JSON.stringify(of.map(o => [o.nome, o.preco, o.copias])));
    const comum = of.find(o => o.copias === 4);
    assert(comum && comum.preco === 100000 && comum.orderId === 41, 'a mais barata manda: ' + JSON.stringify(comum && [comum.preco, comum.orderId]));
    assert.strictEqual(of.find(o => o.copias === 1).preco, 135000);
    /* 2.23.3 — no top: a cópia única (regen. 2,0) vai para quem mais ganha; a peça com 4 à venda aparece para o Feiticeiro E para o Druida */
    const topMC = r.top.filter(o => o.nome === 'spellbook of mind control');
    assert.strictEqual(topMC.filter(o => o.copias === 4).length, 2, 'com cópias à venda, cada mago leva a sua: ' + r.top.map(o => o.voc + ' ' + o.preco + ' ×' + o.copias).join(', '));
    assert.strictEqual(topMC.filter(o => o.copias === 1).length, 1, 'cópia única só para um');
    /* 2.23.3 — a mais barata representa, mesmo que outra do grupo tenha uma linha que não conta (max mana) com ganho um tiquinho maior */
    const c2 = M.mlCandidatosMercado({ escudos: [copia(50, 'spellbook of mind control', 130000, F(1, ['max_mana', 52])), copia(51, 'spellbook of mind control', 100000)] }, BASE);
    const o2 = M.mlAvaliar(porVoc, c2, null, {}).porVoc.SORCERER.shield.ofertas;
    assert(o2.length === 1 && o2[0].orderId === 51 && o2[0].copias === 2, 'a de 100 mil representa: ' + JSON.stringify(o2.map(o => [o.orderId, o.preco, o.copias])));
});
t('compara com a MELHOR peça que já é sua (depósito), não só com a vestida', () => {
    const pecas = vestidos().concat([{ iid: 'dep1', nome: 'leather boots', slot: 'boots', attrs: BASE['leather boots'].attrs, forja: F(1, ['regen_mana', 3.4]), origem: 'depósito', dono: null }]);
    const porVoc = cenario(pecas);
    const c = M.mlCandidatosMercado({ botas: [copia(30, 'steel boots', 800, F(1, ['regen_mana', 3.0]))] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, {});
    const quem = Object.keys(r.porVoc).find(v => r.porVoc[v].boots.temMelhorGuardada);
    assert(quem, 'alguém tem bota melhor guardada');
    assert.strictEqual(r.porVoc[quem].boots.ofertas.length, 0, 'a 3,0 do mercado perde para a 3,4 do depósito');
});
t('Knight: arma de 2 mãos compete com arma + escudo', () => {
    const pecas = vestidos().concat([corpo('Kw', 'two handed sword', 'weapon', 'KNIGHT', F(0)), { iid: 'Ks', nome: 'steel helmet', slot: 'shield', attrs: { weaponType: 'shield', defense: 20 }, forja: F(0), origem: 'corpo', dono: 'KNIGHT' }]);
    const porVoc = cenario(pecas);
    const c = M.mlCandidatosMercado({ armas: [copia(40, 'two handed sword', 1000, F(1, ['corpo_a_corpo', 1]))] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, {});
    const of = r.porVoc.KNIGHT.weapon.ofertas;
    /* +1 corpo a corpo não paga os 20 de defesa do escudo que sairia */
    assert.strictEqual(of.length, 0, JSON.stringify(of.map(o => o.ganho)));
});
t('ouro: "cabe" diz se dá para pagar; sem ouro lido fica null', () => {
    const porVoc = cenario(vestidos());
    const c = M.mlCandidatosMercado({ botas: [copia(50, 'steel boots', 9000, F(1, ['regen_mana', 4]))] }, BASE);
    assert.strictEqual(M.mlAvaliar(porVoc, c, null, { ouro: 1000 }).porVoc.DRUID.boots.ofertas[0].cabe, false);
    assert.strictEqual(M.mlAvaliar(porVoc, c, null, {}).porVoc.DRUID.boots.ofertas[0].cabe, null);
});
t('2.24.3 preço alto NÃO tira a recomendação (dono, 19/10: "pode retirar a parte das 48 h; quero só o item que ele recomenda comprar por classe")', () => {
    const porVoc = cenario(vestidos());
    const c = M.mlCandidatosMercado({ botas: [copia(60, 'steel boots', 5000000, F(1, ['regen_mana', 2.3]))] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, {});
    const o = r.porVoc.DRUID.boots.ofertas[0];
    assert(o && o.recomendada && o.caro === undefined, JSON.stringify(o && [o.ganho, o.pagaH, o.caro, o.recomendada]));
    assert(r.top.some(x => x.orderId === 60), 'a bota cara entra nas recomendadas');
});
t('2.24.3 porClasse: por personagem, a melhor compra recomendada de cada espaço (maior ganho), na ordem Cav → Fei → Dru → Pal; sem nada, lista vazia', () => {
    const porVoc = cenario(vestidos());
    const c = M.mlCandidatosMercado({ botas: [copia(61, 'steel boots', 2000, F(1, ['regen_mana', 3.4])), copia(62, 'steel boots', 9000, F(1, ['regen_mana', 3.9]))],
                                       aneis: [copia(63, 'crystal ring', 300, F(1, ['regen_mana', 2.5]))] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, { ouro: 100000 });
    assert.deepStrictEqual(Object.keys(r.porClasse), ['KNIGHT', 'SORCERER', 'DRUID', 'PALADIN']);
    for (const v of Object.keys(r.porClasse)) {
        const l = r.porClasse[v];
        assert.deepStrictEqual(l.map(x => [x.slot, x.orderId]), [['boots', 62], ['ring', 63]], v + ': uma por espaço, a de maior ganho, maior ganho primeiro: ' + JSON.stringify(l.map(x => [x.slot, x.orderId, x.ganho])));
        assert(l.every(x => x.recomendada && x.voc === v));
    }
    const vazio = M.mlAvaliar(porVoc, [], null, {});
    assert.deepStrictEqual(Object.values(vazio.porClasse).map(l => l.length), [0, 0, 0, 0]);
});
t('2.19.6 set: no Knight, elmo de armadura maior (6 → 9) é recomendado — subir o nível do set é o que o dono pediu', () => {
    const pecas = vestidos().concat([{ iid: 'Kh', nome: 'steel helmet', slot: 'head', attrs: BASE['steel helmet'].attrs, forja: F(0), origem: 'corpo', dono: 'KNIGHT' }]);
    const porVoc = cenario(pecas);
    const c = M.mlCandidatosMercado({ elmos: [copia(70, 'soldier helmet', 300, F(1, ['resist_fisica', 1.7]))] }, Object.assign({}, BASE, { 'soldier helmet': { attrs: { slot: 'head', armor: 9 } } }));
    const r = M.mlAvaliar(porVoc, c, null, {});
    const o = r.porVoc.KNIGHT.head.ofertas[0];
    assert(o && o.recomendada && !o.soDefesa, JSON.stringify(o));
    assert.deepStrictEqual([o.nivelSet.de, o.nivelSet.valor], [6, 9]);
    assert(r.top.some(x => x.orderId === 70));
    assert(o.fontes[0].id === 'armor', 'de onde vem o ganho: ' + JSON.stringify(o.fontes));
});
t('refino conta nas duas pontas: elmo +5 vestido no Knight não perde para o mesmo elmo +0 com um encaixe fraco', () => {
    const vest = { iid: 'Kh', nome: 'steel helmet', slot: 'head', attrs: BASE['steel helmet'].attrs, forja: { raridade: 1, refino: 5, atributos: [{ id: 'regen_mana', valor: 1.1 }] }, origem: 'corpo', dono: 'KNIGHT' };
    const porVoc = cenario(vestidos().concat([vest]));
    const c = M.mlCandidatosMercado({ elmos: [copia(80, 'steel helmet', 200, F(1, ['regen_mana', 1.3]))] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, {});
    assert.strictEqual(r.porVoc.KNIGHT.head.ofertas.length, 0, '+0,2 de regen. não paga os 5 de armadura do refino: ' + JSON.stringify(r.porVoc.KNIGHT.head.ofertas.map(o => o.ganho)));
});
t('peça atual imbuída: a oferta aparece com aviso, mas não é recomendada (o imbuement ficaria na velha)', () => {
    const pecas = vestidos().map(p => p.iid === 'DRUIDb' ? Object.assign({}, p, { imbuements: [{ type: 'mana leech' }] }) : p);
    const porVoc = cenario(pecas);
    const c = M.mlCandidatosMercado({ botas: [copia(90, 'steel boots', 500, F(1, ['regen_mana', 3.4]))] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, {});
    const o = r.porVoc.DRUID.boots.ofertas[0];
    assert(o && o.refImbuida && !o.recomendada, JSON.stringify(o));
    assert(r.porVoc.SORCERER.boots.ofertas[0].recomendada, 'o Feiticeiro (sem imbuement) continua recomendado');
});
t('2.19.0 comprar × forjar: bota Incomum com o encaixe ocupado precisa de Raridade (35 %) antes da linha; nunca sorteia a que já tem', () => {
    const porVoc = cenario(vestidos());
    const c = M.mlCandidatosMercado({ botas: [copia(100, 'steel boots', 2000, F(1, ['regen_mana', 3.4]))] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, {});
    const fj = r.porVoc.KNIGHT.boots.forja;
    assert(fj && fj.tipo === 'linha', JSON.stringify(fj));
    assert.strictEqual(fj.precisaRaridade.chance, 0.35);
    assert(!fj.linhas.some(x => x.id === 'regen_mana'), 'regen. de mana já está na peça: não cai de novo');
    assert(fj.linhas.some(x => x.id === 'regen_vida'), 'Knight: regen. de vida é linha boa: ' + JSON.stringify(fj.linhas));
    /* 2.22.0 — custo pelo SIMULADOR com as regras do jogo (600 rodadas): perto da conta analítica Raridade 30k/0,35 +
     * Atributo 20k + (t − 1) × (Atributo + Limpeza Maior), t = 1/chance — a diferença é o sorteio (±25 %) */
    const t1 = 1 / fj.chance, analitico = 30000 / 0.35 + 20000 + (t1 - 1) * 60000;
    assert(Math.abs(fj.ouro - analitico) < 0.25 * analitico, fj.ouro + ' vs ' + Math.round(analitico));
    assert(fj.sim && fj.sim.n === 600 && fj.sim.gemas90 >= fj.tentativas, 'simulação: ' + JSON.stringify(fj.sim && [fj.sim.gemas, fj.sim.gemas90]));
    assert(Math.abs(fj.custo - (fj.ouro + fj.fragmentos * 2000)) <= 2000, 'fragmento sem leitura do Mercado = estimativa de 2 mil');
    assert(fj.ate90 >= Math.ceil(t1), '90 % precisa de mais tentativas que a média');
    assert(r.porVoc.KNIGHT.ring.forja === null, 'sem oferta no espaço, não calcula forja');
});
t('2.19.0 comprar × forjar: encaixe vazio vai direto ao Atributo; Lendário cheio = "cheia"; preço do fragmento lido entra na conta', () => {
    const vest = (forja) => vestidos().map(p => p.iid === 'SORCERERb' ? Object.assign({}, p, { forja }) : p);
    const c = M.mlCandidatosMercado({ botas: [copia(110, 'steel boots', 900000, F(1, ['regen_mana', 4.4]))] }, BASE);
    const r = M.mlAvaliar(cenario(vest(F(2, ['regen_mana', 2.0]))), c, null, { precoFrag: 500 });
    const fj = r.porVoc.SORCERER.boots.forja;
    assert(fj && fj.tipo === 'linha' && fj.livres === 1 && fj.precisaRaridade === null, JSON.stringify(fj));
    assert.strictEqual(fj.precoFrag, 500);
    assert(Math.abs(fj.custo - (fj.ouro + fj.fragmentos * 500)) <= 500);
    const cheia = M.mlAvaliar(cenario(vest(F(4, ['regen_mana', 2.0], ['max_hp', 50], ['capacidade', 300], ['resist_fogo', 2]))), c, null, {}).porVoc.SORCERER.boots.forja;
    assert.strictEqual(cheia && cheia.tipo, 'cheia');
    /* forjar só "ganha" com folga de 1/3 no ouro por ponto (comprar é certo, forja é sorteio) */
    assert.strictEqual(M.mlForjaMaisBarata({ tipo: 'linha', ouroPorPt: 1000 }, { ouroPorPt: 1400 }), true);
    assert.strictEqual(M.mlForjaMaisBarata({ tipo: 'linha', ouroPorPt: 1000 }, { ouroPorPt: 1300 }), false);
    assert.strictEqual(M.mlForjaMaisBarata({ tipo: 'cheia' }, { ouroPorPt: 1e9 }), false);
    const o = r.porVoc.SORCERER.boots.ofertas[0];
    assert(o && typeof o.forjaMaisBarata === 'boolean' && o.forjaMaisBarata === M.mlForjaMaisBarata(fj, o), JSON.stringify(o && [o.ouroPorPt, fj.ouroPorPt]));
});
/* 2.19.5 — dono, 16/10: "tá recomendando sempre a primeira rod e wand; eu tô com uma rod e uma wand boas e ele sugere regredir" */
const magos = (extra) => vestidos().concat([corpo('Sw', 'wand of inferno', 'weapon', 'SORCERER', F(0)), corpo('Dw', 'terra rod', 'weapon', 'DRUID', F(0))], extra || []);
t('2.19.5 wand/rod nunca regride: vortex e snakebite forjadas com +1 ML ficam de fora (contadas como escondidas)', () => {
    const porVoc = cenario(magos());
    const c = M.mlCandidatosMercado({ armas: [copia(200, 'wand of vortex', 900, F(1, ['nivel_magico', 1])), copia(201, 'snakebite rod', 800, F(1, ['nivel_magico', 1]))] }, BASE);
    /* sem o piso, a régua dava a vortex +1 ML na frente da inferno: o caso do dono */
    const semPiso = M.mlAvaliar({ SORCERER: { weapon: { atual: null, melhor: { nome: 'x', slot: 'weapon', attrs: BASE['wand of inferno'].attrs, forja: F(0) } } } }, c, null, {});
    assert(semPiso.porVoc.SORCERER.weapon.ofertas.length === 0, 'a referência sem "atual" também é piso');
    const r = M.mlAvaliar(porVoc, c, null, {});
    for (const v of ['SORCERER', 'DRUID']) {
        const x = r.porVoc[v].weapon;
        assert.strictEqual(x.ofertas.length, 0, v + ': ' + JSON.stringify(x.ofertas.map(o => [o.nome, o.ganho])));
        assert.strictEqual(x.escondidas.regride, 1, v);
    }
    assert(!r.top.some(o => o.slot === 'weapon'), 'nenhuma wand/rod menor nas compras recomendadas');
    assert.strictEqual(r.porVoc.SORCERER.weapon.piso.nome, 'wand of inferno');
    assert.strictEqual(r.porVoc.SORCERER.weapon.piso.nivel, 33);
});
t('2.19.5 wand/rod do mesmo nível ou acima continua: underworld rod +1 ML (nível 42) aparece para o Druida da terra rod', () => {
    const porVoc = cenario(magos());
    const c = M.mlCandidatosMercado({ armas: [copia(210, 'underworld rod', 50000, F(1, ['nivel_magico', 1])), copia(211, 'terra rod', 9000, F(1, ['nivel_magico', 1]))] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, {});
    const of = r.porVoc.DRUID.weapon.ofertas;
    assert.deepStrictEqual(JSON.stringify(of.map(o => o.orderId).sort()), JSON.stringify([210, 211]), JSON.stringify(of.map(o => [o.nome, o.ganho])));
    const u = of.find(o => o.orderId === 210);
    assert.strictEqual(u.ficha.nivel, 42);
    assert.strictEqual(r.porVoc.DRUID.weapon.escondidas.regride, 0);
});
t('2.19.5 vortex +1 ML guardada no depósito não vira "melhor guardada" de quem veste a inferno', () => {
    const porVoc = cenario(magos([{ iid: 'dv', nome: 'wand of vortex', slot: 'weapon', attrs: BASE['wand of vortex'].attrs, forja: F(1, ['nivel_magico', 1]), origem: 'depósito', dono: null }]));
    const x0 = porVoc.SORCERER.weapon;
    assert.strictEqual(x0.melhor && x0.melhor.nome, 'wand of vortex', 'o Equip (régua) ainda acha a vortex +1 ML melhor — é o que a Melhorias não pode repetir');
    const c = M.mlCandidatosMercado({ armas: [copia(220, 'wand of inferno', 30000, F(1, ['regen_mana', 3]))] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, {});
    const x = r.porVoc.SORCERER.weapon;
    assert.strictEqual(x.temMelhorGuardada, false);
    assert.strictEqual(x.ref.nome, 'wand of inferno', 'a referência é a inferno vestida');
});
t('2.19.5 elemento neutro na compra e nível exigido acima do da conta fica de fora', () => {
    const porVoc = cenario(magos());
    const c = M.mlCandidatosMercado({ armas: [copia(230, 'underworld rod', 50000, F(1, ['nivel_magico', 1]))] }, BASE);
    const neutro = M.mlAvaliar(porVoc, c, null, {}), imune = M.mlAvaliar(porVoc, c, { notas: { COMBAT_FIREDAMAGE: 0, COMBAT_DEATHDAMAGE: 0 } }, {});
    assert.strictEqual(imune.porVoc.SORCERER.weapon.refPt, neutro.porVoc.SORCERER.weapon.refPt, 'mapa imune a fogo não derruba a inferno na compra');
    assert.strictEqual(imune.porVoc.DRUID.weapon.ofertas.length, neutro.porVoc.DRUID.weapon.ofertas.length);
    const baixo = M.mlAvaliar(porVoc, c, { nivel: 40 }, {});
    assert.strictEqual(baixo.porVoc.DRUID.weapon.ofertas.length, 0);
    assert.strictEqual(baixo.porVoc.DRUID.weapon.escondidas.semNivel, 1);
});
/* 2.19.6 — dono, 16/10: "faz isso para o set também; você pega a mesma linha de equipamento e só vê se tem regen. melhor;
 * tem que ter armadura melhor; bloquear o nível que já tenho e recomendar nível superior" */
t('2.19.6 → 2.34.2 set: a MESMA peça (leather boots) só entra se o encaixe ganha ≥ 1 pt pela régua; com ganho pequeno continua "mesmo nível"', () => {
    const porVoc = cenario(vestidos());
    const c = M.mlCandidatosMercado({ botas: [copia(300, 'leather boots', 2000, F(1, ['regen_mana', 3.4])), copia(301, 'leather boots', 900, F(2, ['regen_mana', 2.5], ['regen_vida', 2])),
                                               copia(302, 'leather boots', 50, F(1, ['regen_mana', 2.05]))] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, { verPerdas: true });
    for (const v of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) {
        const x = r.porVoc[v].boots;
        assert.deepStrictEqual(x.ofertas.map(o => o.orderId).sort(), [300, 301], v + ': ' + JSON.stringify(x.ofertas.map(o => [o.orderId, o.ganho])));
        assert(x.ofertas.every(o => o.seguro && o.ganho >= 1 && !o.nivelSet && !o.soArmadura), v + ': ' + JSON.stringify(x.ofertas.map(o => [o.orderId, o.ganho, o.nivelSet])));
        assert.strictEqual(x.escondidas.mesmoNivel, 1, v + ': a de regen. 2,05 (ganho < 1 pt) fica escondida');
        assert.strictEqual(x.pisoSet.valor, 1);
    }
    assert(r.top.length >= 1 && r.top.every(o => o.orderId !== 302));
});
t('2.19.6 set: nível acima com a mesma regen. — no Knight a armadura conta e é recomendada; no mago aparece sem botão', () => {
    const porVoc = cenario(vestidos());
    const c = M.mlCandidatosMercado({ botas: [copia(310, 'steel boots', 5000, F(1, ['regen_mana', 2.0]))] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, {});
    const k = r.porVoc.KNIGHT.boots.ofertas[0], f = r.porVoc.SORCERER.boots.ofertas[0];
    assert(k && k.recomendada && k.ganho >= 0.3 && !k.soArmadura, 'Knight: ' + JSON.stringify(k && [k.ganho, k.soArmadura]));
    assert(f && f.soArmadura && !f.recomendada && f.ouroPorPt === null && f.pagaH === null, 'Feiticeiro: ' + JSON.stringify(f && [f.ganho, f.soArmadura]));
    assert.deepStrictEqual([f.nivelSet.de, f.nivelSet.valor], [1, 3]);
    assert(r.top.every(o => o.voc === 'KNIGHT'), 'mago sem ganho não entra nas recomendadas');
});
t('2.19.6 set: precisa subir sobre TODAS as que ele tem (vestida e guardada); nível mágico de fábrica também sobe (Hat of the Mad)', () => {
    const pecas = vestidos().concat([corpo('Sh', 'steel helmet', 'head', 'SORCERER', F(0))]);
    const porVoc = cenario(pecas);
    const base = Object.assign({}, BASE, { 'chain helmet': { attrs: { slot: 'head', armor: 2 } } });
    const c = M.mlCandidatosMercado({ elmos: [copia(320, 'chain helmet', 100, F(1, ['regen_mana', 3])), copia(321, 'hat of the mad', 30000, F(0))] }, base);
    const r = M.mlAvaliar(porVoc, c, null, {});
    const x = r.porVoc.SORCERER.head;
    assert(!x.ofertas.some(o => o.orderId === 320), 'chain helmet (2) é abaixo do steel helmet (6)');
    assert.strictEqual(x.escondidas.mesmoNivel, 1);
    const hat = x.ofertas.find(o => o.orderId === 321);
    assert(hat && hat.ganho > 0.3 && hat.recomendada, 'Hat of the Mad (+1 ML de fábrica) sobe de nível: ' + JSON.stringify(hat && [hat.ganho, hat.recomendada]));
});
t('2.19.6 set: escudo do Knight só sobe com defesa maior; o spellbook dos magos não entra na regra', () => {
    const pecas = vestidos().concat([{ iid: 'Ks', nome: 'vampire shield', slot: 'shield', attrs: BASE['vampire shield'].attrs, forja: F(1, ['regen_mana', 2.4]), origem: 'corpo', dono: 'KNIGHT' }]);
    const porVoc = cenario(pecas);
    const c = M.mlCandidatosMercado({ escudos: [copia(330, 'dwarven shield', 900, F(2, ['regen_mana', 3.4], ['regen_vida', 3]))] }, BASE);
    const r = M.mlAvaliar(porVoc, c, null, { verPerdas: true });
    assert.strictEqual(r.porVoc.KNIGHT.shield.ofertas.length, 0, JSON.stringify(r.porVoc.KNIGHT.shield.ofertas.map(o => o.ganho)));
    assert.strictEqual(r.porVoc.KNIGHT.shield.escondidas.mesmoNivel, 1);
    assert.strictEqual(r.porVoc.KNIGHT.shield.pisoSet.k, 'defense');
});
console.log(`\n${n} testes ok`);

/* ===== 2.24.0 — FASE 2 nas compras (vídeos 13–17/10) ===== */
BASE['paladin armor'] = { attrs: { slot: 'armor', armor: 12, vocation: 'Paladin;true, Royal Paladin' } };
BASE['magic plate armor'] = { attrs: { slot: 'armor', armor: 17, vocation: 'Knight;true, Paladin;true, Elite Knight, Royal Paladin' } };
t('2.24.0 fase 2: o Paladino vai para o FIM das compras recomendadas (ordem dos vídeos); na fase 1 a ordem é só ganho/ouro', () => {
    const porVoc = cenario(vestidos());
    const cands = M.mlCandidatosMercado({ armaduras: [copia(50, 'paladin armor', 10, F(1, ['regen_mana', 3.0]))], elmos: [copia(51, 'steel helmet', 5000, F(1, ['regen_mana', 3.4]))] }, BASE);
    const r1 = M.mlAvaliar(porVoc, cands, null, { ouro: 100000 });
    assert.deepStrictEqual(r1.top.map(o => o.voc), ['PALADIN', 'KNIGHT'], 'fase 1: ganho/ouro manda (Paladino a 10 de ouro primeiro): ' + r1.top.map(o => o.voc + ' ' + o.ganho + '/' + o.preco));
    const r2 = M.mlAvaliar(porVoc, cands, { nivel: 130 }, { ouro: 100000 });
    assert.deepStrictEqual(r2.top.map(o => o.voc), ['KNIGHT', 'PALADIN'], 'fase 2: Paladino por último: ' + r2.top.map(o => o.voc + ' ' + o.ganho + '/' + o.preco));
});
t('2.24.0 fase 2: peça SÓ de defesa para o Knight (magic plate armor) é recomendada; na fase 1 fica com o aviso "só defesa"', () => {
    const porVoc = cenario(vestidos().concat([corpo('Ka', 'steel helmet', 'head', 'KNIGHT', F(1, ['regen_mana', 2.0]))]));
    const cands = M.mlCandidatosMercado({ armaduras: [copia(60, 'magic plate armor', 20000)] }, BASE);
    const o1 = M.mlAvaliar(porVoc, cands, null, { ouro: 100000 }).porVoc.KNIGHT.armor.ofertas[0];
    assert(o1 && o1.soDefesa && !o1.recomendada, 'fase 1: só defesa, sem botão');
    const o2 = M.mlAvaliar(porVoc, cands, { nivel: 130 }, { ouro: 100000 }).porVoc.KNIGHT.armor.ofertas[0];
    assert(o2 && !o2.soDefesa && o2.recomendada, 'fase 2: defesa é o que se compra — recomendada');
});
t('2.24.0 fase 2: peça TRABALHADA (refino ≥ 1) com potência total < 350 não é recomendada ("não pague preço de item trabalhado"); com ≥ 350, sim; sem refino não muda', () => {
    const porVoc = cenario(vestidos());
    const baixa = copia(70, 'steel helmet', 3000, Object.assign(F(1, ['regen_mana', 3.4]), { refino: 3, potenciaBase: 100 }));
    const alta = copia(71, 'steel helmet', 3000, Object.assign(F(1, ['regen_mana', 3.4]), { refino: 3, potenciaBase: 300 }));
    const crua = copia(72, 'steel helmet', 3000, Object.assign(F(1, ['regen_mana', 3.4]), { refino: 0, potenciaBase: 100 }));
    const r = M.mlAvaliar(porVoc, M.mlCandidatosMercado({ elmos: [baixa, alta, crua] }, BASE), { nivel: 130 }, { ouro: 100000 });
    const of = r.porVoc.KNIGHT.head.ofertas, por = (id) => of.find(o => o.orderId === id);
    assert(por(70) && por(70).potenciaBaixa && !por(70).recomendada, 'refino +3 com potência 250: fora');
    assert(por(71) && !por(71).potenciaBaixa && por(71).recomendada, 'refino +3 com potência 450: recomendada');
    assert(por(72) && !por(72).potenciaBaixa && por(72).recomendada, 'sem refino: a regra não se aplica');
    const r1 = M.mlAvaliar(porVoc, M.mlCandidatosMercado({ elmos: [baixa] }, BASE), null, { ouro: 100000 });
    assert(r1.porVoc.KNIGHT.head.ofertas[0].recomendada, 'fase 1: não se aplica');
});
t('2.52.0 "o que falta para ficar forte": regen. somada contra 18/18/20/21, linha de dano % na arma, e na fase 2 refino +4, potência 350, proteção física do Cavaleiro e imbuements da comunidade', () => {
    const espada = { iid: 'Ke', nome: 'two handed sword', slot: 'weapon', attrs: BASE['two handed sword'].attrs, forja: Object.assign(F(1, ['dano_fisico', 7.5]), { refino: 4, potenciaBase: 400 }), origem: 'corpo', dono: 'KNIGHT' };
    const wand = { iid: 'Sw', nome: 'wand of inferno', slot: 'weapon', attrs: Object.assign({ imbuementslot: 2, 'mana leech': 1, 'critical hit': 1 }, BASE['wand of inferno'].attrs),
                   forja: Object.assign(F(1, ['nivel_magico', 1]), { refino: 2, potenciaBase: 200 }), imbuements: [{ category: 2, base: 3 }, null], origem: 'corpo', dono: 'SORCERER' };
    const porVoc = cenario(vestidos().concat([espada, wand]));
    /* fase 1: só regen. e a linha da arma */
    const f1 = M.mlChecklist(porVoc, { nivel: 60 });
    assert.deepStrictEqual(f1.KNIGHT.map(x => x.chave), ['regen', 'arma-dano']);
    assert.strictEqual(f1.KNIGHT[0].valor, 3.5); assert.strictEqual(f1.KNIGHT[0].meta, 18); assert(!f1.KNIGHT[0].ok);
    assert(f1.KNIGHT[1].ok, 'dano físico 7,5 % na espada');
    assert.strictEqual(f1.DRUID[0].meta, 21);
    assert.deepStrictEqual(f1.DRUID.map(x => x.chave), ['regen', 'arma']); assert(!f1.DRUID[1].ok, 'Druida sem arma');
    /* fase 2 */
    const f2 = M.mlChecklist(porVoc, { nivel: 130 });
    const de = (v, c) => f2[v].find(x => x.chave === c);
    assert.deepStrictEqual(f2.KNIGHT.map(x => x.chave), ['regen', 'arma-dano', 'arma-refino', 'potencia', 'prot-fisica', 'imbu']);
    assert(de('KNIGHT', 'arma-refino').ok && de('KNIGHT', 'potencia').ok, 'espada +4 com potência 600');
    assert(!de('KNIGHT', 'prot-fisica').ok && de('KNIGHT', 'prot-fisica').meta === 16);
    assert(!de('KNIGHT', 'imbu').ok && de('KNIGHT', 'imbu').falta[0].cat === 2 && de('KNIGHT', 'imbu').falta[0].quer === 2, 'Cavaleiro: 2× Void');
    assert(!de('SORCERER', 'arma-dano').ok, 'ML não é linha de dano %');
    assert(!de('SORCERER', 'arma-refino').ok);
    assert.deepStrictEqual(de('SORCERER', 'potencia').fracas.map(x => x.slot), ['weapon'], 'wand 200 + 2 refinos = 300 < 350; peça sem potência lida não entra');
    const im = de('SORCERER', 'imbu');
    assert(!im.ok && im.falta.length === 1 && im.falta[0].cat === 3, 'já tem Void; falta Strike');
    assert.deepStrictEqual(im.falta[0].onde, ['weapon'], 'a wand tem 1 espaço livre que aceita crítico');
    assert(!('prot-fisica' in Object.fromEntries(f2.SORCERER.map(x => [x.chave, 1]))), 'proteção física é só do Cavaleiro');
});
t('2.84.0: mago com arma sem encaixe — a régua aponta a jungle wand/rod (2 encaixes); com encaixe, não fala dela', () => {
    const semEnc = { iid: 'Sx', nome: 'wand of inferno', slot: 'weapon', attrs: BASE['wand of inferno'].attrs, forja: F(1, ['nivel_magico', 1]), origem: 'corpo', dono: 'SORCERER' };
    const rod = { iid: 'Dx', nome: 'terra rod', slot: 'weapon', attrs: BASE['terra rod'].attrs, forja: F(0), origem: 'corpo', dono: 'DRUID' };
    const f2 = M.mlChecklist(cenario(vestidos().concat([semEnc, rod])), { nivel: 300 });
    const fei = f2.SORCERER.find(x => x.chave === 'imbu'), dru = f2.DRUID.find(x => x.chave === 'imbu');
    assert(/jungle wand/.test(fei.texto) && /Epiphany/.test(fei.texto), fei.texto);
    assert(/jungle rod/.test(dru.texto), dru.texto);
    assert(!/jungle/.test(f2.KNIGHT.find(x => x.chave === 'imbu').texto), 'Cavaleiro não recebe a dica de mago');
    const comEnc = { iid: 'Sy', nome: 'wand of inferno', slot: 'weapon', attrs: Object.assign({ imbuementslot: 2, 'mana leech': 1, 'critical hit': 1 }, BASE['wand of inferno'].attrs), forja: F(0), imbuements: [null, null], origem: 'corpo', dono: 'SORCERER' };
    const g = M.mlChecklist(cenario(vestidos().concat([comEnc])), { nivel: 300 }).SORCERER.find(x => x.chave === 'imbu');
    assert(!/jungle/.test(g.texto), g.texto);
});
