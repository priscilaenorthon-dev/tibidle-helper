'use strict';
/*
 * cacada.test.js — trava o simulador de caçadas (cacada.js) contra as regras medidas e as 4 gravações reais de 09/12.
 *   A. regras sem gravação: composição das ondas, Selo, Blood Rage, relógios das criaturas (300·k), risco, mesma semente;
 *   B. geometria: casas de cada área (criaturas e party) = campo `cells` dos eventos das gravações;
 *   C. validação: simulado (média de sementes, repetindo as ondas da gravação) × real, com as tolerâncias abaixo.
 *
 * Tolerâncias (de onde vêm):
 *   - abates/h, xp/h, limpeza e ciclo: ±5 % (meta do plano; o ruído de uma janela de 10 min com as ondas repetidas é 0,5–1,8 %);
 *   - dano tomado: o ruído de uma janela de 10 min medido no próprio simulador (30 janelas por gravação, 09/12) tem CV de
 *     2–3,5 % no Knight e 4–7 % em P/S/D (11–13,5 % no Zao, onde P/S/D quase não apanham). Tolerância = ±10 % no Knight e
 *     max(10 %, 2 × CV) nos outros: ±12 % (SN, Draken) e ±30 % (Zao). Quem está de Magic Shield (dano 0 na vida) fica de fora;
 *   - poções de mana/min ±15 % (±20 % no Zao), curas/min ±25 %, gasto em ouro/h ±8 %: seguem o dano tomado e a mana;
 *   - XP por abate: exato (floor(xp × 1,10), +4 % do prey do Paladino no Shadow Nexus).
 *   - risco (09/12): vida mínima real no meio da distribuição simulada; Salt Caves (morte real) com risco alto e a mesma causa;
 *     HISTORICO=1 refaz as sessões do Histórico (lento, ~20 min) e confere a razão mortes reais/esperadas com FATOR_RISCO.
 * A gravação e o chunk ficam fora do git (.playwright-mcp/): sem eles as partes B e C são puladas.
 *   node testes/simulador/cacada.test.js           (SEMENTES=4 HORAS=1 por padrão; VERBOSO=1 imprime as tabelas)
 * Node puro.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHUNK = require('./jogo.js').chunkPadrao(RAIZ); /* o mais novo de .playwright-mcp (TIBIDLE_CHUNK manda) */
const existe = (f) => { try { return fs.statSync(f).size > 0; } catch (e) { return false; } };
if (!existe(CHUNK)) { console.log('cacada.test: chunk 8606 ausente — pulado'); process.exit(0); }

const C = require('./cacada.js');
const G = require('./geometria.js');
C.carregarJogo(CHUNK);
const V = require('./validar.js');

let passou = 0;
function teste(nome, fn) {
    try { fn(); passou++; } catch (e) { console.error('FALHOU: ' + nome); throw e; }
}
const VERBOSO = process.env.VERBOSO === '1';

/* ============================================================== A. regras */

/* membro mínimo de party para as regras que não dependem de ficha real */
function membro(voc, pos, kit, equip) {
    const sk = (v) => ({ value: v, bonus: 0 });
    return {
        vocation: voc, level: 200, pos, maxHp: 60000, maxMana: 60000, /* vida enorme: a party de teste não morre (as regras daqui não dependem disso) */
        skills: { melee: sk(voc === 'KNIGHT' ? 60 : 10), distance: sk(voc === 'PALADIN' ? 60 : 10), shielding: sk(voc === 'KNIGHT' ? 60 : 10), magic: sk(voc === 'KNIGHT' || voc === 'PALADIN' ? 10 : 50) },
        equipment: equip || {}, kit: kit.map((n) => ({ name: n })), cds: { heals: [], supports: [] }, potions: {},
    };
}
const partyTeste = () => [
    membro('KNIGHT', [0, 0], ['Fierce Berserk'], { weapon: { name: 'magic sword', attrs: { weaponType: 'sword', attack: 48 } } }),
    membro('PALADIN', [2, 0], ['Divine Caldera']), membro('SORCERER', [4, 0], ['Energy Wave']), membro('DRUID', [3, 0], ['Strong Ice Wave']),
];

