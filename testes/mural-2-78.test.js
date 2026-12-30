// Roda: node testes/mural-2-78.test.js
// 2.78.0 — mural de 15/12: os 6 posts com melhor sessão real perto do nível do dono, escolhidos por ele.
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8');
const trecho = (a, b) => { const i = src.indexOf(a), f = src.indexOf(b); assert(i > 0 && f > i, 'marcador ausente: ' + a); return src.slice(i, f); };
const D = new Function(trecho('/* @@DISCORD-INICIO', '/* @@DISCORD-FIM */') + '\nreturn { SETUPS_DISCORD, dcSetupsDaHunt };')();
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };
const L = D.SETUPS_DISCORD.filter(s => s.lote === '2.78.0');
t('os 6 setups, no mapa certo, com id único na lista inteira', () => {
    assert.deepStrictEqual(L.map(s => [s.id, s.huntId]), [['mural-212-xibara', 212], ['mural-248-fss', 248], ['mural-248-tassoex', 248], ['mural-210-trytura', 210], ['mural-133-yaaaa', 133], ['mural-230-max-doido', 230]]);
    assert.strictEqual(new Set(D.SETUPS_DISCORD.map(s => s.id)).size, D.SETUPS_DISCORD.length);
    for (const s of L) assert(D.dcSetupsDaHunt({ id: s.huntId, title: s.hunt }).some(x => x.id === s.id), s.id + ' não aparece no mapa');
});
t('4 vocações com ataque, sessão real ≥ 1 h e formação em 3 casas diferentes', () => {
    for (const s of L) {
        for (const v of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) assert(s.chars[v].ataque.length >= 2 && s.chars[v].ataque.every(a => a[0] && a[1] >= 1 && a[1] <= 8), s.id + ' ' + v);
        assert(/^\d+k \(\d+k raw\)$/.test(s.estatisticas.xpH) && /^\+\d+k$/.test(s.estatisticas.lucroH), s.id);
        assert(Number(/sessão real de (\d+) min/.exec(s.obs)[1]) >= 60, s.id);
        const c = ['PALADIN', 'SORCERER', 'DRUID'].map(v => s.formacao[v]);
        assert(c.every(p => Math.abs(p[0]) >= 2 && Math.abs(p[0]) <= 4 && Math.abs(p[1]) <= 1) && new Set(c.map(String)).size === 3, s.id);
    }
});
console.log(`${n} testes ok` + (process.exitCode ? ' · FALHARAM' : ''));
