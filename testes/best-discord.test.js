// Roda: node testes/best-discord.test.js
// Bestiário com o kit Discord (30/11): extrai o trecho @@BEST-DISCORD-PURO e confere a escolha do setup de cada mapa
// (escolha do dono > maior xp/h > mais recente; filtro de nível da conta + 15; mapa sem setup = null).
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8');
const trecho = (a, b) => { const i = src.indexOf(a), f = src.indexOf(b); assert(i > 0 && f > i, 'marcador ausente: ' + a); return src.slice(i, f); };
const M = new Function(trecho('/* @@BEST-DISCORD-PURO-INICIO', '/* @@BEST-DISCORD-PURO-FIM */') + '\nreturn { BD_FOLGA_NIVEL, bdXpH, bdNivel, bdMelhorSetup, bdResumo };')();
const D = new Function(trecho('/* @@DISCORD-INICIO', '/* @@DISCORD-FIM */') + '\nreturn { SETUPS_DISCORD };')();
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };

const S = (id, extra) => Object.assign({ id, hunt: 'Mapa X', huntId: 62, autor: id, chars: {} }, extra);
const LISTA = [
    S('velho-sem-xp', { data: '01/10' }),
    S('novo-sem-xp', { data: '28/11', lote: '2.70.0' }),
    S('medio-xp', { data: '20/11', nivel: '140', estatisticas: { xpH: '180k', nivel: 140 } }),
    S('alto-xp', { data: '15/11', nivel: '178', estatisticas: { xpH: '253k (253k raw)', nivel: 177 } }),
    S('outro-mapa', { huntId: 99, data: '29/11', estatisticas: { xpH: '900k raw' } })
];

