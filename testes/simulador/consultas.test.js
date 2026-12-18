'use strict';
/*
 * consultas.test.js — confere as consultas do simulador (consultas.js + contas.js) com lotes pequenos:
 * formato das respostas e sanidade (o ranking respeita o limite de risco; vestir uma peça melhor não aumenta o dano tomado;
 * a conta monta a party de 4 com a ficha do shell; o prey só vale na caçada dele; drop acha a caçada e as horas por drop).
 *   node testes/simulador/consultas.test.js
 * Precisa das gravações e do shell da XundaBr em .playwright-mcp/ (fora do git): sem eles, pula. Node puro.
 */
/* as fontes antigas (gravações + shell de 09/12): um relatório do helper em Downloads/.playwright-mcp mudaria a conta testada */
process.env.SIM_FONTE = 'antiga';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const PW = process.env.TIBIDLE_GRAV_DIR || path.join(__dirname, '..', '..', '.playwright-mcp');
if (!fs.existsSync(path.join(PW, 'shell-xunda-09-12.json')) || !fs.existsSync(path.join(PW, 'grav-zao-l4-09-12.json'))) {
    console.log('pulado: sem .playwright-mcp/shell-xunda-09-12.json / grav-zao-l4-09-12.json (dados da conta, fora do git)');
    process.exit(0);
}
const K = require('./contas.js');
const Q = require('./consultas.js');
const C = require('./cacada.js');

let n = 0;
const testes = [];
const t = (nome, fn) => testes.push([nome, fn]);

const conta = K.carregar('xunda');

t('contas: XundaBr com 4 membros no formato do frame, ficha do shell e preset com formação', () => {
    assert.strictEqual(conta.party.length, 4);
    assert.deepStrictEqual(conta.party.map((m) => m.vocation), K.VOCS);
    for (const m of conta.party) {
        assert.ok(m.maxHp > 0 && m.maxMana > 0, 'vida/mana máximas');
        assert.ok(m.skills && typeof m.skills.melee === 'object' && typeof m.skills.melee.bonus === 'number', 'skills com bônus');
        assert.ok(m.equipment && m.equipment.weapon, 'arma');
        assert.ok(Array.isArray(m.kit), 'kit do frame');
    }
    /* o shell (05:47) é mais novo que a gravação do Zao: os amuletos fixos no lugar do collar of green plasma */
    assert.strictEqual(conta.party[2].equipment.necklace.name, 'platinum amulet');
    assert.strictEqual(conta.party[3].equipment.necklace.name, 'demonbone amulet');
    assert.ok(conta.preset && conta.preset.kits.KNIGHT && conta.preset.formacao.DRUID, 'preset com kits e formação');
    assert.ok(conta.ilhas.includes('tibidle_island') && conta.ilhas.includes('the_inquisition'));
});

t('contas: sem prey por padrão (dono, 09/12: "esquece prey"); com SIM_PREY o prey só entra na caçada dele (222); bestiário e xp em todas', () => {
    if (!process.env.SIM_PREY) assert.strictEqual(K.modificadoresPara(conta, 222).prey, undefined);
    const comPrey = Object.assign({}, conta, { modificadores: Object.assign({}, conta.modificadores, { prey: { DRUID: { type: 'damage', percent: 36, huntId: 222 } } }) });
    const m222 = K.modificadoresPara(comPrey, 222), m233 = K.modificadoresPara(comPrey, 233);
    assert.ok(m222.prey && m222.prey.DRUID.type === 'damage');
    assert.strictEqual(m233.prey, undefined);
    assert.ok(m233.bestiario && m233.bestiario.hpRegen > 0 && m233.xpPct === 10);
    const ent = K.entradaPara(conta, { cacadaId: 233, lure: 4, horas: 0.1 });
    assert.strictEqual(ent.party.length, 4);
    assert.strictEqual(ent.duracaoMs, 360e3);
});

t('contas: podeEntrar recusa ilha fechada e nível; ShamanBr explica o que falta', () => {
    const cac = JSON.parse(fs.readFileSync(path.join(__dirname, 'dados', 'cacadas.json'), 'utf8')).cacadas;
    assert.ok(K.podeEntrar(conta, cac[222]).ok);
    const fechada = Object.values(cac).find((c) => c.ilha === 'warzone');
    assert.match(K.podeEntrar(conta, fechada).motivo, /ilha/);
    assert.match(K.podeEntrar(Object.assign({}, conta, { nivel: 10 }), cac[222]).motivo, /nível/);
    assert.throws(() => K.carregar('shamanbr'), /RELATÓRIO P\/ SIMULADOR|gravação|ficha|shell/);
});

