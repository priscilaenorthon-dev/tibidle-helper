'use strict';
/*
 * itens.test.js — confere testes/simulador/itens.js e dados/itens.json:
 *   A. catálogo puro (sem chunk nem gravação): candidatos, vocação/nível/slot, munição, Forja, descrever;
 *   B. com a gravação real .playwright-mcp/grav-sn-l4-09-12.json (XundaBr nível 204) e o chunk 8606:
 *      • cada peça vestida no frame tem no catálogo os MESMOS attrs/imbue/preço que o servidor manda;
 *      • vestir de novo a mesma peça (com a forja dela) dá a MESMA ficha em jogo.fichaDe;
 *      • trocar o elmo do Knight e a wand do Sorcerer muda armadura, proteções, skills, vida/mana como esperado.
 * O chunk e a gravação ficam fora do git: sem eles a parte B é pulada.
 *   node testes/simulador/itens.test.js
 * Node puro, sem dependências.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const I = require('./itens.js');
const J = require('./jogo.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHUNK = require('./jogo.js').chunkPadrao(RAIZ); /* o mais novo de .playwright-mcp (TIBIDLE_CHUNK manda) */
const GRAV = process.env.TIBIDLE_GRAV_ITENS || path.join(RAIZ, '.playwright-mcp', 'grav-sn-l4-09-12.json');
const existe = (f) => { try { return fs.statSync(f).size > 0; } catch (e) { return false; } };

let passou = 0;
function teste(nome, fn) {
    try { fn(); passou++; } catch (e) { console.error('FALHOU: ' + nome); throw e; }
}
const erroCom = (fn, trecho) => assert.throws(fn, (e) => e instanceof Error && e.message.includes(trecho), 'esperava erro com "' + trecho + '"');

/* membro mínimo como o frame manda */
function membro(voc, nivel, equipment) {
    const s = {};
    for (const k of ['melee', 'distance', 'shielding', 'magic']) s[k] = { value: 10, bonus: 0 };
    return { vocation: voc, level: nivel, skills: s, equipment: equipment || {}, cds: { supports: [] } };
}

/* ============================================================== A. catálogo */

teste('catálogo: ids e slots das peças conhecidas', () => {
    const D = I.dados();
    assert.ok(D.total >= 400, 'total ' + D.total);
    assert.deepStrictEqual([I.item('Zaoan helmet').id, I.item('zaoan helmet').slot], [10385, 'head']);
    assert.deepStrictEqual([I.item('guardian boots').slot, I.item('magic sword').slot, I.item('great shield').slot], ['boots', 'weapon', 'shield']);
    assert.strictEqual(I.item('spellbook of mind control').slot, 'shield');
    assert.strictEqual(I.item(10385).nome, 'Zaoan helmet');
    assert.strictEqual(I.item('não existe'), null);
    for (const e of Object.values(D.itens)) {
        assert.ok(I.SLOTS.includes(e.slot) || e.slot === 'ammo', e.nome + ' slot ' + e.slot);
        assert.ok(e.attrs && typeof e.attrs === 'object', e.nome);
        assert.ok(!e.semFicha, e.nome + ' sem ficha do /item/info');
    }
});

teste('vocações: lista da peça e regras sem lista', () => {
    assert.deepStrictEqual(I.item('Zaoan helmet').vocacoes, ['KNIGHT', 'PALADIN']);
    assert.deepStrictEqual(I.item('magic sword').vocacoes, ['KNIGHT']); /* sword sem vocation */
    assert.deepStrictEqual(I.item('great shield').vocacoes, ['KNIGHT', 'SORCERER', 'DRUID']); /* Paladin usa arco de 2 mãos */
    assert.deepStrictEqual(I.item('muck rod').vocacoes, ['DRUID']);
    assert.deepStrictEqual(I.item('spear').vocacoes, []); /* lança: distância sem ammotype */
    assert.deepStrictEqual(I.item('Theurgic Talisman').vocacoes, ['SORCERER', 'DRUID']); /* "sorcerer, druid" em minúsculas */
});

