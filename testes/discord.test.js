// Roda: node testes/discord.test.js
// Modelo "Discord" (2.26.0): extrai o bloco @@DISCORD do userscript — os setups da comunidade por hunt e a conversão
// deles para o battle config do jogo (heals com a poção de vida e as curas, manaPotion, skills + minCreatures, supports, ammo).
const fs = require('fs'), path = require('path'), assert = require('assert');
/* 2.73.0 — os testes deste arquivo travam a lista de cada varredura antiga: rodam SEM o lote do mural de 01/12 (o lote novo é conferido em
 * testes/mural-2-73.test.js) */
const src = fs.readFileSync(path.join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8')
    .replace(/,?\n {8}\/\* 2\.73\.0 — TODOS OS SETUPS DO MURAL[\s\S]*?(?=\n {4}\];)/, '').replace(/,?\n {8}\/\* 2\.73\.0 — elites do mural[\s\S]*?(?=\n {4}\];)/, '');
const trecho = (a, b) => { const i = src.indexOf(a), f = src.indexOf(b); assert(i > 0 && f > i, 'marcador ausente: ' + a); return src.slice(i, f); };
const M = new Function(trecho('/* @@DISCORD-INICIO', '/* @@DISCORD-FIM */') + '\nreturn { SETUPS_DISCORD, dcSetupsDaHunt, dcConfigDe, dcResumo, dcNomesUsados, dcCompleto };')();
/* 2.70.0 — os posts do mural com sessão real entraram em 32 mapas (lote '2.70.0'). Os testes antigos conferem a lista EXATA de cada
 * mapa como estava na varredura deles: veem a lista sem o lote; o lote tem o teste próprio no fim (DC_COMPLETO = a lista de verdade). */
const DC_COMPLETO = M.dcSetupsDaHunt;
M.dcSetupsDaHunt = (hunt, lista) => DC_COMPLETO(hunt, lista).filter(s => s.lote !== '2.70.0');
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };

/* catálogo mínimo (nomes, vocações e nível como no CAT.magias do jogo) */
const mag = (name, vocs, level, isRune) => ({ name, vocations: vocs, level, isRune: !!isRune });
const CATALOGO = [
    mag('Berserk', ['knight', 'elite knight'], 35), mag('Fierce Berserk', ['knight', 'elite knight'], 90), mag('Groundshaker', ['knight', 'elite knight'], 33),
    mag('Front Sweep', ['knight', 'elite knight'], 70), mag('Lesser Front Sweep', ['knight', 'elite knight'], 1), mag('Whirlwind Throw', ['knight', 'elite knight'], 28),
    mag('Brutal Strike', ['knight', 'elite knight'], 16), mag('Annihilation', ['knight', 'elite knight'], 110),
    mag('Divine Caldera', ['paladin', 'royal paladin'], 50), mag('Ethereal Spear', ['paladin', 'royal paladin'], 23), mag('Strong Ethereal Spear', ['paladin', 'royal paladin'], 90), mag('Divine Missile', ['paladin', 'royal paladin'], 40),
    mag('Energy Wave', ['sorcerer', 'master sorcerer'], 50), mag('Great Fire Wave', ['sorcerer', 'master sorcerer'], 50), mag('Energy Strike', ['druid', 'elder druid', 'sorcerer', 'master sorcerer'], 12),
    mag('Flame Strike', ['sorcerer', 'druid', 'master sorcerer', 'elder druid'], 14), mag('Strong Flame Strike', ['sorcerer', 'master sorcerer'], 70), mag('Ultimate Flame Strike', ['sorcerer', 'master sorcerer'], 90), mag('Lightning', ['sorcerer', 'master sorcerer'], 55),
    mag('Strong Ice Wave', ['druid', 'elder druid'], 50), mag('Terra Wave', ['druid', 'elder druid'], 50), mag('Ice Strike', ['druid', 'sorcerer', 'elder druid', 'master sorcerer'], 15),
    mag('Strong Ice Strike', ['druid', 'elder druid'], 80), mag('Ultimate Ice Strike', ['druid', 'elder druid'], 100),
    mag('Wound Cleansing', ['knight', 'elite knight'], 8), mag('Intense Wound Cleansing', ['knight', 'elite knight'], 80), mag('Divine Healing', ['paladin', 'royal paladin'], 35), mag('Salvation', ['paladin', 'royal paladin'], 60),
    mag('Intense Healing', ['druid', 'elder druid', 'paladin', 'royal paladin', 'sorcerer', 'master sorcerer'], 20), mag('Ultimate Healing', ['druid', 'elder druid', 'sorcerer', 'master sorcerer'], 30),
    mag('Heal Friend', ['druid', 'elder druid'], 18), mag('Mass Healing', ['druid', 'elder druid'], 36),
    mag('Protector', ['knight', 'elite knight'], 55), mag('Blood Rage', ['knight', 'elite knight'], 60), mag('Train Party', ['knight', 'elite knight'], 32), mag('Sharpshooter', ['paladin', 'royal paladin'], 60),
    mag('Protect Party', ['paladin', 'royal paladin'], 32), mag('Enchant Party', ['sorcerer', 'master sorcerer'], 32), mag('Magic Shield', ['druid', 'elder druid', 'sorcerer', 'master sorcerer'], 14), mag('Heal Party', ['druid', 'elder druid'], 32),
    mag('avalanche rune', ['sorcerer', 'master sorcerer', 'druid', 'elder druid', 'paladin', 'royal paladin'], 30, true), mag('thunderstorm rune', ['sorcerer', 'master sorcerer', 'druid', 'elder druid', 'paladin', 'royal paladin'], 30, true),
    mag('great fireball rune', ['sorcerer', 'master sorcerer', 'druid', 'elder druid', 'paladin', 'royal paladin'], 30, true), mag('stone shower rune', ['sorcerer', 'master sorcerer', 'druid', 'elder druid', 'paladin', 'royal paladin'], 30, true),
    mag('sudden death rune', ['sorcerer', 'master sorcerer', 'druid', 'elder druid', 'paladin', 'royal paladin'], 45, true), mag('explosion rune', ['sorcerer', 'master sorcerer', 'druid', 'elder druid', 'paladin', 'royal paladin'], 31, true)
];
const POCOES = ['Health Potion', 'Strong Health Potion', 'Great Health Potion', 'Ultimate Health Potion', 'Great Spirit Potion', 'Ultimate Spirit Potion', 'Mana Potion', 'Strong Mana Potion', 'Great Mana Potion', 'Ultimate Mana Potion'];
const CTX = { nivel: 133, magias: CATALOGO, pocoes: POCOES };
const SETUP = {
    id: 'teste-bog', hunt: 'Bog Raiders Yalahar', huntId: 151, autor: 'Teste', titulo: 'Bog (teste)',
    chars: {
        KNIGHT: { mana: ['Mana Potion', 30], ataque: [['Berserk', 2], ['Lesser Front Sweep', 1]] },
        PALADIN: { vida: ['Great Spirit Potion', 40], mana: ['Mana Potion', 30], ataque: [['Divine Caldera', 2], ['thunderstorm rune', 2]], defesa: [['Salvation', 30], ['Divine Healing', 60]], suporte: ['Sharpshooter'], municao: 'burst arrow' },
        SORCERER: { ataque: [['Energy Wave', 2], ['thunderstorm rune', 2], ['Fierce Berserk', 1], ['?', 1]], defesa: [['Annihilation', 50]] },
        DRUID: { mana: ['Mana Potion', 30], ataque: [['Strong Ice Wave', 2], ['thunderstorm rune', 2]], defesa: [['Heal Friend', 60]] }
    }
};
/* 2.36.9 — post de jogador aplica a barra inteira; o "Northon - <mapa>" gerado pelo helper mantém as poções do dono (2.29.4) */
const SETUP_N = Object.assign({}, SETUP, { id: 'teste-bog-n', autor: 'Northon (teste)' });
const ATUAL = { heals: [{ name: 'Great Health Potion', percent: 45 }, { name: 'Wound Cleansing', percent: 50 }], manaPotion: { name: 'Strong Mana Potion', percent: 25 }, skills: ['Groundshaker', 'Berserk', null, null], minCreatures: { Groundshaker: 3, Berserk: 1 }, supports: ['Train Party', null] };