t('setups: preset atual + Discord da caçada (formação do post, kits válidos, sem repetir)', () => {
    const s = Q.setupsPara(conta, 222, 'todos');
    assert.ok(s.length >= 5, 'vários setups no Shadow Nexus');
    assert.strictEqual(s[0].fonte, 'preset');
    const chaves = new Set(s.map((x) => JSON.stringify([x.kits, x.formacao])));
    assert.strictEqual(chaves.size, s.length, 'sem setup repetido');
    for (const x of s) for (const v of K.VOCS) {
        assert.ok(x.kits[v] && Array.isArray(x.kits[v].skills), x.id + ' ' + v);
        for (const nome of x.kits[v].skills.filter(Boolean)) assert.ok(C.magiaPorNome(nome), `${x.id}: "${nome}" fora do catálogo de magias`);
    }
    const comFormacao = s.find((x) => x.id !== s[0].id && x.formacao && JSON.stringify(x.formacao) !== JSON.stringify(conta.preset.formacao));
    assert.ok(comFormacao, 'algum post traz a formação dele');
    assert.deepStrictEqual(Q.setupsPara(conta, 222, 'atual').length, 1);
});

t('risco: o calibrado do motor (×2, limite de 95 %) — seguro pede ≥ 144 h sem morte', () => {
    const r0 = Q.riscoDe(0, 143, 0), r1 = Q.riscoDe(0, 145, 0), rm = Q.riscoDe(1, 400, 3);
    assert.strictEqual(r0.mortes24h, 0);
    assert.ok(!Q.seguro(r0, 1) && Q.seguro(r1, 1), `143 h: ${r0.mortes24hSup95} · 145 h: ${r1.mortes24hSup95}`);
    assert.ok(Math.abs(rm.mortes24h - 2 * 24 / 400) < 1e-9, 'estimativa = contagem × 2');
    assert.ok(rm.mortes24hSup95 > rm.mortes24h && Math.abs(rm.quaseMortesH - 3 / 400) < 1e-12);
    assert.match(r1.fonteRisco, /riscoAjustado/);
    /* somar dois resumos recalcula o risco pelas contagens */
    const a = { horas: 72, mortes: 0, quaseMortes: 1, xpH: 1, porVoc: {}, causas: {}, abatesPorCriaturaH: {} };
    const s = Q.somarResumos(Object.assign({}, a), Object.assign({}, a));
    assert.strictEqual(s.horas, 144);
    assert.ok(Math.abs(s.mortes24hSup95 - Q.riscoDe(0, 144, 2).mortes24hSup95) < 1e-12);
    assert.strictEqual(Q.taxaDoRisco({ mortesTotal: 2, horasSimuladas: 48 }).m24, 1);
});

t('cacadas: ranking pequeno (2 caçadas, lure máx.) — formato e limite de risco', async () => {
    /* risco 1000/24 h e 8 h no total: aqui só se confere o formato (o critério de verdade pede ≥ 144 h) */
    const R = await Q.rankingCacadas(conta, { cacadas: [222, 106], lures: 'max', setups: 'atual', horas: 0.5, sementes: 2, confirmar: 1, confirmarHoras: 8, risco: 1000 });
    assert.strictEqual(R.parametros.combinacoes, 2);
    assert.strictEqual(R.erros.length, 0, JSON.stringify(R.erros));
    assert.strictEqual(R.linhas.length, 2);
    for (const l of R.linhas) {
        for (const c of ['xpH', 'lucroH', 'lootH', 'gastoH', 'mortes24h', 'mortes24hSup95', 'quaseMortesH', 'horas']) assert.ok(Number.isFinite(l[c]), c);
        assert.ok(l.xpH > 0 && l.horas >= 1);
        assert.strictEqual(l.aceita, l.confirmada && l.mortes24hSup95 <= 1000);
        assert.ok(Math.abs(l.lucroH - (l.lootH - l.gastoH)) < 1e-6);
        assert.ok(l.porVoc.KNIGHT && Number.isFinite(l.porVoc.DRUID.danoTomadoH));
    }
    assert.ok(R.linhas.some((l) => l.confirmada && l.horas >= 8), 'a confirmação completa o total de horas');
    for (const l of R.aceitas) assert.ok(l.confirmada && l.mortes24hSup95 <= 1000, 'aceita sem confirmação ou acima do limite');
    /* com o limite do dono (1/24 h) e só 8 h simuladas nada pode ser aprovado */
    const R1 = await Q.rankingCacadas(conta, { cacadas: [106], lures: 'max', setups: 'atual', horas: 0.5, sementes: 2, confirmar: 1, confirmarHoras: 8, risco: 1 });
    assert.strictEqual(R1.aceitas.length, 0);
    /* aceitas primeiro, por xp/h */
    const iUltAceita = R.linhas.map((l) => l.aceita).lastIndexOf(true), iPrimRecusada = R.linhas.map((l) => l.aceita).indexOf(false);
    if (iUltAceita >= 0 && iPrimRecusada >= 0) assert.ok(iUltAceita < iPrimRecusada);
    const txt = Q.textoRanking(R, 5);
    assert.match(txt, /m\/24h/);
    if (R.aceitas.length) assert.match(txt, /Top por xp\/h/);
});

