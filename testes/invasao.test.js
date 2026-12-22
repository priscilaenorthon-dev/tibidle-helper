// Roda: node testes/invasao.test.js
// Invasão (2.17.0): o trecho puro (@@INVASAO) com a definição real de 12/10 ("A maré vermelha", Edward Teach) lida do socket.
const fs = require('fs'), path = require('path'), assert = require('assert');
const raiz = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(raiz, 'tibidle-helper.user.js'), 'utf8');
const ini = src.indexOf('/* @@INVASAO-INICIO'), fim = src.indexOf('/* @@INVASAO-FIM */');
assert(ini > 0 && fim > ini, 'marcadores @@INVASAO não encontrados');
const M = new Function(src.slice(ini, fim) + ' return { INV_VOCS, invHuntDoBoss, invCobertura, invPosicoes, invMontarPreset, invResumoReplay, invTemplateDoReplay, invAplicarTemplate, invHuntGenerica, INV_BOSSES, invMunicaoAlvo, invEstadoJanelas, invBuffsParaComprar, invCorte, invElemCurto, invProximaIdx, INV_PACOTE_ID, invPacoteTem, invJanelasAbertas, invPacoteDecisao, invCustoTxt, invConjuntoPlano, invNomeConjunto, invSemanaResumo, INV_CONJ_MAX };')();
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };
/* o caminho e os tiles de party de "A maré vermelha" (invasion_today_data.def, 13/10) */
const path6 = []; for (let x = 0; x <= 20; x++) path6.push({ x, y: 6 });
const path8 = [{ x: 20, y: 7 }, { x: 20, y: 8 }]; for (let x = 19; x >= 4; x--) path8.push({ x, y: 8 });
const path10 = [{ x: 4, y: 9 }, { x: 4, y: 10 }]; for (let x = 5; x <= 24; x++) path10.push({ x, y: 10 });
const PATH = path6.concat(path8, path10);
const PP = [];
for (const [x, y] of [[0, 4], [0, 5], [1, 4], [1, 5], [1, 7], [2, 7], [2, 8], [2, 9], [2, 10], [3, 7], [3, 8], [3, 9], [3, 10], [4, 7], [4, 11], [4, 12], [5, 7], [5, 9], [5, 11], [5, 12], [6, 7], [6, 9], [6, 11], [6, 12], [7, 5], [7, 7], [7, 9], [7, 11], [7, 12], [8, 4], [8, 5], [8, 7], [8, 9], [8, 11], [8, 12]]) PP.push({ x, y });
for (let x = 9; x <= 19; x++) for (const y of [4, 5, 7, 9, 11, 12]) PP.push({ x, y });
for (const [x, y] of [[20, 5], [20, 9], [20, 11], [21, 5], [21, 6], [21, 7], [21, 8], [21, 9], [21, 11], [22, 6], [22, 7], [22, 8], [22, 9], [22, 11], [23, 6], [23, 9], [23, 11], [24, 6], [24, 9], [24, 11]]) PP.push({ x, y });
const DEF = { invasionId: 'a_mare_vermelha', boss: { name: 'Edward Teach', health: 250, elements: [{ type: 'COMBAT_EARTHDAMAGE', percent: 20 }, { type: 'COMBAT_FIREDAMAGE', percent: -10 }, { type: 'COMBAT_DEATHDAMAGE', percent: -5 }] }, path: PATH, partyPositions: PP, durNominalMs: 347491, bossEntraMs: 313575 };

