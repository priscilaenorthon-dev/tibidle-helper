// Roda: node testes/mural-2-74.test.js
// 2.74.0 — mural de 08/12: o primeiro post de jogador em 12 mapas que só tinham o "Northon -", 5 destaques com sessão real e o Beelzebub 10K.
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8');
const trecho = (a, b) => { const i = src.indexOf(a), f = src.indexOf(b); assert(i > 0 && f > i, 'marcador ausente: ' + a); return src.slice(i, f); };
const D = new Function(trecho('/* @@DISCORD-INICIO', '/* @@DISCORD-FIM */') + '\nreturn { SETUPS_DISCORD };')();
const B = new Function(trecho('/* @@BOSS-PADRAO-INICIO', '/* @@BOSS-PADRAO-FIM */') + '\nreturn { SETUPS_BOSS, bossSetupEscolhido };')();
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };
const LOTE = '2.74.0', novosH = D.SETUPS_DISCORD.filter(s => s.lote === LOTE), novosB = B.SETUPS_BOSS.filter(s => s.lote === LOTE);
const VOCS = ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID'];
t('lote 2.74.0: 19 caçadas e 1 elite, ids únicos nas listas inteiras', () => {
    assert.strictEqual(novosH.length, 19); assert.strictEqual(novosB.length, 1);
    for (const L of [D.SETUPS_DISCORD, B.SETUPS_BOSS]) assert.strictEqual(new Set(L.map(s => s.id)).size, L.length, 'id repetido');
});
t('os 12 mapas que só tinham o Northon ganharam post de jogador, com as 4 vocações', () => {
    for (const h of [195, 143, 144, 155, 157, 264, 165, 232, 133, 231, 252, 65]) assert(novosH.some(s => s.huntId === h), 'mapa ' + h);
    for (const s of novosH.concat(novosB)) for (const v of VOCS) assert(s.chars[v] && s.chars[v].ataque.length, s.id + ' sem ' + v);
});
t('formação do post em todos: 3 casas diferentes na grade 9×3, nunca na do Cavaleiro', () => {
    for (const s of novosH.concat(novosB)) {
        const c = ['PALADIN', 'SORCERER', 'DRUID'].map(v => s.formacao[v]);
        assert(c.every(p => Array.isArray(p) && Math.abs(p[0]) <= 4 && Math.abs(p[1]) <= 1 && (p[0] || p[1])), s.id + ' ' + JSON.stringify(s.formacao));
        assert.strictEqual(new Set(c.map(String)).size, 3, s.id + ': duas na mesma casa');
    }
});
t('os 5 destaques trazem a sessão real; sem sessão = sem estatisticas', () => {
    for (const id of ['mural-222-pepsi-twist-2', 'mural-222-sisifeliz-2', 'mural-222-cesanasz', 'mural-192-satsuyuki-2', 'mural-244-igorgv']) {
        const s = novosH.find(x => x.id === id); assert(s && s.estatisticas, id);
    }
    for (const s of novosH) {
        if (s.estatisticas) assert(/^\d+k \(\d+k raw\)$/.test(s.estatisticas.xpH) && /^[+−]\d+k?$/.test(s.estatisticas.lucroH), s.id);
        else assert(/sem sessão/.test(s.obs), s.id);
    }
});
t('o Beelzebub 10K só entra por escolha: o automático continua o Guiguinhas', () => {
    assert(!novosB[0].padrao);
    assert.strictEqual(B.bossSetupEscolhido('beelzebub', null).id, 'beelzebub-guiguinhas');
    assert.strictEqual(B.bossSetupEscolhido('beelzebub', novosB[0].id).autor, 'Pepsi Twist');
});
console.log(`${n} testes ok` + (process.exitCode ? ' · FALHARAM' : ''));