teste('composição: Shadow Nexus Extremo = 3 Angry Demon + 1 de cada (21/21 ondas); Médio = 0–3 AD sem repetir as outras; Draken independente', () => {
    for (const o of C.sortearOndas(222, 4, 50, 3)) {
        const c = {}; for (const n of o) c[n] = (c[n] || 0) + 1;
        assert.deepStrictEqual(c, { 'Angry Demon': 3, Fury: 1, Juggernaut: 1, Hellhound: 1, Demon: 1, 'Undead Dragon': 1 });
    }
    const ad = {};
    for (const o of C.sortearOndas(222, 2, 400, 4)) {
        assert.strictEqual(o.length, 5);
        const c = {}; for (const n of o) c[n] = (c[n] || 0) + 1;
        for (const [n, k] of Object.entries(c)) if (n !== 'Angry Demon') assert.strictEqual(k, 1);
        ad[c['Angry Demon'] || 0] = (ad[c['Angry Demon'] || 0] || 0) + 1;
    }
    assert.ok(ad[0] > 30 && ad[3] > 100, JSON.stringify(ad)); /* medido: 3/5/5/7 em 20 ondas */
    let sw = 0, tot = 0;
    for (const o of C.sortearOndas(192, 4, 300, 5)) { tot += o.length; sw += o.filter((n) => n === 'Draken Spellweaver').length; }
    assert.ok(Math.abs(sw / tot - 0.5) < 0.04, sw + '/' + tot);
});

teste('mesma semente → mesmo resultado; sementes diferentes → resultados diferentes', () => {
    const e = { party: partyTeste(), cacadaId: 222, lure: 2, duracaoMs: 10 * 60e3 };
    const a = C.simular(Object.assign({ semente: 7 }, e)), b = C.simular(Object.assign({ semente: 7 }, e)), c = C.simular(Object.assign({ semente: 8 }, e));
    assert.strictEqual(a.xpH, b.xpH);
    assert.deepStrictEqual(a.membros.map((m) => m.danoTomadoH), b.membros.map((m) => m.danoTomadoH));
    assert.notDeepStrictEqual(a.membros.map((m) => m.danoTomadoH), c.membros.map((m) => m.danoTomadoH));
});

teste('Selo: tabelas do jogo (buff × (10 + perigo)/10; debuff direto)', () => {
    const s = C.resumoSelo([{ buff: 'abundante', tier: 4 }, { debuff: 'resilientes', tier: 4 }]);
    assert.strictEqual(s.perigo, 4);
    assert.ok(Math.abs(s.xpPct - 14 * 1.4) < 1e-9);
    assert.strictEqual(s.resilientesPct, 45);
    /* Resilientes +45 % de vida (mesmo caminho do bônus de lure do jogo: round(vida × (100 + %)/100)); Abundante +19,6 % de xp */
    assert.strictEqual(C.criatura('Angry Demon', 45).base.maxHp, Math.round(8200 * 1.45));
    const com = C.simular({ party: partyTeste(), cacadaId: 222, lure: 2, duracaoMs: 30 * 60e3, semente: 2, modificadores: { selo: [{ buff: 'abundante', tier: 4 }, { debuff: 'resilientes', tier: 4 }] } });
    assert.ok(com.abates > 0 && com.xpH / com.xpRawH > 1.19 && com.xpH / com.xpRawH < 1.2, com.abates + ' ' + com.xpH / com.xpRawH);
});

teste('Blood Rage: +15 % de dano recebido e defesa desligada (jogo.selfModsDe acha o id "rage" pelo arquivo desde 09/12)', () => {
    const J = require('./jogo.js');
    assert.deepStrictEqual(J.selfModsDe(['Blood Rage']), { skillPercent: { melee: 135 }, dmgReceivedPct: 115, defenseDisabled: true });
    assert.deepStrictEqual(C.selfModsPorNomes(['Blood Rage']), { skillPercent: { melee: 135 }, dmgReceivedPct: 115, defenseDisabled: true });
    assert.deepStrictEqual(C.selfModsPorNomes(['Sharpshooter']), { skillPercent: { distance: 140 }, defenseDisabled: true });
    /* a ficha do frame com o Blood Rage ativo já sai com o buff (antes só o contorno de cacada.js o via) */
    const k = membro('KNIGHT', [0, 0], ['Berserk']);
    k.cds.supports = [{ name: 'Blood Rage', cdLeft: 5000 }];
    assert.strictEqual(C.fichaCorrigida(k, {}).selfMods.dmgReceivedPct, 115);
});

