'use strict';
/*
 * jogo.test.js — confere testes/simulador/jogo.js (fórmulas do próprio jogo, chunk 8606) em duas partes:
 *   A. exemplos publicados na wiki (vida/mana por nível, golpe básico, bloqueio, armadura, mitigação, Energy Strike);
 *   B. a gravação real .playwright-mcp/grav-sn-09-12.json (XundaBr, Shadow Nexus lure 3, 10 min): para cada golpe observado
 *      (básico, magia, runa, cura, golpe corpo a corpo e magia de criatura) a faixa min–máx prevista tem de conter o valor, e a
 *      média prevista (sorteio do próprio jogo, 40 amostras por golpe) tem de bater com a média observada.
 * O chunk e a gravação ficam fora do git (.playwright-mcp/): sem eles o teste é pulado.
 *   node testes/simulador/jogo.test.js            (VERBOSO=1 imprime a tabela por categoria)
 * Node puro, sem dependências.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const J = require('./jogo.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHUNK = require('./jogo.js').chunkPadrao(RAIZ); /* o mais novo de .playwright-mcp (TIBIDLE_CHUNK manda) */
const GRAV = process.env.TIBIDLE_GRAV || path.join(RAIZ, '.playwright-mcp', 'grav-sn-09-12.json');
const VERBOSO = process.env.VERBOSO === '1';
const existe = (f) => { try { return fs.statSync(f).size > 0; } catch (e) { return false; } };

let passou = 0;
function teste(nome, fn) {
    try { fn(); passou++; } catch (e) { console.error('FALHOU: ' + nome); throw e; }
}

if (!existe(CHUNK)) { console.log('jogo.test: chunk 8606 ausente (' + CHUNK + ') — pulado'); process.exit(0); }
J.carregar(CHUNK);