teste('candidatos: vocação, slot, nível e sem peça de carga', () => {
    const c = I.candidatos('KNIGHT', 'head', 204).map((e) => e.nome);
    assert.ok(c.includes('Zaoan helmet') && c.includes('prismatic helmet'));
    assert.ok(!I.candidatos('KNIGHT', 'head', 100).some((e) => e.nome === 'prismatic helmet'), 'prismatic helmet é de nível 150');
    assert.ok(!I.candidatos('SORCERER', 'head', 204).some((e) => e.nome === 'Zaoan helmet'));
    const aneis = I.candidatos('KNIGHT', 'ring', 204).map((e) => e.nome);
    assert.ok(aneis.includes('crystal ring') && !aneis.includes('might ring') && !aneis.includes('life ring'), aneis.join(', '));
    assert.ok(I.candidatos('KNIGHT', 'ring', 204, { incluirCarga: true }).some((e) => e.nome === 'might ring'));
    assert.ok(I.candidatos('PALADIN', 'ammo', 204).some((e) => e.nome === 'burst arrow'));
    const nv = I.candidatos('SORCERER', 'weapon', 204).map((e) => e.nivel);
    assert.deepStrictEqual(nv, nv.slice().sort((a, b) => b - a), 'do maior nível para o menor');
});

teste('munição: ataque pela ficha da wiki (= GET /ammo)', () => {
    assert.deepStrictEqual(I.municao('burst arrow'), { attack: 27 });
    assert.deepStrictEqual(I.municao('arrow'), { attack: 25 });
    erroCom(() => I.municao('magic sword'), 'não é munição');
    erroCom(() => I.vestir(membro('PALADIN', 100), 'burst arrow'), 'munição');
});

teste('vestir: vocação, nível, duas mãos, peça de carga', () => {
    erroCom(() => I.vestir(membro('SORCERER', 204), 'magic sword'), 'não veste');
    erroCom(() => I.vestir(membro('PALADIN', 204), 'great shield'), 'não veste');
    erroCom(() => I.vestir(membro('KNIGHT', 100), 'prismatic helmet'), 'nível 150');
    const ok = I.vestir(membro('KNIGHT', 100), 'prismatic helmet', { ignorarNivel: true });
    assert.strictEqual(ok.equipment.head.name, 'prismatic helmet');
    assert.ok(ok._avisos.some((a) => a.includes('acima do nível')));
    assert.ok(!Object.keys(ok).includes('_avisos'), '_avisos não é enumerável');
    erroCom(() => I.vestir(membro('KNIGHT', 100), 'nada disso'), 'não está no catálogo');
    /* arma de duas mãos tira o escudo; escudo tira arma de duas mãos */
    const k = membro('KNIGHT', 100, { shield: I.peca('great shield'), weapon: I.peca('magic sword') });
    const k2 = I.vestir(k, 'giant sword');
    assert.ok(!k2.equipment.shield && k2.equipment.weapon.name === 'giant sword' && k.equipment.shield, 'o original não muda');
    assert.ok(k2._avisos.some((a) => a.includes('saiu o escudo')));
    const k3 = I.vestir(k2, 'great shield');
    assert.ok(!k3.equipment.weapon && k3.equipment.shield);
    /* peça de tempo: vestida, vira a forma ativa (outro id, com os bônus) — como o collar of green plasma 23543 → 23527 no frame */
    const pl = I.vestir(membro('DRUID', 204), 'collar of green plasma');
    assert.deepStrictEqual([pl.equipment.necklace.id, pl.equipment.necklace.attrs.magiclevelpoints, pl.equipment.necklace.attrs.managain], [23527, 3, 8]);
    assert.ok(pl._avisos.some((a) => a.includes('forma ativa, dura 30 min')));
    assert.strictEqual(I.vestir(membro('DRUID', 204), 'collar of green plasma', { ativa: false }).equipment.necklace.id, 23543);
    /* peça de recarga: carregada por padrão (o jogo zera os attrs sem recharge.sec) */
    const s = I.vestir(membro('SORCERER', 204), 'Theurgic Talisman');
    assert.ok(s.equipment.necklace.recharge.sec > 0);
    assert.ok(!I.vestir(membro('SORCERER', 204), 'Theurgic Talisman', { carregada: false }).equipment.necklace.recharge);
});