t('dcSetupsDaHunt: acha pelo id da hunt ou pelo nome (sem caixa); sem nada → lista vazia', () => {
    const lista = [SETUP, Object.assign({}, SETUP, { id: 'x', hunt: 'Lizard City', huntId: 62 }), Object.assign({}, SETUP, { id: 'y', hunt: 'bog raiders yalahar', huntId: null })];
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 151, title: 'Bog Raiders Yalahar' }, lista).map(s => s.id), ['teste-bog', 'y']);
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 62, title: 'Lizard City' }, lista).map(s => s.id), ['x']);
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 999, title: 'Outra' }, lista), []);
    assert.deepStrictEqual(M.dcSetupsDaHunt(null, lista), []);
});
t('dcConfigDe: o que o setup não diz fica como está na config atual (cura e suporte do Knight); ataque entra como o post; a poção de mana é a sua (2.29.4, setup Northon)', () => {
    const r = M.dcConfigDe(SETUP_N, 'KNIGHT', ATUAL, CTX);
    assert.deepStrictEqual(r.cfg.skills, ['Berserk', 'Lesser Front Sweep', null, null]);
    assert.deepStrictEqual(r.cfg.minCreatures, { Berserk: 2, 'Lesser Front Sweep': 1 });
    assert.deepStrictEqual(r.cfg.manaPotion, { name: 'Strong Mana Potion', percent: 25 }, 'trocou a poção de mana do dono pela do post');
    assert.deepStrictEqual(r.suas, ['vida Great Health Potion ≤45 %', 'mana Strong Mana Potion ≤25 %']);
    assert.deepStrictEqual(r.cfg.heals, [{ name: 'Great Health Potion', percent: 45 }, { name: 'Wound Cleansing', percent: 50 }]);
    assert.deepStrictEqual(r.cfg.supports, ['Train Party', null]);
    assert.deepStrictEqual(r.avisos, []);
});
t('dcConfigDe: defesa dada substitui as curas e a poção de vida do dono fica na frente (2.29.4); sem poção, entra a do post; suporte e munição entram', () => {
    const r = M.dcConfigDe(SETUP_N, 'PALADIN', { heals: [{ name: 'Health Potion', percent: 30 }, { name: 'Intense Healing', percent: 70 }], manaPotion: null, skills: [], minCreatures: {}, supports: [] }, CTX);
    assert.deepStrictEqual(r.cfg.heals, [{ name: 'Health Potion', percent: 30 }, { name: 'Salvation', percent: 30 }, { name: 'Divine Healing', percent: 60 }]);
    assert.deepStrictEqual(r.cfg.manaPotion, { name: 'Mana Potion', percent: 30 }, 'slot de mana vazio: entra a do post');
    const semPocao = M.dcConfigDe(SETUP_N, 'PALADIN', { heals: [{ name: 'Intense Healing', percent: 70 }], manaPotion: null, skills: [], minCreatures: {}, supports: [] }, CTX);
    assert.deepStrictEqual(semPocao.cfg.heals, [{ name: 'Great Spirit Potion', percent: 40 }, { name: 'Salvation', percent: 30 }, { name: 'Divine Healing', percent: 60 }]);
    assert.deepStrictEqual(semPocao.suas, []);
    assert.deepStrictEqual(r.cfg.skills, ['Divine Caldera', 'thunderstorm rune', null, null]);
    assert.deepStrictEqual(r.cfg.supports, ['Sharpshooter', null]);
    assert.strictEqual(r.cfg.ammo, 'burst arrow');
    assert.deepStrictEqual(r.avisos, []);
});
t('dcConfigDe (2.36.9): post de jogador aplica as poções do post; poção que o post não mostra fica a sua', () => {
    assert.strictEqual(M.dcCompleto(SETUP), true);
    assert.strictEqual(M.dcCompleto(SETUP_N), false);
    const k = M.dcConfigDe(SETUP, 'KNIGHT', ATUAL, CTX);
    assert.deepStrictEqual(k.cfg.manaPotion, { name: 'Mana Potion', percent: 30 }, 'a mana do post entra');
    assert.deepStrictEqual(k.cfg.heals, [{ name: 'Great Health Potion', percent: 45 }, { name: 'Wound Cleansing', percent: 50 }], 'o post não tem vida: fica a sua');
    /* 2.38.3 — uma guardada velha (a ≤100 % do modo Mana) não volta mais */
    const g = M.dcConfigDe(SETUP, 'KNIGHT', ATUAL, Object.assign({}, CTX, { pocaoDono: { KNIGHT: { vida: { name: 'Ultimate Health Potion', percent: 100 }, mana: null } } }));
    assert.deepStrictEqual(g.cfg.heals, k.cfg.heals, 'a guardada é ignorada');
    assert.deepStrictEqual(g.cfg.manaPotion, { name: 'Mana Potion', percent: 30 });
    const p = M.dcConfigDe(SETUP, 'PALADIN', { heals: [{ name: 'Health Potion', percent: 30 }, { name: 'Intense Healing', percent: 70 }], manaPotion: { name: 'Strong Mana Potion', percent: 20 }, skills: [], minCreatures: {}, supports: [] }, CTX);
    assert.deepStrictEqual(p.cfg.heals, [{ name: 'Great Spirit Potion', percent: 40 }, { name: 'Salvation', percent: 30 }, { name: 'Divine Healing', percent: 60 }], 'a vida do post substitui a sua');
    assert.deepStrictEqual(p.cfg.manaPotion, { name: 'Mana Potion', percent: 30 });
});
t('dcConfigDe: magia de outra vocação, acima do nível ou "?" sai com aviso e não ocupa slot; sem config atual parte do vazio', () => {
    const r = M.dcConfigDe(SETUP, 'SORCERER', null, Object.assign({}, CTX, { nivel: 40 }));
    assert.deepStrictEqual(r.cfg.skills, ['thunderstorm rune', null, null, null], JSON.stringify(r.cfg.skills));
    assert.deepStrictEqual(r.cfg.heals, []);
    assert(r.avisos.some(a => /Energy Wave/.test(a) && /nível/.test(a)), JSON.stringify(r.avisos));
    assert(r.avisos.some(a => /Fierce Berserk/.test(a) && /Feiticeiro|vocação/.test(a)), JSON.stringify(r.avisos));
    assert(r.avisos.some(a => /"\?"/.test(a) || /não identific/.test(a)), JSON.stringify(r.avisos));
    assert(r.avisos.some(a => /Annihilation/.test(a)), 'cura de outra vocação também avisa');
});
t('dcConfigDe: vocação sem entrada no setup → cfg null com aviso; dcResumo descreve a barra em palavras', () => {
    const r = M.dcConfigDe({ chars: { KNIGHT: {} } }, 'DRUID', ATUAL, CTX);
    assert.strictEqual(r.cfg, null); assert.match(r.avisos[0], /Druida/);
    const txt = M.dcResumo(SETUP, 'PALADIN');
    assert.match(txt, /Divine Caldera ≥2/); assert.match(txt, /Salvation ≤30 %/); assert.match(txt, /Great Spirit Potion ≤40 %/); assert.match(txt, /Sharpshooter/); assert.match(txt, /burst arrow/);
});
/* catálogo REAL do jogo (fixtures públicas de /spells e /potions) para a integridade dos setups */
const le = f => JSON.parse(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
const SPELLS = le('testes/fixtures/spells.json').magias, POTIONS = le('testes/fixtures/potions.json').pocoes;
const NOMES_POCOES = POTIONS.health.concat(POTIONS.mana).map(p => p.name);
t('SETUPS_DISCORD: ids únicos, hunt/autor/titulo em todos, ≥ 20 hunts, e todo nome usado existe no catálogo real (/spells + /potions)', () => {
    const ids = new Set();
    for (const s of M.SETUPS_DISCORD) { assert(s.id && !ids.has(s.id), 'id repetido ou ausente: ' + s.id); ids.add(s.id); assert(s.hunt && s.autor && s.titulo && s.chars, 'campos: ' + s.id); }
    assert(new Set(M.SETUPS_DISCORD.map(s => s.hunt)).size >= 20);
    assert(M.SETUPS_DISCORD.length >= 31);
    const conhecidos = new Set(SPELLS.map(m => m.name).concat(NOMES_POCOES));
    const usados = M.dcNomesUsados(M.SETUPS_DISCORD);
    const desconhecidos = usados.filter(x => !conhecidos.has(x) && x !== '?');
    assert.deepStrictEqual(desconhecidos, [], 'nomes fora do catálogo real (corrija o setup)');
});
t('SETUPS_DISCORD: cada magia/runa/cura/suporte é da vocação em que está; % e mínimos dentro das faixas; poções só nas poções', () => {
    const VOC = { KNIGHT: 'knight', PALADIN: 'paladin', SORCERER: 'sorcerer', DRUID: 'druid' };
    const erros = [];
    for (const s of M.SETUPS_DISCORD) for (const [voc, ch] of Object.entries(s.chars)) {
        const confere = (nome, onde) => {
            if (nome === '?') return;
            const m = SPELLS.find(x => x.name === nome); if (!m) return;
            const vocs = (m.vocations || []).map(v => String(v).toLowerCase());
            if (vocs.length && !vocs.some(v => v.includes(VOC[voc]))) erros.push(`${s.id} ${voc} ${onde}: ${nome} (${vocs.join(',')})`);
        };
        (ch.ataque || []).forEach(a => { confere(a[0], 'ataque'); if (!(a[1] >= 1 && a[1] <= 8)) erros.push(`${s.id} ${voc} ≥${a[1]}`); });
        (ch.defesa || []).forEach(d => { confere(d[0], 'defesa'); if (!(d[1] >= 0 && d[1] <= 100)) erros.push(`${s.id} ${voc} ≤${d[1]}`); });
        (ch.suporte || []).forEach(x => confere(x, 'suporte'));
        for (const k of ['vida', 'mana']) if (ch[k]) { if (!NOMES_POCOES.includes(ch[k][0])) erros.push(`${s.id} ${voc} ${k}: ${ch[k][0]}`); if (!(ch[k][1] >= 0 && ch[k][1] <= 100)) erros.push(`${s.id} ${voc} ${k} %`); }
    }
    assert.deepStrictEqual(erros, []);
});
t('dcSetupsDaHunt: hunts com mais de um setup da comunidade (o dono escolhe): Hive Queen Chamber, The Behemoth Quest, Lizard City, Bog Raiders', () => {
    for (const [id, title, n] of [[199, 'Hive Queen Chamber', 2], [188, 'The Behemoth Quest', 2], [62, 'Lizard City', 2], [151, 'Bog Raiders Yalahar', 2]]) {
        const ls = M.dcSetupsDaHunt({ id, title });
        assert(ls.length >= n, `${title}: ${ls.length} setups`);
        assert(new Set(ls.map(s => s.autor)).size >= 2, `${title}: autores ${ls.map(s => s.autor)}`);
    }
});
t("Quara's Domain (2.27.5, adaptados): 2 setups (forte e enxuto), nenhuma magia de fogo ou gelo (os quaras são imunes) e o Druida com runa e strike de energia", () => {
    const ls = M.dcSetupsDaHunt({ id: 191, title: "Quara's Domain Yalahar" });
    assert.deepStrictEqual(ls.map(s => s.id), ['quaradomain-specter-adapt', 'quaradomain-bog-adapt', 'quaradomain-xibara']); // 2.51.0: + o post do Xibara (18/11)
    for (const s of ls) for (const [voc, ch] of Object.entries(s.chars)) for (const [nome] of (ch.ataque || [])) {
        const m = SPELLS.find(x => x.name === nome);
        assert(m && !/FIRE|ICE/.test(m.combatType || ''), `${s.id} ${voc}: ${nome} (${m && m.combatType})`);
    }
    const forte = ls.find(s => s.id === 'quaradomain-specter-adapt').chars.DRUID.ataque.map(a => a[0]);
    assert(forte.includes('thunderstorm rune') && forte.includes('Energy Strike') && !forte.includes('stone shower rune'), forte.join(', '));
    const ctx = { nivel: 136, magias: SPELLS, pocoes: NOMES_POCOES };
    for (const s of ls) for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], s.id + ' ' + voc);
});
t('Northon (2.28.0): título "Northon - <mapa>", a barra dos 4, nenhum mapa repetido com post da comunidade, e todos passam no dcConfigDe do nível 136 sem aviso', () => {
    const nn = M.SETUPS_DISCORD.filter(s => /^northon-\d+$/.test(s.id));
    assert(nn.length >= 34, 'Northon: ' + nn.length); // 2.44.0: Draken (comPost), Apocalypse, Lower/Upper Spikes e Rocky ganharam post; 2.47.0: Foreign, Hero Fortress, Feyrist, Banshee e Fiehonja (Xibara)
    const daComunidade = new Set(M.SETUPS_DISCORD.filter(s => !/^Northon/.test(s.autor)).map(s => s.huntId));
    const ctx = { nivel: 136, magias: SPELLS, pocoes: NOMES_POCOES };
    for (const s of nn) {
        assert.strictEqual(s.titulo, 'Northon - ' + s.hunt, s.id);
        assert(s.comPost || !daComunidade.has(s.huntId), s.id + ': o mapa já tem post da comunidade'); // comPost: o dono pediu o nosso ao lado (2.33.6)
        for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) {
            assert(s.chars[voc], s.id + ' sem ' + voc);
            assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], s.id + ' ' + voc);
            const at = s.chars[voc].ataque || [];
            assert(new Set(at.map(a => a[0])).size === at.length, s.id + ' ' + voc + ': magia repetida');
            assert(!at.length || at.some(a => a[1] <= 1), s.id + ' ' + voc + ': nenhuma ≥1 (com 1 monstro vivo nada dispara)');
        }
    }
    assert(M.SETUPS_DISCORD.filter(s => s.huntId === 191 && /-adapt$/.test(s.id)).every(s => /^Northon - /.test(s.titulo))); // 2.51.0: o mapa ganhou o post do Xibara; os dois adaptados seguem "Northon -"
});
const REVISADOS_ISSAVI = new Set(['northon-247', 'northon-250', 'northon-251']);
t('Northon (2.28.2): o padrão da comunidade — Cavaleiro de dano, a mesma runa nos três, nenhum slot que a fila nunca dispara', () => {
    const nn = M.SETUPS_DISCORD.filter(s => /^northon-\d+$/.test(s.id) && !s.simulado); // 2.82.0: os do simulador têm teste próprio
    const sp = (n) => SPELLS.find(x => x.name === n && x.combatType && (x.vocations || []).length) || SPELLS.find(x => x.name === n);
    for (const s of nn) {
        /* 2.67.9 — Issavi revisada pelos dados do jogo (28/11): os monstros cercam o Cavaleiro, então a área em volta dele (Groundshaker) entra
         * no lugar do golpe de alvo único (Brutal Strike), como Specter e FelipeS fazem nos mapas da ilha */
        const kn = REVISADOS_ISSAVI.has(s.id) ? ['Fierce Berserk', 'Groundshaker', 'Berserk', 'Lesser Front Sweep'] : ['Fierce Berserk', 'Berserk', 'Lesser Front Sweep', 'Brutal Strike'];
        assert.deepStrictEqual(s.chars.KNIGHT.ataque.map(a => a[0]), kn, s.id);
        const runas = ['PALADIN', 'SORCERER', 'DRUID'].map(v => (s.chars[v].ataque.find(a => / rune$/.test(a[0]) && a[0] !== 'sudden death rune') || [])[0]);
        assert(runas[0] && runas.every(r => r === runas[0]), s.id + ': runas ' + runas.join(', '));
        for (const [voc, ch] of Object.entries(s.chars)) {
            const at = ch.ataque;
            /* um slot atrás de outro que fica pronto a cada 2 s (recarga = a do grupo), com mínimo ≤ o dele, só sai sem mana para o da
             * frente — atrás de runa, nunca (slotMorto, @@MAGIA) */
            for (let j = 1; j < at.length; j++) {
                for (let i = 0; i < j; i++) {
                    const a = sp(at[i][0]), b = sp(at[j][0]);
                    if ((a.cooldownMs || 2000) > 2000 || at[i][1] > at[j][1]) continue;
                    const runaA = / rune$/.test(at[i][0]);
                    assert(!runaA && !(!/ rune$/.test(at[j][0]) && (b.mana || 0) >= (a.mana || 0)), `${s.id} ${voc}: ${at[j][0]} atrás de ${at[i][0]} nunca dispara`);
                }
            }
        }
    }
});
/* 2.28.2 — o backtest achou a Lizard City do Specter gravada com a barra da Bottom of the Ocean (Druida de terra num mapa todo imune a
 * terra). Nenhum ataque de setup pode usar um elemento ao qual TODOS os monstros do mapa são imunes (tomam ≤ 25 %). Exceções: os dois
 * posts do Argonaut que são assim no original, com aviso na observação. */