/* ============================================================== dados públicos usados (GET /spells, /wiki/database, /ammo de 09/12) */
const MAGIAS = [
    { file: 'healing/mass_healing.lua', name: 'Mass Healing', group: 'healing', formulaType: null, formula: { max: '(level*0.2 + maglevel*10.43) + 62', min: '(level*0.2 + maglevel*5.7) + 26' } },
    { file: 'attack/groundshaker.lua', name: 'Groundshaker', group: 'attack', combatType: 'COMBAT_PHYSICALDAMAGE', formulaType: 'skill', blockArmor: true, formula: { max: '(((level) / 5) + (skill + attack) * 1.1) * 1.28', min: '(((level) / 5) + (skill + attack) * 0.5) * 1.28' } },
    { file: 'attack/divine_caldera.lua', name: 'Divine Caldera', group: 'attack', combatType: 'COMBAT_HOLYDAMAGE', formulaType: 'levelmagic', formula: { max: '((level / 5) + (maglevel * 6))', min: '((level / 5) + (maglevel * 4))' } },
    { file: 'rune/avalanche.lua', name: 'avalanche rune', group: 'attack', combatType: 'COMBAT_ICEDAMAGE', formulaType: 'levelmagic', isRune: true, formula: { max: '((level / 5) + (maglevel * 2.8) + 17)', min: '((level / 5) + (maglevel * 1.2) + 7)' } },
    { file: 'healing/heal_friend.lua', name: 'Heal Friend', group: 'healing', combatType: 'COMBAT_HEALING', formulaType: 'levelmagic', formula: { max: '((level * 0.2 + maglevel * 14) + 5)', min: '((level * 0.2 + maglevel * 10) + 3)' } },
    { file: 'attack/fierce_berserk.lua', name: 'Fierce Berserk', group: 'attack', combatType: 'COMBAT_PHYSICALDAMAGE', formulaType: 'skill', blockArmor: true, formula: { max: '(((level) / 5) + (skill + 2 * attack) * 3) * 1.1', min: '(((level) / 5) + (skill + 2 * attack) * 1.1) * 1.1' } },
    /* /spells traz `formula` da thunderstorm igual à da avalanche (2,8/17 e 1,2/7), mas o formulaRaw diz 1/6 e 2,6/16: a gravação
     * bate com `formula` (é o que o jogo usa) — ver o teste "thunderstorm usa formula, não formulaRaw" */
    { file: 'rune/thunderstorm.lua', name: 'thunderstorm rune', group: 'attack', combatType: 'COMBAT_ENERGYDAMAGE', formulaType: 'levelmagic', isRune: true, formula: { max: '((level / 5) + (maglevel * 2.8) + 17)', min: '((level / 5) + (maglevel * 1.2) + 7)' } },
    { file: 'attack/berserk.lua', name: 'Berserk', group: 'attack', combatType: 'COMBAT_PHYSICALDAMAGE', formulaType: 'skill', blockArmor: true, formula: { max: '(((level) / 5) + (skill + attack) * 1.5) * 1.1', min: '(((level) / 5) + (skill + attack) * 0.5) * 1.1' } },
    { file: 'attack/energy_wave.lua', name: 'Energy Wave', group: 'attack', combatType: 'COMBAT_ENERGYDAMAGE', formulaType: 'levelmagic', formula: { max: '((level / 5) + (maglevel * 9))', min: '((level / 5) + (maglevel * 4.5))' } },
    { file: 'attack/strong_ice_wave.lua', name: 'Strong Ice Wave', group: 'attack', combatType: 'COMBAT_ICEDAMAGE', formulaType: 'levelmagic', formula: { max: '((level / 5) + (maglevel * 7.6) + 48)', min: '((level / 5) + (maglevel * 4.5) + 20)' } },
    { file: 'attack/lesser_front_sweep.lua', name: 'Lesser Front Sweep', group: 'attack', combatType: 'COMBAT_PHYSICALDAMAGE', formulaType: 'skill', blockArmor: true, formula: { max: '((((skill * attack) * 0.04) + 14) + (level / 5)) * 1.1', min: '((((skill * attack) * 0.02) + 7) + (level / 5)) * 1.1' } },
    { file: 'attack/rage_of_the_skies.lua', name: 'Rage of the Skies', group: 'attack', combatType: 'COMBAT_ENERGYDAMAGE', formulaType: 'levelmagic', formula: { max: '((level / 5) + (maglevel * 14))', min: '((level / 5) + (maglevel * 7))' } },
    { file: 'healing/intense_healing.lua', name: 'Intense Healing', group: 'healing', combatType: 'COMBAT_HEALING', formulaType: 'levelmagic', formula: { max: '((level * 0.2 + maglevel * 5.59) + 35)', min: '((level * 0.2 + maglevel * 3.184) + 20)' } },
    { file: 'attack/strong_ethereal_spear.lua', name: 'Strong Ethereal Spear', group: 'attack', combatType: 'COMBAT_PHYSICALDAMAGE', formulaType: 'skill', blockArmor: true, formula: { max: '(((2 * skill + attack / 1875) * 3.30) + (level / 5) + 13)', min: '(((2 * skill + attack / 2500) * 2.30) + (level / 5) + 7)' } },
    { file: 'attack/strong_energy_strike.lua', name: 'Strong Energy Strike', group: 'attack', combatType: 'COMBAT_ENERGYDAMAGE', formulaType: 'levelmagic', formula: { max: '((level / 5) + (maglevel * 4.4) + 28)', min: '((level / 5) + (maglevel * 2.8) + 16)' } },
    { file: 'attack/strong_ice_strike.lua', name: 'Strong Ice Strike', group: 'attack', combatType: 'COMBAT_ICEDAMAGE', formulaType: 'levelmagic', formula: { max: '((level / 5) + (maglevel * 4.4) + 28)', min: '((level / 5) + (maglevel * 2.8) + 16)' } },
    { file: 'healing/ultimate_healing.lua', name: 'Ultimate Healing', group: 'healing', combatType: 'COMBAT_HEALING', formulaType: 'levelmagic', formula: { max: '((level / 5) + (maglevel * 12.9) + 90)', min: '((level / 5) + (maglevel * 6.8) + 42)' } },
    { file: 'healing/divine_healing.lua', name: 'Divine Healing', group: 'healing', combatType: 'COMBAT_HEALING', formulaType: null, formula: { max: '((level * 0.2) + (maglevel * 25.0) + 25)', min: '((level * 0.2) + (maglevel * 18.5) + 25)' } },
    { file: 'attack/divine_missile.lua', name: 'Divine Missile', group: 'attack', combatType: 'COMBAT_HOLYDAMAGE', formulaType: 'levelmagic', formula: { max: '((level / 5) + (maglevel * 3) + 18)', min: '((level / 5) + (maglevel * 1.79) + 11)' } },
    { file: 'attack/eternal_winter.lua', name: 'Eternal Winter', group: 'attack', combatType: 'COMBAT_ICEDAMAGE', formulaType: 'levelmagic', formula: { max: '((level / 5) + (maglevel * 12))', min: '((level / 5) + (maglevel * 6))' } },
    { file: 'attack/energy_strike.lua', name: 'Energy Strike', group: 'attack', combatType: 'COMBAT_ENERGYDAMAGE', formulaType: 'levelmagic', formula: { max: '((level / 5) + (maglevel * 2.203) + 13)', min: '((level / 5) + (maglevel * 1.403) + 8)' } },
];
/* criaturas do Shadow Nexus pela base da wiki: [tipo, %] das resistências; ataques [nome, tipo, min, max, chance, área] */
const MONSTROS = [
    { name: 'Fury', hp: 4100, armor: 35, defense: 20, mitigation: 1.32, el: [['PHYSICAL', -10], ['ENERGY', -10], ['EARTH', -10], ['FIRE', 100], ['ICE', 30], ['HOLY', 30], ['DEATH', -10]], at: [['melee', 'PHYSICAL', 140, 410, 100, 'melee'], ['combat', 'FIRE', 200, 300, 10, 'area'], ['combat', 'DEATH', 120, 500, 5, 'area'], ['combat', 'DEATH', 120, 200, 10, 'area'], ['combat', 'DEATH', 125, 250, 10, 'target']] },
    { name: 'Juggernaut', hp: 9000, armor: 70, defense: 60, mitigation: 1.74, el: [['PHYSICAL', 30], ['ENERGY', -10], ['EARTH', 20], ['FIRE', 30], ['ICE', 10], ['HOLY', -5]], at: [['melee', 'PHYSICAL', 220, 770, 100, 'melee'], ['combat', 'PHYSICAL', 310, 780, 15, 'target'], ['largeredring', 'PHYSICAL', 150, 300, 20, 'area']] },
    { name: 'Hellhound', hp: 7500, armor: 60, defense: 40, mitigation: 2.75, el: [['ENERGY', 10], ['EARTH', 20], ['FIRE', 100], ['ICE', -5], ['HOLY', -5]], at: [['melee', 'PHYSICAL', 120, 420, 100, 'melee'], ['combat', 'EARTH', 200, 400, 5, 'area'], ['combat', 'DEATH', 195, 298, 10, 'target'], ['combat', 'FIRE', 250, 360, 10, 'area'], ['combat', 'LIFEDRAIN', 150, 276, 10, 'area'], ['combat', 'FIRE', 100, 203, 10, 'area'], ['combat', 'EARTH', 100, 249, 5, 'target']] },
    { name: 'Demon', hp: 8200, armor: 44, defense: 55, mitigation: 1.74, el: [['PHYSICAL', 25], ['ENERGY', 50], ['EARTH', 40], ['FIRE', 100], ['LIFEDRAIN', 100], ['DROWN', 100], ['ICE', -12], ['HOLY', -12], ['DEATH', 20]], at: [['melee', 'PHYSICAL', 0, 450, 100, 'melee'], ['combat', 'MANADRAIN', 0, 120, 10, 'target'], ['combat', 'FIRE', 150, 350, 20, 'area'], ['combat', 'ENERGY', 110, 500, 10, 'target'], ['gfbfisico', 'PHYSICAL', 240, 440, 100, 'area']] },
    { name: 'Undead Dragon', hp: 8350, armor: 40, defense: 40, mitigation: 0, el: [['PHYSICAL', 5], ['EARTH', 100], ['FIRE', 100], ['DROWN', 100], ['ICE', 90], ['HOLY', -25], ['DEATH', 100]], at: [['melee', 'PHYSICAL', 100, 480, 100, 'melee'], ['combat', 'PHYSICAL', 100, 300, 5, 'area'], ['combat', 'DEATH', 125, 300, 10, 'target'], ['combat', 'EARTH', 100, 240, 5, 'area'], ['combat', 'EARTH', 0, 180, 15, 'target'], ['combat', 'EARTH', 150, 290, 10, 'area'], ['combat', 'LIFEDRAIN', 200, 300, 10, 'area'], ['combat', 'LIFEDRAIN', 100, 200, 10, 'area']] },
    { name: 'Angry Demon', hp: 8200, armor: 40, defense: 40, mitigation: 1.74, el: [['PHYSICAL', 25], ['ENERGY', 50], ['EARTH', 40], ['FIRE', 100], ['LIFEDRAIN', 100], ['DROWN', 100], ['ICE', -12], ['HOLY', -12], ['DEATH', 20]], at: [['melee', 'PHYSICAL', 0, 300, 50, 'melee'], ['combat', 'FIRE', 150, 250, 20, 'area'], ['combat', 'ENERGY', 210, 300, 10, 'target']] },
];
const MUNICAO = { 'burst arrow': { attack: 27 } }; /* GET /ammo */
/* bestiário da XundaBr em 09/12: J.bestiario(meta.huntBestiary da gravação, /hunts/select) — 50 caçadas com marco */
const BESTIARIO_CONTA = { maxHealth: 26, maxMana: 74, capacity: 338, armor: 3, attack: 1, distance: 1, magicLevel: 1, hpRegen: 7, manaRegen: 9 };