teste('Forja: refino, raridade, grupo do slot, valor pela faixa', () => {
    const p = I.peca('Zaoan helmet', { refino: 3, potenciaBase: 400, atributos: [{ id: 'max_hp', valor: 40 }, { id: 'resist_fisica', lado: 'max' }] });
    /* potência 400 + 3 × 50 = 550 → faixa III; resist. física na faixa III = 0,4–1,0 (tabela do cliente) → 'max' = 1 */
    assert.deepStrictEqual(p.forja, { refino: 3, raridade: 2, atributos: [{ id: 'max_hp', valor: 40 }, { id: 'resist_fisica', valor: 1 }], potenciaBase: 400 });
    assert.strictEqual(I.potenciaDe(p.forja), 550);
    assert.strictEqual(I.faixaDaPotencia(550), 3);
    assert.strictEqual(I.valorDoAtributo('max_hp', 650, 'max'), 58);
    assert.strictEqual(I.valorDoAtributo('max_hp', 1000, 'min'), 100);
    erroCom(() => I.peca('magic sword', { atributos: [{ id: 'resist_fogo', valor: 2 }] }), 'só leva ofensivo');
    erroCom(() => I.peca('Zaoan helmet', { atributos: [{ id: 'nivel_magico', valor: 1 }] }), 'só leva defensivo');
    erroCom(() => I.peca('Zaoan helmet', { raridade: 1, atributos: [{ id: 'max_hp', valor: 20 }, { id: 'max_mana', valor: 50 }] }), 'no máximo 1');
    erroCom(() => I.peca('Zaoan helmet', { refino: 11 }), 'refino');
    erroCom(() => I.peca('Zaoan helmet', { atributos: [{ id: 'inventado', valor: 1 }] }), 'desconhecido');
    assert.strictEqual(I.peca('Zaoan helmet', { forja: null }).forja, undefined);
});

teste('descrever: peça do catálogo e peça forjada', () => {
    const d = I.descrever('Zaoan helmet');
    assert.ok(d.startsWith('Zaoan helmet (elmo · Knight, Paladin · nível 0): armadura 9, proteção física +5 %'), d);
    assert.ok(d.includes('NPC paga 45.000'), d);
    assert.ok(I.descrever('muck rod').includes('tiro 75–95 terra, 17 mana'), I.descrever('muck rod'));
    assert.ok(I.descrever('burst arrow').includes('munição arrow ataque 27'));
    const f = I.descrever(I.peca('guardian boots', { refino: 4, tier: 1, potenciaBase: 359, atributos: [{ id: 'cura_propria', valor: 4.2 }] }));
    assert.ok(f.includes('Forja: Incomum +4 tier 1, potência 564 — Cura própria 4,2'), f);
    assert.strictEqual(I.descrever('xyz'), 'xyz: fora do catálogo');
});

/* ============================================================== B. gravação real + funções do jogo */

if (!existe(CHUNK) || !existe(GRAV)) {
    console.log('itens.test: ' + passou + ' ok; chunk ou gravação ausente — parte B pulada');
    process.exit(0);
}
J.carregar(CHUNK);

let G = JSON.parse(fs.readFileSync(GRAV, 'utf8'));
if (typeof G === 'string') G = JSON.parse(G);
const PARTY = JSON.parse(G.frames[0][1]).data.state.party;
G = null;
const porVoc = Object.fromEntries(PARTY.map((m) => [m.vocation, m]));
const OPC = { bestiario: { maxHealth: 26, maxMana: 74, capacity: 338, armor: 3, attack: 1, distance: 1, magicLevel: 1, hpRegen: 7, manaRegen: 9 } };
const FISICO = 'COMBAT_PHYSICALDAMAGE';

