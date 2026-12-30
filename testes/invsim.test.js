// Roda: node testes/invsim.test.js
// Simulador da Invasão (2.83.0): o trecho puro (@@INVSIM-PURO) contra lançamentos reais de 18/12 (fixture anônima).
const fs = require('fs'), path = require('path'), assert = require('assert');
const raiz = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(raiz, 'tibidle-helper.user.js'), 'utf8');
const ini = src.indexOf('/* @@INVSIM-PURO-INICIO'), fim = src.indexOf('/* @@INVSIM-PURO-FIM */');
assert(ini > 0 && fim > ini, 'marcadores @@INVSIM-PURO não encontrados');
const M = new Function(src.slice(ini, fim) + ' return { invsimJanela, invsimMelhor, invsimParty, invsimAlcance, invsimForma, invsimComparar, invsimAreaDoJogo, invsimOffsets, invsimDir, invsimMelhorAsync, invsimMsBase, invsimCavPerto, invsimGolpeGuardado, invsimGanhoNaJanela, invsimAnotaGanho, INVSIM_ALCANCE, invsimDomina, invsimComBuffs, invsimCasasAtuais };')();
const FX = require('./fixtures/invasao-replays-18-12.json');
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };

t('a fixture: o caminho de 61 casas e o boss a 1,887 s por casa com o Slow', () => {
    assert.strictEqual(FX.path.length, 61); assert.strictEqual(FX.msSlow, 1887); assert(FX.casos.length >= 8);
    assert.deepStrictEqual([...new Set(FX.casos.map(c => c.vocation))].sort(), ['DRUID', 'KNIGHT', 'PALADIN', 'SORCERER']);
});
t('2.99.3 — invsimComBuffs: com todos = a previsão do plano; sem nenhum = boss mais rápido e dano ÷ 1,375; só um elemento conta só nele', () => {
    const cam = []; for (let i = 0; i < 20; i++) cam.push({ x: i, y: 0 });
    const A = { path: cam, ms: 2000, slow: 0.75, v: { KNIGHT: { pos: { x: 10, y: 1 }, kit: [{ nome: 'f', cd: 2000, alcance: 30, dano: 137.5, elem: 'COMBAT_FIREDAMAGE' }], ataque: null, dano: 5000 }, PALADIN: { pos: { x: 9, y: 1 }, kit: [], ataque: { alcance: 30, dano: 137.5, elem: 'COMBAT_PHYSICALDAMAGE' }, dano: 1000 } } };
    const slow = { tipo: 'slow', fator: 0.75 }, dano = { tipo: 'dano', fator: 1.1 }, fogo = { tipo: 'dano_elemental', elemento: 'fire', fator: 1.25 }, fis = { tipo: 'dano_elemental', elemento: 'physical', fator: 1.25 };
    const cheio = M.invsimComBuffs(A, [slow, dano, fogo, fis]); assert.deepStrictEqual([cheio.total, cheio.v.KNIGHT, cheio.v.PALADIN, cheio.ms], [6000, 5000, 1000, 2000]);
    const nada = M.invsimComBuffs(A, []); assert.strictEqual(nada.ms, 1500);
    assert(Math.abs(nada.v.KNIGHT / 5000 - 0.75 / 1.375) < 0.01, 'Cavaleiro ' + nada.v.KNIGHT); assert(Math.abs(nada.v.PALADIN / 1000 - 0.75 / 1.375) < 0.01);
    const so = M.invsimComBuffs(A, [slow, dano, fogo]); assert.strictEqual(so.v.KNIGHT, 5000); assert.strictEqual(so.v.PALADIN, 800);
    assert.strictEqual(M.invsimComBuffs(A, null), null);
});
t('2.99.21 — invsimCasasAtuais: vocação sem dano no plano (aparelho novo) ou casa que saiu do mapa não mantém as casas velhas', () => {
    const path = []; for (let x = 0; x <= 20; x++) path.push({ x, y: 6 });
    const atq = { alcance: 7, dano: 100 }, e = (x, dano) => ({ pos: { x, y: 5 }, kit: [], ataque: dano ? atq : null, dano });
    const casas = (x) => ({ PALADIN: { x: 11, y: 5 }, DRUID: { x, y: 5 } }), lista = [{ x: 11, y: 5 }, { x: 10, y: 5 }, { x: 0, y: 5 }];
    const A = (d) => ({ path, ms: 1000, v: { PALADIN: e(11, 1000), DRUID: e(10, d) } });
    assert.strictEqual(M.invsimCasasAtuais(A(0), casas(0), 0, lista), null, '29/12: dava 1 e o Druida ficava em 0,5');
    assert.strictEqual(M.invsimCasasAtuais(A(1000), casas(9), 0, lista), null, 'casa fora do mapa de hoje');
    assert.strictEqual(M.invsimCasasAtuais(A(1000), casas(10), 0, lista), 1);
    assert(M.invsimCasasAtuais(A(1000), casas(0), 0, lista) < 0.99);
});
t('2.99.17 — invsimCasasAtuais: casas do preset que rendem igual = 1; longe do boss cai; repetida, faltando ou fora do Train Party = null', () => {
    const cam = []; for (let i = 0; i < 20; i++) cam.push({ x: i, y: 0 });
    const A = { path: cam, ms: 2000, v: { KNIGHT: { pos: { x: 10, y: 1 }, kit: [{ nome: 'f', cd: 2000, alcance: 3, dano: 100 }], ataque: null, dano: 5000 }, PALADIN: { pos: { x: 9, y: 1 }, kit: [{ nome: 'g', cd: 2000, alcance: 30, dano: 100 }], ataque: null, dano: 1000 } } };
    const f = (k, p, lim) => M.invsimCasasAtuais(A, { KNIGHT: k && { x: k[0], y: k[1] }, PALADIN: p && { x: p[0], y: p[1] } }, lim);
    assert.strictEqual(f([10, 1], [9, 1]), 1); assert.strictEqual(f([11, 1], [8, 1]), 1, 'outra casa, mesmo dano');
    assert(f([0, 1], [9, 1]) < 0.8, 'na ponta do caminho alcança menos'); assert.strictEqual(f([9, 1], [9, 1]), null); assert.strictEqual(f(null, [9, 1]), null);
    assert.strictEqual(f([11, 1], [5, 1], 19), null, 'fora do Train Party'); assert.strictEqual(f([11, 1], [8, 1], 19), 1); assert.strictEqual(M.invsimCasasAtuais(null, null), null);
});
t('2.87.2 — velocidade por boss: Arachir 469 ms/casa (625 com o Slow, replay de 24/12); nome desconhecido = null', () => {
    assert.strictEqual(Math.round(M.invsimMsBase('Arachir the Ancient One') / 0.75), 625);
    assert.strictEqual(Math.round(M.invsimMsBase('Zushuka') / 0.75), 1819);
    assert.strictEqual(M.invsimMsBase('Thraw'), 574); assert.strictEqual(M.invsimMsBase('necropharus'), 656);
    assert.strictEqual(M.invsimMsBase('Boss Novo'), null); assert.strictEqual(M.invsimMsBase(''), null);
});
t('2.87.2 — invsimCavPerto: casa ao alcance do Paladino, livre, a de mais dano; null se a atual já serve', () => {
    const cam = []; for (let i = 0; i < 12; i++) cam.push({ x: i, y: 0 });
    const o = { path: cam, ms: 2000, casas: [{ x: 1, y: 1 }, { x: 8, y: 1 }, { x: 9, y: 3 }, { x: 10, y: 1 }], ocupadas: ['10,1'], alvo: { x: 10, y: 1 }, lim: 19, kit: [{ nome: 'g', cd: 2000, alcance: 1, dano: 10 }], ataque: null, atual: { x: 1, y: 1 } };
    const r = M.invsimCavPerto(o); assert.deepStrictEqual(r.pos, { x: 8, y: 1 }); assert(r.dano > 0);
    assert.strictEqual(M.invsimCavPerto(Object.assign({}, o, { atual: { x: 8, y: 1 } })), null);
    assert.strictEqual(M.invsimCavPerto(Object.assign({}, o, { casas: [{ x: 1, y: 1 }] })), null);
});
t('2.87.2 — invsimGanhoNaJanela: o preset regravado depois da janela não conta o equipamento duas vezes', () => {
    const a = { PALADIN: 5 }, b = { PALADIN: 9 };
    assert.strictEqual(M.invsimGanhoNaJanela({ t: 200, v: b, ant: [{ t: 50, v: a }] }, 100), a);
    assert.strictEqual(M.invsimGanhoNaJanela({ t: 50, v: a }, 100), a);
    assert.strictEqual(M.invsimGanhoNaJanela({ t: 200, v: b }, 100), b);
    assert.deepStrictEqual(M.invsimGanhoNaJanela(null, 100), {});
});
t('2.92.1 — invsimAnotaGanho: imbuir a peça já presa anota na hora; sem mudança fica a hora antiga e o histórico não se perde', () => {
    const r1 = M.invsimAnotaGanho(null, { _r: 2, DRUID: 9.52 }, 10), r2 = M.invsimAnotaGanho(r1, { _r: 2, DRUID: 19.42 }, 50);
    assert.strictEqual(M.invsimAnotaGanho(r2, { _r: 2, DRUID: 19.44 }, 200), r2, 'igual: nada muda');
    assert.strictEqual(M.invsimGanhoNaJanela(r2, 100).DRUID, 19.42, 'a janela das 100 já tinha o imbuement');
    assert.strictEqual(M.invsimGanhoNaJanela(r2, 40).DRUID, 9.52);
    let r = r2; for (let i = 0; i < 9; i++) r = M.invsimAnotaGanho(r, { DRUID: 30 + i }, 300 + i); assert.strictEqual(r.ant.length, 5);
});
t('lançamentos: o simulador repete, magia a magia, o que o jogo lançou no boss nos replays', () => {
    for (const c of FX.casos) {
        const r = M.invsimJanela({ path: FX.path, ms: c.ms, pos: c.pos, kit: c.kit, ataque: c.ataque ? Object.assign({ fase: 1000 }, c.ataque) : null }); // nesses replays o golpe caiu nos segundos ímpares
        for (const [s, q] of Object.entries(c.casts)) assert.strictEqual(r.casts[s] || 0, q, `${c.vocation} @${c.pos.x},${c.pos.y} ${s}`);
    }
});
t('lançamentos e HORAS do Arachir (24/12, 625 ms/casa): sem tique fixo de 2 s, a magia sai quando o boss entra no alcance', () => {
    const F2 = require('./fixtures/invasao-replays-24-12.json');
    assert.strictEqual(F2.casos.length, 12);
    for (const c of F2.casos) {
        const kit = c.kit.map(k => Object.assign({}, k, { areaJogo: M.invsimAreaDoJogo(k, F2.areas) }));
        const o = { path: F2.path, ms: F2.ms, pos: c.pos, kit, log: true };
        assert.deepStrictEqual(M.invsimJanela(o).lista, c.lista, c.vocation + ' @' + c.pos.x + ',' + c.pos.y);
        if (c.golpes) assert.strictEqual(M.invsimJanela(Object.assign({ ataque: { alcance: c.vocation === 'KNIGHT' ? 1 : 7, dano: 1, fase: c.fase } }, o)).casts.Ataque, c.golpes, c.vocation + ' golpes da arma');
    }
});
t('golpe da arma sem a fase: a média das 20 fases possíveis', () => {
    const cam = []; for (let i = 0; i < 61; i++) cam.push({ x: i, y: 0 });
    const o = { path: cam, ms: 625, pos: { x: 20, y: 3 }, kit: [] }; let s = 0;
    for (let f = 0; f < 2000; f += 100) s += M.invsimJanela(Object.assign({ ataque: { alcance: 7, dano: 10, fase: f } }, o)).dano;
    assert(Math.abs(M.invsimJanela(Object.assign({ ataque: { alcance: 7, dano: 10 } }, o)).dano - s / 20) < 1e-6);
});
t('invsimGolpeGuardado: o último medido passa para o boss seguinte; sem medida, a varinha do corpo; sem nada, null', () => {
    assert.deepStrictEqual(M.invsimGolpeGuardado({ d: 110, el: 'COMBAT_ICEDAMAGE', g: 10 }, null, 0), { d: 110 / 1.1, el: 'COMBAT_ICEDAMAGE' });
    const w = M.invsimGolpeGuardado(null, { de: 80, ate: 100, tipo: 'fire' }, 0);
    assert.strictEqual(w.el, 'COMBAT_FIREDAMAGE'); assert(Math.abs(w.d - 90 * 1.196) < 1e-9);
    assert.strictEqual(M.invsimGolpeGuardado(null, null, 5), null); assert.strictEqual(M.invsimGolpeGuardado({ d: 0 }, {}, 0), null);
});
t('dano: a soma da janela fica a ±2 % do dano real no boss', () => {
    let real = 0, prev = 0;
    for (const c of FX.casos) { real += c.danoBoss; prev += M.invsimJanela({ path: FX.path, ms: c.ms, pos: c.pos, kit: c.kit, ataque: c.ataque }).dano; }
    assert(Math.abs(prev - real) / real < 0.02, `previsto ${Math.round(prev)} × real ${real}`);
});
t('ritmo: um lançamento a cada 2 s; recarga própria respeitada; o ataque da arma a cada 2 s', () => {
    const path1 = []; for (let i = 0; i < 10; i++) path1.push({ x: i, y: 0 });
    const r = M.invsimJanela({ path: path1, ms: 2000, pos: { x: 5, y: 1 }, kit: [{ nome: 'longa', cd: 8000, alcance: 99, dano: 100 }, { nome: 'curta', cd: 2000, alcance: 99, dano: 10 }], ataque: { alcance: 99, dano: 1 } });
    // 20 s de janela: 10 tiques de magia (0, 2, …, 18 s); a longa em 0, 8 e 16 s; a curta nos outros 7; 10 ataques (um a cada 2 s)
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
/* todas as listas ordenadas de 1 a 4, sem corte: a régua da busca */
const forcaBruta = (o) => (o.casas || []).map(pos => {
    let m = M.invsimJanela({ path: o.path, ms: o.ms, pos, kit: [], ataque: o.ataque }).dano;
    const rec = (kit) => { if (kit.length) m = Math.max(m, M.invsimJanela({ path: o.path, ms: o.ms, pos, kit, ataque: o.ataque }).dano); if (kit.length < 4) for (const k of o.cands) if (!kit.includes(k)) rec(kit.concat(k)); };
    rec([]); return m;
}).sort((a, b) => b - a);
t('busca exata: em cada casa, o mesmo dano da força bruta (recarga própria, de grupo e de foco; alcances e velocidades diferentes)', () => {
    const cands = [
        { nome: 'foco', cd: 40000, gcd: 4000, g2: 'focus', cd2: 40000, alcance: 4, dano: 1867 }, { nome: 'foco2', cd: 40000, gcd: 4000, g2: 'focus', cd2: 40000, alcance: 5, dano: 1551 },
        { nome: 'ultimate', cd: 30000, gcd: 2000, g2: 'ult', cd2: 30000, alcance: 3, dano: 1062 }, { nome: 'onda', cd: 8000, gcd: 2000, alcance: 5, dano: 1038 },
        { nome: 'strong', cd: 8000, gcd: 2000, g2: 'special', cd2: 8000, alcance: 3, dano: 686 }, { nome: 'onda2', cd: 4000, gcd: 2000, alcance: 4, dano: 680 },
        { nome: 'sd', cd: 2000, gcd: 2000, alcance: 7, dano: 500 }, { nome: 'runa', cd: 2000, gcd: 2000, alcance: 99, dano: 436 }, { nome: 'runa2', cd: 2000, gcd: 2000, alcance: 99, dano: 410 }];
    const casas = FX.casos.map(c => c.pos).filter((p, i, l) => l.findIndex(q => q.x === p.x && q.y === p.y) === i).slice(0, 5);
    for (const ms of [625, 875, 1887]) for (const ataque of [null, { alcance: 7, dano: 149 }]) {
        const o = { path: FX.path, ms, casas, cands, ataque, top: 99 }, a = M.invsimMelhor(o).map(x => Math.round(x.dano)), b = forcaBruta(o).map(Math.round);
        assert.deepStrictEqual(a, b, `ms ${ms}`);
    }
});
t('busca: sem limite de 8 candidatas — a 9ª em dano entra quando é ela que faz a melhor barra', () => {
    const cam = []; for (let i = 0; i < 20; i++) cam.push({ x: i, y: 0 });
    // 8 magias fortes da mesma recarga de foco (só uma sai) e uma mais fraca de 4 s
    const cands = []; for (let i = 0; i < 8; i++) cands.push({ nome: 'foco' + i, cd: 40000, gcd: 2000, g2: 'focus', cd2: 40000, alcance: 99, dano: 1000 + i });
    cands.push({ nome: 'curta', cd: 4000, gcd: 2000, alcance: 99, dano: 700 }, { nome: 'runa', cd: 2000, gcd: 2000, alcance: 99, dano: 100 });
    const r = M.invsimMelhor({ path: cam, ms: 1000, casas: [{ x: 5, y: 1 }], cands, ataque: null })[0];
    assert.deepStrictEqual(r.kit.slice(0, 3).map(k => k.nome), ['foco7', 'curta', 'runa']);
    assert.strictEqual(r.kit.length, 4); assert.strictEqual(Object.keys(r.casts).length, 3); // o 4º slot é só reserva (dono, 13/10: 4 slots preenchidos)
    assert(!('vis' in r.kit[0]), 'a barra devolvida não leva o alcance de uma casa só');
});
t('invsimDomina: magia mais forte com recarga própria não tira a mais fraca (as duas cabem na barra)', () => {
    const b = { x: 0, y: 0 }, k = (o) => Object.assign({ cd: 2000, gcd: 2000, vis: new Map([[b, true]]) }, o);
    assert.strictEqual(M.invsimDomina(k({ dano: 9, cd: 8000 }), k({ dano: 5, cd: 8000 })), false);
    assert.strictEqual(M.invsimDomina(k({ dano: 9 }), k({ dano: 5, cd: 8000 })), true);
    assert.strictEqual(M.invsimDomina(k({ dano: 9, cd: 30000, g2: 'u', cd2: 30000 }), k({ dano: 5, cd: 30000, g2: 'u', cd2: 30000 })), true);
    assert.strictEqual(M.invsimDomina(k({ dano: 9, vis: new Map([[b, false]]) }), k({ dano: 5 })), false);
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

t('2.83.5 — alcance pela matriz do jogo: Hell\'s Core é um losango de 5; onda é um cone a partir da casa à frente; runa pega de longe', () => {
    // matrizes do catálogo do jogo (CAT.areas, 19/12): 3 = centro atingido
    const L5 = [[0,0,0,0,0,1,0,0,0,0,0],[0,0,0,0,1,1,1,0,0,0,0],[0,0,0,1,1,1,1,1,0,0,0],[0,0,1,1,1,1,1,1,1,0,0],[0,1,1,1,1,1,1,1,1,1,0],[1,1,1,1,1,3,1,1,1,1,1],[0,1,1,1,1,1,1,1,1,1,0],[0,0,1,1,1,1,1,1,1,0,0],[0,0,0,1,1,1,1,1,0,0,0],[0,0,0,0,1,1,1,0,0,0,0],[0,0,0,0,0,1,0,0,0,0,0]];
    const W5 = [[1,1,1],[1,1,1],[1,1,1],[0,1,0],[0,3,0]];
    const areas = { AREA_CIRCLE5X5: { matrix: L5 }, AREA_SQUAREWAVE5: { matrix: W5 } };
    assert.strictEqual(M.invsimOffsets(L5, 0).length, 61);
    const hc = M.invsimAreaDoJogo({ name: "Hell's Core", area: 'AREA_CIRCLE5X5' }, areas);
    assert.strictEqual(hc.alcance, 5);
    const toca = (k, pos, b) => M.invsimJanela({ path: [b], ms: 1000, pos, kit: [{ nome: 'x', cd: 2000, alcance: k.alcance, areaJogo: k, dano: 1 }] }).casts.x === 1;
    assert(toca(hc, { x: 0, y: 0 }, { x: 5, y: 0 }), '(5,0) no losango'); assert(toca(hc, { x: 0, y: 0 }, { x: 3, y: 2 }), '(3,2): 3+2 = 5');
    assert(!toca(hc, { x: 0, y: 0 }, { x: 3, y: 3 }), '(3,3): 6 > 5 fica fora');
    const ew = M.invsimAreaDoJogo({ name: 'Energy Wave', area: 'AREA_SQUAREWAVE5', needDirection: true }, areas);
    assert.strictEqual(ew.alcance, 5);
    assert(toca(ew, { x: 0, y: 0 }, { x: 5, y: 1 }), 'direita: 5 à frente, 1 de lado'); assert(toca(ew, { x: 0, y: 0 }, { x: 0, y: -3 }), 'para cima');
    assert(!toca(ew, { x: 0, y: 0 }, { x: 2, y: 2 }), 'diagonal 2,2 fora do cone'); assert(!toca(ew, { x: 0, y: 0 }, { x: 6, y: 0 }), '6 à frente: fora');
    const av = M.invsimAreaDoJogo({ name: 'avalanche rune', area: 'AREA_CIRCLE5X5', isRune: true }, areas);
    assert(toca(av, { x: 0, y: 0 }, { x: 15, y: 9 }), 'runa de área mira o boss de qualquer casa');
    assert.strictEqual(M.invsimDir({ x: 0, y: 0 }, { x: 2, y: -2 }), 1, '|dx| ≥ |dy| → para o lado');
    assert.strictEqual(M.invsimAlcance({ name: 'Brutal Strike', range: 1 }, 'KNIGHT', 7), 1, 'o range do catálogo vale');
});

t('2.83.5 — recarga de grupo: ultimate de foco segura o tique seguinte (4 s) e trava as outras do foco por 40 s', () => {
    const path = Array.from({ length: 30 }, () => ({ x: 1, y: 0 }));
    const kit = [{ nome: 'HC', cd: 40000, gcd: 4000, g2: 'focus', cd2: 40000, alcance: 3, dano: 10 },
                 { nome: 'RS', cd: 40000, gcd: 4000, g2: 'focus', cd2: 40000, alcance: 3, dano: 10 },
                 { nome: 'SD', cd: 2000, alcance: 7, dano: 1 }];
    const r = M.invsimJanela({ path, ms: 2000, pos: { x: 0, y: 0 }, kit });
    // 60 s: HC em 0 e 40 s (RS travada pelo foco); SD nos outros tiques, menos os 2 que o HC segura
    assert.strictEqual(r.casts.HC, 2); assert.strictEqual(r.casts.RS || 0, 0); assert.strictEqual(r.casts.SD, 30 - 2 - 2);
});

t('2.83.4 — invsimComparar: real × previsto por personagem; sem projeção = null', () => {
    const c = M.invsimComparar({ total: 200, v: { KNIGHT: 50, PALADIN: 150 } }, { totalBoss: 180, boss: { KNIGHT: 60, PALADIN: 120 } });
    assert.strictEqual(c.razao, 0.9); assert.strictEqual(c.porVoc.KNIGHT.razao, 1.2); assert.strictEqual(c.porVoc.PALADIN.real, 120);
    assert.strictEqual(M.invsimComparar(null, { totalBoss: 1 }), null); assert.strictEqual(M.invsimComparar({ total: 0 }, { totalBoss: 1 }), null);
});

// 2.83.7 — a busca em pedaços (o jogo travava 2,6 s com a busca inteira de uma vez): o mesmo resultado, soltando o navegador
(async () => {
    const nome = '2.83.7 — invsimMelhorAsync: mesmo resultado da busca inteira, e solta a linha (folga chamada a cada lote)';
    try {
        let chamadas = 0, soltou = 0;
        const folga = () => { chamadas++; if (chamadas % 2) return null; soltou++; return new Promise(r => setImmediate(r)); };
        for (const v of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) {
            const c = FX.casos.find(x => x.vocation === v), casas = FX.casos.map(x => x.pos);
            const o = { path: FX.path, ms: c.ms, casas, cands: c.kit, ataque: c.ataque, top: 12 };
            const a = M.invsimMelhor(o), b = await M.invsimMelhorAsync(o, folga);
            assert.deepStrictEqual(b.map(x => [x.pos, x.kit.map(k => k.nome), Math.round(x.dano)]), a.map(x => [x.pos, x.kit.map(k => k.nome), Math.round(x.dano)]), v);
        }
        assert(chamadas > 0 && soltou > 0, `folga chamada ${chamadas}× e soltou ${soltou}×`);
        n++; console.log('ok  ', nome);
    } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; }
    console.log(`\n${n} testes ok${process.exitCode ? ' · FALHARAM' : ''}`);
})();
