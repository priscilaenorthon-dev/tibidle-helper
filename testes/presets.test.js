// Roda: node testes/presets.test.js
// 2.69.0 — presets da conta (o jogo trocou os perfis por vocação em 25/11): o APLICAR grava pelo presets_set mexendo SÓ no preset
// ativo (barras pedidas + formação), e a formação do post passa pela regra do Druida a até 3 casas (Mass Healing raio 3).
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8');
const i = src.indexOf('/* @@PRESETS-PURO-INICIO'), f = src.indexOf('/* @@PRESETS-PURO-FIM');
assert(i > 0 && f > i, 'trecho @@PRESETS-PURO não encontrado');
const P = new Function(src.slice(i, f) + '\nreturn { kitDoPreset, formacaoValida, formacaoDruidaPerto, presetComMudanca, kitAtivoDaConta, presetsDevolver, presetMarca };')();
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };

/* o preset 1 da ContaB como o jogo guarda (lido ao vivo em 29/11, encurtado) */
const KIT_DRU = { heals: [{ name: 'Health Potion', percent: 50 }, { name: 'Mass Healing', percent: 70 }], manaPotion: { name: 'Strong Mana Potion', percent: 20 },
    skills: ['Strong Ice Wave', 'avalanche rune', 'Strong Ice Strike', 'Energy Strike'], minCreatures: { 'Strong Ice Wave': 1, 'avalanche rune': 2, 'Strong Ice Strike': 1, 'Energy Strike': 1 }, supports: ['Heal Party', null] };
const conta = () => ({ active: 0, list: [
    { name: 'Preset 1', kits: { DRUID: KIT_DRU, KNIGHT: { heals: [{ name: 'Supreme Health Potion', percent: 40 }], skills: ['Fierce Berserk', null, null, null], minCreatures: { 'Fierce Berserk': 2 }, supports: ['Train Party', null] } },
      formation: { DRUID: [-3, 0], PALADIN: [-2, 0], SORCERER: [-4, 0] }, links: { hunts: [222] } },
    { name: 'BELZEBU ATÉ 20K', kits: { DRUID: { heals: [], skills: [null, null, null, null], minCreatures: {}, supports: [null, null] } }, formation: { DRUID: [-3, 0], PALADIN: [-2, 1], SORCERER: [-3, -1] } },
    { name: 'Preset 3', kits: {} }
] });

t('kitDoPreset: curas sem buracos, 4 ataques, 2 suportes, mínimos só dos ataques que estão, % entre 0 e 100, munição e poção sem nome', () => {
    const k = P.kitDoPreset({ heals: [null, { name: 'Health Potion', percent: 120 }, { name: 'Ultimate Healing', percent: -5 }], manaPotion: { percent: 0 },
        skills: ['Ice Strike', null], minCreatures: { 'Ice Strike': 9, 'Velho': 3 }, supports: [], ammo: 'arrow' });
    assert.deepStrictEqual(k.heals, [{ name: 'Health Potion', percent: 100 }, { name: 'Ultimate Healing', percent: 0 }]);
    assert.deepStrictEqual(k.skills, ['Ice Strike', null, null, null]);
    assert.deepStrictEqual(k.minCreatures, { 'Ice Strike': 8 });
    assert.deepStrictEqual(k.supports, [null, null]);
    assert.deepStrictEqual(k.manaPotion, { percent: 0 });
    assert.strictEqual(k.ammo, 'arrow');
    assert.deepStrictEqual(P.kitDoPreset(KIT_DRU), KIT_DRU, 'um kit do jogo passa igual');
});