const tipoC = (t) => 'COMBAT_' + t + (t === 'LIFEDRAIN' || t === 'MANADRAIN' ? '' : 'DAMAGE');
const CRIATURAS = new Map(MONSTROS.map((m) => [m.name, {
    name: m.name, hp: m.hp, armor: m.armor, defense: m.defense, mitigation: m.mitigation,
    elements: m.el.map(([t, p]) => ({ type: tipoC(t), percent: p })),
    attacks: m.at.map(([name, t, min, max, chance, area]) => ({ name, type: tipoC(t), min, max, chance, intervalMs: 2000, area })),
}]));
const MAGIA = new Map(MAGIAS.map((m) => [m.name.toLowerCase(), m]));

/* membro de party como o frame manda, para os exemplos da wiki */
function membro(voc, nivel, skills, equipment) {
    const s = {};
    for (const k of ['melee', 'distance', 'shielding', 'magic']) s[k] = { value: (skills && skills[k]) != null ? skills[k] : (k === 'magic' ? 0 : 10), bonus: 0 };
    return { vocation: voc, level: nivel, skills: s, equipment: equipment || {}, cds: { supports: [] } };
}
const faixaBasico = (f, mon) => [
    J.danoBasico(f, Object.assign({}, mon, { _blockCount: 2 }), J.rngExtremo('min')),
    J.danoBasico(f, Object.assign({}, mon, { _blockCount: 0 }), J.rngExtremo('max')),
];
const ALVO_NEUTRO = { name: 'neutro', hp: 1e6, armor: 0, defense: 0, mitigation: 0, elements: [], attacks: [] };

/* ============================================================== A. exemplos da wiki */

teste('ganchos: todas as funções do jogo foram achadas pelo trecho', () => {
    const I = J.interno();
    for (const k of Object.keys(J.GANCHOS)) assert.ok(I[k] != null, k);
    assert.strictEqual(typeof I.danoMagia, 'function');
    assert.strictEqual(I.porcento(100, 14), 114);
});

teste('vida/mana por nível (wiki /suas-quatro-vocacoes)', () => {
    const tab = { KNIGHT: [[50, 815, 245], [100, 1565, 495], [200, 3065, 995]], PALADIN: [[50, 605, 665], [100, 1105, 1415], [200, 2105, 2915]], SORCERER: [[50, 395, 1295], [100, 645, 2795], [200, 1145, 5795]] };
    for (const [voc, linhas] of Object.entries(tab)) for (const [n, hp, mana] of linhas) {
        const v = J.vidaMana(J.fichaDe(membro(voc, n), { bestiario: {} }));
        assert.deepStrictEqual([v.maxHp, v.maxMana], [hp, mana], voc + ' ' + n);
    }
    assert.strictEqual(J.vidaMana(J.fichaDe(membro('KNIGHT', 8), { bestiario: {} })).cap, 470);
});

