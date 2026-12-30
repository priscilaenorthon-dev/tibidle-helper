// Roda: node testes/invasao.test.js
// Invasão (2.17.0): o trecho puro (@@INVASAO) com a definição real de 12/10 ("A maré vermelha", Edward Teach) lida do socket.
const fs = require('fs'), path = require('path'), assert = require('assert');
const raiz = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(raiz, 'tibidle-helper.user.js'), 'utf8');
const ini = src.indexOf('/* @@INVASAO-INICIO'), fim = src.indexOf('/* @@INVASAO-FIM */');
assert(ini > 0 && fim > ini, 'marcadores @@INVASAO não encontrados');
const M = new Function(src.slice(ini, fim) + ' return { invBuffsDaProxima, INV_VOCS, INV_CONJ_MAX, invHuntDoBoss, invCobertura, invPosicoes, invCasasValidas, invMontarPreset, invResumoReplay, invTemplateDoReplay, invAplicarTemplate, invHuntGenerica, INV_BOSSES, invMunicaoAlvo, invNotaPeca, invEquipDano, invSemImbuement, invImbFalta, invImbCustos, invParaTrancar, invReservasParaTrancar, invParaDestrancar, invSoltas, invDiasDoConjunto, invInscricaoDecisao, invVereditoCompra, invMaximo, invMaxModo, invMaxConta, invChance, invChanceTxt, invJanelasRodadas, invBuffsDaJanela, invApoioCav, invEscolheCav, invFatiaDoSim, invEstadoJanelas, invBuffsParaComprar, invCorte, invElemCurto, invProximaIdx, INV_PACOTE_ID, invPacoteTem, invJanelasAbertas, invPacoteDecisao, invDiaPago, invCustoTxt, invConjuntoPlano, invNomeConjunto, invSemanaResumo, invImbCabe, invForma, invConta, invVarinhaSemSim, invElemsDoBoss, invLegadoPct, invDistribui, invValeVestir, invMarcos, invRefino, invRitmo, invHistorico };')();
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