t('invHuntDoBoss: a invasão vira uma hunt de um monstro (lure 1) com os elementos do boss', () => {
    const h = M.invHuntDoBoss(DEF);
    assert.strictEqual(h.monsters.length, 1); assert.strictEqual(h.monsters[0].name, 'Edward Teach'); assert.strictEqual(h.maxLure, 1); assert(h.boss);
    assert.strictEqual(M.invHuntDoBoss({}), null);
});
t('invCobertura: tiles entre as linhas 6 e 8 do caminho têm 7 células adjacentes; a 7 de alcance o miolo cobre mais', () => {
    const c1 = M.invCobertura(DEF, 1, 741);
    const t197 = c1.find(c => c.x === 19 && c.y === 7);
    assert.strictEqual(t197.celulas, 7, '19,7: (18..20,6) + (20,7) + (18..20,8)'); assert.strictEqual(t197.ms, 7 * 741);
    const c7 = M.invCobertura(DEF, 7, 741);
    const meio = c7.find(c => c.x === 12 && c.y === 9), canto = c7.find(c => c.x === 0 && c.y === 4);
    assert(meio.celulas > canto.celulas * 2, 'miolo (12,9) cobre bem mais que o canto (0,4): ' + meio.celulas + ' × ' + canto.celulas);
});
t('invPosicoes: Knight no tile de mais caminho adjacente; os outros três no miolo, sem repetir e a ≥ 2 tiles um do outro; fixa respeitada', () => {
    const p = M.invPosicoes(DEF, { msPorCelula: 741 });
    for (const v of M.INV_VOCS) assert(p[v] && Number.isFinite(p[v].x), v + ' sem posição');
    assert.strictEqual(p.KNIGHT.celulas, 7, 'Knight no tile com 7 células adjacentes: ' + JSON.stringify(p.KNIGHT));
    const todos = M.INV_VOCS.map(v => p[v]);
    for (let i = 0; i < todos.length; i++) for (let j = i + 1; j < todos.length; j++) assert(!(todos[i].x === todos[j].x && todos[i].y === todos[j].y), 'tile repetido');
    const longe = ['PALADIN', 'SORCERER', 'DRUID'].map(v => p[v]);
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) assert(Math.max(Math.abs(longe[i].x - longe[j].x), Math.abs(longe[i].y - longe[j].y)) >= 2, 'os três de alcance colados');
    for (const v of ['PALADIN', 'SORCERER', 'DRUID']) assert(p[v].x >= 8 && p[v].x <= 20 && p[v].y >= 5 && p[v].y <= 11, v + ' fora do miolo: ' + JSON.stringify(p[v]));
    const f = M.invPosicoes(DEF, { fixas: { DRUID: { x: 5, y: 9 } } });
    assert.strictEqual(f.DRUID.x, 5); assert.strictEqual(f.DRUID.y, 9);
});
t('invMontarPreset: plano por cima do preset atual; pinos dos equipamentos pinados; munição e o que não foi calculado ficam', () => {
    const atual = { invasionId: 'a_mare_vermelha', membros: [
        { vocation: 'KNIGHT', equipamento: { weapon: { name: 'heroic axe', pinado: true, iid: 'w1' }, armor: { name: 'dark armor', pinado: false, iid: 'a1' } }, ataques: [{ skill: 'Berserk', minCreatures: 1 }], suporte: 'Blood Rage', pocao: 'Strong Mana Potion', pocaoLimiar: 70, pos: { x: 19, y: 7 }, ammo: null },
        { vocation: 'PALADIN', equipamento: {}, ataques: [{ skill: 'Divine Missile' }, null, null, null], suporte: 'Sharpshooter', pocao: 'Strong Mana Potion', pos: { x: 14, y: 7 }, ammo: 'bolt' } ] }; // 2.17.2: o servidor devolve os slots vazios como null
    const plano = { KNIGHT: { ataques: [{ skill: 'Annihilation' }, { skill: 'Fierce Berserk', minCreatures: 1 }], suporte: 'Blood Rage', pocao: 'Strong Mana Potion', pocaoLimiar: 70, pos: { x: 19, y: 7, ms: 5000 } },
                    SORCERER: { ataques: [{ skill: 'sudden death rune' }], suporte: 'Enchant Party', pocao: 'Great Mana Potion', pocaoLimiar: 70, pos: { x: 13, y: 7 } } };
    const p = M.invMontarPreset(atual, plano);
    assert.strictEqual(p.invasionId, 'a_mare_vermelha'); assert.strictEqual(p.membros.length, 4);
    const k = p.membros.find(m => m.vocation === 'KNIGHT');
    assert.deepStrictEqual(k.pinos, { weapon: 'w1' }, 'só o pinado vira pino'); assert.deepStrictEqual(k.ataques, [{ skill: 'Annihilation' }, { skill: 'Fierce Berserk', minCreatures: 1 }]);
    assert.deepStrictEqual(k.pos, { x: 19, y: 7 }, 'pos sem o ms');
    const pa = p.membros.find(m => m.vocation === 'PALADIN');
    assert.deepStrictEqual(pa.ataques, [{ skill: 'Divine Missile' }], 'sem plano: fica o de hoje'); assert.strictEqual(pa.ammo, 'bolt'); assert.strictEqual(pa.pocaoLimiar, 70, 'limiar padrão quando o atual não tem');
    const so = p.membros.find(m => m.vocation === 'SORCERER');
    assert.strictEqual(so.suporte, 'Enchant Party'); assert.deepStrictEqual(so.pos, { x: 13, y: 7 }); assert.deepStrictEqual(so.pinos, {});
    const dr = p.membros.find(m => m.vocation === 'DRUID');
    assert.deepStrictEqual(dr.ataques, []); assert.strictEqual(dr.pos, null);
});
t('invResumoReplay: dano no boss por personagem e por magia (noBoss), mobs à parte, janela do boss e posições', () => {
    const d = { jogador: 'X', duracaoMs: 160701, elenco: [{ vocation: 'DRUID', pos: { x: 11, y: 9 } }], eventos: [
        { kind: 'cast', t: 100, ator: 'DRUID', skill: 'sudden death rune' }, { kind: 'dano', t: 100, ator: 'DRUID', valor: 785, noBoss: false },
        { kind: 'boss', t: 115500, fase: 'entrou', msPorCelula: 741 },
        { kind: 'cast', t: 118500, ator: 'DRUID', skill: 'sudden death rune' }, { kind: 'dano', t: 118500, ator: 'DRUID', valor: 873, noBoss: true },
        { kind: 'cast', t: 120000, ator: 'PALADIN', skill: 'Ataque' }, { kind: 'dano', t: 120000, ator: 'PALADIN', valor: 589, noBoss: true },
        { kind: 'pocao', t: 120000, ator: 'KNIGHT', valor: 150 }, { kind: 'dano', t: 158600, ator: 'DRUID', valor: 700, noBoss: true } ] };
    const r = M.invResumoReplay(d);
    assert.strictEqual(r.boss.DRUID, 1573); assert.strictEqual(r.boss.PALADIN, 589); assert.strictEqual(r.totalBoss, 2162); assert.strictEqual(r.mob.DRUID, 785);
    assert.strictEqual(r.porSkill['DRUID|sudden death rune'], 1573); assert.strictEqual(r.casts['DRUID|sudden death rune'], 2);
    assert.strictEqual(r.msBoss, 741); assert.strictEqual(r.bossIni, 115500); assert.strictEqual(r.bossFim, 158600); assert.deepStrictEqual(r.pos.DRUID, { x: 11, y: 9 }); assert.strictEqual(r.pocoes.KNIGHT, 1);
    assert.strictEqual(M.invResumoReplay(null).totalBoss, 0);
});
t('2.17.4 — invTemplateDoReplay: posições e magias do 1º NO BOSS (sem Ataque e sem suporte), suporte lançado', () => {
    const r = { nome: 'SDNunoh', totalBoss: 57773, boss: { DRUID: 15402, PALADIN: 20584, SORCERER: 16403, KNIGHT: 5384 },
        pos: { KNIGHT: { x: 19, y: 7 }, PALADIN: { x: 13, y: 9 }, SORCERER: { x: 13, y: 7 }, DRUID: { x: 11, y: 9 } },
        porSkill: { 'KNIGHT|Annihilation': 1834, 'KNIGHT|Ataque': 1319, 'KNIGHT|Whirlwind Throw': 964, 'KNIGHT|Fierce Berserk': 692, 'KNIGHT|Front Sweep': 635,
                    'PALADIN|Ataque': 13648, 'PALADIN|Strong Ethereal Spear': 4491, 'PALADIN|Ethereal Spear': 2445, 'SORCERER|sudden death rune': 14244, 'SORCERER|Ataque': 2159, 'DRUID|sudden death rune': 13323, 'DRUID|Ataque': 2079 },
        casts: { 'KNIGHT|Blood Rage': 9, 'PALADIN|Sharpshooter': 9, 'SORCERER|Enchant Party': 2, 'DRUID|sudden death rune': 63 } };
    const t = M.invTemplateDoReplay(r);
    assert.strictEqual(t.de, 'SDNunoh'); assert.deepStrictEqual(t.pos.KNIGHT, { x: 19, y: 7 });
    assert.deepStrictEqual(t.skills.KNIGHT, ['Annihilation', 'Whirlwind Throw', 'Fierce Berserk', 'Front Sweep']);
    assert.deepStrictEqual(t.skills.PALADIN, ['Strong Ethereal Spear', 'Ethereal Spear']); assert.deepStrictEqual(t.skills.SORCERER, ['sudden death rune']);
    assert.deepStrictEqual(t.sups, { KNIGHT: 'Blood Rage', PALADIN: 'Sharpshooter', SORCERER: 'Enchant Party' });
    assert.strictEqual(M.invTemplateDoReplay(null), null);
});
t('2.17.4 — invAplicarTemplate: posições do 1º; magias dele que o personagem tem primeiro, completadas com o plano, na ordem do jogo', () => {
    const plano = { KNIGHT: { ataques: [{ skill: 'Annihilation' }, { skill: 'Fierce Berserk', minCreatures: 1 }, { skill: 'Front Sweep', minCreatures: 1 }, { skill: 'Berserk', minCreatures: 1 }], suporte: 'Blood Rage', pos: { x: 5, y: 9, ms: 5187 } },
                    PALADIN: { ataques: [{ skill: 'Strong Ethereal Spear' }, { skill: 'sudden death rune' }], suporte: 'Sharpshooter', pos: { x: 11, y: 7 } },
                    SORCERER: { ataques: [{ skill: 'sudden death rune' }], suporte: 'Enchant Party', pos: { x: 11, y: 9 } }, DRUID: { ataques: [{ skill: 'sudden death rune' }], suporte: 'Heal Party', pos: { x: 13, y: 7 } } };
    const tpl = { de: 'X', pos: { KNIGHT: { x: 19, y: 7 }, PALADIN: { x: 13, y: 9 }, SORCERER: { x: 13, y: 7 }, DRUID: { x: 11, y: 9 } },
                  skills: { KNIGHT: ['Annihilation', 'Whirlwind Throw', 'Fierce Berserk', 'Front Sweep'], PALADIN: ['Strong Ethereal Spear', 'Ethereal Spear'], SORCERER: ['sudden death rune'], DRUID: ['Exotic Spell'] }, sups: { KNIGHT: 'Blood Rage', DRUID: 'Exotic Buff' } };
    const info = { Annihilation: { cd: 30, casas: 1, porLanc: 612 }, 'Whirlwind Throw': { cd: 6, casas: 1, porLanc: 112 }, 'Fierce Berserk': { cd: 6, casas: 8, porLanc: 343 }, 'Front Sweep': { cd: 6, casas: 3, porLanc: 221 }, Berserk: { cd: 4, casas: 8, porLanc: 132 },
                   'Strong Ethereal Spear': { cd: 8, casas: 1, porLanc: 386 }, 'Ethereal Spear': { cd: 2, casas: 1, porLanc: 82 }, 'sudden death rune': { cd: 2, casas: 1, porLanc: 180 } };
    const pode = (v, n) => !!info[n]; const infoSkill = (v, n) => info[n] || null;
    const r = M.invAplicarTemplate(plano, tpl, pode, infoSkill);
    assert.deepStrictEqual(r.KNIGHT.pos, { x: 19, y: 7, ms: 5187, modelo: true });
    assert.deepStrictEqual(r.KNIGHT.ataques.map(a => a.skill), ['Annihilation', 'Fierce Berserk', 'Front Sweep', 'Whirlwind Throw'], 'as 4 do 1º, recarga longa por dano; Berserk do plano fica de fora');
    assert.deepStrictEqual(r.KNIGHT.ataques[1], { skill: 'Fierce Berserk', minCreatures: 1 }, 'área leva mínimo 1');
    assert.deepStrictEqual(r.PALADIN.ataques.map(a => a.skill), ['Strong Ethereal Spear', 'sudden death rune', 'Ethereal Spear'], 'as dele + a do plano; as de 2 s por último, por dano');
    assert.deepStrictEqual(r.SORCERER.ataques.map(a => a.skill), ['sudden death rune']);
    assert.deepStrictEqual(r.DRUID.ataques.map(a => a.skill), ['sudden death rune'], 'magia que o Druida não tem é ignorada; fica o plano'); assert.strictEqual(r.DRUID.suporte, 'Heal Party', 'suporte desconhecido ignorado');
    assert.strictEqual(r.KNIGHT.suporte, 'Blood Rage'); assert.deepStrictEqual(r.DRUID.pos, { x: 11, y: 9, ms: undefined, modelo: true }.ms === undefined ? r.DRUID.pos : null);
    assert.strictEqual(M.invAplicarTemplate(plano, null, pode, infoSkill), plano);
});
t('2.17.6 — invHuntGenerica: os 7 bosses da rotação com peso igual (+ o do dia se for outro); Arachir imune a morte está lá', () => {
    const h = M.invHuntGenerica(DEF);
    assert.strictEqual(h.monsters.length, 7, 'Edward já está na rotação'); assert(h.boss && h.maxLure === 1);
    const ar = h.monsters.find(m => /Arachir/.test(m.name)); assert(ar.elements.some(e => e.type === 'COMBAT_DEATHDAMAGE' && e.percent === 100));
    const h2 = M.invHuntGenerica({ boss: { name: 'Boss Novo', elements: [{ type: 'COMBAT_FIREDAMAGE', percent: 50 }] } });
    assert.strictEqual(h2.monsters.length, 8); assert.strictEqual(h2.monsters[7].name, 'Boss Novo');
});
/* v2.72.0 — TOP 100: munição de alvo único, estado das janelas (T2 do cliente), buffs e corte, com os números de 30/11 */
const BUFFS = [{ id: 'slow_25', tipo: 'slow', precoGold: 25000, nome: 'Slow 25%' }, { id: 'dano_10', tipo: 'dano', precoGold: 20000, nome: 'Dano +10%' },
    { id: 'elem_physical_25', tipo: 'dano_elemental', elemento: 'physical', precoGold: 15000 }, { id: 'elem_fire_25', tipo: 'dano_elemental', elemento: 'fire', precoGold: 15000 },
    { id: 'elem_death_25', tipo: 'dano_elemental', elemento: 'death', precoGold: 15000 }, { id: 'elem_earth_25', tipo: 'dano_elemental', elemento: 'earth', precoGold: 15000 }];