teste('ataque básico nível 8, skills 10 (wiki /como-o-dano-e-calculado)', () => {
    const neutro = J.monstro(ALVO_NEUTRO);
    const sword = { weapon: { name: 'sword', attrs: { weaponType: 'sword', attack: 14 } } };
    assert.deepStrictEqual(faixaBasico(J.fichaDe(membro('KNIGHT', 8, null, sword), { legado: false }), neutro), [1, 14]);
    assert.deepStrictEqual(faixaBasico(J.fichaDe(membro('KNIGHT', 8), { legado: false }), neutro), [1, 7]); /* soco: ataque 6 */
    const arco = { weapon: { name: 'bow', attrs: { weaponType: 'distance', attack: 0 } } };
    assert.deepStrictEqual(faixaBasico(J.fichaDe(membro('PALADIN', 8, null, arco), { legado: false, municao: { attack: 25 } }), neutro), [14, 24]);
    const vortex = { weapon: { name: 'wand of vortex', attrs: { weaponType: 'wand', wandType: 'energy', fromDamage: 8, toDamage: 18, mana: 1 } } };
    assert.deepStrictEqual(faixaBasico(J.fichaDe(membro('SORCERER', 8, { magic: 5 }, vortex), { legado: false }), neutro), [8, 18]);
});

teste('Energy Strike: nível/5 + ML×1,403 + 8 até nível/5 + ML×2,203 + 13 (wiki)', () => {
    const f = J.fichaDe(membro('SORCERER', 100, { magic: 50 }), { legado: false });
    const fx = J.faixaDaMagia(f, MAGIA.get('energy strike'));
    assert.ok(Math.abs(fx.min - (20 + 50 * 1.403 + 8)) < 1e-9 && Math.abs(fx.max - (20 + 50 * 2.203 + 13)) < 1e-9);
    const neutro = J.monstro(ALVO_NEUTRO);
    assert.strictEqual(J.danoMagia(f, MAGIA.get('energy strike'), neutro, J.rngExtremo('min')), Math.round(fx.min));
});

teste('mitigação, bloqueio e armadura do Knight (exemplos da wiki)', () => {
    const madeira = { shield: { name: 'wooden shield', attrs: { weaponType: 'shield', defense: 14 } } };
    const k8 = J.fichaDe(membro('KNIGHT', 8, null, madeira), { bestiario: {} });
    assert.strictEqual(J.mitigacao(k8), 0.34);
    const k80 = J.fichaDe(membro('KNIGHT', 8, { shielding: 80 }, { shield: { name: 's', attrs: { defense: 30 } } }), { bestiario: {} });
    assert.strictEqual(J.mitigacao(k80), 1.33);
    /* bloqueio (defesa 14, Escudo 10): tira de 2 a 5; com 100 de golpe e sem armadura → 95..98, menos 0,34 % (trunc) */
    const golpe = { tipo: 'melee', min: 100, max: 100 };
    const comBloq = (lado) => J.danoRecebido(Object.assign({}, k8, { _blockCount: 2 }), golpe, J.rngExtremo(lado));
    assert.deepStrictEqual([comBloq('min'), comBloq('max')], [94, 97]);
    /* set de couro (armadura 7) tira 3 a 5 */
    const couro = { head: { name: 'h', attrs: { armor: 1 } }, armor: { name: 'a', attrs: { armor: 4 } }, legs: { name: 'l', attrs: { armor: 1 } }, boots: { name: 'b', attrs: { armor: 1 } } };
    const kc = J.fichaDe(membro('KNIGHT', 8, null, couro), { bestiario: {} });
    assert.strictEqual(kc.armor, 7);
    const semBloq = (lado) => J.danoRecebido(Object.assign({}, kc, { _blockCount: 0 }), golpe, J.rngExtremo(lado));
    /* 100 − (3..5) = 95..97, e a mitigação do Escudo 10 sem escudo (0,11 %) ainda tira 1 por truncar: 94..96 */
    assert.strictEqual(J.mitigacao(kc), 0.11);
    assert.deepStrictEqual([semBloq('min'), semBloq('max')], [94, 96]);
    /* magia de criatura não passa por escudo nem armadura — só pela mitigação (0,11 %, truncada: 100 → 99) */
    const fogo = { tipo: 'magia', min: 100, max: 100, type: 'COMBAT_FIREDAMAGE' };
    const kb = Object.assign({}, kc, { _blockCount: 2 });
    assert.strictEqual(J.danoRecebido(kb, fogo, J.rngExtremo('min')), 99);
    assert.strictEqual(kb._blockCount, 2); /* não gasta carga de bloqueio */
    J.danoRecebido(kb, golpe, J.rngExtremo('min'));
    assert.strictEqual(kb._blockCount, 1); /* o corpo a corpo gasta */
});

teste('bestiário pelas funções do jogo: maior marco por caçada, caçadas somam', () => {
    const cacadas = [
        { id: 1, bestiary: { bonus: 'hpRegen', stages: [{ kills: 1000, value: 1 }, { kills: 2000, value: 2 }, { kills: 4000, value: 3 }] } },
        { id: 2, bestiary: { bonus: 'hpRegen', stages: [{ kills: 500, value: 2 }] } },
        { id: 3, bestiary: { bonus: 'armor', stages: [{ kills: 100, value: 1 }] } },
    ];
    assert.deepStrictEqual(J.bestiario({ 1: 2500, 2: 499, 3: 100 }, cacadas), { armor: 1, hpRegen: 2 });
    assert.deepStrictEqual(J.bestiario({ 1: 5000, 2: 600 }, cacadas), { hpRegen: 5 });
});