t('bdXpH: raw vence o total; vírgula, ponto, M e faixa', () => {
    assert.strictEqual(M.bdXpH('253k (253k raw)'), 253000);
    assert.strictEqual(M.bdXpH('107k (97k raw)'), 97000);
    assert.strictEqual(M.bdXpH('142.8k'), 142800);
    assert.strictEqual(M.bdXpH('154,3k'), 154300);
    assert.strictEqual(M.bdXpH('1,1M'), 1100000);
    assert.strictEqual(M.bdXpH('140–170k'), 155000);
    assert.strictEqual(M.bdXpH('140–150k raw'), 145000);
    assert.strictEqual(M.bdXpH(''), null);
    assert.strictEqual(M.bdXpH(undefined), null);
});
t('bdNivel: campo nivel ("130+") e, sem ele, o da sessão', () => {
    assert.strictEqual(M.bdNivel({ nivel: '130+' }), 130);
    assert.strictEqual(M.bdNivel({ nivel: '', estatisticas: { nivel: 146 } }), 146);
    assert.strictEqual(M.bdNivel({}), null);
});
t('escolha do dono vence o xp/h (mesmo acima do nível)', () => {
    const r = M.bdMelhorSetup(62, 100, LISTA, 'velho-sem-xp');
    assert.strictEqual(r.setup.id, 'velho-sem-xp'); assert.strictEqual(r.motivo, 'dono');
    assert.strictEqual(M.bdMelhorSetup(62, 100, LISTA, 'alto-xp').setup.id, 'alto-xp');
});
t('escolha do dono que não existe mais (ou é de outro mapa) é ignorada', () => {
    assert.strictEqual(M.bdMelhorSetup(62, 200, LISTA, 'sumiu').setup.id, 'alto-xp');
    assert.strictEqual(M.bdMelhorSetup(62, 200, LISTA, 'outro-mapa').setup.id, 'alto-xp');
});
t('sem escolha: maior xp/h real', () => {
    const r = M.bdMelhorSetup(62, 200, LISTA, null);
    assert.strictEqual(r.setup.id, 'alto-xp'); assert.strictEqual(r.motivo, 'xph'); assert.strictEqual(r.xpH, 253000);
});
t('filtro de nível: só até o nível da conta + 15', () => {
    assert.strictEqual(M.BD_FOLGA_NIVEL, 15);
    assert.strictEqual(M.bdMelhorSetup(62, 163, LISTA, null).setup.id, 'alto-xp'); // 178 ≤ 163 + 15
    assert.strictEqual(M.bdMelhorSetup(62, 162, LISTA, null).setup.id, 'medio-xp'); // 178 > 177
    const r = M.bdMelhorSetup(62, 100, LISTA, null); // 140 e 178 fora: sobram os sem nível e sem xp → o mais recente
    assert.strictEqual(r.setup.id, 'novo-sem-xp'); assert.strictEqual(r.motivo, 'data');
});
t('sem estatística: o mais recente; a data igual desempata pelo lote maior', () => {
    const l = [S('a', { data: '10/11' }), S('b', { data: '28/11', lote: '2.49.0' }), S('c', { data: '28/11', lote: '2.70.0' }), S('d', { data: '05/11', lote: '2.99.0' })];
    assert.strictEqual(M.bdMelhorSetup(62, 200, l, null).setup.id, 'c');
    assert.strictEqual(M.bdMelhorSetup(62, 200, l.slice(0, 2), null).setup.id, 'b');
    assert.strictEqual(M.bdMelhorSetup(62, 200, [S('x', { data: '09/10' }), S('y', { data: '30/09' })], null).setup.id, 'x'); // o mês pesa mais que o dia
});
t('xp/h empatado: o mais recente', () => {
    const l = [S('a', { data: '10/11', estatisticas: { xpH: '200k' } }), S('b', { data: '20/11', estatisticas: { xpH: '200k' } })];
    assert.strictEqual(M.bdMelhorSetup(62, 200, l, null).setup.id, 'b');
});
t('mapa sem setup = null; todos acima do nível = null', () => {
    assert.strictEqual(M.bdMelhorSetup(777, 200, LISTA, null), null);
    assert.strictEqual(M.bdMelhorSetup(62, 200, [], null), null);
    assert.strictEqual(M.bdMelhorSetup(62, 50, [S('alto', { nivel: '178' })], null), null);
});
t('huntId em texto casa com o número', () => {
    assert.strictEqual(M.bdMelhorSetup('62', 200, LISTA, null).setup.id, 'alto-xp');
});
t('bdResumo: autor · data · xp/h (e "sua escolha")', () => {
    assert.strictEqual(M.bdResumo(M.bdMelhorSetup(62, 200, LISTA, null)), 'alto-xp · 15/11 · 253k xp/h');
    assert.strictEqual(M.bdResumo(M.bdMelhorSetup(62, 200, LISTA, 'velho-sem-xp')), 'velho-sem-xp · 01/10 · sem xp/h (sua escolha)');
    assert.strictEqual(M.bdResumo({ setup: S('m', { data: '01/11' }), motivo: 'xph', xpH: 1100000 }), 'm · 01/11 · 1,1M xp/h');
    assert.strictEqual(M.bdResumo(null), null);
});
t('dados reais: todo mapa com setup devolve um setup do próprio mapa', () => {
    const ids = [...new Set(D.SETUPS_DISCORD.filter(s => s.huntId != null).map(s => Number(s.huntId)))];
    assert(ids.length > 10);
    for (const id of ids) {
        const r = M.bdMelhorSetup(id, 1000, D.SETUPS_DISCORD, null);
        assert(r && Number(r.setup.huntId) === id, 'mapa ' + id);
        assert(typeof M.bdResumo(r) === 'string');
    }
});
t('dados reais: Lizard City (62) no nível 200 fica com o maior xp/h do mapa', () => {
    const r = M.bdMelhorSetup(62, 200, D.SETUPS_DISCORD, null);
    const xs = D.SETUPS_DISCORD.filter(s => Number(s.huntId) === 62 && !((Number(s.nivel) || 0) > 215)).map(s => M.bdXpH(s.estatisticas && s.estatisticas.xpH)).filter(Boolean);
    assert(r);
    if (xs.length) assert.strictEqual(r.xpH, Math.max(...xs));
});
console.log(`\n${n} testes ok`);