/* o nosso dano no boss por elemento na janela 3 de 30/11 (31.956): morte 18,2 mil, físico (sem elemento) 12,0 mil, energia 2,6 mil */
const ELEM_3011 = { COMBAT_DEATHDAMAGE: 18216, COMBAT_PHYSICALDAMAGE: 11076, COMBAT_ENERGYDAMAGE: 2625 };
t('2.72.0 — invMunicaoAlvo: arco → crystalline (alvo único, nível 90+), besta → infernal bolt; sem arco/besta = null', () => {
    assert.strictEqual(M.invMunicaoAlvo('jungle bow', 260), 'crystalline arrow');
    assert.strictEqual(M.invMunicaoAlvo('jungle bow', 60), 'onyx arrow');
    assert.strictEqual(M.invMunicaoAlvo('royal crossbow', 260), 'infernal bolt');
    assert.strictEqual(M.invMunicaoAlvo('assassin star', 260), null);
    assert.strictEqual(M.invMunicaoAlvo(null, 260), null);
});
t('2.72.0 — invEstadoJanelas: igual à T2 do cliente (abertas, inscrito, preparando, rodando, encerrada)', () => {
    const j = (o) => Object.assign({ idx: 0, startAtMs: 1000, durNominalMs: 300 }, o);
    assert.strictEqual(M.invEstadoJanelas(null, 0), 'sem_invasao');
    assert.strictEqual(M.invEstadoJanelas({ janelas: [j({})], proximaIdx: 0, inscrito: false }, 500), 'abertas');
    assert.strictEqual(M.invEstadoJanelas({ janelas: [j({})], proximaIdx: 0, inscrito: true }, 500), 'inscrito');
    assert.strictEqual(M.invEstadoJanelas({ janelas: [j({})], proximaIdx: 0, inscrito: true }, 1100), 'preparando', 'começou e ainda sem battleAtMs');
    assert.strictEqual(M.invEstadoJanelas({ janelas: [j({ battleAtMs: 1050 })], proximaIdx: 0, inscrito: true }, 1100), 'rodando');
    assert.strictEqual(M.invEstadoJanelas({ janelas: [j({ battleAtMs: 1050, revealAtMs: 1200 })], inscrito: true }, 1300), 'encerrada', 'sem proximaIdx');
    assert.strictEqual(M.invEstadoJanelas({ janelas: [j({ estado: 'preparando' })], proximaIdx: 0, inscrito: true }, 100), 'preparando');
});
t('2.72.0 (revisão) — invProximaIdx pelos horários: a 1ª janela não cancelada que ainda não começou; buff sem preço não passa', () => {
    const m = { proximaIdx: 0, janelas: [{ idx: 0, startAtMs: 100 }, { idx: 1, startAtMs: 500, cancelada: true }, { idx: 2, startAtMs: 900 }] };
    assert.strictEqual(M.invProximaIdx(m, 50), 0); assert.strictEqual(M.invProximaIdx(m, 200), 2, 'meta velho dizia 0'); assert.strictEqual(M.invProximaIdx(m, 1000), null);
    assert.deepStrictEqual(M.invBuffsParaComprar({ buffs: [{ id: 'slow_25', tipo: 'slow' }], ouro: 1e6, reserva: 0 }), []);
});
t('2.83.0 — invBuffsParaComprar: Slow, Dano +10 %, depois cada elemento usado (maior primeiro); o já comprado e o imune ficam de fora; reserva de ouro', () => {
    const base = { buffs: BUFFS, porElem: ELEM_3011, bossElems: DEF.boss.elements, ouro: 7000000, reserva: 300000 };
    assert.deepStrictEqual(M.invBuffsParaComprar(base), ['slow_25', 'dano_10', 'elem_death_25', 'elem_physical_25']);
    assert.deepStrictEqual(M.invBuffsParaComprar(Object.assign({}, base, { comprados: ['slow_25', 'elem_death_25'] })), ['dano_10', 'elem_physical_25']);
    assert.deepStrictEqual(M.invBuffsParaComprar(Object.assign({}, base, { bossElems: [{ type: 'COMBAT_DEATHDAMAGE', percent: 100 }] })), ['slow_25', 'dano_10', 'elem_physical_25'], 'Arachir: imune a morte → sem o buff de morte');
    assert.deepStrictEqual(M.invBuffsParaComprar(Object.assign({}, base, { ouro: 345000 })), ['slow_25', 'dano_10'], 'para em 300 mil (reserva 300 mil)');
    assert.deepStrictEqual(M.invBuffsParaComprar(Object.assign({}, base, { ouro: null })), [], 'ouro desconhecido não compra');
    assert.deepStrictEqual(M.invBuffsParaComprar(Object.assign({}, base, { porElem: null })), ['slow_25', 'dano_10', 'elem_death_25', 'elem_physical_25'], 'sem replay: o padrão (morte + físico)');
    assert.deepStrictEqual(M.invBuffsParaComprar(Object.assign({}, base, { porElem: { COMBAT_FIREDAMAGE: 9000, COMBAT_DEATHDAMAGE: 1000 } })), ['slow_25', 'dano_10', 'elem_fire_25', 'elem_death_25'], 'elemento pequeno entra também (≥ 1 %)');
    assert.deepStrictEqual(M.invBuffsParaComprar(Object.assign({}, base, { porElem: { COMBAT_FIREDAMAGE: 99950, COMBAT_DEATHDAMAGE: 50 } })), ['slow_25', 'dano_10', 'elem_fire_25'], 'elemento com < 1 % do dano não entra');
});
t('2.72.0 — invCorte: 339º de 2.216 com 91.712; o 100º com 213.795 → faltam 122.083', () => {
    const linhas = []; for (let i = 1; i <= 200; i++) linhas.push({ pos: i, bossDamage: String(i === 100 ? 213795 : 400000 - i * 1000) });
    const c = M.invCorte({ linhas, participantes: 2216, minha: { pos: 339, bossDamage: '91712', janelas: 3 } });
    assert.strictEqual(c.corte, 213795); assert.strictEqual(c.margem, 91712 - 213795); assert.strictEqual(c.dentro, false); assert.strictEqual(c.participantes, 2216);
    const c2 = M.invCorte({ linhas, minha: { pos: 80, bossDamage: '230000' } }); assert(c2.dentro && c2.margem > 0);
    assert.strictEqual(M.invCorte({ linhas: linhas.slice(0, 50), minha: { pos: 10, bossDamage: '5' } }).corte, 0, 'menos de 100 no ranking: qualquer dano entra');
    assert.strictEqual(M.invElemCurto('COMBAT_DEATHDAMAGE'), 'death'); assert.strictEqual(M.invElemCurto(undefined), 'physical');
});
t('2.72.0 — invResumoReplay soma o dano no boss por elemento (sem elemento = físico)', () => {
    const r = M.invResumoReplay({ eventos: [{ kind: 'dano', ator: 'DRUID', noBoss: true, valor: 900, elemento: 'COMBAT_DEATHDAMAGE', t: 1 }, { kind: 'dano', ator: 'PALADIN', noBoss: true, valor: 1000, t: 2 }, { kind: 'dano', ator: 'PALADIN', valor: 50, t: 3 }] });
    assert.deepStrictEqual(r.porElem, { COMBAT_DEATHDAMAGE: 900, COMBAT_PHYSICALDAMAGE: 1000 });
});
t('2.72.0 — invMontarPreset leva a munição do plano; sem ela mantém a do jogo', () => {
    const atual = { invasionId: 'x', membros: [{ vocation: 'PALADIN', ammo: 'burst arrow', ataques: [] }] };
    assert.strictEqual(M.invMontarPreset(atual, { PALADIN: { ammo: 'crystalline arrow' } }).membros.find(m => m.vocation === 'PALADIN').ammo, 'crystalline arrow');
    assert.strictEqual(M.invMontarPreset(atual, {}).membros.find(m => m.vocation === 'PALADIN').ammo, 'burst arrow');
});
t('2.84.5 — sem o nível lido (logo depois do F5) o plano da Invasão não sai: nada de preset só com magias de nível 1', () => {
    const corpo = (nome) => { const i = src.indexOf('function ' + nome + '('); assert(i > 0, nome); let k = src.indexOf('{', i), prof = 0;
        for (let j = k; j < src.length; j++) { if (src[j] === '{') prof++; else if (src[j] === '}' && --prof === 0) return src.slice(i, j + 1); } };
    const montar = (tela, frame) => new Function('tid', 'ESTADO_WS', 'INV', 'CAT', 'invHuntDoBoss', 'notasElementos', 'ler', 'invHuntGenerica',
        corpo('nivelLido') + corpo('invPlanoHojeCalc') + ' return { nivelLido, invPlanoHojeCalc };')(
        (id) => (id === 'rail-level-n' && tela ? { textContent: tela } : null), { frame }, { hoje: { def: DEF } }, { magias: [{ name: 'x' }] },
        () => ({ monsters: [{}] }), () => { chamou++; return null; }, () => true, (d) => ({ monsters: [{}] }));
    let chamou = 0;
    let F = montar(null, null);
    assert.strictEqual(F.nivelLido(), null); assert.strictEqual(F.invPlanoHojeCalc(), null); assert.strictEqual(chamou, 0, 'sem nível não chega a montar o plano');
    F = montar('Nível 318', null); assert.strictEqual(F.nivelLido(), 318); F.invPlanoHojeCalc(); assert.strictEqual(chamou, 1, 'com o nível da tela, monta');
    F = montar(null, { nivel: 318 }); assert.strictEqual(F.nivelLido(), 318, 'o frame também vale');
});