teste('buffs próprios pela tabela do jogo', () => {
    assert.deepStrictEqual(J.selfModsDe(['Sharpshooter']), { skillPercent: { distance: 140 }, defenseDisabled: true });
    assert.deepStrictEqual(J.selfModsDe(['Protector']), { skillPercent: { shielding: 220 }, dmgDealtPct: 65, dmgReceivedPct: 85 });
    /* Blood Rage tem id "rage" na tabela do jogo: achado pelo arquivo (support/blood_rage.lua) — até 09/12 saía undefined */
    assert.deepStrictEqual(J.selfModsDe(['Blood Rage']), { skillPercent: { melee: 135 }, dmgReceivedPct: 115, defenseDisabled: true });
});

/* ============================================================== B. gravação real */

if (!existe(GRAV)) {
    console.log('jogo.test: ' + passou + ' ok; gravação ausente (' + GRAV + ') — parte B pulada');
    process.exit(0);
}

/* objeto JSON que começa em `i` num texto talvez truncado (as mensagens `outros` da gravação vêm cortadas em 4000) */
function objetoEm(txt, i) {
    let n = 0, q = false;
    for (let j = i; j < txt.length; j++) {
        const c = txt[j];
        if (q) { if (c === '\\') j++; else if (c === '"') q = false; continue; }
        if (c === '"') q = true; else if (c === '{') n++; else if (c === '}' && --n === 0) return JSON.parse(txt.slice(i, j + 1));
    }
    return null;
}

let G = JSON.parse(fs.readFileSync(GRAV, 'utf8'));
if (typeof G === 'string') G = JSON.parse(G);
/* prey de cada vocação ao longo da gravação (meta.preyBuffs nas respostas do servidor) */
const PREY = [];
for (const [ms, txt] of G.outros || []) {
    const i = txt.indexOf('"preyBuffs":');
    if (i >= 0) PREY.push([ms, objetoEm(txt, i + 12)]);
}
const preyEm = (ms, voc) => {
    let p = PREY[0] && PREY[0][1];
    for (const [t, o] of PREY) if (t <= ms) p = o;
    return p && p[voc] ? p[voc].bonus : null;
};
/* munição do Paladino: a do preset ativo */
const kits = G.presets.list[G.presets.active].kits;
const municao = MUNICAO[kits.PALADIN && kits.PALADIN.ammo];

teste('a gravação tem o prey da conta (Knight dano 28 % → defesa 32 %; Druida dano 36 %)', () => {
    assert.ok(PREY.length >= 2);
    assert.deepStrictEqual([preyEm(0, 'KNIGHT').type, preyEm(0, 'KNIGHT').percent, preyEm(600000, 'KNIGHT').type, preyEm(0, 'DRUID').percent], ['damage', 28, 'defense', 36]);
    assert.ok(municao && municao.attack === 27);
});

const monstros = new Map([...CRIATURAS].map(([n, c]) => [n, J.monstro(c)]));
const nomes = new Map();
const CAT = new Map(); /* categoria → [{obs, min, max, med}] */
const AMOSTRAS = 40;
let semente = +(process.env.SEMENTE || 1);
function registrar(cat, obs, faixa, sortear) {
    let s = 0;
    for (let k = 0; k < AMOSTRAS; k++) s += sortear(J.rng(semente++));
    if (!CAT.has(cat)) CAT.set(cat, []);
    CAT.get(cat).push({ obs, min: faixa[0], max: faixa[1], med: s / AMOSTRAS });
}
const bloqueioMonstro = new Map(); /* id → {_blockCount, _blockTicks}: 2 cargas, 1 por segundo, como o escudo do Knight */
const bloqueioKnight = {};
const fichasDoFrame = [];
let anterior = null, msAnterior = 0, prevParty = null;
const TIQUES = {}; /* vocação → {mana: {Δ: frames}, vida: {Δ: frames}} */
let CAP_DO_FRAME = null;
const PREY_DEF = []; /* corpo a corpo no Knight com prey de defesa: [obs, média prevista com prey, sem prey] */

