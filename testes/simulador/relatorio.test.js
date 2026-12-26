'use strict';
/*
 * relatorio.test.js — o relatório do helper (botão "RELATÓRIO P/ SIMULADOR", 2.81.0) vira a mesma conta que as fontes antigas.
 *   A. sem dados da conta: um relatório sintético mínimo carrega (party pelo roster, preset, ilhas, premium, prey, xpPct medido)
 *   B. com a gravação + shell da XundaBr de 09/12 (.playwright-mcp/, fora do git): o relatório montado com o mesmo frame/shell/preset
 *      dá a MESMA party e o MESMO resultado de simulação que carregar('xunda') com SIM_FONTE=antiga.
 * Node puro.
 */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.SIM_FONTE = 'antiga';
const K = require('./contas.js');
const RAIZ = path.resolve(__dirname, '..', '..');
const PW = path.join(RAIZ, '.playwright-mcp');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'tb-rel-'));
let passou = 0;
function teste(nome, fn) { try { fn(); passou++; } catch (e) { console.error('FALHOU: ' + nome); throw e; } }

const eqp = (nome) => ({ name: nome, attrs: { slot: 'body' } });
function rosterSintetico() {
    return ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID'].map((voc, i) => ({
        name: 'Teste', vocation: voc, level: 300, maxHp: 3000 + i, maxMana: 2000 + i,
        skillsProgress: { melee: { value: 80, pct: 0, bonus: 5 }, distance: { value: 20, pct: 0, bonus: 2 }, shielding: { value: 70, pct: 0, bonus: 3 }, magic: { value: 10, pct: 0, bonus: 1 } },
        equipment: { armor: eqp('plate armor') },
    }));
}
/* abates sintéticos: a criatura existe em dados/monstros.json → kill.xp = floor(xp × 1,15) */
function gravacaoSintetica() {
    const M = require('./dados/monstros.json');
    const mon = Object.values(M.monstros || M).find((x) => x && x.xp > 100);
    const frames = [];
    for (let i = 0; i < 8; i++) frames.push([i * 1000, JSON.stringify({ type: 'frame', data: { state: { active: [{ id: i, name: mon.nome }] }, events: [{ kind: 'kill', id: i, xp: Math.floor(mon.xp * 1.15) }] } })]);
    return { frames };
}

teste('A. relatório mínimo (sem frame): party pelo roster, preset ativo, premium, ilhas, prey, xpPct medido', () => {
    const rel = {
        relatorio: 'tibidle-helper simulador', formato: 1, versao: 'teste', geradoEm: '2026-12-18T12:00:00.000Z', conta: { nome: 'Teste Conta' },
        shell: { character: { level: 300 }, roster: rosterSintetico(), unlockedIslands: ['dream_labyrinths'], wallet: { gold: 5 }, account: { premiumUntil: '2027-01-01T00:00:00Z' } },
        presets: { active: 1, list: [{ name: 'a', kits: {}, formation: {} }, { name: 'b', kits: { KNIGHT: { skills: [] } }, formation: { PALADIN: [-4, 0] } }] },
        meta: { preyBuffs: { KNIGHT: { bonus: { type: 'defense', percent: 20 }, huntId: 255 }, DRUID: { bonus: { type: 'xp', percent: 5 }, huntId: null } } },
        gravacao: gravacaoSintetica(),
    };
    const arq = path.join(TMP, 'tibidle-sim-TesteConta-2026-12-18-1200.json');
    fs.writeFileSync(arq, JSON.stringify(rel));
    const c = K.carregar(arq);
    assert.strictEqual(c.party.length, 4);
    assert.strictEqual(c.party[0].maxHp, 3000);
    assert.strictEqual(c.party[0].hp, 3000);
    assert.strictEqual(c.party[0].skills.melee.bonus, 5);
    assert.strictEqual(c.preset.nome, 'preset ativo: b');
    assert.deepStrictEqual(c.preset.formacao, { PALADIN: [-4, 0] });
    assert.strictEqual(c.presetsGravados.length, 2);
    assert.ok(c.premium);
    assert.ok(c.ilhas.includes('dream_labyrinths') && c.ilhas.includes('tibidle_island'));
    assert.deepStrictEqual(c.modificadores.prey, { KNIGHT: { type: 'defense', percent: 20, huntId: 255 } });
    assert.strictEqual(c.modificadores.xpPct, 15);
    /* achado pelo nome em TIBIDLE_RELATORIOS */
    process.env.TIBIDLE_RELATORIOS = TMP;
    delete process.env.SIM_FONTE;
    assert.deepStrictEqual(K.relatoriosDe(['testeconta']), [arq]);
    assert.strictEqual(K.carregar('testeconta').nome, 'Teste Conta');
    process.env.SIM_FONTE = 'antiga';
});