const HD = le('testes/fixtures/hunts-discord.json').hunts;
const elemDe = (n) => { const m = SPELLS.find(x => x.name === n && x.combatType); return m ? m.combatType.replace('COMBAT_', '').replace('DAMAGE', '') : null; };
const tomado = (mo, e) => 100 - ((mo.elements.find(x => x[0] === e) || [0, 0])[1]);
t('SETUPS_DISCORD: nenhum ataque num elemento ao qual o mapa inteiro é imune (fixture hunts-discord)', () => {
    const POST = new Set(['poi-argonaut|SORCERER|Flame Strike', 'poi-argonaut|DRUID|Flame Strike', 'quara-argonaut|SORCERER|great fireball rune']);
    const erros = [];
    for (const s of M.SETUPS_DISCORD) {
        const h = HD.find(x => x.id === s.huntId);
        assert(h, s.id + ': mapa ' + s.huntId + ' fora da fixture hunts-discord.json');
        for (const [voc, ch] of Object.entries(s.chars)) for (const [n] of (ch.ataque || [])) {
            const e = elemDe(n);
            if (e && h.monsters.every(mo => tomado(mo, e) <= 25) && !POST.has(s.id + '|' + voc + '|' + n)) erros.push(`${s.id} ${voc}: ${n} (${e})`);
        }
    }
    assert.deepStrictEqual(erros, []);
    for (const id of ['poi-argonaut', 'quara-argonaut']) assert.match(M.SETUPS_DISCORD.find(s => s.id === id).obs, /imunes? a fogo/, id + ': a observação tem que avisar');
});
t('Northon (2.38.4): padrão de outubro — Train Party (+Protector acima de 160) no Cavaleiro, Salvation e Protect Party no Paladino, Ultimate no golpe forte, cura própria do Druida primeiro; sem aviso no nível 170', () => {
    /* 192 (Draken Walls, 26/10) e 222 (Shadow Nexus) são do dono à mão e ficam fora do padrão */
    const aMao = ['northon-192', 'northon-222'];
    const nn = M.SETUPS_DISCORD.filter(s => /^northon-\d+$/.test(s.id) && !aMao.includes(s.id) && !s.simulado);
    const ctx = { nivel: 170, magias: SPELLS, pocoes: NOMES_POCOES };
    assert(nn.length >= 15, 'faltam Northon'); // 2.82.0: 21 viraram barra do simulador (têm teste próprio) // sem os 2 feitos à mão. 2.39.0: 5 tronos/portais ganharam post; 2.44.0: mais 4 (Apocalypse, Lower/Upper Spikes, Rocky); 2.47.0: mais 5 (site do Xibara)
    for (const s of nn) {
        const k = s.chars.KNIGHT, p = s.chars.PALADIN, d = s.chars.DRUID;
        {
            assert((k.suporte || []).includes('Train Party'), s.id + ': Cavaleiro sem Train Party');
            const acima = (k.defesa || []).some(x => x[0] === 'Intense Recovery');
            assert.strictEqual((k.suporte || []).includes('Protector'), acima, s.id + ': Protector só acima de 160');
            assert((p.suporte || []).includes('Protect Party'), s.id + ': Paladino sem Protect Party');
            assert.deepStrictEqual(k.vida, ['Ultimate Health Potion', 35], s.id + ' vida do Cavaleiro');
            assert.deepStrictEqual(p.vida, ['Ultimate Spirit Potion', 35], s.id + ' vida do Paladino');
            assert.deepStrictEqual(p.defesa.slice(0, 2).map(x => x[0]), ['Salvation', 'Divine Healing'], s.id + ' curas do Paladino');
            assert.deepStrictEqual(d.defesa.map(x => x[0]), ['Ultimate Healing', 'Mass Healing', 'Heal Friend'], s.id + ' cura própria do Druida primeiro');
        }
        for (const voc of ['SORCERER', 'DRUID']) {
            const at = s.chars[voc].ataque.map(a => a[0]);
            assert(!at.some(n => /^Strong .* Strike$/.test(n)), s.id + ' ' + voc + ': golpe forte ainda é o Strong');
            assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], s.id + ' ' + voc);
        }
        for (const voc of ['KNIGHT', 'PALADIN']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], s.id + ' ' + voc);
    }
    /* conta de nível menor: o Ultimate cai para o Strong, nunca fica slot vazio */
    const r = M.dcConfigDe(nn[0], 'SORCERER', null, { nivel: 85, magias: SPELLS, pocoes: NOMES_POCOES });
    assert(r.cfg.skills.filter(Boolean).length === nn[0].chars.SORCERER.ataque.length, 'nível 85: slot vazio');
    assert(r.avisos.some(a => /Ultimate \w+ Strike pede nível \d+ .* Strong \w+ Strike no lugar/.test(a)), 'nível 85: a irmã Strong entra com aviso: ' + r.avisos.join(' | '));
});
t('Northon (2.28.2): o golpe básico dos magos é do elemento da runa (Ice Strike com avalanche, Energy Strike com thunderstorm…)', () => {
    const BASICO = /^(Energy|Flame|Ice|Terra|Death|Physical) Strike$/;
    for (const s of M.SETUPS_DISCORD.filter(x => /^northon-\d+$/.test(x.id) && !x.simulado)) for (const voc of ['SORCERER', 'DRUID']) {
        const at = s.chars[voc].ataque.map(a => a[0]), runa = at.find(n => / rune$/.test(n) && n !== 'sudden death rune'), b = at.find(n => BASICO.test(n));
        if (b) assert.strictEqual(elemDe(b), elemDe(runa), `${s.id} ${voc}: ${b} com ${runa}`);
        assert(!at.includes('Death Strike') && !at.includes('Physical Strike'), `${s.id} ${voc}: a comunidade não usa Death/Physical Strike`);
    }
});
t('Lizard City (Specter): a barra de gelo que ele descreve, não a cópia da Bottom of the Ocean', () => {
    const s = M.SETUPS_DISCORD.find(x => x.id === 'lizard-specter');
    assert.deepStrictEqual(s.chars.DRUID.ataque.map(a => a[0]), ['Strong Ice Wave', 'avalanche rune', 'Strong Ice Strike', 'Ice Strike']);
    for (const v of ['PALADIN', 'SORCERER']) assert(s.chars[v].ataque.some(a => a[0] === 'avalanche rune'), v);
});
t('Lizard City (TV de Souza, vídeo de 25/10): as 4 barras do quadro, no catálogo real, sem avisos no nível 137', () => {
    const s = M.SETUPS_DISCORD.find(x => x.id === 'lizard-tvdesouza');
    const ctx = { nivel: 137, magias: SPELLS, pocoes: NOMES_POCOES };
    for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) {
        const r = M.dcConfigDe(s, voc, null, ctx);
        assert.deepStrictEqual(r.avisos, [], voc + ': ' + r.avisos.join('; '));
    }
    assert.deepStrictEqual(s.chars.PALADIN.defesa.map(d => d[1]), [47, 70, 84, 95], 'curas do Paladino da forte para a leve');
    assert.strictEqual(s.chars.PALADIN.municao, 'infernal bolt', 'virote: ele joga de besta');
    assert.deepStrictEqual([s.chars.SORCERER.vida[1], s.chars.SORCERER.mana[1]], [70, 40], 'a mesma barra do vídeo de 12/10');
});
t('dcConfigDe com um setup real (Hive Queen Chamber do Specter) no catálogo real: 4 barras, sem avisos para um nível 150', () => {
    const s = M.SETUPS_DISCORD.find(x => x.id === 'hivequeen-specter');
    const ctx = { nivel: 150, magias: SPELLS, pocoes: NOMES_POCOES };
    for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) {
        const r = M.dcConfigDe(s, voc, null, ctx);
        assert(r.cfg && r.cfg.skills.filter(Boolean).length >= 3, voc + ' skills ' + JSON.stringify(r.cfg && r.cfg.skills));
        assert.deepStrictEqual(r.avisos, [], voc + ': ' + r.avisos.join('; '));
        assert(r.cfg.heals[0] && /Potion/.test(r.cfg.heals[0].name), voc + ': poção de vida primeiro');
        assert.strictEqual(r.cfg.manaPotion.name, 'Mana Potion');
    }
});