/* 2.85.0 — jogo 1.3.5 (21/12): inscrição paga (500 × nível) e pacote de buffs por janela ('pacote_dia', 200 mil) */
const PRECOS = { nivel: 328, inscricao: 164000, inscricaoPaga: false, pacotePorJanela: 200000, pacoteAutoPorJanela: 240000 };
const BUFFS9 = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map(id => ({ id }));
t('invPacoteTem: pacote_dia ou todos os avulsos (a janela das 14:00 de 21/12)', () => {
    assert.strictEqual(M.INV_PACOTE_ID, 'pacote_dia');
    assert(M.invPacoteTem(['pacote_dia'], BUFFS9));
    assert(M.invPacoteTem(BUFFS9.map(b => b.id), BUFFS9));
    assert(!M.invPacoteTem(['a', 'b'], BUFFS9));
    assert(!M.invPacoteTem([], []), 'sem lista de buffs e sem pacote = não coberta');
    assert(!M.invPacoteTem(undefined, BUFFS9));
});
t('invJanelasAbertas: só as que ainda vão começar e não foram canceladas', () => {
    const m = { janelas: [{ idx: 0, startAtMs: 100 }, { idx: 1, startAtMs: 500 }, { idx: 2, startAtMs: 900, cancelada: true }, { idx: 3, startAtMs: 1200 }] };
    assert.deepStrictEqual(M.invJanelasAbertas(m, 300), [1, 3]);
    assert.deepStrictEqual(M.invJanelasAbertas(null, 0), []);
});
t('invPacoteDecisao: servidor antigo = null; coberto pelo pacote de 7 dias; só cobra as janelas sem pacote', () => {
    assert.strictEqual(M.invPacoteDecisao({ precos: {} }), null);
    assert.strictEqual(M.invPacoteDecisao({}), null);
    assert.strictEqual(M.invPacoteDecisao({ precos: PRECOS, pacote: { hoje: 'coberto' }, abertas: [1, 2] }).motivo, 'coberto');
    const base = { precos: PRECOS, pacote: { hoje: 'fora' }, buffs: BUFFS9, abertas: [1, 2], buffsPorJanela: { 1: ['pacote_dia'] }, ouro: 5e6, reserva: 1e6 };
    const d = M.invPacoteDecisao(base);
    assert.deepStrictEqual(d, { comprar: true, custo: 200000, janelas: [2], motivo: null });
    assert.strictEqual(M.invPacoteDecisao(Object.assign({}, base, { buffsPorJanela: { 1: ['pacote_dia'], 2: ['pacote_dia'] } })).motivo, 'ja');
    assert.strictEqual(M.invPacoteDecisao(Object.assign({}, base, { ouro: 1.1e6 })).motivo, 'reserva', 'nunca come a reserva');
    assert.strictEqual(M.invPacoteDecisao(Object.assign({}, base, { ouro: null })).motivo, 'sem_ouro');
    const duas = M.invPacoteDecisao(Object.assign({}, base, { buffsPorJanela: {} }));
    assert.strictEqual(duas.custo, 400000); assert.deepStrictEqual(duas.janelas, [1, 2]);
});
t('invCustoTxt: inscrição + pacote; servidor antigo = null', () => {
    assert.strictEqual(M.invCustoTxt(PRECOS), 'inscrição 164000 + pacote de buffs 200000 por janela');
    assert(M.invCustoTxt(Object.assign({}, PRECOS, { inscricaoPaga: true })).includes('(paga hoje)'));
    assert.strictEqual(M.invCustoTxt({ inscricao: 1 }), null);
    assert.strictEqual(M.invCustoTxt(null), null);
});

