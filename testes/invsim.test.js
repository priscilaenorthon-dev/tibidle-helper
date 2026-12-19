// Roda: node testes/invsim.test.js
// Simulador da Invasão (2.83.0): o trecho puro (@@INVSIM-PURO) contra lançamentos reais de 18/12 (fixture anônima).
const fs = require('fs'), path = require('path'), assert = require('assert');
const raiz = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(raiz, 'tibidle-helper.user.js'), 'utf8');
const ini = src.indexOf('/* @@INVSIM-PURO-INICIO'), fim = src.indexOf('/* @@INVSIM-PURO-FIM */');
assert(ini > 0 && fim > ini, 'marcadores @@INVSIM-PURO não encontrados');
const M = new Function(src.slice(ini, fim) + ' return { invsimJanela, invsimBarras, invsimMelhor, invsimParty, invsimAlcance, invsimForma, invsimComparar, INVSIM_ALCANCE };')();
const FX = require('./fixtures/invasao-replays-18-12.json');
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };

t('a fixture: o caminho de 61 casas e o boss a 1,887 s por casa com o Slow', () => {
    assert.strictEqual(FX.path.length, 61); assert.strictEqual(FX.msSlow, 1887); assert(FX.casos.length >= 8);
    assert.deepStrictEqual([...new Set(FX.casos.map(c => c.vocation))].sort(), ['DRUID', 'KNIGHT', 'PALADIN', 'SORCERER']);
});
t('lançamentos: o simulador repete, magia a magia, o que o jogo lançou no boss nos replays', () => {
    for (const c of FX.casos) {
        const r = M.invsimJanela({ path: FX.path, ms: c.ms, pos: c.pos, kit: c.kit, ataque: c.ataque });
        for (const [s, q] of Object.entries(c.casts)) assert.strictEqual(r.casts[s] || 0, q, `${c.vocation} @${c.pos.x},${c.pos.y} ${s}`);
    }
});
t('dano: a soma da janela fica a ±2 % do dano real no boss', () => {
    let real = 0, prev = 0;
    for (const c of FX.casos) { real += c.danoBoss; prev += M.invsimJanela({ path: FX.path, ms: c.ms, pos: c.pos, kit: c.kit, ataque: c.ataque }).dano; }
    assert(Math.abs(prev - real) / real < 0.02, `previsto ${Math.round(prev)} × real ${real}`);
});
t('ritmo: um lançamento a cada 2 s; recarga própria respeitada; o ataque da arma nos segundos ímpares', () => {
    const path1 = []; for (let i = 0; i < 10; i++) path1.push({ x: i, y: 0 });
    const r = M.invsimJanela({ path: path1, ms: 2000, pos: { x: 5, y: 1 }, kit: [{ nome: 'longa', cd: 8000, alcance: 99, dano: 100 }, { nome: 'curta', cd: 2000, alcance: 99, dano: 10 }], ataque: { alcance: 99, dano: 1 } });
    // 20 s de janela: 10 tiques de magia (0, 2, …, 18 s); a longa em 0, 8 e 16 s; a curta nos outros 7; 10 ataques (1, 3, …, 19 s)
    assert.strictEqual(r.casts.longa, 3); assert.strictEqual(r.casts.curta, 7); assert.strictEqual(r.casts.Ataque, 10);
    assert.strictEqual(r.dano, 3 * 100 + 7 * 10 + 10);
});
t('alcance: fora do alcance não lança; a 2ª da barra entra quando a 1ª não alcança', () => {
    const path1 = []; for (let i = 0; i < 10; i++) path1.push({ x: i, y: 0 });
    const r = M.invsimJanela({ path: path1, ms: 2000, pos: { x: 0, y: 3 }, kit: [{ nome: 'perto', cd: 2000, alcance: 3, dano: 50 }, { nome: 'longe', cd: 2000, alcance: 99, dano: 5 }], ataque: null });
    // o boss a ≤ 3 casas (Chebyshev) de 0,3 só nas casas 0–3: 8 s → 4 tiques; os outros 6 tiques são da de longe
    assert.strictEqual(r.casts.perto, 4); assert.strictEqual(r.casts.longe, 6);
    assert.strictEqual(M.invsimAlcance({ name: 'sudden death rune', isRune: true }, 'DRUID', 7), 7);
    assert.strictEqual(M.invsimAlcance({ name: 'thunderstorm rune', isRune: true, areaCells: 37 }, 'DRUID', 7), 99, 'runa de área pega de qualquer casa');
    assert.strictEqual(M.invsimAlcance({ name: 'Ultimate Ice Strike' }, 'DRUID', 7), 3);
    assert.strictEqual(M.invsimAlcance({ name: 'Fierce Berserk' }, 'KNIGHT', 7), 1);
});
t('invsimBarras: todas as listas ordenadas de 1 a 4 sem repetir', () => {
    const c = ['a', 'b', 'c', 'd', 'e'].map(nome => ({ nome }));
    assert.strictEqual(M.invsimBarras(c, 4).length, 5 + 20 + 60 + 120);
});
t('invsimMelhor + invsimParty: a melhor barra e casa de cada um, sem dois na mesma casa', () => {
    const c0 = FX.casos[0];
    const casas = FX.casos.map(c => c.pos);
    const porVoc = {};
    for (const v of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) {
        const c = FX.casos.find(x => x.vocation === v);
        porVoc[v] = M.invsimMelhor({ path: FX.path, ms: c.ms, casas, cands: c.kit, ataque: c.ataque, top: 12 });
        assert(porVoc[v].length > 0);
        const r = M.invsimJanela({ path: FX.path, ms: c.ms, pos: c.pos, kit: c.kit, ataque: c.ataque });
        assert(porVoc[v][0].dano >= r.dano - 1e-6, `${v}: a melhor (${Math.round(porVoc[v][0].dano)}) nunca abaixo da medida (${Math.round(r.dano)})`);
    }
    const p = M.invsimParty(porVoc), ks = Object.values(p).map(e => e.pos.x + ',' + e.pos.y);
    assert.strictEqual(new Set(ks).size, ks.length, 'casas repetidas: ' + ks.join(' '));
    assert(c0);
});