for (const [ms, txt] of G.frames) {
    const d = JSON.parse(txt).data;
    const st = d.state;
    if (st && st.active) for (const a of st.active) nomes.set(a.id, a.name);
    if (st && st.cap && CAP_DO_FRAME == null) CAP_DO_FRAME = st.cap.total;
    for (const e of d.events || []) if (e.kind === 'spawn') nomes.set(e.id, e.name);
    const dt = ms - msAnterior; msAnterior = ms;
    J.passarTempo(bloqueioKnight, dt);
    for (const b of bloqueioMonstro.values()) J.passarTempo(b, dt);
    const party = (anterior || st).party;
    anterior = st;
    if (!party) continue;
    const fichas = party.map((p) => J.fichaDe(p, { bestiario: BESTIARIO_CONTA, prey: preyEm(ms, p.vocation), municao: p.vocation === 'PALADIN' ? municao : null }));
    if (fichasDoFrame.length < 3) fichasDoFrame.push({ party, fichas });
    /* regeneração: num frame sem nenhum evento do personagem, a vida/mana sobe um tique (ou nada) */
    if (prevParty) for (let w = 0; w < 4; w++) {
        if ((d.events || []).some((e) => e.who === w || e.by === w || (e.hits && e.hits.some((h) => h.who === w)) || (e.kind === 'mhit' && w === 0))) continue;
        const a = prevParty[w], b = st.party[w], v = b.vocation;
        TIQUES[v] = TIQUES[v] || { mana: {}, vida: {} };
        if (b.mana < b.maxMana && b.mana > a.mana) TIQUES[v].mana[b.mana - a.mana] = (TIQUES[v].mana[b.mana - a.mana] || 0) + 1;
        if (b.hp < b.maxHp && b.hp > a.hp) TIQUES[v].vida[b.hp - a.hp] = (TIQUES[v].vida[b.hp - a.hp] || 0) + 1;
    }
    prevParty = st.party;
    for (const e of d.events || []) {
        if (e.kind === 'hit') {
            const nm = nomes.get(e.id); if (!monstros.has(nm)) continue;
            if (!bloqueioMonstro.has(e.id)) { const b = {}; J.passarTempo(b, 0); bloqueioMonstro.set(e.id, b); }
            const b = bloqueioMonstro.get(e.id);
            const m = Object.assign({}, monstros.get(nm));
            const f = fichas[e.who];
            const obs = e.amount + (e.elems || []).reduce((a, x) => a + x.amount, 0);
            const faixa = [J.danoBasico(f, Object.assign({}, m, { _blockCount: 2 }), J.rngExtremo('min')), J.danoBasico(f, Object.assign({}, m, { _blockCount: 0 }), J.rngExtremo('max'))];
            const estado = { _blockCount: b._blockCount, _blockTicks: b._blockTicks };
            registrar('básico ' + f.vocation + ' × ' + nm, obs, faixa, (r) => J.danoBasico(f, Object.assign({}, m, estado), r));
            const gasto = Object.assign({}, m, estado); J.danoBasico(f, gasto, J.rng(0)); /* a carga gasta não depende do sorteio */
            b._blockCount = gasto._blockCount;
        } else if (e.kind === 'cast' && e.hits) {
            const sp = MAGIA.get(e.name.toLowerCase()); if (!sp) continue;
            const f = fichas[e.who];
            for (const h of e.hits) {
                const nm = nomes.get(h.id); if (!monstros.has(nm)) continue;
                const m = monstros.get(nm);
                registrar('magia ' + e.name + ' × ' + nm, h.amount, [J.danoMagia(f, sp, m, J.rngExtremo('min')), J.danoMagia(f, sp, m, J.rngExtremo('max'))], (r) => J.danoMagia(f, sp, m, r));
            }
        } else if (e.kind === 'heal') {
            const sp = MAGIA.get(String(e.spell).toLowerCase()); if (!sp) continue;
            const quem = e.by != null ? e.by : e.who;
            for (const h of e.hits || [{ who: e.who, amount: e.amount, hp: e.hp }]) {
                if (h.hp >= st.party[h.who].maxHp) continue; /* bateu no teto da vida: o número é o que faltava */
                const o = { propria: h.who === quem };
                const f = fichas[quem];
                registrar('cura ' + e.spell + (o.propria ? ' (própria)' : ' (outro)'), h.amount, [J.curaMagia(f, sp, J.rngExtremo('min'), o), J.curaMagia(f, sp, J.rngExtremo('max'), o)], (r) => J.curaMagia(f, sp, r, o));
            }
        } else if (e.kind === 'mhit') {
            /* corpo a corpo de criatura: sempre no Knight */
            const nm = nomes.get(e.id); const c = CRIATURAS.get(nm); if (!c) continue;
            const at = c.attacks.find((a) => a.area === 'melee');
            const golpe = { tipo: 'melee', min: at.min, max: at.max, chance: 1 };
            const f = fichas[0];
            const estado = { _blockCount: bloqueioKnight._blockCount, _blockTicks: bloqueioKnight._blockTicks };
            const faixa = [J.danoRecebido(Object.assign({}, f, { _blockCount: 2 }), golpe, J.rngExtremo('min')), J.danoRecebido(Object.assign({}, f, { _blockCount: 0 }), golpe, J.rngExtremo('max'))];
            /* o servidor não manda golpe de 0 (errou ou tudo bloqueado): a média prevista é a dos golpes > 0 */
            let s = 0, n = 0;
            for (let k = 0; k < AMOSTRAS * 3 && n < AMOSTRAS; k++) { const v = J.danoRecebido(Object.assign({}, f, estado), golpe, J.rng(semente++)); if (v > 0) { s += v; n++; } }
            if (!CAT.has('recebido corpo a corpo × ' + nm)) CAT.set('recebido corpo a corpo × ' + nm, []);
            CAT.get('recebido corpo a corpo × ' + nm).push({ obs: e.amount, min: faixa[0], max: faixa[1], med: n ? s / n : 0 });
            if (f.prey && f.prey.tipo === 'defense') {
                const sem = Object.assign({}, f, estado, { prey: undefined });
                let s2 = 0, n2 = 0;
                for (let k = 0; k < AMOSTRAS * 3 && n2 < AMOSTRAS; k++) { const v = J.danoRecebido(Object.assign({}, sem), golpe, J.rng(semente++)); if (v > 0) { s2 += v; n2++; } }
                PREY_DEF.push([e.amount, n ? s / n : 0, n2 ? s2 / n2 : 0]);
            }
            const gasto = Object.assign({}, f, estado); J.danoRecebido(gasto, golpe, J.rng(0));
            bloqueioKnight._blockCount = gasto._blockCount;
        } else if (e.kind === 'mcast' && e.hits && e.type) {
            const nm = nomes.get(e.id); const c = CRIATURAS.get(nm); if (!c) continue;
            const area = e.radius != null || e.length != null ? 'area' : 'target';
            const ats = c.attacks.filter((a) => a.type === e.type && a.name === e.atk && a.area === area);
            if (!ats.length) continue;
            const golpe = { tipo: 'magia', type: e.type, min: Math.min(...ats.map((a) => a.min)), max: Math.max(...ats.map((a) => a.max)) };
            const unico = ats.length === 1;
            for (const h of e.hits) {
                const f = fichas[h.who];
                const cat = 'recebido ' + e.atk + ' ' + e.type.replace('COMBAT_', '').replace('DAMAGE', '').toLowerCase() + ' × ' + f.vocation + ' (' + nm + (unico ? '' : ', ' + ats.length + ' ataques') + ')';
                registrar(cat, h.amount, [J.danoRecebido(f, golpe, J.rngExtremo('min')), J.danoRecebido(f, golpe, J.rngExtremo('max'))],
                    unico ? (r) => J.danoRecebido(f, golpe, r) : () => NaN);
            }
        }
    }
}
G = null;