teste('cada peça vestida: o catálogo tem os mesmos attrs, imbue e preço que o servidor manda', () => {
    let n = 0;
    for (const m of PARTY) for (const [slot, p] of Object.entries(m.equipment)) {
        if (!p) continue;
        const e = I.item(p.name);
        assert.ok(e, p.name + ' fora do catálogo');
        assert.strictEqual(e.id, p.id, p.name);
        assert.strictEqual(e.slot, slot, p.name + ' slot');
        /* /item/info às vezes traz `primarytype` que o item do personagem não tem (trousers, spellbook, wand of decay); o jogo
         * não lê esse campo — o resto tem de ser idêntico */
        const semTipo = (a) => { const c = Object.assign({}, a); delete c.primarytype; return c; };
        assert.deepStrictEqual(semTipo(e.attrs), semTipo(p.attrs), p.name + ' attrs');
        assert.deepStrictEqual(e.imbue, p.imbue, p.name + ' imbue');
        assert.strictEqual(e.precoNpc, p.value, p.name + ' preço');
        assert.ok(e.vocacoes.includes(m.vocation), p.name + ' vocação ' + m.vocation);
        n++;
    }
    assert.strictEqual(n, 31); /* 8 + 8 + 8 + 7 peças (o Paladin não tem escudo) */
});

/* a ficha sem o `primarytype` dos attrs (ver o teste anterior) */
function semTipoNaFicha(f) {
    const eq = {};
    for (const [k, p] of Object.entries(f.equipment)) { const a = Object.assign({}, p.attrs); delete a.primarytype; eq[k] = Object.assign({}, p, { attrs: a }); }
    return Object.assign({}, f, { equipment: eq });
}
teste('vestir a mesma peça (com a forja dela) dá a mesma ficha em jogo.fichaDe', () => {
    for (const m of PARTY) {
        const f0 = J.fichaDe(m, OPC);
        for (const [slot, p] of Object.entries(m.equipment)) {
            if (!p) continue;
            const m2 = I.vestir(m, p.name, { forja: p.forja, imbuements: p.imbuements });
            assert.deepStrictEqual(m2._avisos, [], m.vocation + ' ' + slot);
            assert.deepStrictEqual(m2.skills, m.skills, m.vocation + ' ' + slot + ' skills');
            assert.deepStrictEqual([m2.maxHp, m2.maxMana, m2.hp, m2.mana], [m.maxHp, m.maxMana, m.hp, m.mana]);
            assert.deepStrictEqual(semTipoNaFicha(J.fichaDe(m2, OPC)), semTipoNaFicha(f0), m.vocation + ' ' + slot);
        }
    }
});

teste('Knight: Zaoan helmet → prismatic helmet (proteção física 5→8 %, shielding +1, sai capacidade/regen. da Forja)', () => {
    const m = porVoc.KNIGHT;
    const a = J.fichaDe(m, OPC);
    const m2 = I.vestir(m, 'prismatic helmet');
    const b = J.fichaDe(m2, OPC);
    assert.strictEqual(b.equipment.head.name, 'prismatic helmet');
    assert.strictEqual(b.armor - a.armor, 0); /* 9 → 9, nenhuma das duas refinada */
    assert.strictEqual(J.protecao(b, FISICO) - J.protecao(a, FISICO), 3);
    assert.strictEqual(m2.skills.shielding.bonus, m.skills.shielding.bonus + 1);
    assert.strictEqual(J.skillEfetiva(b, 'shielding') - J.skillEfetiva(a, 'shielding'), 1);
    assert.strictEqual(J.skillEfetiva(b, 'melee'), J.skillEfetiva(a, 'melee'));
    assert.ok(J.regen(b).vida < J.regen(a).vida, 'regen. de vida 2,3 da Forja do Zaoan sai');
    assert.strictEqual(J.vidaMana(a).cap - J.vidaMana(b).cap, 155);
    assert.strictEqual(m2.maxHp, m.maxHp);
    /* com a Forja: Max HP +40 e refino +2 (armadura +2) */
    const m3 = I.vestir(m, 'prismatic helmet', { refino: 2, atributos: [{ id: 'max_hp', valor: 40 }] });
    const c = J.fichaDe(m3, OPC);
    assert.strictEqual(c.armor - a.armor, 2);
    assert.strictEqual(m3.maxHp, m.maxHp + 40);
    assert.strictEqual(c.maxHp, m.maxHp + 40);
    assert.strictEqual(m3.hp, m.hp < m.maxHp ? m.hp : m3.maxHp);
});