t('2.99.3 — invBuffsDaProxima: a próxima janela manda; sem próxima, a última; pacote = todos; dia trocado = null', () => {
    const d = { date: 'a', buffs: [{ id: 'x' }, { id: 'y' }], buffsPorJanela: { 1: ['x'], 2: ['pacote_dia'] } }, m = { date: 'a', janelas: [0, 1, 2].map(idx => ({ idx, startAtMs: 100 * (idx + 1) })) };
    const f = (ag, dd, mm) => { const r = M.invBuffsDaProxima(dd || d, mm || m, ag); return r && r.map(b => b.id); };
    assert.deepStrictEqual(f(50), []); assert.deepStrictEqual(f(150), ['x']); assert.deepStrictEqual(f(250), ['x', 'y']); assert.deepStrictEqual(f(999), ['x', 'y']);
    assert.strictEqual(f(50, null, { date: 'b', janelas: m.janelas }), null);
    assert.deepStrictEqual(f(50, Object.assign({}, d, { pacote: { hoje: 'coberto' } })), ['x', 'y']);
});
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
t('2.99.21 — invCasasValidas: casa fora do mapa ou repetida é refeita; as boas ficam; sem lista, nada muda', () => {
    const bom = { KNIGHT: { pos: { x: 19, y: 7 } }, PALADIN: { pos: { x: 12, y: 9 } }, SORCERER: { pos: { x: 14, y: 7 } }, DRUID: { pos: { x: 12, y: 5 } } };
    assert.strictEqual(M.invCasasValidas(DEF, bom), bom);
    for (const ruim of [{ x: 13, y: 1 }, { x: 12, y: 9 }, null]) {
        const r = M.invCasasValidas(DEF, Object.assign({}, bom, { DRUID: { pos: ruim, ataques: ['x'] } })), ks = M.INV_VOCS.map(v => r[v].pos.x + ',' + r[v].pos.y);
        assert.strictEqual(new Set(ks).size, 4); assert(PP.some(c => c.x === r.DRUID.pos.x && c.y === r.DRUID.pos.y)); assert.deepStrictEqual(r.DRUID.ataques, ['x']);
        assert(r.DRUID.pos.x >= 8, 'no miolo, não no canto: ' + JSON.stringify(r.DRUID.pos));
        for (const v of ['KNIGHT', 'PALADIN', 'SORCERER']) assert.deepStrictEqual(r[v].pos, bom[v].pos);
    }
    assert.strictEqual(M.invCasasValidas({}, bom), bom);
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
t('2.72.0 — invMunicaoAlvo: arco → crystalline (alvo único, nível 90+), besta → spectral bolt (150+) ou infernal; sem arco/besta = null', () => {
    assert.strictEqual(M.invMunicaoAlvo('jungle bow', 260), 'crystalline arrow');
    assert.strictEqual(M.invMunicaoAlvo('jungle bow', 60), 'onyx arrow');
    assert.strictEqual(M.invMunicaoAlvo('royal crossbow', 260), 'spectral bolt'); // 2.86.2
    assert.strictEqual(M.invMunicaoAlvo('royal crossbow', 149), 'infernal bolt');
    assert.strictEqual(M.invMunicaoAlvo('assassin star', 260), null);
    assert.strictEqual(M.invMunicaoAlvo(null, 260), null);
});
/* 2.87.0 — equipamento só da Invasão (peças reais da ContaA, 23/12) */
const ARCO = { iid: 'arco', nome: 'jungle bow', slot: 'weapon', origem: 'corpo', dono: 'PALADIN', duasMaos: true, attrs: { attack: 6, skilldist: 1, level: 150 }, forja: { refino: 4, raridade: 1, atributos: [{ id: 'dano_elem_sagrado', valor: 1.7 }] } };
const BESTA = { iid: 'besta', nome: 'royal crossbow', slot: 'weapon', origem: 'mochila', dono: null, duasMaos: true, attrs: { attack: 5, level: 130 }, forja: { refino: 0, raridade: 1, atributos: [{ id: 'dano_elem_fogo', valor: 2.2 }] } };
const CTX = { lvl: 334, dist: 114, melee: 74 }, sempre = () => true;
t('2.87.0 — a munição conta na arma: a besta ganha do arco +4 (~5 % do dano do Paladino) e abaixo do 150 não', () => {
    const g = M.invNotaPeca(BESTA, 'PALADIN', CTX) - M.invNotaPeca(ARCO, 'PALADIN', CTX);
    assert(g > 4 && g < 7, 'ganho ' + g);
    assert(M.invNotaPeca(BESTA, 'PALADIN', { lvl: 100, dist: 114 }) - M.invNotaPeca(ARCO, 'PALADIN', { lvl: 100, dist: 114 }) < g - 5);
});
t('2.87.0 — invEquipDano: pina a peça de mais dano, não repete peça, respeita o pino do dono e quem veste', () => {
    const cap = { iid: 'cap', nome: 'rubber cap', slot: 'head', origem: 'depósito', dono: null, attrs: { magiclevelpoints: 1 }, forja: { atributos: [] } };
    const mon = (v) => ({ iid: 'm' + v, nome: 'magma monocle', slot: 'head', origem: 'corpo', dono: v, attrs: {}, forja: { atributos: [] } });
    const pode = (p, v) => (p.slot === 'weapon' ? v === 'PALADIN' : v === 'SORCERER' || v === 'DRUID');
    const ps = [ARCO, BESTA, cap, mon('SORCERER'), mon('DRUID')], r = M.invEquipDano(ps, CTX, pode);
    assert.strictEqual(r.PALADIN.weapon.iid, 'besta');
    assert.strictEqual(['SORCERER', 'DRUID'].filter(v => r[v] && r[v].head).length, 1, 'um rubber cap só para um mago');
    assert.strictEqual(M.invEquipDano(ps, CTX, pode, null, { PALADIN: new Set(['weapon']) }).PALADIN, undefined);
    const alheia = Object.assign({}, cap, { origem: 'corpo', dono: 'DRUID' });
    assert.strictEqual(M.invEquipDano([alheia, mon('SORCERER')], CTX, sempre).SORCERER, undefined, 'nunca tira do corpo de outro');
});
t('2.87.0 — imbuement ativo pesa: arma com crítico e nível mágico não perde para uma sem encaixe', () => {
    const val = (im) => ({ 3: 50, 16: 2 })[im.category], soDruida = (p, v) => v === 'DRUID';
    const rod = { iid: 'r', nome: 'jungle rod', slot: 'weapon', origem: 'corpo', dono: 'DRUID', attrs: { magiclevelpoints: 1 }, forja: { atributos: [] }, imbuements: [{ category: 3 }, { category: 16 }] };
    const muck = { iid: 'k', nome: 'muck rod', slot: 'weapon', origem: 'depósito', dono: null, attrs: { magiclevelpoints: 1 }, forja: { atributos: [{ id: 'nivel_magico', valor: 1 }, { id: 'dano_elem_morte', valor: 2 }] } };
    assert.strictEqual(M.invEquipDano([rod, muck], CTX, soDruida, val).DRUID, undefined);
    assert(M.invEquipDano([Object.assign({}, rod, { imbuements: [null, null] }), muck], CTX, soDruida, val).DRUID, 'vencido: a muck rod passa');
    assert.deepStrictEqual(M.invSemImbuement([rod, ARCO]), ['PALADIN']);
});
t('2.87.0 — fatia do boss de hoje: linha de morte não vale nada contra boss imune a morte', () => {
    const f = M.invFatiaDoSim('DRUID', { fogo: 80, gelo: 20 }, n => n === 'fogo' ? 'COMBAT_FIREDAMAGE' : 'COMBAT_ICEDAMAGE');
    assert.deepStrictEqual(f, { golpe: 0, magiaFis: 0, mag: 1, elem: { fogo: 0.8, gelo: 0.2 } });
    const p = { slot: 'necklace', attrs: {}, forja: { atributos: [{ id: 'dano_elem_morte', valor: 5 }] } };
    assert.strictEqual(M.invNotaPeca(p, 'DRUID', Object.assign({ fatia: { DRUID: f } }, CTX)), 0);
    assert(M.invNotaPeca(p, 'DRUID', CTX) > 4);
});
t('2.87.0 — o pacote do dia conta como todos os buffs da janela (sem ele a projeção de 23/12 deu 355 mil × 195 mil)', () => {
    const d = { buffs: [{ id: 'slow_25', tipo: 'slow' }, { id: 'dano_10', tipo: 'dano' }], buffsPorJanela: { 2: ['pacote_dia'], 1: ['dano_10'] } };
    assert.strictEqual(M.invBuffsDaJanela(d, 2).length, 2);
    assert.deepStrictEqual(M.invBuffsDaJanela(d, 1).map(b => b.id), ['dano_10']);
    assert.strictEqual(M.invBuffsDaJanela(d, 0).length, 0);
});
t('2.87.0 — Train Party × Blood Rage: vale o que der mais pontos, sem folga (2.90.4, dono 25/12); Paladino longe ou Cavaleiro forte = Blood Rage', () => {
    const b = { cav: 13851, cavSoma: 3877, palFis: 55300, melee: 74, dist: 114, total: 195000 };
    const r = M.invApoioCav(b); assert(r.dif < 0 && r.dif > -1950, 'dif ' + r.dif); assert.strictEqual(r.suporte, 'Blood Rage');
    const p = M.invApoioCav(Object.assign({}, b, { palFis: 160000 })); assert(p.dif > 0); assert.strictEqual(p.suporte, 'Train Party');
    assert.strictEqual(M.invApoioCav(Object.assign({}, b, { perto: false })).suporte, 'Blood Rage');
    assert.strictEqual(M.invApoioCav(Object.assign({}, b, { cav: 60000 })).suporte, 'Blood Rage');
});
t('2.96.0 — casa do Cavaleiro e apoio decididos juntos: Blood Rage fica na melhor casa; só vai para perto se o Train Party pagar a troca', () => {
    const base = { palFis: 55300, melee: 74, meleeT: 66, dist: 114, total: 158000 }, lim = 25;
    const longe = { e: { dano: 13000, porSkill: {} }, dx: 6, dy: 3 }, perto = { e: { dano: 12000, porSkill: {} }, dx: 2, dy: 3 };
    let r = M.invEscolheCav([longe, perto], base, 'Blood Rage', lim, true);
    assert.strictEqual(r.e, longe.e); assert.strictEqual(r.apoio.suporte, 'Blood Rage'); assert.strictEqual(r.s, 0);
    r = M.invEscolheCav([longe, perto], Object.assign({}, base, { palFis: 260000 }), 'Blood Rage', lim, true);
    assert.strictEqual(r.e, perto.e); assert.strictEqual(r.apoio.suporte, 'Train Party'); assert.strictEqual(r.s, 1);
    assert.strictEqual(M.invEscolheCav([longe, perto], Object.assign({}, base, { palFis: 260000 }), 'Blood Rage', lim, false).e, longe.e, 'sem a magia no nível');
    r = M.invEscolheCav([longe, perto], Object.assign({}, base, { palFis: 260000 }), 'Train Party', lim, true);
    assert.strictEqual(r.e, perto.e, 'medido com Train Party: sair de perto custa o tiro do Paladino'); assert.strictEqual(r.s, 0);
});
t('2.87.2 — Train Party soma +3 sem o × 1,4 do Sharpshooter; Blood Rage × 1,35 só na skill treinada', () => {
    const b = { cav: 12950, cavSoma: 0, palFis: 55300, melee: 74, meleeT: 66, dist: 114, total: 158000 }, r = M.invApoioCav(b);
    assert.strictEqual(r.ganhaPal, Math.round(55300 * 0.92 * 3 / 114));
    assert(Math.abs(r.perdeCav - 12950 * 0.95 * (1 - 77 / 97)) < 2, 'perdeCav ' + r.perdeCav);
    assert(M.invApoioCav(Object.assign({}, b, { meleeT: undefined })).perdeCav > r.perdeCav, 'sem a treinada, a conta antiga');
});
t('2.87.2 — arma do Paladino: a parte do nível não cresce com o ataque (besta 83 × arco 75 ≈ +9,8 % no tiro, não +10,7 %)', () => {
    const p = (a) => ({ nome: 'royal crossbow', slot: 'weapon', attrs: { attack: a }, forja: { refino: 0, atributos: [] } });
    const c = { lvl: 336, dist: 111, fatia: { PALADIN: { golpe: 1, magiaFis: 0, mag: 0, elem: {} } } }, g = M.invNotaPeca(p(5), 'PALADIN', c);
    assert(Math.abs(g - 9.8) < 0.15, 'ganho ' + g);
});
t('2.87.2 — invMaxModo: o botão serve em conta sem Premium e sem ouro (só monta); jogo ocupado ou sem socket = erro', () => {
    const b = { socket: true, trava: null, premium: true, ouro: 9e6 };
    assert.strictEqual(M.invMaxModo(b).mercado, true);
    for (const x of [{ premium: false }, { ouro: 0 }, { ouro: null }]) { const r = M.invMaxModo(Object.assign({}, b, x)); assert.strictEqual(r.mercado, false); assert(r.motivo && !r.erro); }
    assert(M.invMaxModo(Object.assign({}, b, { socket: false })).erro); assert(M.invMaxModo(Object.assign({}, b, { trava: 'Scan' })).erro);
});
t('2.88.0 — invMaxConta: peças, imbuements, buffs, total e sobra', () => {
    const c = M.invMaxConta({ passos: [{ preco: 400000, custo: 1010000 }, { preco: 0, custo: 1450000 }], precos: { pacotePorJanela: 200000 }, faltam: 2, ouro: 9e6 });
    assert.deepStrictEqual(c, { pecas: 400000, imb: 2060000, janela: 200000, faltam: 2, buffs: 400000, dia: 600000, total: 2860000, sobra: 6140000 });
    assert.strictEqual(M.invMaxConta({ passos: [], precos: null, faltam: 0, ouro: null }).sobra, null);
});
t('2.88.1 — invChanceTxt: diz quando só passa do corte com as compras, e quando a conta perdeu as janelas', () => {
    const q = M.invChance(44566, 54482, 1), z = M.invChanceTxt({ q, ganho: 14237, rodadas: 1, meu: 0 });
    assert.strictEqual(q.nivel, 'fora'); assert.strictEqual(z.nivel, 'compra'); assert.strictEqual(z.com.prev, 58803); assert.strictEqual(z.falta, true);
    assert.strictEqual(M.invChanceTxt({ q, ganho: 1000, rodadas: 1, meu: 5 }).nivel, 'fora'); assert.strictEqual(M.invChanceTxt({ q, ganho: 0, rodadas: 1, meu: 5 }).com, null);
    assert.strictEqual(M.invChanceTxt({ q: M.invChance(62808, 54482, 1), ganho: 3157, rodadas: 1, meu: NaN }).nivel, 'entra'); assert.strictEqual(M.invChanceTxt({ q: null, ganho: 5 }), null);
});
t('2.88.0 — invChance: previsão de uma janela × o 100º por janela rodada; sem ranking = null', () => {
    assert.strictEqual(M.invChance(62808, 54482, 1).nivel, 'entra'); assert.strictEqual(M.invChance(62808, 54482 * 2, 2).pct, 15);
    assert.strictEqual(M.invChance(53000, 54482, 1).nivel, 'limite'); assert.strictEqual(M.invChance(30000, 54482, 1).nivel, 'fora');
    for (const x of [[0, 1, 1], [1, 0, 1], [1, 1, 0], [undefined, undefined, undefined]]) assert.strictEqual(M.invChance(...x), null);
    const m = { janelas: [{ startAtMs: 1e6 }, { startAtMs: 2e6 }, { startAtMs: 5e5, cancelada: true }] };
    assert.strictEqual(M.invJanelasRodadas(m, 1e6 + 4 * 60000 + 1), 1); assert.strictEqual(M.invJanelasRodadas(null, 1), 0);
});
t('2.88.0 — nada de buff sem o toque: o laço do TOP 100 chama invComprarBuffs sem `clicou`, e só invBuffsClique passa', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8');
    assert.strictEqual((src.match(/await invComprarBuffs\([^\n]*true, true\);/g) || []).length, 1);
    assert(src.includes('await invComprarBuffs(m, h, prox, simOk);'));
    assert(src.includes('if (pac && pac.comprar && !clicou)') && src.indexOf('if (pac && pac.comprar && !clicou)') < src.indexOf('if (pac) return invComprarPacote'));
});
t('2.90.2 — toda inscrição leva comBuff: sem o campo o servidor responde invasion_unavailable (25/12, ContaC)', () => {
    const envios = src.split('\n').filter(l => /enviarWS\(\{ type: 'invasion_join'|trPedir\('invasion_join'/.test(l));
    assert.strictEqual(envios.length, 3); for (const l of envios) assert(/comBuff: (true|false)/.test(l), l.trim());
    assert.strictEqual(envios.filter(l => /comBuff: true/.test(l)).length, 1, 'só o botão dos buffs gasta');
});
t('2.87.2 — jogo 1.3.7: inscrição grátis no texto do custo', () => {
    assert.strictEqual(M.invCustoTxt({ inscricao: 0, inscricaoPaga: true, pacotePorJanela: 200000 }), 'inscrição grátis + pacote de buffs 200000 por janela');
});
t('2.87.0 — invMontarPreset: o pino do plano entra, o null tira o do helper e o do dono fica', () => {
    const at = { invasionId: 'x', membros: [{ vocation: 'PALADIN', equipamento: { weapon: { iid: 'velho', pinado: true }, ring: { iid: 'dono', pinado: true }, head: { iid: 'h', pinado: false } } }] };
    const p = M.invMontarPreset(at, { PALADIN: { pinos: { weapon: 'besta' } } }).membros.find(m => m.vocation === 'PALADIN').pinos;
    assert.deepStrictEqual(p, { weapon: 'besta', ring: 'dono' });
    assert.deepStrictEqual(M.invMontarPreset(at, { PALADIN: { pinos: { weapon: null } } }).membros.find(m => m.vocation === 'PALADIN').pinos, { ring: 'dono' });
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
t('2.91.1 — dia com o preset emprestado de outro boss passa para o Padrão, a 7ª vaga', () => {
    const cj = [{ id: 'padrao' }].concat(SEMANA.slice(0, 6).map((s, i) => ({ id: 'c' + (i + 1), nome: 'TB ' + s.nome })));
    const liga = Object.fromEntries(SEMANA.map((s, i) => [s.invasionId, 'c' + (i + 1)])); liga.a_horda = 'c1';
    const acao = (l, inv, c) => { const p = M.invConjuntoPlano(hojeCom(c || cj, l), inv); return p.acao + ':' + p.id; };
    assert.strictEqual(acao(liga, 'a_horda'), 'padrao:padrao');
    assert.strictEqual(acao(liga, 'a_mare_vermelha'), 'salvar:c1', 'o dono do preset continua nele');
    assert.strictEqual(acao(Object.assign({}, liga, { a_enchente: 'padrao' }), 'a_horda'), 'salvar:c1', 'Padrão já usado por outro dia');
    assert.strictEqual(acao(liga, 'a_horda', cj.map(c => c.id === 'c1' ? { id: 'c1', nome: 'Meu boss' } : c)), 'salvar:c1', 'preset do dono não sai');
});
t('invSemanaResumo: conta os dias com o preset do helper, em ordem de seg a dom', () => {
    const r = M.invSemanaResumo(hojeCom([{ id: 'padrao' }, { id: 'c1', nome: 'TB A maré vermelha' }, { id: 'c2', nome: 'Meu' }], { a_mare_vermelha: 'c1', a_horda: 'c2' }));
    assert.strictEqual(r.comNosso, 1); assert.strictEqual(r.total, 7);
    assert.deepStrictEqual(r.dias.map(d => d.nosso ? '✓' : d.padrao ? '·' : '◦').join(''), '✓·····◦');
    assert.strictEqual(M.invSemanaResumo(null).total, 0);
});

/* 2.99.5 — as 5 falhas achadas na revisão de 26/12 */
t('2.99.5 — dia com o preset de outro boss: com vaga cria o seu, solto religa o seu; o dono do preset fica', () => {
    const cj = [{ id: 'padrao' }, { id: 'c1', nome: 'TB Os mortos caminham' }], liga = { os_mortos_caminham: 'c1', a_horda: 'c1' }, f = (inv, c, l) => { const p = M.invConjuntoPlano(hojeCom(c || cj, l || liga), inv); return p.acao + ':' + p.id; };
    assert.strictEqual(f('a_horda'), 'criar:null'); assert.strictEqual(f('os_mortos_caminham'), 'salvar:c1');
    assert.strictEqual(f('a_horda', cj.concat([{ id: 'c2', nome: 'TB A horda' }])), 'ligar:c2');
    assert.strictEqual(f('a_horda', [{ id: 'padrao' }, { id: 'c1', nome: 'Meu boss' }]), 'salvar:c1', 'preset do dono não sai');
    assert.strictEqual(f('a_horda', null, { a_horda: 'c1' }), 'salvar:c1', 'sozinho no preset: fica');
});
const CAV = (x) => Object.assign({ origem: 'depósito', dono: null, slot: 'weapon', attrs: { attack: 50, weaponType: 'axe' }, forja: { atributos: [] } }, x), soCav = (p, v) => v === 'KNIGHT';
const MACH = CAV({ iid: 'm1', nome: 'machado', origem: 'corpo', dono: 'KNIGHT' }), ESC = CAV({ iid: 'e1', nome: 'escudo +3', slot: 'shield', attrs: { skillsword: 3 } }), ESC0 = CAV({ iid: 'e0', nome: 'escudo', slot: 'shield', origem: 'corpo', dono: 'KNIGHT', attrs: {} });
t('2.99.5 — Cavaleiro: arma de 2 mãos concorre com arma + escudo, tira o escudo pinado e respeita o escudo do dono', () => {
    const forte = CAV({ iid: 'd1', nome: 'martelo', duasMaos: true, attrs: { attack: 80 } }), fraca = CAV({ iid: 'd2', nome: 'martelo fraco', duasMaos: true, attrs: { attack: 51 } });
    const D = M.invDistribui([MACH, ESC0, ESC, forte], CTX, soCav);
    assert.strictEqual(D.troca.KNIGHT.weapon.iid, 'd1'); assert.strictEqual(D.troca.KNIGHT.shield, undefined); assert.strictEqual(D.set.KNIGHT.shield, undefined);
    const f = M.invEquipDano([MACH, ESC0, ESC, fraca], CTX, soCav).KNIGHT;
    assert.strictEqual(f.weapon, undefined, '+1 de ataque não paga os +3 do escudo'); assert.strictEqual(f.shield.iid, 'e1');
    assert.strictEqual(M.invEquipDano([MACH, ESC0, forte], CTX, soCav, null, { KNIGHT: new Map([['shield', 'e0']]) }).KNIGHT, undefined, 'escudo pinado pelo dono');
    const boa1 = CAV({ iid: 'u1', nome: 'espada', attrs: { attack: 60 } }), media = CAV({ iid: 'd3', nome: 'martelo médio', duasMaos: true, attrs: { attack: 61 } }), g = M.invEquipDano([MACH, ESC0, ESC, boa1, media], CTX, soCav).KNIGHT;
    assert.strictEqual(g.weapon.iid, 'u1', 'espada + escudo juntos ganham da de 2 mãos'); assert.strictEqual(g.shield.iid, 'e1');
    const vest = Object.assign({}, forte, { origem: 'corpo', dono: 'KNIGHT' }); assert.strictEqual(M.invEquipDano([vest, ESC], CTX, soCav).KNIGHT, undefined, 'com 2 mãos vestida, escudo não entra');
});
t('2.99.5 — munição pelo ammotype da ficha; sem ele, pelo nome', () => {
    assert.strictEqual(M.invMunicaoAlvo('The Devileye', 260, 'bolt'), 'spectral bolt'); assert.strictEqual(M.invMunicaoAlvo('The Devileye', 260), null); assert.strictEqual(M.invMunicaoAlvo('jungle bow', 260, undefined), 'crystalline arrow');
    const dev = Object.assign({}, BESTA, { nome: 'The Devileye', attrs: { attack: 5, ammotype: 'bolt' } }); assert(Math.abs(M.invNotaPeca(dev, 'PALADIN', CTX) - M.invNotaPeca(BESTA, 'PALADIN', CTX)) < 0.01);
});
t('2.99.5 — sem o simulador: o tiro da varinha conta, com a resistência do boss; as notas do boss vêm da tabela', () => {
    const zu = { name: 'Zushuka' }, el = M.invElemsDoBoss(zu); assert.strictEqual(el.find(e => e.type === 'COMBAT_ICEDAMAGE').percent, 100);
    assert.deepStrictEqual(M.invHuntDoBoss({ boss: zu }).monsters[0].elements, el); assert.deepStrictEqual(M.invElemsDoBoss({ name: 'Minotaur Warlord' }), []); assert.strictEqual(M.invElemsDoBoss({ name: 'Zushuka', elements: [{ type: 'X', percent: 1 }] }).length, 1, 'o que o jogo manda vale');
    const V = M.invVarinhaSemSim(CTX, el); assert.strictEqual(V.resist.ice, 100); assert(V.total.SORCERER > 40000 && V.total.SORCERER < 65000, V.total.SORCERER);
    const w = (iid, wandType, a, b, ml, x) => Object.assign({ iid, nome: iid, slot: 'weapon', origem: 'depósito', dono: null, attrs: { wandType, fromDamage: a, toDamage: b, magiclevelpoints: ml }, forja: { atributos: [] } }, x), fogo = w('forte', 'energy', 80, 100, 0, { origem: 'corpo', dono: 'SORCERER' }), fraca = w('fraca', 'energy', 5, 10, 2), soF = (p, v) => v === 'SORCERER';
    assert(M.invEquipDano([fogo, fraca], CTX, soF).SORCERER, 'sem a conta do tiro a fraca ganhava pelo ML');
    assert.strictEqual(M.invEquipDano([fogo, fraca], Object.assign({ varinha: V }, CTX), soF).SORCERER, undefined);
});
/* 2.87.0 — tiro da varinha e o botão INVASÃO NO MÁXIMO */
const IMB = (i) => ({ 3: 50, 15: 4, 16: 4 })[i.category] || 0;
const PF = { attrs: { imbuementslot: 2, 'critical hit': 3, 'skillboost magic level': 3, magiclevelpoints: 1, wandType: 'earth', fromDamage: 80, toDamage: 100 }, forja: {}, slot: 'weapon' };
const TOT = { KNIGHT: 11000, PALADIN: 75000, SORCERER: 50000, DRUID: 50000 };
const ctxDe = (resist) => [{ c: { lvl: 334, dist: 114, melee: 74, varinha: { resist, tiros: 44, total: TOT } }, total: TOT }];
t('invNotaPeca: o tiro da varinha some contra boss imune e cai pela metade com 50 %', () => {
    const nota = (x) => M.invNotaPeca(PF, 'SORCERER', ctxDe({ earth: x })[0].c, IMB);
    const cheio = nota(0) - nota(100), meio = nota(50) - nota(100);
    assert(cheio > 10 && Math.abs(meio - cheio / 2) < 0.05, `${cheio} ${meio}`);
});
t('invImbFalta: só o que cabe e o que falta', () => {
    assert.deepStrictEqual(M.invImbFalta(PF, 'SORCERER'), ['Epiphany', 'Strike']);
    assert.deepStrictEqual(M.invImbFalta(Object.assign({}, PF, { imbuements: [{ category: 3, base: 3 }, null] }), 'SORCERER'), ['Epiphany']);
    assert.deepStrictEqual(M.invImbFalta(Object.assign({}, PF, { imbuements: [{ category: 1 }, { category: 2 }] }), 'SORCERER'), []);
    assert.deepStrictEqual(M.invImbFalta({ attrs: {} }, 'SORCERER'), []);
    assert.deepStrictEqual(M.invImbFalta(Object.assign({}, PF, { semLeitura: true }), 'SORCERER'), [], 'sem saber os imbuements da peça, não imbui');
});
t('invMaximo: compra e imbui a cópia guardada, nunca a vestida, e para no ouro que há', () => {
    const corpo = Object.assign({}, PF, { iid: 'c', nome: 'jungle wand', origem: 'corpo', dono: 'SORCERER' });
    const copia = Object.assign({}, PF, { iid: null, orderId: 'o1', preco: 700000, nome: 'jungle wand', cat: 'armas' });
    const o = { pecas: [corpo], copias: [copia], ctx: ctxDe({}), pode: (p, v) => v === 'SORCERER', imb: IMB };
    const r = M.invMaximo(Object.assign({ ouro: 20e6 }, o));
    assert.strictEqual(r.passos.length, 1); assert.strictEqual(r.passos[0].orderId, 'o1'); assert.deepStrictEqual(r.passos[0].imb, ['Epiphany', 'Strike']);
    assert(r.passos[0].ganho > 3000);
    assert.strictEqual(M.invMaximo(Object.assign({}, o, { ouro: 20e6, copias: [] })).passos.length, 0, 'a vestida não é imbuída');
    assert.strictEqual(M.invMaximo(Object.assign({}, o, { ouro: 20e6, copias: [Object.assign({}, copia, { nome: 'pair of nightmare boots' })] })).passos.length, 0, 'peça vetada pelo dono');
    const pobre = M.invMaximo(Object.assign({}, o, { ouro: 1400000 }));
    assert(pobre.custo <= 1400000 && pobre.sobra >= 0); assert.deepStrictEqual(pobre.passos[0].imb, ['Epiphany']);
    assert.strictEqual(M.invMaximo(Object.assign({}, o, { ouro: 0 })).passos.length, 0);
});

/* 2.91.0 — o que dá ponto sem comprar peça: marcos do Bestiário e refino; ritmo do dia e histórico */
const BESTA91 = { iid: 'b', nome: 'royal crossbow', origem: 'depósito', slot: 'weapon', attrs: { attack: 5, weaponType: 'distance', ammotype: 'bolt', slotType: 'two-handed' }, forja: { refino: 0 }, duasMaos: true };
const CTX91 = ctxDe({}).map(x => Object.assign({ boss: 'hoje' }, x));
const HUNTS91 = [{ id: 142, title: 'Barbarian Camp' }, { id: 49, title: 'Pits of Inferno Entrance' }, { id: 43, title: 'Cults Goroma' }];
t('2.99.11 — marcos de 50 mil entram (com as horas) quando faltam; fechados saem', () => {
    const G = [[233, 'Otherworld Zao'], [212, 'Hellgorak Seal'], [208, 'Throne of Apocalypse'], [65, 'Warzone III - Crystal Caves'], [209, 'Madareth Seal']];
    const o = { hunts: G.map(([id, title]) => ({ id, title })), pecas: [BESTA91], ctx: CTX91, pode: (p, v) => v === 'PALADIN', imb: IMB, boss: 'hoje' };
    const L = M.invMarcos(Object.assign({ best: { 233: 43889 } }, o)), zao = L.find(x => x.titulo === 'Otherworld Zao'), mad = L.find(x => x.titulo === 'Madareth Seal');
    assert.strictEqual(zao.falta, 6111); assert(zao.horas > 3 && zao.horas < 4, zao.horas); assert(mad.horas > 20 && mad.ganho > 0);
    assert(!M.invMarcos(Object.assign({ best: { 233: 50000 } }, o)).some(x => x.titulo === 'Otherworld Zao'));
});
t('2.99.11 — peça pinada pelo Helper em outro dia da semana não é tratada como pino do dono', () => {
    const i = src.indexOf('    function invPinosDoDia('), corpo = src.slice(i, src.indexOf('\n    }\n', i) + 7);
    let visto = null;
    const f = new Function('S', 'with (S) {' + corpo + ' return invPinosDoDia;}')({ INV: { pecas: [], sim: null }, INV_VOCS: [], INV_REGUA: 1, ler: (k, d) => (k === 'inv_pinos' ? { dom: ['a'], sab: ['b'] } : k === 'inv_equip' ? true : d),
        invPinosDoDono: (p, nossos) => { visto = nossos; return { presos: {}, ocupadas: [], tirar: {} }; }, invFichaConta: () => ({ lvl: 300 }), invVarinhaSemSim: () => null, invElemsDoBoss: () => null, invDistribui: () => ({ troca: {}, r: {} }), invPodePeca: () => () => true, imbValor: () => 0 });
    f({ preset: { invasionId: 'dom', membros: [] } });
    assert.deepStrictEqual([...visto].sort(), ['a', 'b']);
});
t('2.91.0 — invMarcos: só o que falta e existe no jogo, com horas, na ordem de ponto por hora', () => {
    const o = { hunts: HUNTS91, pecas: [BESTA91], ctx: CTX91, pode: (p, v) => v === 'PALADIN', imb: IMB, boss: 'hoje' };
    const L = M.invMarcos(Object.assign({ best: { 142: 10000, 49: 6000 } }, o));
    assert.deepStrictEqual(L.map(x => x.titulo).sort(), ['Cults Goroma', 'Pits of Inferno Entrance'], 'o fechado e os mapas fora do catálogo não entram');
    const pits = L.find(x => x.titulo.startsWith('Pits'));
    assert.strictEqual(pits.falta, 6000); assert(pits.horas > 2 && pits.horas < 3.5, pits.horas); assert(pits.ganho > 500, pits.ganho); assert.strictEqual(pits.hoje, pits.ganho, 'um boss só: hoje = média');
    assert.strictEqual(L[0].titulo, 'Pits of Inferno Entrance', 'rende mais por hora');
    const tudo = M.invMarcos(Object.assign({ best: {} }, o)), barb = tudo.find(x => x.titulo === 'Barbarian Camp');
    assert(barb.ganho > 300 && barb.ganho < 1500, barb.ganho);
    assert.deepStrictEqual(M.invMarcos({ best: {}, hunts: HUNTS91, pecas: [], ctx: [], pode: () => true, imb: IMB }), []);
    assert.deepStrictEqual(M.invMarcos(Object.assign({ best: null }, o)), [], 'sem o Bestiário lido não inventa que falta tudo');
});
t('2.91.0 — invRefino: arma do Paladino até +4, custo médio com as falhas; +4 e varinha não', () => {
    const o = { ctx: CTX91, pode: (p, v) => v === 'PALADIN', imb: IMB, boss: 'hoje' };
    const r = M.invRefino(Object.assign({ pecas: [BESTA91] }, o));
    assert.strictEqual(r.length, 1); assert.strictEqual(r[0].voc, 'PALADIN'); assert.strictEqual(r[0].de, 0); assert.strictEqual(r[0].ate, 4);
    assert(Math.abs(r[0].gemas - (1 / 0.8 + 1 / 0.7 + 1 / 0.6 + 1 / 0.5)) < 1e-9); assert(r[0].ganho > 1000, r[0].ganho);
    assert.strictEqual(M.invRefino(Object.assign({ pecas: [Object.assign({}, BESTA91, { forja: { refino: 4 } })] }, o)).length, 0);
    assert.strictEqual(M.invRefino(Object.assign({ pecas: [Object.assign({}, BESTA91, { forja: { refino: 0, selado: true } })] }, o)).length, 0, 'selada não refina');
    assert.strictEqual(M.invRefino({ ctx: CTX91, pode: (p, v) => v === 'SORCERER', imb: IMB, pecas: [Object.assign({}, PF, { iid: 'w', nome: 'wand', origem: 'depósito' })] }).length, 0);
});
t('2.91.0 — invRitmo: quanto falta fazer em cada janela que resta', () => {
    assert.deepStrictEqual(M.invRitmo({ dano: 192375, corte: 193693, rodadas: 1, total: 3 }), { corteFinal: 581079, restam: 2, porJanela: 194352 });
    assert.strictEqual(M.invRitmo({ dano: 600000, corte: 193693, rodadas: 1, total: 3 }).porJanela, 0);
    assert.strictEqual(M.invRitmo({ dano: 5, corte: 9, rodadas: 3, total: 3 }), null, 'dia fechado');
    assert.strictEqual(M.invRitmo({ dano: 5, corte: 0, rodadas: 1, total: 3 }), null);
});
t('2.91.0 — invHistorico: um registro por dia, o mais novo vale, sem voltar atrás, no máximo 14', () => {
    let L = M.invHistorico(null, { date: '2026-12-25', boss: 'V', pos: 103, dano: 192375, corte: 193693, rodadas: 1 });
    L = M.invHistorico(L, { date: '2026-12-25', boss: 'V', pos: 99, dano: 390000, corte: 389000, rodadas: 2 });
    assert.strictEqual(L.length, 1); assert.strictEqual(L[0].pos, 99);
    assert.strictEqual(M.invHistorico(L, { date: '2026-12-25', boss: 'V', pos: 103, dano: 192375, corte: 193693, rodadas: 1 })[0].pos, 99, 'leitura velha não apaga a nova');
    for (let i = 1; i <= 20; i++) L = M.invHistorico(L, { date: '2027-01-' + String(i).padStart(2, '0'), boss: 'x', pos: i, dano: 1, corte: 1, rodadas: 1 });
    assert.strictEqual(L.length, 14); assert.strictEqual(L[0].date, '2027-01-20');
    assert.strictEqual(M.invHistorico(L, { date: null }).length, 14);
});

t('2.91.0 — invCorte: janelas rodadas pelo próprio ranking (ele sai uns 8 min depois do início)', () => {
    assert.strictEqual(M.invCorte({ linhas: [{ bossDamage: 5, janelas: 2 }, { bossDamage: 4, janelas: 1 }], minha: { pos: 3, bossDamage: 1, janelas: 1 } }).rodadas, 2);
    assert.strictEqual(M.invCorte({ linhas: [{ bossDamage: 5 }] }).rodadas, 0);
});
t('2.88.3 — invParaTrancar: só a peça presa, guardada e sem cadeado; vestida, já trancada e repetida ficam de fora', () => {
    const p = (iid, origem) => ({ iid, nome: 'peça ' + iid, origem });
    const pecas = [p('a', 'depósito'), p('a', 'mochila'), p('b', 'mochila'), p('c', 'corpo'), p('d', 'depósito'), p('e', 'depósito'), p('f', 'depósito'), null];
    assert.deepStrictEqual(M.invParaTrancar({ pinos: ['a', 'b', 'c', 'd', 'e', 'z'], pecas, prot: ['d'], ja: ['e'] }).map(x => x.iid), ['a', 'b']);
    assert.deepStrictEqual(M.invParaTrancar({}), []);
});
t('2.99.6 — invReservasParaTrancar: a pilha do anel preso no preset entra; o que nenhum preset usa, o já trancado e o que o dono soltou não', () => {
    const o = { pinos: ['r1', 'c1'], pecas: [{ iid: 'r1', nome: 'ring of red plasma' }, { iid: 'c1', nome: 'jungle flail' }, { iid: 'x', nome: 'collar of blue plasma' }],
        preset: [{ name: 'Ring of Blue Plasma', iid: 'r2', pinado: true }, { name: 'collar of blue plasma', iid: 'x', pinado: false }], pilhas: ['ring of red plasma', 'ring of red plasma', 'ring of blue plasma', 'collar of blue plasma', 'platinum coin'] };
    assert.deepStrictEqual(M.invReservasParaTrancar(o), ['ring of red plasma', 'ring of blue plasma']);
    assert.deepStrictEqual(M.invReservasParaTrancar(Object.assign({}, o, { prot: ['Ring of Red Plasma'], ja: ['ring of blue plasma'] })), []);
    assert.deepStrictEqual(M.invReservasParaTrancar({}), []);
});
t('2.89.0 — invParaDestrancar: libera só o cadeado do helper fora dos presets; set de caçada nunca; o do dono só avisa', () => {
    const p = (iid, origem) => ({ iid, nome: 'peça ' + iid, origem });
    const pecas = [p('velha', 'depósito'), p('velha', 'mochila'), p('presa', 'depósito'), p('farm', 'mochila'), p('corpo', 'corpo'), p('dono', 'depósito'), p('solta', 'depósito'), null];
    const r = M.invParaDestrancar({ pecas, prot: ['velha', 'presa', 'farm', 'corpo', 'dono'], nossas: ['velha', 'presa', 'farm', 'corpo', 'solta'], pinos: ['presa'], vestidas: ['farm'] });
    assert.deepStrictEqual(r.libera.map(x => x.iid), ['velha']); assert.deepStrictEqual(r.confere.map(x => x.iid), ['dono']);
    assert.deepStrictEqual(M.invParaDestrancar({}), { libera: [], confere: [] });
});
t('2.89.0 — invVereditoCompra: sem botão de compra quando não há o que comprar ou quando nem comprando alcança', () => {
    assert.strictEqual(M.invVereditoCompra('entra', 'entra', 0).botao, false); assert.strictEqual(M.invVereditoCompra('fora', 'fora', 3).botao, false);
    assert.ok(/Não precisa comprar/.test(M.invVereditoCompra('entra', 'entra', 2).txt)); assert.strictEqual(M.invVereditoCompra('compra', 'entra', 2).botao, true);
    assert.ok(/limite/.test(M.invVereditoCompra('compra', 'limite', 2).txt)); assert.strictEqual(M.invVereditoCompra(null, null, 1).botao, true);
});
t('2.88.2 — invImbCustos: soma o livro, null sem oferta que chegue, tabela sem leitura; invMaximo tira o imbuement sem material', () => {
    const v = (p, q) => ({ side: 'SELL', unitPrice: p, quantityRemaining: q });
    const L = { 'elven scouting glass': [v(45555, 7), v(50000, 14)], 'elven hoof': [v(3500, 99)], 'metal spike': [v(4000, 99)], 'protective charm': [v(9998, 140)], sabretooth: [v(26981, 9), v(26982, 99), { side: 'BUY', unitPrice: 1, quantityRemaining: 99 }], 'vexclaw talon': [v(9996, 9)] };
    const c = M.invImbCustos(L); assert.strictEqual(c.Precision, null); assert.strictEqual(c.Strike, 250000 + 199960 + 26981 * 9 + 26982 * 16 + 49980); assert.strictEqual(c.Epiphany, 610000);
    const copia = Object.assign({}, PF, { iid: null, orderId: 'o1', preco: 700000, nome: 'jungle wand', cat: 'armas' });
    const r = M.invMaximo({ pecas: [], copias: [copia], ctx: ctxDe({}), pode: (p, w) => w === 'SORCERER', imb: IMB, ouro: 20e6, custos: { Strike: null, Epiphany: 500000 } });
    assert.deepStrictEqual(r.passos[0].imb, ['Epiphany']); assert.strictEqual(r.custo, 1200000);
});
t('2.88.2 — invMaximo: ganhoHoje é contra o boss do dia, não a média da semana', () => {
    const copia = Object.assign({}, PF, { iid: null, orderId: 'o1', preco: 700000, nome: 'jungle wand', cat: 'armas' }), a = ctxDe({})[0];
    const tot = (k) => Object.fromEntries(Object.entries(a.total).map(([w, n]) => [w, n * k])), ctx = [Object.assign({}, a, { boss: 'lento', total: tot(3) }), Object.assign({}, a, { boss: 'rapido', total: tot(1) })];
    const f = (boss) => M.invMaximo({ pecas: [], copias: [copia], ctx, pode: (p, w) => w === 'SORCERER', imb: IMB, ouro: 20e6, boss });
    assert(Math.abs(f('rapido').ganhoHoje * 2 - f('rapido').ganho) <= 2); assert(Math.abs(f('lento').ganhoHoje - f('rapido').ganhoHoje * 3) <= 3); assert.strictEqual(f(null).ganhoHoje, null);
});

/* 24/12 — a régua das peças é a conta do motor do jogo (código do cliente), conferida no replay da ContaA (nível 337, Arachir) */
const conta = (f, o) => Function('level', 'maglevel', 'skill', 'attack', 'return ' + f)(o.level, o.maglevel, o.skill, o.attack);
const FORM = { 'great fireball rune': { min: '((level / 5) + (maglevel * 1.2) + 7)', max: '((level / 5) + (maglevel * 2.8) + 17)' }, 'Strong Ethereal Spear': { min: '(((2 * skill + attack / 2500) * 2.30) + (level / 5) + 7)', max: '(((2 * skill + attack / 1875) * 3.30) + (level / 5) + 13)' }, Annihilation: { min: '((((skill * attack) * 0.17) + 13) + (level / 5)) * 1.28', max: '((((skill * attack) * 0.20) + 34) + (level / 5)) * 1.28' } };
const forma = (n, lvl) => M.invForma({ formula: FORM[n] }, lvl, conta), linha = (id, valor) => ({ slot: 'x', attrs: {}, forja: { atributos: [{ id, valor }] } });
const FICHA = { lvl: 337, dist: 114, distT: 71, melee: 77, meleeT: 67, ml: { PALADIN: 26, SORCERER: 81, DRUID: 82, KNIGHT: 14 }, mlT: { PALADIN: 22, SORCERER: 62, DRUID: 68, KNIGHT: 11 } };
const pct = (v, c, p, vest) => (M.invConta(v, c, vest || [], IMB).r((vest || []).concat([p])) - 1) * 100;
t('invForma: separa nível, ML, skill e ataque da fórmula de /spells', () => {
    const g = forma('great fireball rune', 337); assert(Math.abs(g.n - 79.4) < 1e-6 && Math.abs(g.m - 2) < 1e-6 && Math.abs(g.x) < 1e-6);
    const a = forma('Annihilation', 337); assert(Math.abs(a.x - 0.2368) < 1e-6 && Math.abs(a.s) < 1e-6);
    assert.strictEqual(M.invForma({}, 337, conta), null);
});
t('invLegadoPct: marcos do Legado (62 de ML = 20 %, 68 = 27 %, 71 de distância = 9 %, 67 de corpo a corpo = 5 %)', () => {
    assert.deepStrictEqual([M.invLegadoPct('SORCERER', 62), M.invLegadoPct('DRUID', 68), M.invLegadoPct('PALADIN', 71), M.invLegadoPct('KNIGHT', 67), M.invLegadoPct('KNIGHT', 59)], [20, 27, 9, 5, 0]);
});
t('+1 de ML sai da fórmula, do nível e do ML da conta; no Paladino só conta a parte das runas', () => {
    const so = (v, lvl, ml) => pct(v, Object.assign({}, FICHA, { lvl, ml: { [v]: ml }, fatia: { [v]: { golpes: [{ e: 'fogo', w: 1, f: forma('great fireball rune', lvl) }] } } }), linha('nivel_magico', 1));
    assert(Math.abs(so('SORCERER', 247, 62) - 1.08) < 0.01); assert(Math.abs(so('SORCERER', 340, 95) - 0.74) < 0.01);
    const c = Object.assign({}, FICHA, { fatia: { PALADIN: { golpes: [{ e: null, w: 0.92, f: forma('Strong Ethereal Spear', 337) }, { e: 'fogo', w: 0.08, f: forma('great fireball rune', 337) }] } } });
    assert(Math.abs(pct('PALADIN', c, linha('nivel_magico', 1)) - 0.12) < 0.02);
});
t('crítico: sem Strike a chance não rende; com ele rende sobre o dano extra; o Legado soma, não multiplica', () => {
    const strike = { slot: 'weapon', attrs: {}, forja: {}, imbuements: [{ category: 3, base: 3 }] };
    assert.strictEqual(pct('SORCERER', FICHA, linha('critico_chance', 2)), 0);
    assert(Math.abs(pct('SORCERER', FICHA, linha('critico_chance', 2), [strike]) - 0.02 * 0.5 / 1.25 * 100) < 0.01);
    assert(Math.abs(pct('SORCERER', FICHA, strike) - 0.05 / 1.2 * 100) < 0.01);
    const vencido = Object.assign({}, strike, { imbuements: [{ category: 3, base: 3, remainingMs: 0 }] }); assert.strictEqual(pct('SORCERER', FICHA, vencido), 0);
});
t('recarregável sem carga não dá atributo; carga desconhecida conta; o tier aumenta a linha em 4 %', () => {
    const anel = (recharge) => Object.assign({ slot: 'ring', attrs: { magiclevelpoints: 1, rechargeable: 1 }, forja: {} }, recharge === undefined ? {} : { recharge });
    assert(Math.abs(pct('DRUID', FICHA, anel(null))) < 1e-9); assert(pct('DRUID', FICHA, anel({ sec: 100 })) > 0.5); assert(pct('DRUID', FICHA, anel()) > 0.5);
    const l = linha('dano_magico', 5), l5 = { slot: 'x', attrs: {}, forja: { tier: 5, atributos: l.forja.atributos } };
    assert(Math.abs(pct('DRUID', FICHA, l5) / pct('DRUID', FICHA, l) - 1.2) < 0.001);
});
t('invDistribui: o anel que serve a dois vai para quem ganha mais PONTOS, não mais %', () => {
    const anel = { iid: 'a', nome: 'anel', slot: 'ring', origem: 'depósito', attrs: { magiclevelpoints: 3 }, forja: {} }, fraco = Object.assign({}, FICHA, { ml: Object.assign({}, FICHA.ml, { SORCERER: 60 }) });
    const go = (total) => M.invDistribui([anel], fraco, (p, v) => v === 'SORCERER' || v === 'DRUID', IMB, null, null, total).troca;
    const a = go({ SORCERER: 10000, DRUID: 10000 }); assert(a.SORCERER && !a.DRUID, 'ML menor ganha mais %');
    const b = go({ SORCERER: 10000, DRUID: 20000 }); assert(b.DRUID && !b.SORCERER);
});
/* dois bosses: um onde a morte é tudo, outro imune a ela */
const CTX2 = () => { const f = (e) => ({ SORCERER: { golpes: [{ e, w: 1, f: { n: 100, m: 6 } }] } }), T = { SORCERER: 40000 }; return [{ boss: 'morte', c: Object.assign({}, FICHA, { fatia: f('morte') }), total: T }, { boss: 'fogo', c: Object.assign({}, FICHA, { fatia: f('fogo') }), total: T }]; };
const soFei = (p, v) => v === 'SORCERER', colar = (o, at) => Object.assign({ nome: 'colar', slot: 'necklace', attrs: {}, forja: { atributos: at.map(([id, valor]) => ({ id, valor })) } }, o);
t('invMaximo: a peça que não serve contra o boss de hoje dá 0 hoje, nunca menos (wolf tooth chain: −510 em 24/12)', () => {
    const o = { pecas: [colar({ iid: 'c', origem: 'corpo', dono: 'SORCERER' }, [['dano_elem_fogo', 5]])], copias: [colar({ orderId: 'w', preco: 50000 }, [['dano_elem_morte', 6]])], ctx: CTX2(), pode: soFei, imb: IMB, ouro: 9e6 };
    const f = M.invMaximo(Object.assign({ boss: 'fogo' }, o)), m = M.invMaximo(Object.assign({ boss: 'morte' }, o));
    assert.strictEqual(f.passos.length, 1); assert.strictEqual(f.ganhoHoje, 0); assert(Math.abs(m.ganhoHoje - 2400) <= 1 && Math.abs(m.ganho - 1200) <= 1, m.ganhoHoje + ' ' + m.ganho);
});
t('invMaximo: não compra o que a conta já tem guardado, nem duas vezes para o mesmo espaço, nem onde o dono pinou', () => {
    const tem = colar({ iid: 'g', origem: 'depósito' }, [['dano_elem_morte', 6]]), venda = (id, v) => colar({ orderId: id, preco: 50000 }, [['dano_elem_morte', v]]);
    const o = { copias: [venda('w', 6)], ctx: CTX2(), pode: soFei, imb: IMB, ouro: 9e6 };
    assert.strictEqual(M.invMaximo(Object.assign({}, o, { pecas: [tem] })).passos.length, 0);
    assert.strictEqual(M.invMaximo(Object.assign({}, o, { pecas: [], copias: [venda('w', 6), venda('x', 6.1)] })).passos.length, 1);
    assert.strictEqual(M.invMaximo(Object.assign({}, o, { pecas: [], presos: { SORCERER: new Map([['necklace', 'z']]) } })).passos.length, 0);
});
t('2.90.3 — invMaximo imbui a peça já presa no preset (comprada noutro navegador), sem trocar nem comprar no espaço dela', () => {
    const chapeu = (o) => Object.assign({ nome: 'jade hat', slot: 'head', attrs: { imbuementslot: 1, 'skillboost magic level': 3, magiclevelpoints: 2 }, forja: {} }, o), presos = { SORCERER: new Map([['head', 'h']]) };
    const o = { copias: [chapeu({ orderId: 'x', preco: 1000, attrs: { imbuementslot: 1, 'skillboost magic level': 3, magiclevelpoints: 9 } })], ctx: CTX2(), pode: soFei, imb: IMB, ouro: 9e6, presos, ocupadas: ['h'] };
    const r = M.invMaximo(Object.assign({ pecas: [chapeu({ iid: 'h', origem: 'depósito' }), chapeu({ iid: 'outro', origem: 'mochila' })] }, o));
    assert.deepStrictEqual(r.passos.map(x => [x.iid, x.voc, x.slot, x.imb, x.orderId]), [['h', 'SORCERER', 'head', ['Epiphany'], null]]); assert(r.passos[0].ganho > 0);
    assert.strictEqual(M.invMaximo(Object.assign({ pecas: [chapeu({ iid: 'h', origem: 'depósito', imbuements: [{ category: 16, base: 3 }] })] }, o)).passos.length, 0, 'já imbuída');
    assert.strictEqual(M.invMaximo(Object.assign({ pecas: [chapeu({ iid: 'h', origem: 'corpo', dono: 'SORCERER' })] }, o)).passos.length, 0, 'vestida: gastaria na caçada');
    assert.strictEqual(M.invMaximo(Object.assign({ pecas: [chapeu({ iid: 'h', origem: 'mochila', semLeitura: true })] }, o)).passos.length, 0, 'sem saber os imbuements');
});
t('invMaximo: uma peça guardada não serve de base para os dois magos (o 2º ainda precisa comprar)', () => {
    const hat = (o) => Object.assign({ nome: 'chapéu', slot: 'head', attrs: { magiclevelpoints: 4 }, forja: {} }, o), T = { SORCERER: 40000, DRUID: 40000 };
    const r = M.invMaximo({ pecas: [hat({ iid: 'h', origem: 'depósito' })], copias: [hat({ orderId: 'a', preco: 90000 }), hat({ orderId: 'b', preco: 90000 })], ctx: [{ c: FICHA, total: T }], pode: (p, v) => v === 'SORCERER' || v === 'DRUID', imb: IMB, ouro: 9e6 });
    assert.strictEqual(r.passos.length, 1);
});
t('invMaximo: Precision na besta e no elmo somam no jogo — dois passos, o 2º medido depois do 1º', () => {
    const attrs = { imbuementslot: 1, 'skillboost distance': 3 }, ps = [{ iid: 'b', nome: 'royal crossbow', slot: 'weapon', duasMaos: true, attrs: Object.assign({ attack: 5 }, attrs), forja: {}, origem: 'depósito' }, { iid: 'e', nome: 'skull helmet', slot: 'head', attrs, forja: {}, origem: 'depósito' }];
    const r = M.invMaximo({ pecas: ps, copias: [], ctx: [{ c: FICHA, total: { PALADIN: 60000 } }], pode: (p, v) => v === 'PALADIN', imb: IMB, ouro: 9e6, custos: { Precision: 700000 } });
    assert.deepStrictEqual(r.passos.map(x => x.imb[0]), ['Precision', 'Precision']); assert(Math.abs(r.passos[0].ganho - r.passos[1].ganho) <= 2);
});
t('invValeVestir: plasma contra o que já se usa — vale no espaço vazio, não vale no lugar de colar melhor', () => {
    const anel = { nome: 'ring of green plasma', slot: 'ring', attrs: { magiclevelpoints: 2, showduration: 1 }, forja: {} }, verde = { nome: 'collar of green plasma', slot: 'necklace', attrs: { magiclevelpoints: 3 }, forja: {} }, x = CTX2()[1];
    const a = M.invValeVestir({ item: anel, pecas: [], ctx: x, pode: soFei, imb: IMB }); assert.strictEqual(a.length, 1); assert(a[0].vale && a[0].pts > 500 && a[0].de === null);
    const b = M.invValeVestir({ item: verde, pecas: [colar({ iid: 'c', origem: 'corpo', dono: 'SORCERER' }, [['dano_elem_fogo', 5.3], ['nivel_magico', 2]])], ctx: x, pode: soFei, imb: IMB })[0]; assert(!b.vale && b.pts < 0 && b.de === 'colar');
});

/* 2.87.1 — o pacote de 7 dias real da ContaA (23/12) */
const P7 = { dias: 7, acrescimoPct: 10, total: 5789000, primeiroDia: '2026-12-24', ultimoDia: '2026-12-30', diasRestantes: 7, hoje: 'fora' };
t('invDiaPago: não inscreve nem compra buff nos dias pagos; volta ao normal depois', () => {
    assert.strictEqual(M.invDiaPago(P7, '2026-12-23', '2026-12-23'), false, 'começa amanhã');
    assert.strictEqual(M.invDiaPago(P7, '2026-12-24', '2026-12-23'), true, 'leitura de ontem, às 10h');
    assert.strictEqual(M.invDiaPago(Object.assign({}, P7, { diasRestantes: 1 }), '2026-12-30', '2026-12-29'), true);
    assert.strictEqual(M.invDiaPago(Object.assign({}, P7, { diasRestantes: 0, hoje: 'coberto' }), '2026-12-30', '2026-12-30'), true, 'último dia');
    assert.strictEqual(M.invDiaPago(Object.assign({}, P7, { diasRestantes: 0, hoje: 'coberto' }), '2026-12-31', '2026-12-30'), false, 'acabou');
    assert.strictEqual(M.invDiaPago(Object.assign({}, P7, { diasRestantes: 0 }), '2026-12-25', '2026-12-25'), false, 'só a oferta de compra');
    assert.strictEqual(M.invDiaPago(null, '2026-12-25'), false); assert.strictEqual(M.invDiaPago(P7, null, null), true);
    const o = { precos: { pacotePorJanela: 200000 }, buffs: [], buffsPorJanela: {}, abertas: [0, 1, 2], ouro: 9e6, reserva: 0 };
    assert.strictEqual(M.invPacoteDecisao(Object.assign({ pacote: P7, date: '2026-12-24' }, o)).comprar, false);
    assert.strictEqual(M.invPacoteDecisao(Object.assign({ pacote: P7, date: '2026-12-23' }, o)).comprar, true);
});

/* 2.90.0 — falhas da automação: as funções de verdade do script, com o jogo de mentira */
t('2.90.0 — invSoltas / invDiasDoConjunto / invInscricaoDecisao', () => {
    assert.deepStrictEqual(M.invSoltas(['a', 'b', 'c'], ['c', 'x'], ['a', 'c']), ['b', 'c'], 'b: o dono tirou; c: tirou e trancou de novo (é dele)');
    const sem = [{ invasionId: 'ter', conjuntoId: 'c1' }, { invasionId: 'sab', conjuntoId: 'c1' }, { invasionId: 'dom', conjuntoId: 'padrao' }];
    assert.deepStrictEqual(M.invDiasDoConjunto(sem, 'c1', 'sab'), ['sab', 'ter']); assert.deepStrictEqual(M.invDiasDoConjunto(sem, null, 'sab'), ['sab']); assert.deepStrictEqual(M.invDiasDoConjunto(undefined, 'c1', 'x'), ['x']);
    const m = { date: '2026-12-25' }, h = (date, inscricao, inscricaoPaga) => ({ date, precos: { inscricao, inscricaoPaga, pacotePorJanela: 1 } });
    assert.strictEqual(M.invInscricaoDecisao(m, null), 'esperar');
    assert.strictEqual(M.invInscricaoDecisao(m, h('2026-12-24', 167000, true)), 'esperar', '10h: a inscrição paga ONTEM não vale para hoje');
    assert.strictEqual(M.invInscricaoDecisao(m, h('2026-12-25', 167000, false)), 'cara'); assert.strictEqual(M.invInscricaoDecisao(m, h('2026-12-25', 0, false)), 'ir');
    assert.strictEqual(M.invInscricaoDecisao(m, { date: '2026-12-25' }), 'sem_preco');
    assert.strictEqual(M.invInscricaoDecisao(m, { date: '2026-12-24', pacote: P7 }), 'pago');
});
const bloco = (nome) => { const i = src.indexOf('function ' + nome + '('); assert(i > 0, nome); let prof = 0; const k = src.indexOf('{', src.indexOf(') {', i));
    for (let j = k; j < src.length; j++) { if (src[j] === '{') prof++; else if (src[j] === '}' && --prof === 0) return (src.slice(i - 6, i) === 'async ' ? 'async ' : '') + src.slice(i, j + 1); } };
const linhaDe = (nome) => { const i = src.indexOf('    const ' + nome + ' = '); assert(i > 0, nome); return src.slice(i, src.indexOf('\n', i)); };
/* monta as funções com o jogo de mentira: J = o que o teste muda */
function jogo(J, funcs, linhas) {
    const ls = J.ls = J.ls || {}, env = [], logs = [];
    const INV = Object.assign({ salvando: false, t: 1, passos: {}, meta: null }, J.INV), MK = Object.assign({ ocupado: null, protLido: true, protMeta: { nomes: [], iids: [] }, protInv: { nomes: [], iids: [] } }, J.MK);
    const amb = Object.assign({ INV, MK, ler: (k, p) => (k in ls ? JSON.parse(JSON.stringify(ls[k])) : p), guardar: (k, v) => { ls[k] = JSON.parse(JSON.stringify(v)); return true; }, log: (x) => logs.push(x), falhou: (o, e) => logs.push(o + ': ' + e.message),
        renderizar: () => { }, socketAberto: () => true, dorme: async () => { }, esperarQue: async (f) => f() || null, clonar: (x) => JSON.parse(JSON.stringify(x)), pgInt: String,
        enviarWS: (o) => { env.push(o); if (J.servidor) J.servidor(o, INV, MK); }, mkProtegidos: () => ({ nomes: MK.protMeta.nomes.concat(MK.protInv.nomes), iids: MK.protMeta.iids.concat(MK.protInv.iids) }), lerShellFibra: () => null, ESTADO_WS: {}, mkMin: (x) => String(x).toLowerCase(), rosterEquip: () => null,
        VOC_CURTO: {}, invSimBase: () => null, INV_DIA_CURTO: [], invLerPecas: async () => { INV.pecasT = (INV.pecasT || 0) + 1; return INV.pecas; } }, J.amb);
    const nomes = Object.keys(amb), F = new Function(...nomes, src.slice(ini, fim) + (linhas || []).map(linhaDe).join('\n') + '\n' + funcs.map(bloco).join('\n') + `\nreturn { ${funcs.join(', ')} };`)(...nomes.map(k => amb[k]));
    return { F, INV, MK, env, logs, ls };
}
const ta = (nome, fn) => async () => { try { await fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };
const MEMBROS = () => M.INV_VOCS.map((v, i) => ({ vocation: v, equipamento: {}, ataques: [{ skill: 'velha' }], suporte: null, pocao: null, pocaoLimiar: 70, pos: { x: i, y: 0 }, ammo: null }));
const PLANO = () => Object.fromEntries(M.INV_VOCS.map((v, i) => [v, { ataques: [{ skill: 'nova' }], pos: { x: i, y: 1 }, pinos: v === 'KNIGHT' ? { ring: 'novo' } : {} }]));
const SALVAR = ['invSalvarPreset', 'invGuardarPinos', 'invPresetIgual'], LIN = ['invRelogio', 'invAgora', 'invPresetDoDono'];
const hojeSalvar = (nomeCj) => ({ date: 'd', bossName: 'b', preset: { invasionId: 'sab', membros: MEMBROS() }, conjuntos: [{ id: 'padrao' }, { id: 'c1', nome: nomeCj }], semana: [{ invasionId: 'ter', nome: 'Ter', weekday: 2, conjuntoId: 'c1' }, { invasionId: 'sab', nome: 'Sab', weekday: 6, conjuntoId: 'c1' }] });
const aplicar = (o, INV) => { if (o.type === 'invasion_preset_save') { INV.hoje.preset.membros = o.data.preset.membros.map(m => Object.assign({}, m, { pinos: undefined, equipamento: Object.fromEntries(Object.entries(m.pinos).map(([s, iid]) => [s, { iid, name: 'x', pinado: true }])) })); } };
const salvar = (J) => jogo(Object.assign({}, J, { amb: Object.assign({ invPlanoHojePronto: async () => { if (J.duranteOPlano) J.duranteOPlano(X.INV); return { plano: PLANO() }; }, invPedirHoje: () => { if (!J.mudo) X.INV.t++; }, invGarantirConjunto: async () => ({ id: 'c1', txt: '' }) }, J.amb) }), SALVAR, LIN);
t('2.90.0 — nos outros dias a releitura traz a posição de hoje: só ela fica fora da conferência', () => {
    const { F } = jogo({}, ['invPresetIgual'], []), quer = { membros: MEMBROS() }, tem = MEMBROS().map(m => Object.assign(m, { pos: { x: 9, y: 9 } }));
    assert.strictEqual(F.invPresetIgual(quer, tem), false); assert.strictEqual(F.invPresetIgual(quer, tem, true), true);
    tem[0].ataques = [{ skill: 'outra' }]; assert.strictEqual(F.invPresetIgual(quer, tem, true), false);
});
let X = null;
const assinc = [
    ta('2.90.0 — salvar: preset do DONO ligado ao dia não é sobrescrito', async () => {
        X = salvar({ INV: { hoje: hojeSalvar('Meu boss') }, servidor: aplicar });
        assert.strictEqual(await X.F.invSalvarPreset('t'), 'dono'); assert.strictEqual(X.env.length, 0); assert.ok(/Meu boss/.test(X.INV.aviso));
    }),
    ta('2.90.0 — salvar: os dias que dividem o preset ficam com os mesmos pinos do helper; confirmação olha posição e pinos', async () => {
        X = salvar({ INV: { hoje: hojeSalvar('TB Sab') }, ls: { inv_pinos: { ter: ['velho'], sab: ['velho'] } }, servidor: aplicar });
        assert.strictEqual(await X.F.invSalvarPreset('t'), 'salvo'); assert.deepStrictEqual(X.ls.inv_pinos, { ter: ['novo'], sab: ['novo'] });
        X = salvar({ INV: { hoje: hojeSalvar('TB Sab') }, ls: { inv_pinos: { sab: ['velho'] } }, servidor: (o, I) => { aplicar(o, I); if (o.type === 'invasion_preset_save') I.hoje.preset.membros[0].equipamento = {}; } });
        assert.strictEqual(await X.F.invSalvarPreset('t'), 'ruim', 'o jogo largou o pino'); assert.deepStrictEqual(X.ls.inv_pinos.sab.sort(), ['novo', 'velho'], 'sem confirmar, o velho segue sendo nosso');
    }),
    ta('2.90.0 — salvar: jogo mudo é "sem_resposta" (não vira "não repito hoje"); janela que começou durante a simulação não recebe preset', async () => {
        X = salvar({ mudo: true, INV: { hoje: hojeSalvar('TB Sab') } });
        assert.strictEqual(await X.F.invSalvarPreset('t'), 'sem_resposta');
        X = salvar({ INV: { hoje: hojeSalvar('TB Sab') }, duranteOPlano: (I) => { I.meta = { janelas: [{ idx: 0, startAtMs: Date.now() - 1000, durNominalMs: 300000 }] }; } });
        assert.strictEqual(await X.F.invSalvarPreset('t'), undefined); assert.strictEqual(X.env.length, 0);
        X = salvar({ INV: { difMs: 3600000, hoje: hojeSalvar('TB Sab'), meta: { janelas: [{ idx: 0, startAtMs: Date.now() + 3600000 - 1000, durNominalMs: 300000 }] } } });
        assert.strictEqual(await X.F.invSalvarPreset('t'), undefined, 'PC 1 h atrasado: vale a hora do servidor'); assert.strictEqual(X.env.length, 0);
    }),
    ta('2.91.1 — a semana grava também o dia do Padrão e só conta depois de ligar', async () => {
        const nomes = ['a_mare_vermelha', 'a_horda'], h = { preset: { invasionId: 'a_mare_vermelha', membros: MEMBROS() }, conjuntos: [{ id: 'padrao' }, { id: 'c1', nome: 'TB A maré vermelha' }].concat([2, 3, 4, 5, 6].map(i => ({ id: 'c' + i, nome: 'TB x' + i }))),
            semana: nomes.map((invasionId, i) => ({ invasionId, nome: i ? 'A horda' : 'A maré vermelha', weekday: i ? 7 : 1, conjuntoId: 'c1' })) };
        let semNum = []; const novo = (aceita) => { let gravado = null; const J = jogo({ INV: { hoje: JSON.parse(JSON.stringify(h)), pecas: [] },
            servidor: (o, I) => { if (o.type === 'invasion_preset_save') gravado = { id: o.data.conjuntoId, membros: o.data.preset.membros }; else if (aceita && o.data.op.t === 'ligar') I.hoje.semana[1].conjuntoId = o.data.op.id; },
            amb: { INV_BOSS_DIA: { a_horda: 'Thraw' }, invCasasValidas: M.invCasasValidas, invSemNumeros: () => semNum, VOC_ROTULO: { DRUID: 'Druida' }, invCtxSemana: async () => [{ boss: 'Thraw', d: { def: {} }, sim: { plano: PLANO() } }], clonar: x => JSON.parse(JSON.stringify(x)), invPinosDoDia: () => ({ pinos: {}, troca: {}, armas: {}, ganho: {}, c: {} }),
                invLerConjunto: async (id) => ({ membros: gravado && gravado.id === id ? gravado.membros : MEMBROS() }), invMunicaoAlvo: () => null, invPedirHoje: () => { J.INV.t++; } } }, ['invSalvarSemana', 'invGuardarPinos', 'invPresetIgual', 'invsimAnotaGanho'], []); return J; };
        X = novo(true); assert.deepStrictEqual(await X.F.invSalvarSemana(), { n: 1, falhas: [] });
        assert.deepStrictEqual(X.env.map(o => o.data.conjuntoId || o.data.op.id), ['padrao', 'padrao']); assert.strictEqual(X.env[1].data.op.invasionId, 'a_horda');
        X = novo(false); assert.deepStrictEqual(await X.F.invSalvarSemana(), { n: 0, falhas: ['A horda'] }); semNum = ['DRUID']; X = novo(true); assert.strictEqual((await X.F.invSalvarSemana()).n, 0); assert.strictEqual(X.env.length, 0, '2.99.22 — sem os números de alguém, nenhum dia é gravado');
    }),
    ta('2.90.0 — cadeado: só é "nosso" depois de confirmado; peça que sumiu para em 2 tentativas; o dono destrancou = não tranca de novo', async () => {
        const L = ['invAnotarTrancada', 'invAnotarSoltas', 'invNomesTxt'], fs2 = ['invTrancar', 'invPorCadeado'], h = { preset: { membros: [] } };
        X = jogo({ INV: { pecas: [{ iid: 'p', nome: 'peça', origem: 'mochila' }] }, ls: { inv_pinos: { a: ['p'] } } }, fs2, L);
        await X.F.invTrancar(h); assert.strictEqual(X.ls.inv_trancadas, undefined); await X.F.invTrancar(h); await X.F.invTrancar(h); assert.strictEqual(X.env.length, 2);
        X = jogo({ INV: { pecas: [{ iid: 'p', nome: 'peça', origem: 'mochila' }] }, ls: { inv_pinos: { a: ['p'] } }, servidor: (o, I, K) => { K.protMeta.iids.push(o.data.iid); } }, fs2, L);
        await X.F.invTrancar(h); assert.deepStrictEqual(X.ls.inv_trancadas, ['p']);
        X.MK.protMeta.iids = []; await X.F.invTrancar(h); assert.strictEqual(X.env.length, 1); assert.deepStrictEqual(X.ls.inv_soltas, ['p']);
    }),
    ta('2.99.6 — cadeado na reserva: mochila e depósito, por nome; sem confirmação para em 2 tentativas; o dono destrancou = não tranca de novo', async () => {
        const L = ['invAnotarTrancada', 'invAnotarSoltas', 'invNomesTxt'], fs2 = ['invTrancar', 'invPorCadeado'], h = { preset: { membros: [{ equipamento: { ring: { name: 'ring of blue plasma', iid: 'b', pinado: true } } }] } };
        const J = () => ({ INV: { pecas: [{ iid: 'r', nome: 'ring of red plasma', origem: 'corpo' }] }, ls: { inv_pinos: { a: ['r'] } },
            amb: { lerShellFibra: () => ({ bag: { 'ring of red plasma': 17, 'rope belt': 3 } }), ESTADO_WS: { depot: { entries: [{ itemName: 'ring of blue plasma', count: 15 }, { itemName: 'ring of red plasma', iid: 'r9' }] } } } });
        X = jogo(J(), fs2, L); await X.F.invTrancar(h); await X.F.invTrancar(h); await X.F.invTrancar(h); assert.strictEqual(X.env.length, 4); assert.strictEqual(X.ls.inv_reservas, undefined);
        X = jogo(Object.assign(J(), { servidor: (o, I, K) => { if (!o.data.iid) K.protMeta.nomes.push(o.data.name); } }), fs2, L); await X.F.invTrancar(h);
        assert.deepStrictEqual(X.env.map(o => o.data), [{ name: 'ring of red plasma', protegido: true }, { name: 'ring of blue plasma', protegido: true }]);
        X.MK.protMeta.nomes = []; await X.F.invTrancar(h); assert.strictEqual(X.env.length, 2);
    }),
    ta('2.90.0 — destrancar: lê os presets dos 7 dias; pino do dono fica, sem resposta não tira nada, cadeado reposto pelo dono fica', async () => {
        const h = hojeSalvar('TB Sab'), pecas = ['livre', 'pinodono', 'reposto'].map(iid => ({ iid, nome: iid, origem: 'depósito' }));
        const novo = (responde, soltas) => jogo({ INV: { hoje: h, pecas, pecasT: 1 }, MK: { protMeta: { nomes: [], iids: ['livre', 'pinodono', 'reposto'] } }, ls: { inv_pinos: { ter: [], sab: [] }, inv_trancadas: ['livre', 'pinodono', 'reposto'], inv_soltas: soltas },
            servidor: (o, I, K) => { K.protMeta.iids = K.protMeta.iids.filter(x => x !== o.data.iid); },
            amb: { invPedirResposta: async () => (responde ? { aberto: { id: 'c1', preset: { membros: [{ vocation: 'KNIGHT', equipamento: { ring: { iid: 'pinodono', name: 'x', pinado: true } } }] } } } : null) } },
            ['invDestrancar', 'invDestrancarAgora', 'invAnotarVestidas', 'invLerConjunto'], ['invAnotarTrancada', 'invAnotarSoltas', 'invNomesTxt', 'invPinados']);
        X = novo(true, ['reposto']); await X.F.invDestrancar();
        assert.deepStrictEqual(X.env.map(o => [o.data.iid, o.data.protegido]), [['livre', false]]); assert.deepStrictEqual(X.ls.inv_trancadas, ['pinodono', 'reposto']);
        X = novo(false, []); await X.F.invDestrancar(); assert.strictEqual(X.env.length, 0); assert.strictEqual(X.INV.destrancando, false);
    }),
    ta('2.90.0 — buffs: o valor do botão é teto (virou o dia: 1 janela confirmada, 3 abertas = nada comprado)', async () => {
        const fut = Date.now() + 3600000, meta = { inscrito: true, janelas: [0, 1, 2].map(idx => ({ idx, startAtMs: fut + idx, durNominalMs: 1 })) };
        const novo = () => jogo({ INV: { hoje: { date: 'd', precos: { pacotePorJanela: 200000 }, buffs: [], buffsPorJanela: {} }, meta }, amb: { invPedirHoje: () => { X.INV.t++; }, invPasso: (k, x) => { X.INV.passos[k] = x; }, invComprarBuffs: async () => { X.comprou = true; } } },
            ['invBuffsClique'], ['invAgora', 'invFaltamHoje', 'invBuffsCusto']);
        X = novo(); await X.F.invBuffsClique(200000); assert.ok(!X.comprou); assert.ok(/600000/.test(X.INV.passos.buffs));
        X = novo(); await X.F.invBuffsClique(600000); assert.ok(X.comprou);
        X = novo(); X.INV.hoje.precos = null; await X.F.invBuffsClique(600000); assert.ok(!X.comprou, 'sem preço lido');
    }),
    ta('2.90.1 — buffs sem inscrição (25/12, ContaB): o toque manda UM invasion_join {comBuff: true}, como o botão do jogo; inscrito manda invasion_buff_buy', async () => {
        const fut = Date.now() + 3600000, meta = (inscrito) => ({ date: 'd', inscrito, janelas: [0, 1, 2].map(idx => ({ idx, startAtMs: fut + idx, durNominalMs: 1 })) });
        const novo = (inscrito, inscricao, servidor) => jogo({ INV: { hoje: { date: 'd', precos: { inscricao, pacotePorJanela: 200000 }, buffs: [], buffsPorJanela: {} }, meta: meta(inscrito) }, servidor,
            amb: { mkRid: () => 'r1', ouroAtual: () => 9711213, INV_RESERVA_OURO: 300000, invPedirHoje: () => { X.INV.t++; }, invPasso: (k, x) => { X.INV.passos[k] = x; } } },
            ['invBuffsClique', 'invComprarBuffs', 'invComprarPacote'], ['invAgora', 'invFaltamHoje', 'invBuffsCusto']);
        const paga = (o, I) => { I.meta.inscrito = true; I.hoje.buffsPorJanela = { 0: ['pacote_dia'], 1: ['pacote_dia'], 2: ['pacote_dia'] }; };
        X = novo(false, 0, paga); await X.F.invBuffsClique(600000);
        assert.deepStrictEqual(X.env.map(o => [o.type, o.data.comBuff, o.data.buffId]), [['invasion_join', true, undefined]], X.logs.join(' | ')); assert.ok(/comprado/.test(X.INV.passos.buffs), X.INV.passos.buffs);
        X = novo(true, 0, paga); await X.F.invBuffsClique(600000);
        assert.deepStrictEqual(X.env.map(o => [o.type, o.data.comBuff, o.data.buffId]), [['invasion_buff_buy', undefined, 'pacote_dia']]);
        X = novo(false, 167000, paga); await X.F.invBuffsClique(600000); assert.strictEqual(X.env.length, 0, 'inscrição paga não está no valor confirmado'); assert.ok(/inscri/.test(X.INV.passos.buffs));
        X = novo(false, 0, paga); await X.F.invBuffsClique(400000); assert.strictEqual(X.env.length, 0, 'o teto vale também sem inscrição');
        X = novo(false, 0, null); await X.F.invBuffsClique(600000); assert.strictEqual(X.env.length, 1); assert.ok(/sem confirma/.test(X.INV.passos.buffs));
    })
    ,ta('2.99.18 — invFecharTelas: fecha a exibição e a "Escolher janela", mesmo atrasada; a que o dono tinha aberta fica', async () => {
        const c0 = src.indexOf('const INV_TELAS_REPLAY'), c1 = src.indexOf('async function invLerReplays'), corpo = src.slice(c0, c1);
        const roda = async (abertas, atrasada, antes) => {
            let passo = 0; const tid = (k) => (abertas.has(k) ? { click: () => abertas.delete(k) } : null);
            const dorme = async () => { if (++passo === 5 && atrasada) abertas.add(atrasada); };
            return new Function('tid', 'dorme', corpo + ' return invFecharTelas;')(tid, dorme)(antes);
        };
        const E = 'invasao-exibicao-fechar', J = 'invasao-escolher-janela-fechar';
        let s = new Set([E]); assert.strictEqual(await roda(s, J, []), 2); assert.strictEqual(s.size, 0);
        s = new Set([J]); assert.strictEqual(await roda(s, E, [J]), 1); assert.deepStrictEqual([...s], [J]);
        assert.strictEqual(await roda(new Set(), null, []), 0);
    })
];
(async () => { for (const f of assinc) await f(); console.log(`${n} testes ok` + (process.exitCode ? ' · FALHARAM' : '')); })();