/* ------------------------------------------------------------ resumo por categoria */
const resumo = [];
for (const [cat, xs] of CAT) {
    const n = xs.length;
    const dentro = xs.filter((x) => x.obs >= x.min && x.obs <= x.max).length;
    const mo = xs.reduce((a, x) => a + x.obs, 0) / n;
    const mp = xs.reduce((a, x) => a + x.med, 0) / n;
    const dp = Math.sqrt(xs.reduce((a, x) => a + (x.obs - mo) ** 2, 0) / Math.max(1, n - 1));
    const z = Number.isFinite(mp) && dp > 0 ? (mo - mp) / (dp / Math.sqrt(n)) : 0;
    resumo.push({ cat, n, dentro, mo, mp, erro: Number.isFinite(mp) && mp ? (mo - mp) / mp : NaN, z, min: Math.min(...xs.map((x) => x.min)), max: Math.max(...xs.map((x) => x.max)), omin: Math.min(...xs.map((x) => x.obs)), omax: Math.max(...xs.map((x) => x.obs)) });
}
resumo.sort((a, b) => a.cat.localeCompare(b.cat));
if (VERBOSO) {
    for (const r of resumo) console.log(`${r.cat.padEnd(62)} n=${String(r.n).padStart(3)} na faixa ${r.dentro}/${r.n}  obs ${r.omin}–${r.omax} média ${r.mo.toFixed(1)} | prevista ${r.min}–${r.max} média ${Number.isFinite(r.mp) ? r.mp.toFixed(1) : '—'} erro ${Number.isFinite(r.erro) ? (100 * r.erro).toFixed(1) + '%' : '—'} z ${r.z.toFixed(1)}`);
}

/* agregados por tipo de golpe: erro da média ponderado pelo n */
function agregado(prefixo) {
    const rs = resumo.filter((r) => r.cat.startsWith(prefixo) && Number.isFinite(r.mp));
    const n = rs.reduce((a, r) => a + r.n, 0);
    const mo = rs.reduce((a, r) => a + r.mo * r.n, 0) / n, mp = rs.reduce((a, r) => a + r.mp * r.n, 0) / n;
    const fora = resumo.filter((r) => r.cat.startsWith(prefixo)).reduce((a, r) => a + (r.n - r.dentro), 0);
    return { n, mo, mp, erro: (mo - mp) / mp, fora };
}
const AGREG = {};
for (const p of ['básico', 'magia', 'cura', 'recebido corpo a corpo', 'recebido ']) AGREG[p] = agregado(p);
if (VERBOSO) for (const [p, a] of Object.entries(AGREG)) console.log(`== ${p}: n=${a.n} fora da faixa ${a.fora} média obs ${a.mo.toFixed(1)} prevista ${a.mp.toFixed(1)} erro ${(100 * a.erro).toFixed(2)}%`);

teste('gravação: todos os golpes observados caem na faixa min–máx prevista', () => {
    const fora = resumo.filter((r) => r.dentro < r.n).map((r) => r.cat + ' ' + (r.n - r.dentro) + '/' + r.n);
    assert.deepStrictEqual(fora, []);
    assert.ok(resumo.reduce((a, r) => a + r.n, 0) > 5000, 'poucos golpes conferidos');
});

teste('gravação: média de cada categoria com 20+ golpes bate (|z| < 4)', () => {
    /* z = (média observada − prevista) ÷ erro-padrão da observada. O básico do Knight varia muito (bloqueio da criatura:
     * 2 cargas, 1 por segundo, o mesmo relógio do escudo do Knight — o servidor não mostra as cargas no frame) */
    const ruins = resumo.filter((r) => r.n >= 20 && Number.isFinite(r.mp) && Math.abs(r.z) >= 4)
        .map((r) => r.cat + ' z=' + r.z.toFixed(1) + ' erro=' + (100 * r.erro).toFixed(1) + '%');
    assert.deepStrictEqual(ruins, []);
});

teste('gravação: erro da média por tipo de golpe (magia, cura, recebido < 3 %; básico < 5 %)', () => {
    for (const [p, a] of Object.entries(AGREG)) assert.ok(Math.abs(a.erro) < (p === 'básico' ? 0.05 : 0.03), p + ' erro ' + (100 * a.erro).toFixed(2) + '%');
});

teste('gravação: prey de defesa do Knight (32 %) tira round(dano × 32 %) depois da mitigação', () => {
    assert.ok(PREY_DEF.length >= 40, 'poucos golpes depois da troca do prey');
    const media = (i) => PREY_DEF.reduce((a, x) => a + x[i], 0) / PREY_DEF.length;
    assert.ok(Math.abs(media(0) / media(1) - 1) < 0.1, 'com prey: ' + media(0).toFixed(1) + ' × ' + media(1).toFixed(1));
    assert.ok(media(0) / media(2) < 0.8, 'sem prey a previsão fica alta demais');
});