t('item: vestir uma armadura melhor não aumenta o dano tomado do Knight (mesmas sementes)', () => {
    const base = Object.assign({}, conta, { party: conta.party.slice() });
    const ruim = K.comPeca(base, 'KNIGHT', 'leather armor', { forja: null });
    const boa = K.comPeca(base, 'KNIGHT', 'magic plate armor', { forja: null });
    const tarefa = { cacadaId: 222, lure: 4, kits: conta.presetsGravados.find((p) => /sn-l4/.test(p.id)).kits, formacao: null, horas: 0.5, sementes: 2, semente: 1 };
    const rRuim = Q.rodarTarefa(ruim, tarefa), rBoa = Q.rodarTarefa(boa, tarefa);
    assert.ok(rBoa.porVoc.KNIGHT.danoTomadoH < rRuim.porVoc.KNIGHT.danoTomadoH,
        `magic plate ${rBoa.porVoc.KNIGHT.danoTomadoH} × leather ${rRuim.porVoc.KNIGHT.danoTomadoH}`);
});

t('item: candidatos do Mercado respeitam vocação, slot e orçamento; sem peça de carga', () => {
    const cs = Q.candidatosDoMercado(conta, 'DRUID', 'necklace', 200000);
    assert.ok(cs.length > 0);
    const I = require('./itens.js');
    for (const c of cs) {
        assert.ok(c.preco <= 200000);
        const e = I.item(c.nome);
        assert.ok(e && e.slot === 'necklace' && e.vocacoes.includes('DRUID') && !e.carga, c.nome);
    }
    assert.ok(!cs.some((c) => /plasma/.test(c.nome)), 'collar of green plasma é de tempo/carga');
});

t('item: consulta pequena (Druid, colar, até 100k) — formato, base e ranking ordenado por mortes', async () => {
    const R = await Q.melhorItem(conta, { cacadaId: 222, lure: 4, vocacao: 'DRUID', slot: 'necklace', orcamento: 100000, horas: 0.25, sementes: 1, confirmar: 2, confirmarHoras: 1 });
    assert.strictEqual(R.parametros.cacadaId, 222);
    assert.ok(Number.isFinite(R.base.xpH) && R.base.horas > 0);
    assert.ok(R.oferecidas >= R.candidatos + R.semGanho);
    for (let i = 1; i < R.ranking.length; i++) assert.ok(R.ranking[i - 1].mortes24h <= R.ranking[i].mortes24h + 1e-9);
    for (const x of R.ranking) { assert.strictEqual(x.voc, 'DRUID'); assert.strictEqual(x.slot, 'necklace'); assert.ok(x.preco <= 100000); }
    assert.match(Q.textoItem(R), /Base/);
});

t('drop: soul orb cai no Shadow Nexus; com a conta dá abates/h e horas por drop', async () => {
    const semConta = await Q.ondeDropa('Soul Orb', {});
    const sn = semConta.cacadas.find((x) => x.cacadaId === 222);
    assert.ok(sn && sn.criaturas.some((c) => c.chancePct > 0));
    assert.strictEqual(semConta.item, 'soul orb');
    const R = await Q.ondeDropa('demonic essence', { conta: Object.assign({}, conta), horas: 0.25, sementes: 1 });
    const x = R.cacadas.find((c) => c.cacadaId === 222);
    assert.ok(x && x.podeEntrar && x.abatesH > 0 && x.dropsH > 0 && x.horasPorDrop > 0);
    assert.ok(Math.abs(x.horasPorDrop - 1 / x.dropsH) < 1e-9);
    const nada = await Q.ondeDropa('item que não existe', {});
    assert.strictEqual(nada.cacadas.length, 0);
    assert.match(Q.textoDrop(R), /por drop/);
});

(async () => {
    for (const [nome, fn] of testes) {
        try { await fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.stack || e.message); process.exitCode = 1; }
    }
    console.log(`${n}/${testes.length} ok`);
})();
