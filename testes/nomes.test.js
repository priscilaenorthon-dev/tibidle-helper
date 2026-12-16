// Roda: node testes/nomes.test.js
// 2.77.0 — o jogo (assets v325, 15/12/2026) manda o CÓDIGO (UUID) no lugar do nome do item: tradução na entrada (socket, /prices,
// /tradeable, fibra, painel de venda) e na saída (equip, sell_loot, depot, mercado). Formas copiadas do tráfego real de 15/12.
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8');
const trecho = (a, b) => { const i = src.indexOf(a), f = src.indexOf(b); assert(i > 0 && f > i, 'marcador ausente: ' + a); return src.slice(i, f); };
const novo = () => new Function(trecho('/* @@NOMES-PURO-INICIO', '/* @@NOMES-PURO-FIM */') + '\nreturn { nomesCriar, ehCodigoItem, temCodigo };')();
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n    ') : e); process.exitCode = 1; } };
const ZH = '14a48de3-62e2-4ce7-b959-b4c65ca742ed', GC = '6d330480-529a-4c52-9dce-7824ee748338', BAG1 = '90d02876-cf24-41cf-9b10-992e1a28ab64', BAG2 = 'f521c1ef-f839-4979-8d87-c53de216d79b';
const ALHEIO = 'a455e266-27ff-405d-9dd0-2a20d76460b4'; // uuid de magia: não é item
const DIC = { porUuid: { [ZH]: 'Zaoan helmet', [GC]: 'gold coin', [BAG1]: 'bag', [BAG2]: 'bag' }, porNome: { 'zaoan helmet': ZH, 'gold coin': GC, bag: BAG1 } };
const { nomesCriar, ehCodigoItem, temCodigo } = novo();

t('roster, mochila, depósito e drops viram nome; o que não é item fica', () => {
    const N = nomesCriar(); N.carregar(DIC);
    const o = N.entrada({ type: 'welcome', data: { roster: [{ name: 'XundaBr', equipment: { head: { id: 10385, name: ZH, iid: 'a.1' } } }], bag: { [GC]: 7 }, meta: { protected: [ZH, 'iid.9'] }, magia: ALHEIO, n: null } });
    assert.strictEqual(o.data.roster[0].equipment.head.name, 'Zaoan helmet');
    assert.strictEqual(o.data.roster[0].name, 'XundaBr');
    assert.deepStrictEqual(o.data.bag, { 'gold coin': 7 });
    assert.deepStrictEqual(o.data.meta.protected, ['Zaoan helmet', 'iid.9']);
    assert.strictEqual(o.data.magia, ALHEIO); assert.strictEqual(o.data.n, null);
});
t('dois códigos com o mesmo nome: a mochila soma, a tabela de preço usa o principal', () => {
    const N = nomesCriar(); N.carregar(DIC);
    assert.deepStrictEqual(N.entrada({ type: 'x', data: { bag: { [BAG1]: 2, [BAG2]: 3 } } }).data.bag, { bag: 5 });
    assert.deepStrictEqual(N.tabela({ [BAG2]: 99, [BAG1]: 4 }), { bag: 4 });
    assert.deepStrictEqual(N.tabela({ [BAG1]: 4, [BAG2]: 99 }), { bag: 4 });
});
t('campos uuid/itemUuid guardam o código (use_item pede ele); sufixo de raridade do peixe é mantido', () => {
    const N = nomesCriar(); N.carregar(DIC);
    assert.deepStrictEqual(N.tabela({ uuid: ZH, itemUuid: ZH, tokenItemUuid: ZH, name: ZH + '@rare' }), { uuid: ZH, itemUuid: ZH, tokenItemUuid: ZH, name: 'Zaoan helmet@rare' });
});
t('saída: nome vira código nas mensagens de item, sem mudar o objeto de quem chamou', () => {
    const N = nomesCriar(); N.carregar(DIC);
    const msg = { type: 'sell_loot', data: { items: [{ name: 'gold coin', count: 2 }, { name: 'ZAOAN helmet', count: 1, iid: 'a.1' }], requestId: 'r' } };
    const s = N.saida(msg);
    assert.deepStrictEqual(s.data.items.map(i => i.name), [GC, ZH]); assert.strictEqual(msg.data.items[0].name, 'gold coin');
    assert.strictEqual(N.saida({ type: 'equip', data: { name: 'Zaoan helmet', slot: 'head' } }).data.name, ZH);
    assert.strictEqual(N.saida({ type: 'market_stats', data: { itemName: 'gold coin' } }).data.itemName, GC);
    assert.strictEqual(N.saida({ type: 'market_stats', data: { itemName: GC } }).data.itemName, GC);
});
t('saída: magia, poção da barra e nome de jogador não são tocados', () => {
    const N = nomesCriar(); N.carregar(DIC);
    for (const m of [{ type: 'update_battle_config', data: { who: 0, config: { heals: [{ name: 'gold coin' }] } } }, { type: 'player_profile', data: { name: 'bag' } }]) assert.strictEqual(N.saida(m), m);
});
t('saída: volta o MESMO código que o servidor mandou (cópia pelo iid, pilha pelo último visto)', () => {
    const N = nomesCriar(); N.carregar(DIC);
    N.entrada({ type: 'depot_state', data: { entries: [{ itemName: BAG2, count: 1, iid: 'z.7' }] } });
    assert.strictEqual(N.saida({ type: 'depot_withdraw', data: { items: [{ name: 'bag', count: 1, iid: 'z.7' }] } }).data.items[0].name, BAG2);
    assert.strictEqual(N.saida({ type: 'market_list', data: { itemName: 'bag' } }).data.itemName, BAG1, 'mercado: o principal');
    N.entrada({ type: 'sell_result', data: { bag: { [BAG2]: 3 } } });
    assert.strictEqual(N.saida({ type: 'sell_loot', data: { items: [{ name: 'bag', count: 3 }] } }).data.items[0].name, BAG2);
});
t('sem o dicionário nada muda e o código é reconhecido (a venda para)', () => {
    const N = nomesCriar(); assert.strictEqual(N.pronto(), false);
    assert.strictEqual(N.entrada({ type: 'a', data: { name: ZH } }).data.name, ZH);
    assert(ehCodigoItem(ZH) && ehCodigoItem(ZH + '@rare') && !ehCodigoItem('gold coin') && !ehCodigoItem('mw2wlgpn.urq.56'));
    assert(temCodigo('{"name":"' + ZH + '"}') && !temCodigo('{"name":"gold coin"}'));
    assert.throws(() => N.carregar({ porUuid: {}, porNome: {} }), /vazio/);
});
console.log(`\n${n} testes ok`);