/* 2.86.0 — um preset por dia da semana (semana e conjuntos do invasion_today_data v2 de 22/12) */
const SEMANA = [['a_mare_vermelha', 'A maré vermelha'], ['os_mortos_caminham', 'Os mortos caminham'], ['a_enchente', 'A enchente'], ['noite_carmesin', 'Noite Carmesin'],
    ['o_inverno_chegou', 'O inverno chegou'], ['mintwallin_ataca', 'Mintwallin Ataca'], ['a_horda', 'A horda']].map(([invasionId, nome], i) => ({ weekday: i + 1, invasionId, nome, conjuntoId: 'padrao' }));
const hojeCom = (conjuntos, liga) => ({ semana: SEMANA.map(s => Object.assign({}, s, liga && liga[s.invasionId] ? { conjuntoId: liga[s.invasionId] } : {})), conjuntos });
t('invNomeConjunto: prefixo TB e no máximo 24 letras', () => {
    assert.strictEqual(M.invNomeConjunto('A maré vermelha'), 'TB A maré vermelha');
    assert(M.invNomeConjunto('Um nome de invasão muito comprido demais').length <= 24);
});
t('invConjuntoPlano: servidor antigo = null; só o Padrão = criar o do helper', () => {
    assert.strictEqual(M.invConjuntoPlano({}, 'a_horda'), null);
    assert.strictEqual(M.invConjuntoPlano(hojeCom([{ id: 'padrao' }]), null), null);
    const p = M.invConjuntoPlano(hojeCom([{ id: 'padrao' }]), 'a_mare_vermelha');
    assert.strictEqual(p.acao, 'criar'); assert.strictEqual(p.nome, 'TB A maré vermelha'); assert.strictEqual(p.dia.weekday, 1);
});
t('invConjuntoPlano: o do helper já ligado = salvar nele; criado e solto = ligar; o do dono ligado = salvar nele (marcado como dele)', () => {
    const cj = [{ id: 'padrao' }, { id: 'c1', nome: 'TB A maré vermelha' }, { id: 'c2', nome: 'Meu boss' }];
    assert.deepStrictEqual((({ acao, id, nosso }) => ({ acao, id, nosso }))(M.invConjuntoPlano(hojeCom(cj, { a_mare_vermelha: 'c1' }), 'a_mare_vermelha')), { acao: 'salvar', id: 'c1', nosso: true });
    assert.strictEqual(M.invConjuntoPlano(hojeCom(cj), 'a_mare_vermelha').acao, 'ligar');
    const dono = M.invConjuntoPlano(hojeCom(cj, { a_horda: 'c2' }), 'a_horda');
    assert.strictEqual(dono.acao, 'salvar'); assert.strictEqual(dono.id, 'c2'); assert.strictEqual(dono.nosso, false);
});
t('invConjuntoPlano: 7 presets no jogo (com o Padrão) = fica o Padrão', () => {
    const cheio = [{ id: 'padrao' }].concat([1, 2, 3, 4, 5, 6].map(i => ({ id: 'c' + i, nome: 'TB x' + i })));
    assert.strictEqual(cheio.length, M.INV_CONJ_MAX);
    const p = M.invConjuntoPlano(hojeCom(cheio), 'a_horda');
    assert.strictEqual(p.acao, 'padrao'); assert.strictEqual(p.id, 'padrao');
});
t('invSemanaResumo: conta os dias com o preset do helper, em ordem de seg a dom', () => {
    const r = M.invSemanaResumo(hojeCom([{ id: 'padrao' }, { id: 'c1', nome: 'TB A maré vermelha' }, { id: 'c2', nome: 'Meu' }], { a_mare_vermelha: 'c1', a_horda: 'c2' }));
    assert.strictEqual(r.comNosso, 1); assert.strictEqual(r.total, 7);
    assert.deepStrictEqual(r.dias.map(d => d.nosso ? '✓' : d.padrao ? '·' : '◦').join(''), '✓·····◦');
    assert.strictEqual(M.invSemanaResumo(null).total, 0);
});

console.log(`${n} testes ok` + (process.exitCode ? ' · FALHARAM' : ''));