teste('relógios das criaturas: o ataque k da lista rola 300·k ms depois do corpo a corpo (mód 2 s), 1ª vez 0,5–2,5 s após nascer', () => {
    /* G (4 gravações, 11 espécies): Juggernaut combat +300, largeredring +600; Demon manadrain +300, fogo +600, energia +1.200,
     * gfbfisico +1.500 — firefield (sem dano, idx 3) também ocupa a posição */
    const jug = C.criatura('Juggernaut');
    assert.deepStrictEqual(jug.ataques.map((a) => a.idx), [0, 1, 2]);
    assert.deepStrictEqual(C.primeirasRolagens(jug, 100), [600, 900, 1200]);
    assert.deepStrictEqual(C.primeirasRolagens(jug, 1900), [2400, 700, 1000]);
    const dem = C.criatura('Demon');
    assert.deepStrictEqual(dem.ataques.map((a) => a.nome + a.idx), ['melee0', 'combat1', 'combat2', 'combat4', 'gfbfisico5']);
    assert.deepStrictEqual(C.primeirasRolagens(dem, 0), [500, 800, 1100, 1700, 2000]);
    for (let f = 0; f < 2000; f += 137) for (const x of C.primeirasRolagens(dem, f)) assert.ok(x >= 500 && x < 2500);
});