t('2.83.3 — invsimParty: busca exata quando a gulosa perde; empate fica com a gulosa', () => {
    const P = (x, dano) => ({ pos: { x, y: 0 }, dano, kit: [] });
    // gulosa: A (10) pega a casa 1 e B fica com 0 = 10; exata: A na 2 (1) + B na 1 (9,5) = 10,5
    const e = M.invsimParty({ A: [P(1, 10), P(2, 1)], B: [P(1, 9.5), P(3, 0)] });
    assert.strictEqual(e.A.pos.x, 2); assert.strictEqual(e.B.pos.x, 1);
    const g = M.invsimParty({ A: [P(1, 10), P(2, 10)], B: [P(1, 5), P(3, 5)] });
    assert.strictEqual(g.A.pos.x, 1, 'empate: fica a escolha gulosa'); assert.strictEqual(g.B.pos.x, 3);
});

t('2.83.3 — círculos do jogo: Hell\'s Core (5X5) chega a 4 casas, não a 5; Rage/Wrath (6X6) a 5 na diagonal e 6 no eixo', () => {
    const c5 = M.invsimForma({ name: "Hell's Core", area: 'AREA_CIRCLE5X5' }), c6 = M.invsimForma({ name: 'Wrath of Nature', area: 'AREA_CIRCLE6X6' });
    assert.deepStrictEqual(c5, { lim: 19, eixo: 4 }); assert.deepStrictEqual(c6, { lim: 25, eixo: 6 });
    assert.strictEqual(M.invsimForma({ name: 'avalanche rune', isRune: true, area: 'AREA_CIRCLE3X3' }), null, 'runa mira o boss: sem círculo');
    const conta = (f) => { let n = 0; for (let dx = -8; dx <= 8; dx++) for (let dy = -8; dy <= 8; dy++) { if (!dx && !dy) continue; if (dx * dx + dy * dy <= f.lim || (dx === 0 && Math.abs(dy) <= f.eixo) || (dy === 0 && Math.abs(dx) <= f.eixo)) n++; } return n; };
    assert.strictEqual(conta(c5), 60); assert.strictEqual(conta(c6), 84); assert.strictEqual(conta(M.invsimForma({ area: 'AREA_CIRCLE3X3' })), 36, 'as casas do catálogo');
    const path1 = [{ x: 5, y: 0 }, { x: 4, y: 2 }, { x: 4, y: 1 }];
    const r = M.invsimJanela({ path: path1, ms: 2000, pos: { x: 0, y: 0 }, kit: [{ nome: 'hc', cd: 2000, alcance: 4, forma: c5, dano: 1 }], ataque: null });
    assert.strictEqual(r.casts.hc, 1, 'só (4,1) entra: (5,0) e (4,2) ficam fora do círculo 5X5');
});

t('2.83.4 — invsimComparar: real × previsto por personagem; sem projeção = null', () => {
    const c = M.invsimComparar({ total: 200, v: { KNIGHT: 50, PALADIN: 150 } }, { totalBoss: 180, boss: { KNIGHT: 60, PALADIN: 120 } });
    assert.strictEqual(c.razao, 0.9); assert.strictEqual(c.porVoc.KNIGHT.razao, 1.2); assert.strictEqual(c.porVoc.PALADIN.real, 120);
    assert.strictEqual(M.invsimComparar(null, { totalBoss: 1 }), null); assert.strictEqual(M.invsimComparar({ total: 0 }, { totalBoss: 1 }), null);
});

console.log(`\n${n} testes ok${process.exitCode ? ' · FALHARAM' : ''}`);
