// Roda: node testes/mural-2-73.test.js
// 2.73.0 — todos os setups do mural "Presets da comunidade" (01/12): 69 caçadas + 5 elites, cada um com a formação do post.
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8');
const trecho = (a, b) => { const i = src.indexOf(a), f = src.indexOf(b); assert(i > 0 && f > i, 'marcador ausente: ' + a); return src.slice(i, f); };
const D = new Function(trecho('/* @@DISCORD-INICIO', '/* @@DISCORD-FIM */') + '\nreturn { dcConfigDe, SETUPS_DISCORD };')();
const B = new Function(trecho('/* @@BOSS-PADRAO-INICIO', '/* @@BOSS-PADRAO-FIM */') + '\nreturn { SETUPS_BOSS, bossSetupsDe, bossSetupEscolhido };')();
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };
const novosH = D.SETUPS_DISCORD.filter(s => s.lote === '2.73.0'), novosB = B.SETUPS_BOSS.filter(s => s.lote === '2.73.0');
const VOCS = ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID'];
const formOk = (f) => !f || Object.entries(f).every(([v, c]) => ['PALADIN', 'SORCERER', 'DRUID'].includes(v) && Array.isArray(c) && c[0] >= -4 && c[0] <= 4 && c[1] >= -1 && c[1] <= 1 && !(c[0] === 0 && c[1] === 0));
t('lote 2.73.0: 69 caçadas e 5 elites, ids únicos em cada lista', () => {
    assert.strictEqual(novosH.length, 69); assert.strictEqual(novosB.length, 5);
    for (const L of [D.SETUPS_DISCORD, B.SETUPS_BOSS]) { const ids = L.map(s => s.id); assert.strictEqual(new Set(ids).size, ids.length, 'id repetido'); }
});
t('cada setup novo: mapa/boss, autor, data, barra de pelo menos 1 vocação com ataque, formação do post na grade 9×3 (nunca na casa do Cavaleiro)', () => {
    for (const s of novosH.concat(novosB)) {
        assert(s.autor && /^\d\d\/\d\d$/.test(s.data), s.id);
        assert(s.huntId > 0 || s.boss, s.id + ': sem mapa/boss');
        const vs = VOCS.filter(v => s.chars[v]); assert(vs.length, s.id + ': sem barra');
        for (const v of vs) { const c = s.chars[v]; assert(Array.isArray(c.ataque) && Array.isArray(c.defesa), s.id + ' ' + v); for (const [nome, m] of c.ataque) assert(nome && m >= 1, s.id + ' ' + v + ' ' + nome); }
        assert(formOk(s.formacao), s.id + ': formação fora da grade ' + JSON.stringify(s.formacao));
    }
});
t('com sessão real = estatisticas (xp/h e lucro) que o Bestiário usa para escolher; sem sessão = sem estatisticas', () => {
    const com = novosH.filter(s => s.estatisticas);
    assert(com.length >= 5, 'poucos com sessão: ' + com.length);
    for (const s of com) assert(/^\d+k \(\d+k raw\)$/.test(s.estatisticas.xpH) && /^[+−]\d+k?$/.test(s.estatisticas.lucroH), s.id + ' ' + JSON.stringify(s.estatisticas));
    for (const s of novosH.filter(x => !x.estatisticas)) assert(/sem sessão/.test(s.obs), s.id);
});
t('os 3 ataques num elemento a que o mapa inteiro é imune saíram (Terra Wave 105/204, Fire Wave 151)', () => {
    const ach = (autor, h) => novosH.find(s => s.huntId === h && s.autor.toLowerCase() === autor);
    for (const [a, h, v, nome] of [['maffia', 105, 'DRUID', 'Terra Wave'], ['kangarkhox', 204, 'DRUID', 'Terra Wave'], ['yooon', 151, 'SORCERER', 'Fire Wave']]) {
        const s = ach(a, h); if (!s) continue; assert(!s.chars[v].ataque.some(([x]) => x === nome), s.id);
    }
});
t('elites novas: o Beelzebub continua com o Guiguinhas automático (padrao), os novos só por escolha', () => {
    assert.strictEqual(B.bossSetupEscolhido('beelzebub', null).id, 'beelzebub-guiguinhas');
    assert(novosB.every(s => !s.padrao));
    assert(B.bossSetupsDe('Viscous').length >= 2);
});
console.log(`${n} testes ok` + (process.exitCode ? ' · FALHARAM' : ''));