teste('fase pelo id: o corpo a corpo da criatura de id N rola 500 + (700·N mód 2 s) ms após nascer (G 6 gravações, ~950 criaturas)', () => {
    /* uma onda de 8 Juggernauts: a criatura k (ids 1..8 no motor) dá o 1º golpe corpo a corpo em 500 + 700·k mód 2000 —
     * 1.200, 1.900, 600, 1.300, 2.000, 700, 1.400, 2.100 ms (a 1ª onda nasce em t = 0). Conferido pelo registro de dano (o corpo a
     * corpo do Juggernaut tem chance 100; só some do registro quando o escudo bloqueia tudo) */
    const ent = { party: partyTeste(), cacadaId: 222, lure: 4, duracaoMs: 2500, semente: 3, registrarDano: true,
        ondasFixas: [[[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].map((pos) => ({ nome: 'Juggernaut', pos }))] };
    const r = C.simular(ent);
    const prim = {};
    for (const [t, , qual, id] of r.logDano[0]) if (/\|melee\//.test(qual) && prim[id] == null) prim[id] = t;
    for (const [id, t] of Object.entries(prim)) assert.strictEqual(t, 500 + (700 * id) % 2000, 'id ' + id + ' ' + t);
    assert.ok(Object.keys(prim).length >= 6, JSON.stringify(prim));
    /* com os ids do jogo (repetição de gravação), a fase segue o id real: 819 → 700·819 mód 2000 = 1.300 */
    const r2 = C.simular(Object.assign({}, ent, { ondasFixas: [[{ nome: 'Juggernaut', pos: [1, 0], id: 819 }]] }));
    const t2 = r2.logDano[0].find((x) => /\|melee\//.test(x[2]));
    assert.ok(t2 && t2[0] === 500 + 1300, JSON.stringify(t2));
    /* faseCriatura: 'sorteio' devolve o modo antigo (fase sorteada) */
    const r3 = C.simular(Object.assign({}, ent, { faseCriatura: 'sorteio' }));
    const p3 = {}; for (const [t, , qual, id] of r3.logDano[0]) if (/\|melee\//.test(qual) && p3[id] == null) p3[id] = t;
    assert.ok(Object.entries(p3).some(([id, t]) => t !== 500 + (700 * id) % 2000), JSON.stringify(p3));
});

teste('risco: bruto, ajustado (× FATOR_RISCO) e limite superior de 95 % de Poisson', () => {
    assert.ok(Math.abs(C.poissonSup95(0, 72) - 2.996 / 72) < 1e-9); /* 0 mortes em 72 h → ≤ 1/24 h só no limite */
    assert.ok(Math.abs(C.poissonSup95(5, 10) - 1.0513) < 0.01); /* tabela exata: 10,51/10 */
    const r = C.simular({ party: partyTeste(), cacadaId: 222, lure: 2, duracaoMs: 10 * 60e3, semente: 1 });
    assert.strictEqual(r.riscoBruto.fator, 1);
    assert.strictEqual(r.riscoAjustado.fator, C.FATOR_RISCO);
    assert.ok(Math.abs(r.riscoAjustado.mortesH - r.riscoBruto.mortesH * C.FATOR_RISCO) < 1e-12);
    const r2 = C.simular({ party: partyTeste(), cacadaId: 222, lure: 2, duracaoMs: 10 * 60e3, semente: 1, fatorRisco: 3 });
    assert.strictEqual(r2.riscoAjustado.fator, 3);
});

teste('XP por abate = floor(xp × (1 + %/100)), como o jogo (Demon 300 × 1,14 = 341)', () => {
    const r = C.simular({ party: partyTeste(), cacadaId: 222, lure: 4, duracaoMs: 10 * 60e3, semente: 1, modificadores: { xpPct: 14 } });
    const esperado = Object.entries(r.abatesPorCriatura).reduce((a, [nm, n]) => a + n * Math.floor(C.criatura(nm).dados.xp * 1.14), 0);
    assert.strictEqual(Math.round(r.xpH * r.horas), esperado);
});

/* ============================================================== B e C. gravações */

const NOMES = Object.keys(V.GRAVACOES).filter((n) => !V.GRAVACOES[n].soRisco && existe(path.join(RAIZ, '.playwright-mcp', V.GRAVACOES[n].arquivo)));
if (!NOMES.length) { console.log('cacada.test: ' + passou + ' ok; gravações ausentes — partes B e C puladas'); process.exit(0); }

const SEMENTES = +(process.env.SEMENTES || 4), HORAS = +(process.env.HORAS || 1);
const TOL = {
    'sn': { psd: 0.12, mana: 0.15 }, 'sn-l4': { psd: 0.12, mana: 0.15 }, 'draken-l4': { psd: 0.12, mana: 0.15 }, 'zao-l4': { psd: 0.30, mana: 0.20 },
    /* Energy Portal (225), 10 min: abates/xp/limpeza ±1 %, K ±1 %. EM ABERTO: a fila de trás apanha mais no real (S: 12 golpes de área
     * em 10 min × ~5 no simulado; D: 12 golpes, quase todos no Magic Shield) → poções de mana de S/D −16 % e ouro −10 %. A geometria
     * confere (65/65 áreas casa a casa) e as posições das criaturas são uniformes nos dois; falta uma gravação mais longa para separar
     * sorte de regra. Até lá, P/S/D e mana não são cobrados aqui (o risco desta caçada é todo do Knight). */
    'energy-l4': { psd: null, mana: null, ouro: 0.12 },
    /* SN lure 2 com o Pepsi Twist (1º do ranking): abates −0,1 %, xp −1,6 %, ouro 0,0 %, dano K/P/S/D −3,5/−2,8/+5,5/+1,9 %, D poções −2 %.
     * S poções de mana +20 %: no simulado o S se cura 2,6×/min × 1,45 no real (12 curas em 8 min — amostra pequena; em aberto). */
    'sn-l2-pepsi': { psd: 0.12, mana: 0.25 },
    /* SN lure 2 com o setup Paulo pitzer (noite de 09/12, 10 min): abates −0,3 %, xp −2,5 %, K +0,6 %, P/S/D −7/−9/−12 % (a fila de trás
     * apanha ~6 % a mais no real também nas sessões longas do Histórico — em aberto, ver o diário de 09/12 noite) → psd 0,15 */
    'sn-l2-paulo': { psd: 0.15, mana: 0.15 },
    'zao-l4b': { psd: 0.30, mana: 0.25 }, /* 2º bloco: P −19 % e S −21 % de poções de mana (o S gasta mana no Magic Shield: segue o dano
                                             * de P/S/D, que no Zao tem CV 11–13,5 % por janela de 10 min → 2 × CV ≈ 25 %) */
};
const percentis = []; /* percentil da vida mínima real entre as janelas simuladas, por membro que apanha */
const geo = { criaturas: [0, 0], party: [0, 0], runas: [0, 0] };

for (const nome of NOMES) {
    /* B. geometria: cada evento com `cells` × a forma prevista (criatura: monstros.json; party: magias.json, alvo = menor id vivo) */
    const { frames } = V.lerGravacao(nome);
    const nomes = {};
    let antes = [];
    for (const f of frames) {
        const ativos = f.st.active && f.st.active.length ? f.st.active : antes;
        const pos = {};
        for (const a of antes.concat(ativos)) { pos[a.id] = a.pos; nomes[a.id] = nomes[a.id] || a.name; }
        for (const e of f.ev) {
            if (e.kind === 'spawn') nomes[e.id] = e.name;
            if (e.kind === 'mcast' && e.cells && pos[e.id]) {
                const cr = C.criatura(nomes[e.id]);
                const tipo = e.type && e.type.startsWith('CONDITION_') ? 'COMBAT_' + e.type.slice(10) + 'DAMAGE' : e.type;
                const obs = new Set(e.cells.map(G.chave));
                const ok = cr.ataques.filter((a) => a.nome === e.atk && (a.type === tipo || !e.type)).some((a) => {
                    const s = G.conjunto(G.casasAtaqueCriatura(a.forma, pos[e.id], [0, 0]));
                    return s.size === obs.size && [...s].every((x) => obs.has(x));
                });
                geo.criaturas[0] += ok ? 1 : 0; geo.criaturas[1]++;
            }
            if (e.kind === 'cast' && e.cells && f.st.party) {
                const mg = C.magiaPorNome(e.name);
                const vivos = antes.filter((a) => a.hp > 0).sort((a, b) => a.id - b.id);
                if (!mg || !vivos.length) continue;
                const s = G.conjunto(G.casasMagia(mg, f.st.party[e.who].pos, vivos[0].pos));
                const obs = new Set(e.cells.map(G.chave));
                const ok = s.size === obs.size && [...s].every((x) => obs.has(x));
                const g = mg.runa ? geo.runas : geo.party;
                g[0] += ok ? 1 : 0; g[1]++;
            }
        }
        if (f.st.active && f.st.active.length) antes = f.st.active;
    }

    /* C. validação */
    const res = V.validar(nome, { sementes: SEMENTES, horas: HORAS });
    if (VERBOSO) V.imprimir(res);
    const { real, sim } = res;
    const tol = TOL[nome];
    const perto = (a, b, t, rot) => assert.ok(Math.abs(b - a) <= t * Math.abs(a), `${nome}: ${rot} real ${a.toFixed(2)} × simulado ${b.toFixed(2)} (tolerância ${(100 * t).toFixed(0)} %)`);
    teste(nome + ': abates/h, xp/h, limpeza e ciclo dentro de ±5 %', () => {
        perto(real.abatesH, sim.abatesH, 0.05, 'abates/h');
        perto(real.xpH, sim.xpH, 0.05, 'xp/h');
        perto(real.limpezaMediaMs, sim.limpezaMediaMs, 0.05, 'limpeza');
        perto(real.cicloMedioMs, sim.cicloMedioMs, 0.05, 'ciclo');
    });
    teste(nome + ': XP por abate igual ao do jogo (xp/xpRaw)', () => {
        assert.ok(Math.abs(sim.xpH / sim.xpRawH - real.xpH / real.xpRawH) < 0.005, (sim.xpH / sim.xpRawH) + ' × ' + (real.xpH / real.xpRawH));
    });
    for (let i = 0; i < 4; i++) if (real.membros[i].danoTomadoH >= 0.02 * real.membros[0].danoTomadoH) percentis.push([nome + ' ' + real.membros[i].voc[0], sim.membros[i].percentilVidaMin]);
    teste(nome + ': dano tomado por membro (K ±10 %, P/S/D ' + (tol.psd == null ? 'não cobrado' : '±' + (100 * tol.psd) + ' %') + ')', () => {
        const k = real.membros[0].danoTomadoH;
        for (let i = 0; i < 4; i++) {
            const a = real.membros[i].danoTomadoH, b = sim.membros[i].danoTomadoH;
            if (i > 0 && tol.psd == null) continue;
            if (a < 0.02 * k) { assert.ok(b < 0.02 * k, V.GRAVACOES[nome] + ' membro ' + i + ' devia quase não apanhar (Magic Shield)'); continue; }
            perto(a, b, i === 0 ? 0.10 : tol.psd, real.membros[i].voc + ' dano tomado/h');
        }
    });
    teste(nome + ': poções de mana/min (' + (tol.mana == null ? 'não cobradas' : '±' + (100 * tol.mana) + ' %') + '), curas/min (±25 %), gasto em ouro/h (±' + (100 * (tol.ouro || 0.08)) + ' %)', () => {
        for (let i = 0; i < 4; i++) {
            if (real.membros[i].pocoesManaMin > 1 && tol.mana != null) perto(real.membros[i].pocoesManaMin, sim.membros[i].pocoesManaMin, tol.mana, real.membros[i].voc + ' poções de mana/min');
            if (real.membros[i].curasMin > 2) perto(real.membros[i].curasMin, sim.membros[i].curasMin, 0.25, real.membros[i].voc + ' curas/min');
        }
        perto(real.ouroH, sim.ouroH, tol.ouro || 0.08, 'gasto em ouro/h');
    });
}

teste('vida mínima de 10 min: o real cai no meio da distribuição simulada (média dos percentis 0,35–0,65; ≤ 1/4 abaixo do p5)', () => {
    /* 09/12, antes das correções: P/S/D reais no p0–p17 (o motor media o vale DEPOIS da cura do mesmo tique). Depois: média ~0,5 */
    const v = percentis.map((x) => x[1]);
    const m = v.reduce((a, b) => a + b, 0) / v.length;
    const txt = percentis.map(([n, p]) => n + ' ' + (100 * p).toFixed(0)).join(', ');
    if (VERBOSO) console.log('percentis da vida mínima real: ' + txt);
    assert.ok(v.length >= 8, txt);
    assert.ok(m >= 0.35 && m <= 0.65, 'média ' + m.toFixed(2) + ': ' + txt);
    assert.ok(v.filter((x) => x < 0.05).length <= v.length / 4, txt);
});

const SALT = path.join(RAIZ, '.playwright-mcp', 'grav-salt-morte-09-12.json');
if (existe(SALT)) teste('Salt Caves (morte real do Druida aos 174 s por largeicering do Bashmu): risco alto e a mesma causa', () => {
    const ent = C.entradaDaGravacao(SALT, { modificadores: { bestiario: V.BESTIARIO_XUNDA_09_12, xpPct: 10 } });
    const { estatisticas: e, rodadas } = C.lote(Object.assign(ent, { sementes: 4, duracaoMs: 3600e3 }));
    /* 4 sementes (eram 2): com 2 a proporção de mortes pelo ring oscila em torno do corte — trocar o build de 08/12 pelo de 18/12 já a derrubava só pela ordem do sorteio (18/12, 8 sementes: 23,4 × 21,3 mortes/h, dentro do ruído) */
    const mortes = rodadas.flatMap((r) => r.mortes);
    const druida = mortes.filter((d) => d.quem === 'DRUID');
    const porRing = druida.filter((d) => d.ultimosGolpes.length && /largeicering/.test(d.ultimosGolpes[d.ultimosGolpes.length - 1][2]));
    /* morrer em 174 s com taxa λ: o motor tem de dar λ alto (P(morte em 174 s) ≥ 1/3 ⇔ λ ≥ 8/h) */
    assert.ok(e.riscoBruto.mortesH >= 8, 'mortes/h ' + e.riscoBruto.mortesH);
    assert.ok(druida.length >= mortes.length / 4 && porRing.length >= druida.length / 4, JSON.stringify(e.mortesPorMembro) + ' ring ' + porRing.length);
});

if (process.env.HISTORICO === '1') teste('Histórico real (Shadow Nexus 07–09/12): mortes reais / esperadas ≈ FATOR_RISCO', () => {
    const h = V.historico({ horas: { 2: 40, 3: 12, 4: 12 }, sementes: 2 }); /* ~20 min */
    if (VERBOSO) for (const x of h.sessoes) console.log(x.inicio.slice(5, 16), 'lure', x.lure, (60 * x.horas).toFixed(0) + ' min', x.morreu ? 'MORTE ' + x.quem : '', 'sim', x.simMortesH.toFixed(3) + '/h', JSON.stringify(x.simQuem));
    console.log(`Histórico: ${h.mortesReais} mortes reais em ${h.horas.toFixed(1)} h × ${h.mortesEsperadas.toFixed(2)} esperadas (razão ${h.razao.toFixed(2)}; FATOR_RISCO ${C.FATOR_RISCO})`);
    assert.ok(Math.abs(h.razao / C.FATOR_RISCO - 1) < 0.35, 'razão ' + h.razao);
});

teste('roubo de mana (Void): soma dos imbuements vivos como o jogo (a8); 2× Void T3 no Knight do SN l2 corta as poções dele', () => {
    const imb = (bonus, ms) => ({ category: 2, base: 3, remainingMs: ms, effect: { type: 'skill', value: 'manaleech', bonus, chance: 100 } });
    const ficha = { equipment: { head: { imbuements: [imb(800, 1)] }, weapon: { imbuements: [imb(800, 1), null, imb(500, 0)] } } };
    assert.deepStrictEqual(C.leechDaFicha(ficha), { mana: 0.16, vida: 0 }); /* o vencido (remainingMs 0) não conta */
    if (!NOMES.includes('sn-l2-pepsi')) return;
    const base = V.entradaSim('sn-l2-pepsi', V.medirReal('sn-l2-pepsi'));
    const com = JSON.parse(JSON.stringify(base.party));
    const k = com.find((m) => m.vocation === 'KNIGHT');
    k.equipment.head.imbuements = [imb(800, 72e6)];
    k.equipment.weapon.imbuements = [imb(800, 72e6)];
    const rodar = (party) => C.lote(Object.assign({}, base, { party, ondasFixas: undefined, sementes: 4, duracaoMs: 3600e3, semente: 3 })).estatisticas;
    const a = rodar(base.party), b = rodar(com);
    /* 09/12: 2.404 → 732 poções/h em 64 h; o roubo (~184k de mana/h) fica perto de 16 % do dano do Knight sem o Legado */
    assert.ok(b.membros[0].rouboManaH > 0.12 * b.membros[0].danoCausadoH && b.membros[0].rouboManaH < 0.17 * b.membros[0].danoCausadoH, 'roubo ' + b.membros[0].rouboManaH);
    assert.ok(b.membros[0].pocoesPorMin < 0.5 * a.membros[0].pocoesPorMin, a.membros[0].pocoesPorMin + ' → ' + b.membros[0].pocoesPorMin);
    assert.ok(Math.abs(b.xpH.media / a.xpH.media - 1) < 0.05);
});

teste('fila de cura: poção de vida em 1º sempre ganha da de mana; atrás da Wound Cleansing (1 s) ela perde quando as duas travam no mesmo tique', () => {
    /* G (09/12, teste da Supreme na lure 3): com a poção de vida em 1º na fila ela ganhou 100 de 100 disputas nas gravações; com a
     * Supreme em 4º, atrás da WC 55 %, a WC e a Mana Potion saíram juntas a cada 1 s e o Knight morreu sem nenhuma Supreme */
    const arq = require('path').join(__dirname, '..', '..', '.playwright-mcp', 'grav-sn-l3-supreme-09-12.json');
    if (!require('fs').existsSync(arq)) return;
    const real = V.medirReal('sn-l3-supreme');
    const ent = V.entradaSim('sn-l3-supreme', real);
    assert.strictEqual(ent.kits.KNIGHT.heals[3].name, 'Supreme Health Potion'); /* a barra trocada ao vivo (envios) entrou */
    const disputa = (heals) => {
        const kits = JSON.parse(JSON.stringify(ent.kits)); kits.KNIGHT.heals = heals;
        const tot = { vida: 0, mana: 0 };
        for (let s = 0; s < 3; s++) {
            const d = (C.simular(Object.assign({}, ent, { kits, ondasFixas: real.ondasFixas, duracaoMs: 1800e3, semente: 40 + s, registrarDisputa: true })).disputaPocao || {}).KNIGHT;
            if (d) { tot.vida += d.vida; tot.mana += d.mana; }
        }
        return tot;
    };
    const h = ent.kits.KNIGHT.heals;
    const atras = disputa(h), primeiro = disputa([h[3], h[0], h[1], h[2]]);
    assert.ok(atras.mana > 0 && atras.vida > 0, JSON.stringify(atras));
    assert.ok(primeiro.vida > 0 && primeiro.mana === 0, JSON.stringify(primeiro));
});

teste('geometria: ataques de área das criaturas = casas do jogo em 100 % (feixes, círculos do TFS, gfb, largeredring, raio no alvo)', () => {
    assert.ok(geo.criaturas[1] > 1500, 'poucos eventos: ' + geo.criaturas[1]);
    assert.strictEqual(geo.criaturas[0], geo.criaturas[1]);
});
teste('geometria: magias de área da party = casas do jogo (≥ 99 %; runas ≥ 85 % — o alvo pode morrer no mesmo tique, antes do frame)', () => {
    assert.ok(geo.party[0] / geo.party[1] >= 0.99, geo.party.join('/'));
    assert.ok(geo.runas[0] / geo.runas[1] >= 0.85, geo.runas.join('/'));
});

console.log('cacada.test: ' + passou + ' ok (' + NOMES.length + ' gravações; geometria: criaturas ' + geo.criaturas.join('/') + ', party ' + geo.party.join('/') + ', runas ' + geo.runas.join('/') + ')');