teste('gravação: tique de regeneração = regen() da ficha (natural + Forja + bestiário)', () => {
    const { fichas } = fichasDoFrame[0];
    const moda = (o) => +Object.entries(o).sort((a, b) => b[1] - a[1])[0][0];
    for (const f of fichas) {
        const r = J.regen(f), t = TIQUES[f.vocation];
        assert.strictEqual(moda(t.mana), r.mana, f.vocation + ' mana');
        assert.strictEqual(moda(t.vida), r.vida, f.vocation + ' vida');
    }
});

teste('gravação: ficha montada do frame — vida/mana do jogo e skills do frame', () => {
    const { party, fichas } = fichasDoFrame[0];
    /* com o bestiário da conta, vida e mana máximas pelo jogo (nível + bestiário + Forja) = as do servidor */
    fichas.forEach((f, i) => assert.deepStrictEqual([J.vidaMana(f).maxHp, J.vidaMana(f).maxMana], [party[i].maxHp, party[i].maxMana], f.vocation));
    /* mochila da conta = a de um Knight do nível + bestiário + Forja (capacidade no elmo do Knight): 5.370 + 338 + 155 */
    assert.strictEqual(J.vidaMana(fichas[0]).cap, CAP_DO_FRAME);
    /* sem ele, o resto (vida/mana do bestiário) sai igual nas 4 vocações — o bestiário é da conta */
    const ded = party.map((p) => J.fichaDe(p).bestiaryBonus);
    for (const b of ded) assert.deepStrictEqual([b.maxHealth, b.maxMana], [BESTIARIO_CONTA.maxHealth, BESTIARIO_CONTA.maxMana]);
    /* o resto do bônus de skill = magias de party (+3 corpo a corpo/distância, +3 escudo, +1 ML) + loyalty (+1 na skill da vocação) */
    const esperado = { KNIGHT: { melee: 4, distance: 3, shielding: 4, magic: 1 }, PALADIN: { melee: 3, distance: 4, shielding: 3, magic: 1 }, SORCERER: { melee: 3, distance: 3, shielding: 3, magic: 2 }, DRUID: { melee: 3, distance: 3, shielding: 3, magic: 2 } };
    for (const f of fichas) assert.deepStrictEqual(f.partyBonus, esperado[f.vocation], f.vocation);
    /* skill efetiva = a do frame (value + bonus) */
    fichas.forEach((f, i) => { for (const s of ['melee', 'distance', 'shielding', 'magic']) assert.strictEqual(J.skillEfetiva(f, s), party[i].skills[s].value + party[i].skills[s].bonus, f.vocation + ' ' + s); });
});

teste('gravação: Legado e prey são necessários (sem eles as médias erram)', () => {
    const { fichas, party } = fichasDoFrame[0];
    const ud = monstros.get('Juggernaut');
    const mediaDe = (f, sp) => { let s = 0; for (let k = 0; k < 400; k++) s += J.danoMagia(f, sp, ud, J.rng(k)); return s / 400; };
    const sp = MAGIA.get('strong ice wave');
    const com = mediaDe(fichas[3], sp);
    const sem = mediaDe(J.fichaDe(party[3], { legado: false }), sp);
    assert.ok(com / sem > 1.5 && com / sem < 1.6, 'Legado IV (+14 %) × prey 36 % ≈ 1,55: ' + (com / sem).toFixed(3));
});

teste('thunderstorm usa formula (2,8/17), não formulaRaw (2,6/16)', () => {
    const r = resumo.filter((x) => x.cat.startsWith('magia thunderstorm rune'));
    const raw = Object.assign({}, MAGIA.get('thunderstorm rune'), { file: 'rune/thunderstorm-raw', formula: { max: '((level / 5) + (maglevel * 2.6) + 16)', min: '((level / 5) + (maglevel * 1) + 6)' } });
    const f = fichasDoFrame[0].fichas[2];
    const m = monstros.get('Angry Demon');
    let s = 0; for (let k = 0; k < 2000; k++) s += J.danoMagia(f, raw, m, J.rng(k));
    const obs = r.find((x) => x.cat.endsWith('Angry Demon'));
    assert.ok(Math.abs(obs.erro) < 0.03 && Math.abs(obs.mo - s / 2000) / obs.mo > 0.05);
});

teste('26/12: regeneração da peça (managain/healthgain) entra na conta — o jogo devolve uma lista, uma entrada por peça', () => {
    const m = JSON.parse(JSON.stringify(fichasDoFrame[0].party[2]));
    m.equipment.boots = { name: 'teste a', attrs: { slot: 'feet' } }; m.equipment.ring = { name: 'teste b', attrs: { slot: 'ring' } };
    const antes = J.regen(J.fichaDe(m));
    Object.assign(m.equipment.boots.attrs, { managain: 12, manaticks: 6000 }); Object.assign(m.equipment.ring.attrs, { managain: 3, manaticks: 1000, healthgain: 4, healthticks: 2000 });
    const depois = J.regen(J.fichaDe(m));
    assert.ok(Math.abs(depois.mana - antes.mana - 5) < 1e-9 && Math.abs(depois.vida - antes.vida - 2) < 1e-9, JSON.stringify([antes, depois]));
});

console.log('jogo.test: ' + passou + ' ok (' + resumo.reduce((a, r) => a + r.n, 0) + ' golpes da gravação em ' + resumo.length + ' categorias)');