/* 2.29.1 — dono, 22/10: "ele tirou o potion do Paladino, que morreu" e "em cada conta pôs uma runa diferente no Druida" */
const POCOES_CAT = POTIONS.health.concat(POTIONS.mana);
const CTX_POT = Object.assign({}, CTX, { pocoesCat: POCOES_CAT });
t('2.29.1 poção pela vocação: Great Health Potion (só Knight) no Paladino vira Great Spirit Potion com aviso; a do Knight fica', () => {
    const sp = { chars: { PALADIN: { vida: ['Great Health Potion', 38], mana: ['Mana Potion', 30], ataque: [['Divine Caldera', 2]] }, KNIGHT: { vida: ['Great Health Potion', 38], ataque: [['Berserk', 2]] } } };
    const r = M.dcConfigDe(sp, 'PALADIN', null, CTX_POT);
    assert.strictEqual(r.cfg.heals[0].name, 'Great Spirit Potion', JSON.stringify(r.cfg.heals));
    assert.strictEqual(r.cfg.heals[0].percent, 38);
    assert(r.avisos.some(a => /Great Health Potion/.test(a) && /Paladino/.test(a) && /Great Spirit Potion no lugar/.test(a)), JSON.stringify(r.avisos));
    const k = M.dcConfigDe(sp, 'KNIGHT', ATUAL, CTX_POT);
    assert.strictEqual(k.cfg.heals[0].name, 'Great Health Potion'); assert.deepStrictEqual(k.avisos, []);
    const velho = M.dcConfigDe(sp, 'PALADIN', null, CTX); // sem o catálogo de poções (ctx antigo): o nome passa, como antes
    assert.strictEqual(velho.cfg.heals[0].name, 'Great Health Potion');
});
t('2.29.1 poção pelo nível: Paladino 70 não bebe Great Spirit (80) → Strong Health Potion (50); mana Ultimate (130) no Druida 90 → Great Mana', () => {
    const sp = { chars: { PALADIN: { vida: ['Great Spirit Potion', 40], ataque: [['Divine Caldera', 2]] }, DRUID: { mana: ['Ultimate Mana Potion', 30], ataque: [['Ice Strike', 2]] } } };
    const r = M.dcConfigDe(sp, 'PALADIN', null, Object.assign({}, CTX_POT, { nivel: 70 }));
    assert.strictEqual(r.cfg.heals[0].name, 'Strong Health Potion', JSON.stringify(r.cfg.heals));
    assert(r.avisos.some(a => /neste nível/.test(a) && /Strong Health Potion no lugar/.test(a)), JSON.stringify(r.avisos));
    const d = M.dcConfigDe(sp, 'DRUID', null, Object.assign({}, CTX_POT, { nivel: 90 }));
    assert.strictEqual(d.cfg.manaPotion.name, 'Great Mana Potion', JSON.stringify(d.cfg.manaPotion));
    const ok = M.dcConfigDe(sp, 'PALADIN', null, Object.assign({}, CTX_POT, { nivel: 80 }));
    assert.strictEqual(ok.cfg.heals[0].name, 'Great Spirit Potion'); assert.deepStrictEqual(ok.avisos, []);
});
t('2.29.1 magia acima do nível: a irmã de nível menor no lugar (Ultimate Ice Strike → Strong → Ice Strike; Intense Wound Cleansing → Wound Cleansing), com aviso', () => {
    const sp = { chars: { DRUID: { ataque: [['Strong Ice Wave', 1], ['avalanche rune', 2], ['Strong Ice Strike', 1], ['Ultimate Ice Strike', 1]] }, KNIGHT: { defesa: [['Intense Wound Cleansing', 60]], ataque: [['Berserk', 2]] } } };
    const r90 = M.dcConfigDe(sp, 'DRUID', null, Object.assign({}, CTX, { nivel: 90 }));
    assert.deepStrictEqual(r90.cfg.skills, ['Strong Ice Wave', 'avalanche rune', 'Strong Ice Strike', 'Strong Ice Strike'], JSON.stringify(r90.cfg.skills));
    assert(r90.avisos.some(a => /Ultimate Ice Strike pede nível 100/.test(a) && /Strong Ice Strike no lugar/.test(a)), JSON.stringify(r90.avisos));
    const r70 = M.dcConfigDe(sp, 'DRUID', null, Object.assign({}, CTX, { nivel: 70 }));
    assert.deepStrictEqual(r70.cfg.skills, ['Strong Ice Wave', 'avalanche rune', 'Ice Strike', 'Ice Strike'], JSON.stringify(r70.cfg.skills));
    assert.strictEqual(r70.cfg.skills[1], 'avalanche rune', 'a runa não depende do nível');
    const r40 = M.dcConfigDe(sp, 'DRUID', null, Object.assign({}, CTX, { nivel: 40 }));
    assert.deepStrictEqual(r40.cfg.skills, ['avalanche rune', 'Ice Strike', 'Ice Strike', null], 'Strong Ice Wave (50) não tem irmã no catálogo: slot pulado ' + JSON.stringify(r40.cfg.skills));
    const k = M.dcConfigDe(sp, 'KNIGHT', null, Object.assign({}, CTX, { nivel: 70 }));
    assert.deepStrictEqual(k.cfg.heals, [{ name: 'Wound Cleansing', percent: 60 }], JSON.stringify(k.cfg.heals));
    const k133 = M.dcConfigDe(sp, 'KNIGHT', null, CTX);
    assert.deepStrictEqual(k133.cfg.heals, [{ name: 'Intense Wound Cleansing', percent: 60 }]);
});
t('2.29.1 SETUPS_DISCORD: toda poção de vida/mana é da vocação em que está (o Paladino nunca com a Great/Ultimate Health Potion do Knight)', () => {
    const erros = [];
    for (const s of M.SETUPS_DISCORD) for (const [voc, ch] of Object.entries(s.chars)) for (const k of ['vida', 'mana']) {
        if (!ch[k]) continue;
        const q = POCOES_CAT.find(x => x.name === ch[k][0]);
        if (q && q.vocations && !q.vocations.some(v => v.includes(voc))) erros.push(`${s.id} ${voc} ${k}: ${ch[k][0]} → ${q.vocations.join(',')}`);
    }
    assert.deepStrictEqual(erros, []);
    const fire = Object.assign({}, M.SETUPS_DISCORD.find(s => s.id === 'fire-lucasdela'), { autor: 'Northon (teste)' }); // 2.36.9: num post real a poção do post entra de qualquer jeito
    assert(fire && fire.chars.PALADIN.vida[0] === 'Great Spirit Potion' && fire.chars.PALADIN.vida[1] === 38, JSON.stringify(fire && fire.chars.PALADIN));
    assert.strictEqual(fire.chars.DRUID.ataque[1][0], 'avalanche rune', 'a runa do Druida no Fire Portal é a avalanche em todas as contas');
});