teste('A2. roster fotografado com o Sharpshooter ligado e o frame sem ele (ShamanBr, 25/12): vale o estado do frame, nos dois sentidos', () => {
    const caso = (doFrame, doRoster) => {
        const ro = rosterSintetico(); ro[1].skillsProgress.distance = { value: 71, pct: 92, bonus: doRoster };
        const party = rosterSintetico().map((r) => ({ name: r.name, vocation: r.vocation, level: 300, maxHp: r.maxHp, maxMana: r.maxMana, skills: r.skillsProgress, equipment: r.equipment, cds: { supports: [] } }));
        party[1].skills.distance = { value: 71, pct: 92, bonus: doFrame };
        const arq = path.join(TMP, `tibidle-sim-Buff${doFrame}x${doRoster}-2026-12-26-0100.json`);
        fs.writeFileSync(arq, JSON.stringify({ relatorio: 'tibidle-helper simulador', formato: 1, versao: 'teste', geradoEm: '2026-12-26T01:00:00.000Z', conta: { nome: 'Buff' }, shell: { character: { level: 300 }, roster: ro }, frameParty: { party }, gravacao: gravacaoSintetica() }));
        return K.montarDeRelatorio(arq).party[1].skills.distance.bonus;
    };
    assert.strictEqual(caso(15, 43), 15);
    assert.strictEqual(caso(43, 15), 43);
    assert.strictEqual(caso(12, 43), 15); // Train Party (+3) à parte
    assert.strictEqual(caso(15, 20), 20); // peça nova: vale o roster
});

const GRAV = path.join(PW, 'grav-sn-l2-noite-09-12.json');
const SHELL = path.join(PW, 'shell-xunda-09-12-noite.json');
if (fs.existsSync(GRAV) && fs.existsSync(SHELL)) teste('B. relatório da XundaBr montado com o mesmo frame/shell/preset = carregar("xunda") (party e simulação)', () => {
    const antiga = K.carregar('xunda');
    const g = K.resumoDaGravacao(GRAV);
    let sh = JSON.parse(fs.readFileSync(SHELL, 'utf8')); if (typeof sh === 'string') sh = JSON.parse(sh);
    const rel = {
        relatorio: 'tibidle-helper simulador', formato: 1, versao: 'teste', geradoEm: sh.baixado, conta: { nome: 'XundaBr' },
        frameParty: { party: g.ultima }, shell: sh.shell, presets: g.presets, meta: {},
    };
    const arq = path.join(TMP, 'tibidle-sim-XundaBr-2026-12-09-2232.json');
    fs.writeFileSync(arq, JSON.stringify(rel));
    const nova = K.carregar(arq);
    assert.deepStrictEqual(nova.party, antiga.party);
    assert.deepStrictEqual(nova.preset.kits, antiga.preset.kits);
    assert.deepStrictEqual(nova.preset.formacao, antiga.preset.formacao);
    assert.strictEqual(nova.nivel, antiga.nivel);
    assert.deepStrictEqual(nova.ilhas, antiga.ilhas);
    const C = require('./cacada.js');
    K.garantirJogo();
    const mods = { bestiario: antiga.modificadores.bestiario, xpPct: 10, legado: true };
    const ea = C.lote(K.entradaPara(antiga, { cacadaId: 222, lure: 2, horas: 0.1, sementes: 1, modificadores: mods })).estatisticas;
    const eb = C.lote(K.entradaPara(nova, { cacadaId: 222, lure: 2, horas: 0.1, sementes: 1, modificadores: mods })).estatisticas;
    assert.strictEqual(eb.xpH.media, ea.xpH.media);
    assert.strictEqual(eb.mortesTotal, ea.mortesTotal);
});

fs.rmSync(TMP, { recursive: true, force: true });
console.log('relatorio.test: ' + passou + ' ok');