teste('Knight: magic sword → giant sword (2 mãos): sai o great shield, ataque 48 → 46, defesa do escudo some', () => {
    const m = porVoc.KNIGHT;
    const a = J.fichaDe(m, OPC);
    const m2 = I.vestir(m, 'giant sword');
    const b = J.fichaDe(m2, OPC);
    assert.ok(!m2.equipment.shield && m.equipment.shield);
    assert.strictEqual(a.weapon.attack, 48);
    assert.strictEqual(b.weapon.attack, I.item('giant sword').attrs.attack);
    assert.strictEqual(a.shieldDefense, 38);
    assert.strictEqual(b.shieldDefense, 0);
    /* o great shield refinado +3 tirava o refino da armadura e dava resist. fogo 2,9 */
    assert.strictEqual(a.armor - b.armor, 3);
    assert.ok(J.protecao(a, 'COMBAT_FIREDAMAGE') - J.protecao(b, 'COMBAT_FIREDAMAGE') > 2.8);
    /* a magic sword tinha Distância +1 na Forja */
    assert.strictEqual(J.skillEfetiva(a, 'distance') - J.skillEfetiva(b, 'distance'), 1);
});

teste('Sorcerer: wand of decay → arcane staff (morte 23–37 → energia 80–110, ML +1 da Forja sai, +2 da peça entra)', () => {
    const m = porVoc.SORCERER;
    const a = J.fichaDe(m, OPC);
    const m2 = I.vestir(m, 'arcane staff');
    const b = J.fichaDe(m2, OPC);
    assert.deepStrictEqual(a.weapon.wand, { min: 23, max: 37, type: 'COMBAT_DEATHDAMAGE', mana: 5 });
    assert.deepStrictEqual(b.weapon.wand, { min: 80, max: 110, type: 'COMBAT_ENERGYDAMAGE', mana: 18 });
    assert.strictEqual(J.skillEfetiva(a, 'magic'), 55 + 8);
    assert.strictEqual(J.skillEfetiva(b, 'magic'), 55 + 8 - 1 + 2);
    assert.strictEqual(m2.skills.magic.bonus, 9);
    /* dano da Energy Strike sobe com o ML (mesma fórmula do jogo) */
    const es = { name: 'Energy Strike', group: 'attack', combatType: 'COMBAT_ENERGYDAMAGE', formulaType: 'levelmagic', formula: { max: '((level / 5) + (maglevel * 2.203) + 13)', min: '((level / 5) + (maglevel * 1.403) + 8)' } };
    assert.ok(J.faixaDaMagia(b, es).max > J.faixaDaMagia(a, es).max);
    /* wand of destruction (nível 200) com Nível mágico +1 na Forja: ML 63 − 1 + 1 + 1 */
    const m3 = I.vestir(m, 'wand of destruction', { atributos: [{ id: 'nivel_magico', valor: 1 }] });
    assert.strictEqual(J.skillEfetiva(J.fichaDe(m3, OPC), 'magic'), 64);
});

teste('Sorcerer: magma monocle Épico (Max HP 29, Max Mana 97) → magma monocle Comum: vida e mana máximas caem', () => {
    const m = porVoc.SORCERER;
    const m2 = I.vestir(m, 'magma monocle');
    assert.deepStrictEqual([m.maxHp - m2.maxHp, m.maxMana - m2.maxMana], [29, 97]);
    const b = J.fichaDe(m2, OPC);
    assert.deepStrictEqual([b.maxHp, b.maxMana], [m2.maxHp, m2.maxMana]);
    assert.strictEqual(Math.round((J.protecao(J.fichaDe(m, OPC), 'COMBAT_EARTHDAMAGE') - J.protecao(b, 'COMBAT_EARTHDAMAGE')) * 10), 15); /* resist. terra 1,5 da Forja */
    /* tirar a peça: armadura 5 a menos, proteção fogo 4 a menos */
    const m3 = I.tirar(m, 'head');
    const c = J.fichaDe(m3, OPC), a = J.fichaDe(m, OPC);
    assert.strictEqual(a.armor - c.armor, 5);
    assert.strictEqual(J.protecao(a, 'COMBAT_FIREDAMAGE') - J.protecao(c, 'COMBAT_FIREDAMAGE'), 4);
});

console.log('itens.test: ' + passou + ' ok');