t('2.29.2 setups de 22/10 (Psyger-0 Behemoth e Hive Entrance, Pouca Telha WZ1): na lista, cada hunt com 2+ autores, e sem aviso no nível do print', () => {
    const ctx = (nivel) => Object.assign({}, CTX_POT, { nivel, magias: SPELLS });
    for (const [id, huntId, title, nivel] of [['behemoth-psyger', 188, 'The Behemoth Quest', 93], ['hiveentr-psyger', 123, 'The Hive Entrance', 103], ['warzone1-pouca', 214, 'Warzone I - Fungus', 141]]) {
        const s = M.SETUPS_DISCORD.find(x => x.id === id);
        assert(s && s.huntId === huntId && s.estatisticas && s.estatisticas.nivel === nivel, id);
        assert(new Set(M.dcSetupsDaHunt({ id: huntId, title }).map(x => x.autor)).size >= 2, title);
        for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx(nivel)).avisos, [], id + ' ' + voc);
    }
});
t('2.33.5 varredura de 27/10 (Psyger-0 Hive Tower e Bog, lucasdela Shadow Nexus; os do evento de Halloween saíram na 2.42.0): sem aviso no nível do print; o post real tira o "Northon - Shadow Nexus"', () => {
    const ctx = (nivel) => Object.assign({}, CTX_POT, { nivel, magias: SPELLS });
    for (const [id, huntId, nivel] of [['hivetower-psyger', 198, 123], ['bog-psyger', 151, 112], ['shadownexus-lucasdela', 222, 210]]) {
        const s = M.SETUPS_DISCORD.find(x => x.id === id);
        assert(s && s.huntId === huntId && s.estatisticas && s.estatisticas.nivel === nivel, id);
        for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx(nivel)).avisos, [], id + ' ' + voc);
    }
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 222, title: 'Shadow Nexus' }).filter(x => x.lote !== '2.73.0').map(x => x.id), ['shadownexus-lucasdela', 'shadownexus-amigo-whatsapp', 'shadownexus-amigo-whatsapp-2', 'northon-222', 'shadownexus-specter', 'shadownexus-ayud', 'shadownexus-palawar', 'shadownexus-xxzenos', 'mural-222-padfoot', 'mural-222-gatter']); // 2.69.1: GatteR e Padfoot (mural do jogo) // 2.49.0: Specter (Inquisition); 2.54.0: ayud e Palawar; 2.56.0: xXZeNoS
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 198, title: 'Hive Tower' }).map(x => x.autor), ['Specter', 'Psyger-0', 'Xibara', 'Heron']); // 2.49.0: site do Xibara e limware
});
t('2.35.5 varredura de 29/10: Theus (Throne of Bazir e Verminor) tira os "Northon -" dos dois tronos; lucasdela troca a barra do Shadow Nexus; sem aviso no nível 170', () => {
    const ctx = Object.assign({}, CTX_POT, { nivel: 170, magias: SPELLS });
    for (const [id, huntId] of [['bazir-theus', 206], ['verminor-theus', 200]]) {
        const s = M.SETUPS_DISCORD.find(x => x.id === id);
        assert(s && s.huntId === huntId && s.autor === 'Theus', id);
        for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], id + ' ' + voc);
        assert.deepStrictEqual(M.dcSetupsDaHunt({ id: huntId, title: s.hunt }).filter(x => x.lote !== '2.73.0').map(x => x.id).filter(x => x !== 'bazir-xibara' && x !== 'verminor-biggie'), [id], 'o Northon do trono saiu'); // 2.50.0: o Bazir ganhou o do Xibara; 2.54.0: o Verminor ganhou o do Biggie Smalls
    }
    assert.deepStrictEqual(M.SETUPS_DISCORD.find(x => x.id === 'bazir-theus').chars.KNIGHT.ataque, [], 'Bazir: Cavaleiro não ataca (Phantasm imune a físico)');
    const sn = M.SETUPS_DISCORD.find(x => x.id === 'shadownexus-lucasdela');
    assert.strictEqual(sn.data, '12/11'); // 2.49.0: ele trocou de novo ("tira o anterior dos fixados e bota esse")
    assert.deepStrictEqual(sn.chars.KNIGHT.suporte, ['Train Party']);
    assert.deepStrictEqual(sn.chars.DRUID.defesa.map(d => d[0]), ['Ultimate Healing', 'Mass Healing', 'Heal Friend']);
});
t('2.47.0 varredura de 05/11 a 10/11: 12 do Xibara e 1 do NaneRz (site), Fire Portal do Arquemerz e Draken Walls do Jandrey (Discord) — sem aviso no nível do post; os "Northon -" desses mapas saem', () => {
    const lista = [['vampire-xibara', 50, 85], ['foreign-xibara', 45, 85], ['herofortress-xibara', 106, 105], ['cults-xibara', 43, 85], ['infernatil-nanerz', 201, 150],
        ['fiehonja-xibara', 193, 108], ['banshee-xibara', 187, 88], ['golem-xibara', 161, 88], ['quaraentrance-xibara', 190, 87], ['feyrist-xibara', 163, 88],
        ['dragonlair-xibara', 46, 88], ['hellspawns-xibara', 111, 88], ['hiveentr-xibara', 123, 109], ['fire-arquemerz', 226, 198], ['draken-jandrey', 192, 169]];
    for (const [id, huntId, nivel] of lista) {
        const s = M.SETUPS_DISCORD.find(x => x.id === id);
        assert(s && s.huntId === huntId && M.dcCompleto(s), id);
        const ctx = Object.assign({}, CTX_POT, { nivel, magias: SPELLS });
        for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], id + ' ' + voc);
        assert(!M.dcSetupsDaHunt({ id: huntId, title: s.hunt }).some(x => /^northon-(baixo-)?\d+$/.test(x.id) && !x.comPost), id + ': o "Northon -" do mapa saiu');
    }
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 226, title: 'Fire Portal' }).filter(x => x.lote !== '2.73.0').map(x => x.id), ['fire-lucasdela', 'fire-arquemerz', 'fire-specter']); // 2.51.0: + o do Specter (19/10)
    const fp = M.SETUPS_DISCORD.find(x => x.id === 'fire-arquemerz');
    assert.deepStrictEqual(fp.chars.SORCERER.ataque[0], ['Great Fire Wave', 2], 'Gran Flam Hur em primeiro');
    assert.deepStrictEqual(fp.chars.DRUID.ataque.map(a => a[0]), ['Strong Ice Wave', 'avalanche rune', 'Flame Strike']);
    const nz = M.SETUPS_DISCORD.find(x => x.id === 'infernatil-nanerz');
    assert(!nz.chars.DRUID.suporte, 'o Druida do NaneRz veio sem suporte');
});

t('2.39.0 varredura de 02/11 (tela Histórico): Specter, FelipeS, Theus, EduardoLacerda e Arquemerz — 9 setups, os 5 "Northon -" dos tronos/portais saem; sem aviso no nível do print', () => {
    const lista = [['infernatil-specter', 201, 'Specter', 199], ['infernatil-felipes', 201, 'FelipeS', 190], ['ashfalor-specter', 205, 'Specter', 199], ['tafariel-specter', 202, 'Specter', 199],
        ['pumin-theus', 204, 'Theus', 180], ['death-theus', 223, 'Theus', 180], ['bottom-theus', 197, 'Theus', 180], ['bottom-eduardo', 197, 'EduardoLacerda', 150], ['behemoth-arquemerz', 188, 'Arquemerz', 177]];
    for (const [id, huntId, autor, nivel] of lista) {
        const s = M.SETUPS_DISCORD.find(x => x.id === id);
        assert(s && s.huntId === huntId && s.autor === autor, id);
        const ctx = Object.assign({}, CTX_POT, { nivel, magias: SPELLS });
        for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], id + ' ' + voc);
        assert(!M.dcSetupsDaHunt({ id: huntId, title: s.hunt }).some(x => /^northon-\d+$/.test(x.id)), id + ': o "Northon -" do mapa saiu');
    }
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 197, title: 'Bottom of the Ocean' }).filter(x => x.lote !== '2.73.0').map(x => x.id), ['bottom-specter', 'bottom-psyger', 'bottom-theus', 'bottom-eduardo', 'bottom-xibara']); // 2.49.0: Xibara no site
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 201, title: 'Throne of Infernatil' }).map(x => x.id), ['infernatil-specter', 'infernatil-felipes', 'infernatil-nanerz']); // 2.47.0: NaneRz no site
    const fe = M.SETUPS_DISCORD.find(x => x.id === 'infernatil-felipes');
    assert.deepStrictEqual(fe.chars.SORCERER.ataque[0], ['Rage of the Skies', 6]);
    assert.deepStrictEqual(fe.chars.KNIGHT.suporte, ['Protector', 'Train Party']);
    const ed = M.SETUPS_DISCORD.find(x => x.id === 'bottom-eduardo');
    assert.strictEqual(ed.chars.KNIGHT.mana[1], 0, 'mana do Cavaleiro desligada no print');
    assert.deepStrictEqual(M.SETUPS_DISCORD.find(x => x.id === 'pumin-theus').chars.DRUID.ataque[2], ['Physical Strike', 1]);
});
t('2.33.6 → 2.82.0 "Northon - Shadow Nexus" ao lado do post: barra do simulador (19/12) com poções do mapa e formação; sem aviso no nível 314', () => {
    const s = M.SETUPS_DISCORD.find(x => x.id === 'northon-222');
    assert(s && s.pocaoDoMapa === true && s.comPost === true && s.simulado, 'northon-222');
    assert.deepStrictEqual(s.formacao, { PALADIN: [2, 0], SORCERER: [4, 0], DRUID: [3, 0] });
    const ctx = Object.assign({}, CTX_POT, { nivel: 314, magias: SPELLS, pocoes: NOMES_POCOES });
    for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], voc);
    assert.strictEqual(s.chars.PALADIN.municao, 'diamond arrow');
    assert.strictEqual(M.dcConfigDe(s, 'PALADIN', { heals: [], ammo: 'onyx arrow' }, ctx).cfg.ammo, 'diamond arrow', 'munição do setup');
});
t('2.33.7 "Northon - Shadow Nexus" troca a barra INTEIRA (vida, mana, ataque, defesa e suporte dos 4) mesmo partindo de outra barra', () => {
    const s = M.SETUPS_DISCORD.find(x => x.id === 'northon-222');
    const ctx = Object.assign({}, CTX_POT, { nivel: 314, magias: SPELLS, pocoes: NOMES_POCOES });
    const outra = { heals: [{ name: 'Great Health Potion', percent: 70 }, { name: 'Light Healing', percent: 90 }], manaPotion: { name: 'Strong Mana Potion', percent: 60 },
                    skills: ['Annihilation', null, null, null], minCreatures: { Annihilation: 1 }, supports: ['Blood Rage', 'Magic Shield'], ammo: 'onyx arrow' };
    for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) {
        const ch = s.chars[voc], r = M.dcConfigDe(s, voc, JSON.parse(JSON.stringify(outra)), ctx);
        assert.deepStrictEqual(r.cfg.heals.map(h => h.name + ' ' + h.percent), ch.defesa.map(d => d[0] + ' ' + d[1]), voc + ' curas/vida na ordem do setup');
        assert.strictEqual(r.cfg.manaPotion.name + ' ' + r.cfg.manaPotion.percent, ch.mana[0] + ' ' + ch.mana[1], voc + ' mana');
        assert.deepStrictEqual(r.cfg.skills.filter(Boolean), ch.ataque.map(a => a[0]), voc + ' ataque');
        ch.ataque.forEach(a => assert.strictEqual(r.cfg.minCreatures[a[0]], a[1], voc + ' mínimo de ' + a[0]));
        assert.deepStrictEqual((r.cfg.supports || []).filter(Boolean), ch.suporte, voc + ' suporte');
    }
});
t('2.29.5 Worker Golem do Matheustlm (23/10): 1º post real do mapa substitui o "Northon -"; sem aviso no nível dele, e no 94 só o Annihilation fica de fora', () => {
    const s = M.SETUPS_DISCORD.find(x => x.id === 'golem-matheus');
    assert(s && s.huntId === 161, 'golem-matheus');
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 161, title: 'Yalahar Worker Golem' }).map(x => x.id), ['golem-matheus', 'golem-xibara']); // 2.47.0: Xibara no site
    const ctx = (nivel) => Object.assign({}, CTX_POT, { nivel, magias: SPELLS });
    for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx(117)).avisos, [], voc);
    assert.deepStrictEqual(M.dcConfigDe(s, 'KNIGHT', null, ctx(94)).avisos, ['ataque 4: Annihilation pede nível 110 (você tem 94) — slot pulado']);
    for (const voc of ['PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx(94)).avisos, [], voc + ' 94');
});
t('2.29.7 poção do mapa (Draken Walls, 26/10; barra do simulador desde a 2.82.0): a poção do post substitui a sua e entra na posição da fila; 2.38.3: o Northon seguinte MANTÉM a que está', () => {
    const s = M.SETUPS_DISCORD.find(x => x.id === 'northon-192');
    assert(s && s.pocaoDoMapa === true && s.simulado, 'northon-192 com pocaoDoMapa');
    const ctx = Object.assign({}, CTX_POT, { nivel: 314, magias: SPELLS, pocoes: NOMES_POCOES });
    const suaK = { heals: [{ name: 'Ultimate Health Potion', percent: 36 }, { name: 'Wound Cleansing', percent: 85 }], manaPotion: { name: 'Mana Potion', percent: 20 }, skills: [], minCreatures: {}, supports: [] };
    for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], voc);
    const k = M.dcConfigDe(s, 'KNIGHT', suaK, ctx);
    assert.deepStrictEqual(k.cfg.heals.map(h => h.name + ' ' + h.percent), s.chars.KNIGHT.defesa.map(d => d[0] + ' ' + d[1]));
    assert.deepStrictEqual(k.cfg.manaPotion, { name: s.chars.KNIGHT.mana[0], percent: s.chars.KNIGHT.mana[1] });
    assert.deepStrictEqual(k.suas, []);
    const d = M.dcConfigDe(s, 'DRUID', null, ctx);
    assert.deepStrictEqual(d.cfg.heals.map(h => h.name), s.chars.DRUID.defesa.map(x => x[0]));
    /* 2.38.3 (dono, 31/10): outro mapa "Northon" (feito à mão, sem poção do mapa) fica com as poções que estão, nome e % — nem a guardada a ≤100 % volta */
    const outro = M.SETUPS_DISCORD.find(x => x.id === 'northon-220');
    assert(outro && !outro.pocaoDoMapa && !outro.simulado, 'northon-220 feito à mão');
    const base = { heals: [{ name: 'Intense Wound Cleansing', percent: 30 }, { name: 'Ultimate Health Potion', percent: 45 }], manaPotion: { name: 'Strong Mana Potion', percent: 35 }, skills: [], minCreatures: {}, supports: [] };
    const dono = { KNIGHT: { vida: { name: 'Ultimate Health Potion', percent: 100 }, mana: { name: 'Mana Potion', percent: 100 } } };
    const v = M.dcConfigDe(outro, 'KNIGHT', JSON.parse(JSON.stringify(base)), Object.assign({}, ctx, { pocaoDono: dono }));
    assert.deepStrictEqual(v.cfg.heals.find(h => /Potion/.test(h.name)), { name: 'Ultimate Health Potion', percent: 45 });
    assert.deepStrictEqual(v.cfg.manaPotion, { name: 'Strong Mana Potion', percent: 35 });
    assert.strictEqual(v.cfg.heals.filter(h => /Potion/.test(h.name)).length, 1);
    /* sem nada guardado, a mesma coisa: a poção que está no perfil fica */
    const w = M.dcConfigDe(outro, 'KNIGHT', JSON.parse(JSON.stringify(base)), ctx);
    assert.strictEqual(w.cfg.manaPotion.name, 'Strong Mana Potion');
});
/* 2.82.0 — dono, 19/12: "atualiza os setups do helper e publica". 21 "Northon - <mapa>" (recomendado ≥ 130) viraram a barra que o
 * simulador achou na lure mais forte (ShamanBr, nível 314, 144 h sem morte): poções, formação e munição inclusas */