t('presetComMudanca: troca só o preset ATIVO (barras pedidas + formação); nome, vínculo e os outros presets ficam como vieram', () => {
    const c = conta(), antes = JSON.stringify(c);
    const nova = P.presetComMudanca(c, { DRUID: { heals: [{ name: 'Mass Healing', percent: 85 }], skills: ['Ice Strike'], minCreatures: { 'Ice Strike': 1 }, supports: [] } }, { PALADIN: [2, 0], DRUID: [3, 0], SORCERER: [4, 0] });
    assert.strictEqual(JSON.stringify(c), antes, 'não mexe no objeto de entrada');
    assert.strictEqual(nova.active, 0);
    assert.strictEqual(nova.list.length, 3);
    assert.deepStrictEqual(nova.list[0].kits.DRUID.heals, [{ name: 'Mass Healing', percent: 85 }]);
    assert.deepStrictEqual(nova.list[0].kits.KNIGHT, c.list[0].kits.KNIGHT, 'a barra que não foi pedida fica');
    assert.deepStrictEqual(nova.list[0].formation, { PALADIN: [2, 0], SORCERER: [4, 0], DRUID: [3, 0] });
    assert.strictEqual(nova.list[0].name, 'Preset 1'); assert.deepStrictEqual(nova.list[0].links, { hunts: [222] });
    assert.deepStrictEqual(nova.list.slice(1), c.list.slice(1), 'os outros presets vão iguais');
});

t('presetComMudanca: no preset ativo 2 (o do Beelzebub), sem formação = a do preset fica; formação inválida também não entra; sem lista = null', () => {
    const c = conta(); c.active = 1;
    const a = P.presetComMudanca(c, { KNIGHT: { heals: [], skills: ['Front Sweep'], supports: [] } }, null);
    assert.strictEqual(a.active, 1);
    assert.deepStrictEqual(a.list[1].formation, c.list[1].formation);
    assert.deepStrictEqual(a.list[0], c.list[0]);
    const b = P.presetComMudanca(c, {}, { PALADIN: [2, 0], DRUID: [2, 0], SORCERER: [4, 0] });
    assert.deepStrictEqual(b.list[1].formation, c.list[1].formation, 'duas pessoas na mesma casa: ignorada');
    assert.strictEqual(P.presetComMudanca({ active: 0, list: [] }, {}, null), null);
    assert.strictEqual(P.presetComMudanca(null, {}, null), null);
});

t('formacaoValida: só as caixas (x −4..−2 e 2..4, y −1..1), os três, sem repetir', () => {
    assert(P.formacaoValida({ PALADIN: [-2, 1], SORCERER: [-3, -1], DRUID: [-3, 0] }));
    assert(!P.formacaoValida({ PALADIN: [-1, 0], SORCERER: [-3, -1], DRUID: [-3, 0] }), 'x −1 é fora');
    assert(!P.formacaoValida({ PALADIN: [2, 2], SORCERER: [3, 0], DRUID: [4, 0] }), 'y 2 é fora');
    assert(!P.formacaoValida({ PALADIN: [2, 0], SORCERER: [3, 0] }), 'faltou o Druida');
    assert(!P.formacaoValida(null));
});

t('formacaoDruidaPerto: Druida de Mass Healing a 4 casas vai para 3 na mesma linha; quem estava lá troca com ele; sem Mass Healing ou já a 3, nada muda', () => {
    const a = P.formacaoDruidaPerto({ PALADIN: [2, 0], SORCERER: [-4, 0], DRUID: [4, 0] }, true);
    assert(a.mudou); assert.deepStrictEqual(a.form, { PALADIN: [2, 0], SORCERER: [-4, 0], DRUID: [3, 0] });
    const b = P.formacaoDruidaPerto({ PALADIN: [2, 0], SORCERER: [3, 0], DRUID: [4, 0] }, true);
    assert.deepStrictEqual(b.form, { PALADIN: [2, 0], SORCERER: [4, 0], DRUID: [3, 0] }, 'o Feiticeiro vai para a casa do Druida');
    const c = P.formacaoDruidaPerto({ PALADIN: [-4, 1], SORCERER: [-4, 0], DRUID: [-4, -1] }, true);
    assert.deepStrictEqual(c.form.DRUID, [-3, -1]);
    assert(!P.formacaoDruidaPerto({ PALADIN: [2, 0], SORCERER: [-4, 0], DRUID: [4, 0] }, false).mudou, 'sem Mass Healing o post fica');
    assert(!P.formacaoDruidaPerto({ PALADIN: [2, 0], SORCERER: [4, 0], DRUID: [3, 0] }, true).mudou);
    for (const r of [a, b, c]) assert(P.formacaoValida(r.form), JSON.stringify(r.form));
});