t('2.82.0 Northon do simulador: barra inteira no catálogo real sem aviso no nível 314, poção da vocação, ≤ 4 ataques / 5 curas / 2 suportes, formação válida', () => {
    const sim = M.SETUPS_DISCORD.filter(s => s.simulado);
    assert(sim.length >= 20, 'simulados: ' + sim.length);
    const ctx = Object.assign({}, CTX_POT, { nivel: 314, magias: SPELLS, pocoes: NOMES_POCOES });
    for (const s of sim) {
        assert(/^northon-\d+$/.test(s.id) && /^Northon - /.test(s.titulo) && s.pocaoDoMapa === true && M.dcCompleto(s), s.id);
        assert(/Simulado em 19\/12/.test(s.obs) && /mais forte/.test(s.lure), s.id + ': obs/lure');
        assert(s.formacao && ['PALADIN', 'SORCERER', 'DRUID'].every(v => Array.isArray(s.formacao[v]) && [-4, -3, -2, 2, 3, 4].includes(s.formacao[v][0]) && [-1, 0, 1].includes(s.formacao[v][1])), s.id + ': formação');
        assert.strictEqual(new Set(['PALADIN', 'SORCERER', 'DRUID'].map(v => s.formacao[v].join(','))).size, 3, s.id + ': duas vocações na mesma casa');
        for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) {
            const ch = s.chars[voc]; assert(ch, s.id + ' sem ' + voc);
            assert(ch.ataque.length >= 1 && ch.ataque.length <= 4 && ch.defesa.length <= 5 && ch.suporte.length <= 2, s.id + ' ' + voc + ': tamanhos');
            assert(ch.defesa.some(d => /Potion/.test(d[0])), s.id + ' ' + voc + ': sem poção de vida');
            const r = M.dcConfigDe(s, voc, null, ctx);
            assert.deepStrictEqual(r.avisos, [], s.id + ' ' + voc);
            assert.strictEqual(r.cfg.heals.length, ch.defesa.length, s.id + ' ' + voc + ': cura perdida');
        }
        assert(!s.chars.KNIGHT.municao && !s.chars.SORCERER.municao && !s.chars.DRUID.municao, s.id + ': munição só no Paladino');
    }
    assert(!M.SETUPS_DISCORD.some(s => s.simulado && /^northon-baixo-/.test(s.id)), 'nível baixo fica o feito à mão');
});
t('2.29.8 a SUA poção também passa pela vocação: Paladino com a Great Health Potion no perfil (bug da 2.29.0) não fica com ela — entra a do post, conferida', () => {
    const fire = Object.assign({}, M.SETUPS_DISCORD.find(s => s.id === 'fire-lucasdela'), { autor: 'Northon (teste)' }); // 2.36.9: num post real a poção do post entra de qualquer jeito
    const atual = { heals: [{ name: 'Great Health Potion', percent: 38 }, { name: 'Divine Healing', percent: 60 }], manaPotion: { name: 'Ultimate Mana Potion', percent: 30 }, skills: [], supports: [], ammo: null };
    const r = M.dcConfigDe(fire, 'PALADIN', atual, CTX_POT);
    assert.strictEqual(r.cfg.heals[0].name, 'Great Spirit Potion', JSON.stringify(r.cfg.heals));
    assert(!r.cfg.heals.some(h => h.name === 'Great Health Potion'));
    assert(r.avisos.some(a => /a sua Great Health Potion/.test(a) && /entra a do post/.test(a)), JSON.stringify(r.avisos));
    assert.strictEqual(r.cfg.manaPotion.name, 'Mana Potion', 'Ultimate Mana (só magos) sai; a do post entra: ' + JSON.stringify(r.cfg.manaPotion));
    assert(r.suas.every(x => !/Great Health|Ultimate Mana/.test(x)), JSON.stringify(r.suas));
    const ok = M.dcConfigDe(fire, 'PALADIN', { heals: [{ name: 'Great Spirit Potion', percent: 50 }], manaPotion: { name: 'Mana Potion', percent: 20 }, skills: [], supports: [], ammo: null }, CTX_POT);
    assert.strictEqual(ok.cfg.heals[0].percent, 50, 'a sua, certa, fica com a sua %'); assert.deepStrictEqual(ok.avisos, []);
    const velho = M.dcConfigDe(fire, 'PALADIN', atual, CTX); // sem o catálogo de poções: não tem como conferir, fica como a 2.29.4
    assert.strictEqual(velho.cfg.heals[0].name, 'Great Health Potion');
});

t("Northon nível baixo (2.33.0): os 37 mapas (38 − Cults Goroma, que ganhou post na 2.47.0) de recomendado ≤ 50 sem post — barra dos 4 sem aviso no nível de projeto, a mesma runa, golpe do elemento da runa, nenhum slot morto", () => {
    const nb = M.SETUPS_DISCORD.filter(s => /^northon-baixo-\d+$/.test(s.id));
    assert.strictEqual(nb.length, 37, "northon-baixo: " + nb.length);
    const daComunidade = new Set(M.SETUPS_DISCORD.filter(s => !/^Northon/.test(s.autor)).map(s => s.huntId));
    const sp = (n) => SPELLS.find(x => x.name === n && x.combatType && (x.vocations || []).length) || SPELLS.find(x => x.name === n);
    const BASICO = /^(Energy|Flame|Ice|Terra) Strike$/;
    for (const s of nb) {
        assert.strictEqual(s.id, "northon-baixo-" + s.huntId); assert.strictEqual(s.titulo, "Northon - " + s.hunt, s.id);
        assert(!daComunidade.has(s.huntId), s.id + ": o mapa já tem post da comunidade");
        const rec = Number((s.nivel.match(/\d+/) || [])[0]); assert(rec > 0 && rec <= 50, s.id + " " + s.nivel);
        const ctx = Object.assign({}, CTX_POT, { nivel: Math.max(10, rec + 5), magias: SPELLS });
        for (const voc of ["KNIGHT", "PALADIN", "SORCERER", "DRUID"]) {
            const ch = s.chars[voc]; assert(ch, s.id + " sem " + voc);
            assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], s.id + " " + voc);
            const at = ch.ataque;
            assert(at.length && at.some(a => a[1] <= 1), s.id + " " + voc + ": nenhuma ≥1");
            assert(new Set(at.map(a => a[0])).size === at.length, s.id + " " + voc + ": repetida");
            for (let j = 1; j < at.length; j++) for (let i = 0; i < j; i++) {
                const a = sp(at[i][0]), b = sp(at[j][0]);
                if ((a.cooldownMs || 2000) > 2000 || at[i][1] > at[j][1]) continue;
                assert(!/ rune$/.test(at[i][0]) && !(!/ rune$/.test(at[j][0]) && (b.mana || 0) >= (a.mana || 0)), s.id + " " + voc + ": " + at[j][0] + " atrás de " + at[i][0] + " nunca dispara");
            }
        }
        const runas = ["PALADIN", "SORCERER", "DRUID"].map(v => (s.chars[v].ataque.find(a => / rune$/.test(a[0])) || [])[0]);
        assert(runas.every(r => r === runas[0]), s.id + ": runas " + runas.join(", "));
        if (runas[0]) for (const voc of ["SORCERER", "DRUID"]) { const b = s.chars[voc].ataque.map(a => a[0]).find(n => BASICO.test(n)); if (b) assert.strictEqual(elemDe(b), elemDe(runas[0]), s.id + " " + voc + ": " + b + " com " + runas[0]); }
    }
    /* XundaBr nível 26 (27/10): os mapas até o recomendado 21 saem sem nenhum aviso; nos de cima o que pede nível maior fica de fora e a barra continua com golpe ≥1 */
    for (const s of nb) for (const voc of ["KNIGHT", "PALADIN", "SORCERER", "DRUID"]) {
        const r = M.dcConfigDe(s, voc, null, Object.assign({}, CTX_POT, { nivel: 26, magias: SPELLS }));
        if (Number((s.nivel.match(/\d+/) || [])[0]) <= 21) assert.deepStrictEqual(r.avisos, [], s.id + " " + voc + " no 26");
        assert(r.cfg.skills.filter(Boolean).length >= 1, s.id + " " + voc + ": barra vazia no 26");
    }
});

t('2.36.7 Amigo do Whatsapp no Shadow Nexus (4 fotos, 30/10): barra completa dos 4, sem aviso no nível 185', () => {
    const s = M.SETUPS_DISCORD.find(x => x.id === 'shadownexus-amigo-whatsapp');
    assert(s && s.huntId === 222 && s.autor === 'Amigo do Whatsapp' && /Amigo do Whatsapp/.test(s.titulo));
    const ctx = Object.assign({}, CTX_POT, { nivel: 185, magias: SPELLS });
    for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) {
        const ch = s.chars[voc];
        assert(ch.vida && ch.mana && ch.ataque.length && ch.defesa.length && ch.suporte.length, voc);
        assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], voc);
    }
    assert.deepStrictEqual(s.chars.KNIGHT.ataque, [['Lesser Front Sweep', 1]]);
    assert.deepStrictEqual(s.chars.PALADIN.ataque[0], ['Divine Caldera', 4]);
});
t('2.36.8 Amigo do Whatsapp também no Hellgorak Seal: mesma barra, sem aviso no nível 185', () => {
    const a = M.SETUPS_DISCORD.find(x => x.id === 'shadownexus-amigo-whatsapp'), s = M.SETUPS_DISCORD.find(x => x.id === 'hellgorak-amigo-whatsapp');
    assert(s && s.huntId === 212 && s.autor === 'Amigo do Whatsapp');
    assert.deepStrictEqual(s.chars, a.chars);
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 212, title: 'Hellgorak Seal' }).map(x => x.id), ['northon-212', 'hellgorak-amigo-whatsapp']);
    const ctx = Object.assign({}, CTX_POT, { nivel: 185, magias: SPELLS });
    for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], voc);
});
t('2.36.8 Amigo do Whatsapp é a barra das fotos inteira: vida, mana, ataque, defesa e suporte (as poções também)', () => {
    const ctx = Object.assign({}, CTX_POT, { nivel: 185, magias: SPELLS });
    const atual = { heals: [{ name: 'Strong Health Potion', percent: 70 }, { name: 'Light Healing', percent: 90 }], manaPotion: { name: 'Strong Mana Potion', percent: 60 }, skills: ['Berserk', null, null, null], minCreatures: { Berserk: 2 }, supports: ['Train Party', null], ammo: 'arrow' };
    for (const id of ['shadownexus-amigo-whatsapp', 'hellgorak-amigo-whatsapp']) {
        const s = M.SETUPS_DISCORD.find(x => x.id === id);
        assert(s.pocaoDoMapa, id);
        const k = M.dcConfigDe(s, 'KNIGHT', atual, ctx).cfg;
        assert.deepStrictEqual(k.heals, [{ name: 'Ultimate Health Potion', percent: 38 }, { name: 'Intense Recovery', percent: 94 }, { name: 'Wound Cleansing', percent: 85 }, { name: 'Intense Wound Cleansing', percent: 30 }]);
        assert.deepStrictEqual(k.manaPotion, { name: 'Mana Potion', percent: 15 });
        assert.deepStrictEqual(k.skills, ['Lesser Front Sweep', null, null, null]);
        assert.deepStrictEqual(k.supports, ['Protector', null]);
        assert.strictEqual(k.ammo, 'arrow'); // munição: fica a sua
    }
});
t('2.47.1 Amigo do Whatsapp 2 no Shadow Nexus (5 fotos, 10/11): barra completa dos 4, sem aviso no nível 200, munição fica a sua', () => {
    const s = M.SETUPS_DISCORD.find(x => x.id === 'shadownexus-amigo-whatsapp-2');
    assert(s && s.huntId === 222 && s.autor === 'Amigo do Whatsapp 2' && /Amigo do Whatsapp 2/.test(s.titulo) && s.pocaoDoMapa);
    const ctx = Object.assign({}, CTX_POT, { nivel: 200, magias: SPELLS });
    for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) {
        const ch = s.chars[voc];
        assert(ch.vida && ch.mana && ch.ataque.length === 4 && ch.defesa.length && ch.suporte.length, voc);
        assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], voc);
    }
    const k = M.dcConfigDe(s, 'KNIGHT', { ammo: 'arrow' }, ctx).cfg;
    assert.deepStrictEqual(k.skills, ['Fierce Berserk', 'Berserk', 'Groundshaker', 'Lesser Front Sweep']);
    assert.deepStrictEqual(k.supports, ['Train Party', null]);
    assert.strictEqual(M.dcConfigDe(s, 'PALADIN', { ammo: 'arrow' }, ctx).cfg.ammo, 'arrow');
    assert.deepStrictEqual(s.chars.DRUID.ataque[3], ['Energy Strike', 1]);
});
t('2.49.0 varredura de 10/11 a 15/11: Specter (Inquisition e Green Belt), lucasdela, Atlas, 10 do site tibidle-community e 6 do limware — sem aviso no nível do post; os "Northon -" desses mapas saem; ilhas novas com Northon', () => {
    const lista = [['latrivan-specter', 210, 250], ['ushuriel-specter', 207, 250], ['shadownexus-specter', 222, 250], ['greenbelt-specter', 248, 250],
        ['shadownexus-lucasdela', 222, 210], ['otherworldzao-atlas', 233, 230], ['beholder-heriko', 182, 76], ['hivetower-xibara', 198, 115],
        ['fungus-rafabanterli', 214, 160], ['bottom-xibara', 197, 125], ['poi-xibara', 49, 120], ['deepling-xibara', 196, 121],
        ['herofortressund-xibara', 60, 124], ['thunderscar-xibara', 183, 106], ['dojo-xibara', 107, 129], ['lizard-xibara', 62, 130],
        ['draken-palawar', 192, 170], ['bog-palawar', 151, 80], ['hivetower-heron', 198, 140], ['greenbelt-taina', 248, 180],
        ['thunderscar-palawar', 183, 110], ['hivequeen-heron', 199, 140]];
    for (const [id, huntId, nivel] of lista) {
        const s = M.SETUPS_DISCORD.find(x => x.id === id);
        assert(s && s.huntId === huntId && M.dcCompleto(s), id);
        const ctx = Object.assign({}, CTX_POT, { nivel, magias: SPELLS });
        for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], id + ' ' + voc);
        assert(!M.dcSetupsDaHunt({ id: huntId, title: s.hunt }).some(x => /^northon-(baixo-)?\d+$/.test(x.id) && !x.comPost), id + ': o "Northon -" do mapa saiu');
    }
    /* o "Mas Res em 85 %" do texto do Specter é a régua dos números lidos no print */
    assert.deepStrictEqual(M.SETUPS_DISCORD.find(x => x.id === 'shadownexus-specter').chars.DRUID.defesa[0], ['Mass Healing', 85]);
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 248, title: 'Green Belt' }).map(x => x.id), ['greenbelt-specter', 'greenbelt-taina']);
    /* mapas novos (1.2.0/1.2.2) sem post: um "Northon -" cada, sem aviso no nível 170 (o teste do padrão de outubro cobre o resto) */
    const novos = [63, 264, 247, 257, 242, 250, 245, 251, 246]; // 2.50.0: Sea Serpent Depths (243) e Kilmaresh Catacombs (249) ganharam post; 2.54.0: Grim Reapers Yalahar (256) e Temple of the Moon Goddess (244) também
    /* 2.82.0 — nomes das poções do catálogo real (/potions), como o helper ao vivo: os Northon do simulador (19/12) usam a Supreme Health Potion */
    const ctx = Object.assign({}, CTX_POT, { nivel: 170, magias: SPELLS, pocoes: NOMES_POCOES });
    for (const h of novos) {
        const ls = M.dcSetupsDaHunt({ id: h, title: '' });
        assert.strictEqual(ls[0].id, 'northon-' + h, 'mapa ' + h);
        assert(ls.slice(1).every(x => /^mural-/.test(x.id)), 'mapa ' + h + ': além do Northon só posts do mural (2.68.1)');
        const cx = ls[0].simulado ? Object.assign({}, ctx, { nivel: 314, pocoes: NOMES_POCOES }) : ctx; // 2.82.0: barra do simulador, feita no nível 314
        for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(ls[0], voc, null, cx).avisos, [], h + ' ' + voc);
    }
    for (const nome of ['issavi fragment', 'issavi token', 'marapur fragment', 'marapur token', 'spectral conch']) assert(src.includes(`'${nome}'`), 'nunca vender: ' + nome);
});
t('2.50.0 varredura de 15/11 a 17/11: NaneRz (Sea Serpent Depths), FelipeS (Kilmaresh Catacombs) e presets 47–50 do Xibara — sem aviso no nível do post; os "Northon -" de 243 e 249 saem', () => {
    const lista = [['seaserpent-nanerz', 243, 200], ['kilmaresh-felipes', 249, 230], ['hivequeen-xibara', 199, 137], ['bazir-xibara', 206, 138],
        ['earth-xibara', 224, 138], ['lower-xibara', 234, 139]];
    for (const [id, huntId, nivel] of lista) {
        const s = M.SETUPS_DISCORD.find(x => x.id === id);
        assert(s && s.huntId === huntId && M.dcCompleto(s), id);
        const ctx = Object.assign({}, CTX_POT, { nivel, magias: SPELLS });
        for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], id + ' ' + voc);
        assert(!M.dcSetupsDaHunt({ id: huntId, title: s.hunt }).some(x => /^northon-(baixo-)?\d+$/.test(x.id) && !x.comPost), id + ': o "Northon -" do mapa saiu');
    }
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 243, title: 'Sea Serpent Depths' }).map(x => x.id), ['seaserpent-nanerz']);
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 249, title: 'Kilmaresh Catacombs' }).map(x => x.id), ['kilmaresh-felipes']);
    /* Throne of Bazir do Xibara: o Cavaleiro NÃO ataca (barra de ataque vazia), só segura */
    const ctx = Object.assign({}, CTX_POT, { nivel: 138, magias: SPELLS });
    assert.deepStrictEqual(M.dcConfigDe(M.SETUPS_DISCORD.find(x => x.id === 'bazir-xibara'), 'KNIGHT', null, ctx).cfg.skills, [null, null, null, null]);
    /* FelipeS: Cavaleiro com o slot de mana vazio no print */
    assert.deepStrictEqual(M.SETUPS_DISCORD.find(x => x.id === 'kilmaresh-felipes').chars.KNIGHT.mana, ['Mana Potion', 0]);
});
t("2.51.0 varredura de 17/11 a 18/11: Quara's Domain do Xibara (preset 64) e os dois do Specter de 19/10 que faltavam (Draken Walls e Fire Portal) — sem aviso no nível do post", () => {
    const lista = [['quaradomain-xibara', 191, 146], ['draken-specter', 192, 161], ['fire-specter', 226, 161]];
    for (const [id, huntId, nivel] of lista) {
        const s = M.SETUPS_DISCORD.find(x => x.id === id);
        assert(s && s.huntId === huntId && M.dcCompleto(s), id);
        const ctx = Object.assign({}, CTX_POT, { nivel, magias: SPELLS });
        for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], id + ' ' + voc);
    }
    /* Specter nos dois mapas: magos sem Magic Shield e avalanche nos três que atacam de longe */
    for (const id of ['draken-specter', 'fire-specter']) {
        const s = M.SETUPS_DISCORD.find(x => x.id === id);
        for (const voc of ['PALADIN', 'SORCERER', 'DRUID']) assert.strictEqual(s.chars[voc].ataque[1][0], 'avalanche rune', id + ' ' + voc);
        for (const voc of ['SORCERER', 'DRUID']) assert(!(s.chars[voc].suporte || []).includes('Magic Shield'), id + ' ' + voc);
    }
});
t('2.54.0 varredura de 18/11 a 22/11 e ilha Dream Courts: ayud e Palawar (Shadow Nexus), Theus (Temple of the Moon Goddess), Biggie Smalls (Verminor), Xibara (Grim Reapers) e HERIKO (Lizard City) — sem aviso no nível do post; saem northon-256/244; 7 mapas novos com Northon', () => {
    const lista = [['grim-xibara', 256, 147], ['lizard-heriko', 62, 120], ['shadownexus-ayud', 222, 180], ['shadownexus-palawar', 222, 207],
        ['moongoddess-theus', 244, 230], ['verminor-biggie', 200, 195]];
    for (const [id, huntId, nivel] of lista) {
        const s = M.SETUPS_DISCORD.find(x => x.id === id);
        assert(s && s.huntId === huntId && M.dcCompleto(s), id);
        const ctx = Object.assign({}, CTX_POT, { nivel, magias: SPELLS });
        for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], id + ' ' + voc);
    }
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 256, title: 'Grim Reapers Yalahar' }).map(x => x.id), ['grim-xibara']);
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 244, title: 'Temple of the Moon Goddess' }).map(x => x.id), ['moongoddess-theus']);
    /* Xibara no Grim Reaper: a onda e a Caldera vêm ANTES da runa, e os magos jogam sem Magic Shield */
    const g = M.SETUPS_DISCORD.find(x => x.id === 'grim-xibara');
    assert.deepStrictEqual(g.chars.SORCERER.ataque.map(a => a[0]), ['Energy Wave', 'thunderstorm rune', 'Ultimate Energy Strike']);
    assert.deepStrictEqual(g.chars.PALADIN.ataque.slice(0, 3).map(a => a[0]), ['Divine Caldera', 'Strong Ethereal Spear', 'thunderstorm rune']);
    for (const id of ['grim-xibara', 'shadownexus-palawar', 'verminor-biggie']) for (const voc of ['SORCERER', 'DRUID'])
        assert(!(M.SETUPS_DISCORD.find(x => x.id === id).chars[voc].suporte || []).includes('Magic Shield'), id + ' ' + voc);
    /* poção no meio das curas (slot de defesa do print) fica na fila de cura */
    assert.deepStrictEqual(M.SETUPS_DISCORD.find(x => x.id === 'moongoddess-theus').chars.KNIGHT.defesa[0], ['Ultimate Health Potion', 35]);
    /* ilha Dream Courts (5) + Haunted Nexus Temple/Cellar: um "Northon -" cada, sem aviso no nível 170 */
    const ctx = Object.assign({}, CTX_POT, { nivel: 170, magias: SPELLS });
    for (const h of [133, 252, 253, 254, 255, 258, 259]) {
        const ls = M.dcSetupsDaHunt({ id: h, title: '' });
        assert.strictEqual(ls[0].id, 'northon-' + h, 'mapa ' + h);
        assert(ls.slice(1).every(x => /^mural-/.test(x.id)), 'mapa ' + h + ': além do Northon só posts do mural (2.68.1)');
        const cx = ls[0].simulado ? Object.assign({}, ctx, { nivel: 314, pocoes: NOMES_POCOES }) : ctx; // 2.82.0: barra do simulador, feita no nível 314
        for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(ls[0], voc, null, cx).avisos, [], h + ' ' + voc);
    }
    for (const nome of ['haunted sigil', 'dream courts fragment', 'dream courts token']) assert(src.includes(`'${nome}'`), 'nunca vender: ' + nome);
});
t('2.56.0 varredura de 22/11 a 24/11: Matheustlm (Throne of Apocalypse e Tafariel) e xXZeNoS (Shadow Nexus) — sem aviso no nível do print; os tronos já tinham post, nenhum "Northon -" sai', () => {
    const lista = [['apocalypse-matheustlm', 203, 200], ['tafariel-matheustlm', 202, 200], ['shadownexus-xxzenos', 222, 206]];
    for (const [id, huntId, nivel] of lista) {
        const s = M.SETUPS_DISCORD.find(x => x.id === id);
        assert(s && s.huntId === huntId && M.dcCompleto(s), id);
        const ctx = Object.assign({}, CTX_POT, { nivel, magias: SPELLS });
        for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert.deepStrictEqual(M.dcConfigDe(s, voc, null, ctx).avisos, [], id + ' ' + voc);
    }
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 203, title: 'Throne of Apocalypse' }).map(x => x.id), ['apocalypse-specter', 'apocalypse-matheustlm']);
    assert.deepStrictEqual(M.dcSetupsDaHunt({ id: 202, title: 'Throne of Tafariel' }).map(x => x.id), ['tafariel-specter', 'tafariel-matheustlm']);
    /* Apocalypse: gran flam hur no lugar do vis hur (o Destroyer é imune a energia) */
    assert.strictEqual(M.SETUPS_DISCORD.find(x => x.id === 'apocalypse-matheustlm').chars.SORCERER.ataque[0][0], 'Great Fire Wave');
    /* xXZeNoS: ultimates de 40 s abrindo a área e só o Druida com Magic Shield */
    const z = M.SETUPS_DISCORD.find(x => x.id === 'shadownexus-xxzenos');
    assert.deepStrictEqual(z.chars.SORCERER.ataque[0], ["Hell's Core", 4]);
    assert.deepStrictEqual(z.chars.DRUID.ataque[0], ['Eternal Winter', 8]);
    assert(z.chars.DRUID.suporte.includes('Magic Shield') && !z.chars.SORCERER.suporte.includes('Magic Shield'));
});
t('2.70.0 mural com sessão real em todo mapa (dono, 30/11: "por que não apresentou os dois presets na nossa automação?"): o Otherworld Zao mostra o Atlas, o ArtoriasRex e o Vokimzinho; o lote só tem post com ≥ 1 h de sessão (ou mapa que só tinha o Northon)', () => {
    assert.deepStrictEqual(DC_COMPLETO({ id: 233, title: 'Otherworld Zao' }).map(x => x.id), ['otherworldzao-atlas', 'mural-233-artoriasrex', 'mural-233-vokimzinhozinho']);
    const lote = M.SETUPS_DISCORD.filter(s => s.lote === '2.70.0');
    assert.strictEqual(lote.length, 65);
    const v = lote.find(s => s.id === 'mural-233-vokimzinhozinho');
    assert.deepStrictEqual(v.estatisticas, { xpH: '389k (355k raw)', lucroH: '+473k', nivel: 257 });
    assert(v.chars.DRUID.suporte.includes('Magic Shield') && v.chars.SORCERER.suporte.includes('Magic Shield'), 'Magic Shield nos magos');
    assert.deepStrictEqual(v.chars.DRUID.ataque.map(a => a[0]), ['Terra Wave', 'stone shower rune']);
    assert(/Druida fica a 4 casas/.test(v.obs), 'aviso do Druida a 4 casas');
    const soNorthon = new Set([208, 229]);
    for (const s of lote) {
        assert(/^mural-\d+-/.test(s.id) && s.fonte === 'mural do jogo' && !/u2tag/i.test(s.autor), s.id);
        const min = Number((s.obs.match(/sessão real de (\d+) min/) || [])[1] || 0);
        assert(min >= 60 || soNorthon.has(s.huntId), s.id + ': sem sessão de 1 h num mapa que já tinha setup');
        assert(M.dcCompleto(s), s.id + ': post de jogador aplica a barra inteira');
        assert(!M.SETUPS_DISCORD.some(x => x !== s && x.huntId === s.huntId && x.lote !== '2.70.0' && x.autor.toLowerCase() === s.autor.toLowerCase()), s.id + ': autor repetido no mapa');
    }
    assert(!lote.some(s => s.id === 'mural-204-kangarkhox'), 'Terra Wave no Throne of Pumin (imune a terra) ficou de fora');
    for (const h of [208, 229]) assert(M.SETUPS_DISCORD.find(x => x.id === 'northon-' + h).comPost, 'northon-' + h + ' fica ao lado do post');
});
console.log(n + ' testes ok' + (process.exitCode ? ' (com falhas)' : ''));