t('2.71.0 (dono, 30/11): o APLICAR usa a formação do post COMO ESTÁ e escolher o setup na lista já aplica barra + formação', () => {
    const ini = src.indexOf('async function aplicarDiscord('), fim = src.indexOf('/* @@PERFIS-FIM */', ini);
    const corpo = src.slice(ini, fim).replace(/\/\*[\s\S]*?\*\//g, '');
    assert(ini > 0 && fim > ini, 'aplicarDiscord');
    assert(!/formacaoDruidaPerto\(/.test(corpo), 'o APLICAR não troca mais o Druida de 4 para 3 casas');
    assert(/form\[v\] = s\.formacao\[v\]\.slice\(\)/.test(corpo), 'formação copiada do post');
    const m = src.match(/selDc\.onchange = \(\) => \{([\s\S]*?)\n            \};/);
    assert(m, 'onchange do select de setup');
    assert(/guardar\('dc_setup_' \+ h\.id/.test(m[1]) && /aplicarEmTodos\('discord', h\)/.test(m[1]), 'escolher = guardar e aplicar');
    assert(/socketAberto\(\)/.test(m[1]) && /!_aplicando/.test(m[1]), 'sem socket ou aplicando, não manda nada');
    /* trocar a CAÇADA não aplica */
    const mh = src.match(/if \(selHunt\) selHunt\.onchange = \(\) => \{([^\n]*)\};/);
    assert(mh && !/aplicar/i.test(mh[1]), 'trocar a caçada só escolhe');
});

t('2.75.0: a base do APLICAR (munição) é o preset ativo da conta, não o perfil antigo (08/12: burst arrow virou arrow)', () => {
    const c = conta(); c.list[0].kits.PALADIN = { ammo: 'burst arrow', skills: [], heals: [] }; c.list[1].kits.PALADIN = { ammo: 'arrow' };
    assert.strictEqual(P.kitAtivoDaConta(c, 'PALADIN').ammo, 'burst arrow');
    assert.strictEqual(P.kitAtivoDaConta(Object.assign({}, c, { active: 1 }), 'PALADIN').ammo, 'arrow');
    assert.strictEqual(P.kitAtivoDaConta(c, 'SORCERER'), null); assert.strictEqual(P.kitAtivoDaConta(null, 'DRUID'), null);
    const ini = src.indexOf('async function aplicarDiscord('), corpo = src.slice(ini, src.indexOf('/* @@PERFIS-FIM */', ini));
    assert(/kitAtivoDaConta\(ESTADO_WS\.presets, voc\) \|\| configAtiva\(voc\)/.test(corpo), 'aplicarDiscord usa o preset primeiro');
});

t('presetsDevolver: volta o preset da foto e os que o helper mexeu; editado depois pelo dono, criado depois e nome/vínculo ficam', () => {
    const foto = conta(), at = conta(); at.active = 1;
    at.list[0].kits.DRUID = { skills: ['helper'] }; at.list[1].kits.DRUID = { skills: ['helper'] }; at.list[1].name = 'novo nome'; at.list.push({ name: '4', kits: {} });
    const toc = { 0: P.presetMarca(at.list[0]), 1: P.presetMarca(at.list[1]) };
    let D = P.presetsDevolver(at, foto, toc);
    assert.deepStrictEqual(D.mudou, [0, 1]); assert.strictEqual(D.active, 0); assert.strictEqual(D.trocouAtivo, true); assert.strictEqual(D.list.length, 4);
    assert.deepStrictEqual(D.list[1].kits, foto.list[1].kits); assert.strictEqual(D.list[1].name, 'novo nome'); assert.deepStrictEqual(D.list[0].links, { hunts: [222] });
    at.list[1].kits.DRUID = { skills: ['dono'] };
    D = P.presetsDevolver(at, foto, toc);
    assert.deepStrictEqual(D.mudou, [0]); assert.deepStrictEqual(D.list[1].kits.DRUID, { skills: ['dono'] });
    assert.deepStrictEqual(P.presetsDevolver(foto, foto, {}).mudou, []);
    assert.strictEqual(P.presetsDevolver({ active: 0, list: [] }, foto, {}), null);
});

console.log(`\n${n} testes ok`);
