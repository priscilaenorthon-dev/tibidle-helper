// Roda: node testes/contas.test.js
// 2.99.17 — blessings na Rotina e resumo das outras contas do aparelho: o miolo puro (@@CONTAS-PURO) e o script inteiro num vm com a tela de celular.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8').replace(/\r\n/g, '\n');
const corta = (a, b) => { const i = src.indexOf('/* @@' + a), f = src.indexOf('/* @@' + b); assert(i > 0 && f > i, a); return src.slice(i, f); };
const M = new Function(corta('CONTAS-PURO-INICIO', 'CONTAS-PURO-FIM') + 'return { contaResumoLer, contasOutras, contaLinhas, contaTempo };')();
let n = 0;
const t = async (nome, fn) => { try { await fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.stack); process.exitCode = 1; } };
const H = 3600000, T = 1800000000000;
const base = (x) => JSON.stringify(Object.assign({ nome: 'ContaB', t: T - 9 * H, bencaos: 7, ouro: 1234567, caca: { id: 105, titulo: 'Giant Spiders POH', paraEm: T + 3 * H, k: 4336, alvo: 12000, fechaEm: null }, fila: { n: 2, total: 5 }, inv: null }, x));
const ver = (x, agora) => { const l = M.contaLinhas(M.contaResumoLer(base(x), agora || T), agora || T); return Object.assign(l, { txt: l.linhas.map(z => (z.ruim ? '!' : '') + z.txt) }); };

/* ---------- o script inteiro, com a tela de celular ---------- */
async function mundo(ls, me) {
    let agora = T; const store = new Map(Object.entries(ls || {})), html = {}, por = {}, relogios = [], fila = [];
    const st = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: k => store.delete(k), key: i => [...store.keys()][i], get length() { return store.size; } };
    const localStorage = new Proxy(st, { ownKeys: () => [...store.keys()], getOwnPropertyDescriptor: (o, k) => (store.has(k) ? { enumerable: true, configurable: true, value: store.get(k) } : undefined) });
    const el = (id) => ({ id, style: {}, dataset: {}, scrollTop: 0, classList: { toggle() { }, add() { }, remove() { }, contains: () => true }, children: [], isConnected: true,
        set innerHTML(v) { html[id] = v; for (const k of Object.keys(por)) if (k.startsWith('#pg-')) delete por[k]; for (const m of String(v).matchAll(/\bid="(pg-[^"]+)"/g)) por['#' + m[1]] = el(m[1]); }, get innerHTML() { return html[id] || ''; },
        textContent: '', append() { }, appendChild() { }, addEventListener() { }, querySelector: () => null, querySelectorAll: () => [], getAttribute: () => null, setAttribute() { }, insertAdjacentElement() { }, closest: () => null, remove() { } });
    const gaveta = el('tb-gaveta'), corpo = el('tb-corpo'), celular = el('mobile-shell');
    const document = { readyState: 'complete', visibilityState: 'visible', head: el('head'), body: el('body'), documentElement: el('html'), createElement: x => el(x + Math.random()), addEventListener() { }, getElementById: () => null, querySelectorAll: () => [],
        querySelector: (s) => (s === '#tb-gaveta' ? gaveta : s === '#tb-corpo' ? corpo : s === '[data-testid="mobile-shell"]' ? celular : por[s] || null) };
    class WS { constructor(u) { this.url = u; this.readyState = 1; this.l = []; this.env = []; } addEventListener(tp, f) { if (tp === 'message') this.l.push(f); } send(d) { this.env.push(JSON.parse(d)); } emit(type, data) { this.l.forEach(f => f({ data: JSON.stringify({ type, data }) })); } }
    class FDate extends Date { constructor(...a) { if (a.length) super(...a); else super(agora); } static now() { return agora; } }
    const HUNTS = [{ id: 105, title: 'Giant Spiders POH', levelMin: 1, island: 'x', lureTiers: [{ min: 1, max: 2 }], monsters: [], bestiary: { bonus: 'attack', stages: [{ kills: 4000, value: 0 }, { kills: 12000, value: 1 }] } }];
    const fx = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8'));
    const rotas = { '/auth/me': me, '/hunts/select': HUNTS, '/spells': fx('spells.json').magias, '/potions': fx('potions.json').pocoes, '/buy-prices': { 'great fireball rune': 32 }, '/bosses/select': [{ name: 'Renegade Orc', health: 3000 }] };
    const ctx = { window: { WebSocket: WS, addEventListener() { }, innerWidth: 390, innerHeight: 800, open() { } }, document, localStorage, WebSocket: WS, console: { log() { }, warn() { }, error() { } },
        fetch: async (u) => { const k = Object.keys(rotas).find(x => String(u).endsWith(x)); return k && rotas[k] ? { ok: true, status: 200, json: async () => rotas[k], text: async () => '' } : { ok: false, status: 599, json: async () => ({}), text: async () => '' }; },
        setTimeout: (f, ms) => { fila.push({ t: agora + (ms || 0), f }); return fila.length; }, setInterval: (f, ms) => { relogios.push([ms, f]); return relogios.length; }, clearTimeout() { }, clearInterval() { }, requestAnimationFrame: (f) => { setImmediate(f); return 0; },
        navigator: {}, location: { href: 'https://play.tibidle.com/', reload() { } }, Date: FDate, Math, JSON, Promise, Object, Array, Set, Map, WeakMap, RegExp, String, Number, Uint8Array, Error, Proxy, Reflect, Symbol, crypto: { randomUUID: () => 'r' + Math.random() } };
    ctx.globalThis = ctx; store.set('tb_helper_era', '"2026-09-wipe"');
    vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'tibidle-helper.user.js' });
    const passar = async (ms) => { const alvo = agora + ms; for (let g = 0; g < 3000; g++) { for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r)); fila.sort((a, b) => a.t - b.t); if (!fila.length || fila[0].t > alvo) break; const x = fila.shift(); agora = Math.max(agora, x.t); x.f(); } agora = alvo; };
    await passar(3000);
    const ws = new ctx.window.WebSocket('wss://teste');
    return { store, ws, passar, html: () => html['tb-corpo'] || '', no: (s) => por[s], resumo: async () => { for (const [ms, f] of relogios) if (ms === 20000) f(); await passar(50); }, frame: () => ws.emit('frame', { state: { balance: 500000, balanceLocked: 0, party: [] }, analyzer: { elapsedMs: H, sessionElapsedMs: 2 * H, killsTotal: 1000, xp: 1 }, bestiaryKills: 5000 }) };
}
const UI = JSON.stringify({ aba: 'progresso', aberta: true, top: 84, right: 8, oculto: false });
const conta = { name: 'ContaC', level: 200, gold: 900000, goldLocked: 0 };

(async () => {
    await t('a frase pedida: aberta há 9 h, faltam ~3 h; bestiário, fila, blessings e ouro', () => {
        const l = ver({});
        assert.strictEqual(l.titulo, 'ContaB: aberta há 9 h, faltam ~3 h para a caçada parar'); assert.strictEqual(l.urgente, false);
        assert.deepStrictEqual(l.txt, ['Giant Spiders POH: bestiário 4.336/12.000', 'fila do bestiário: mapa 2 de 5', '7/7 blessings', '1.234.567 de ouro']);
    });
    await t('caçada que já parou, na cidade, bestiário fechado e blessings faltando ficam em destaque', () => {
        const a = ver({}, T + 5 * H); assert(/já deve ter parado há ~2 h/.test(a.titulo) && a.urgente);
        assert(ver({}, T + 2 * H).urgente, 'menos de 2 h');
        assert(/ficou na cidade, sem caçar/.test(ver({ caca: null }).titulo));
        const c = JSON.parse(base()).caca;
        assert.strictEqual(ver({ caca: Object.assign({}, c, { k: 12000 }) }).txt[0], '!Giant Spiders POH: bestiário completo');
        assert(/já deve ter fechado/.test(ver({ caca: Object.assign({}, c, { fechaEm: T - H }) }).txt[0]));
        assert(!/já deve/.test(ver({ caca: Object.assign({}, c, { fechaEm: T + 4 * H }) }, T + 9 * H).txt[0]), 'a caçada parou antes de fechar');
        assert(ver({ bencaos: 0 }).txt.includes('!0/7 blessings')); assert(!ver({ bencaos: null }).txt.some(x => /blessings/.test(x)), 'não sei = não digo');
    });
    await t('Invasão só enquanto a janela não passou', () => {
        assert(ver({ inv: { inscrito: true, proxima: T + H, buffs: 2 } }).txt.includes('inscrita na próxima Invasão · 2 buff(s)'));
        assert(ver({ inv: { inscrito: false, proxima: T + H, buffs: null } }).txt.includes('!NÃO inscrita na próxima Invasão'));
        assert(!ver({ inv: { inscrito: false, proxima: T - H } }).txt.some(x => /Invasão/.test(x)));
    });
    await t('leitura corrompida nunca derruba nem inventa', () => {
        for (const x of [null, '', '{', '[]', '7', 'null', '"x"', '{"nome":"a"}', '{"nome":5,"t":1}', base({ t: T + H }), base({ t: 'ontem' }), base({ nome: ' ' })]) assert.strictEqual(M.contaResumoLer(x, T), null, String(x));
        const r = M.contaResumoLer(base({ caca: { titulo: 'X', paraEm: 'z', k: {} }, fila: 5, inv: { inscrito: 'sim' }, bencaos: 'x', ouro: null }), T);
        assert.deepStrictEqual([r.caca.paraEm, r.caca.k, r.fila, r.inv, r.bencaos], [null, null, null, null, null]); assert.doesNotThrow(() => M.contaLinhas(r, T));
    });
    await t('sem a conta aberta, sem repetir (vale a mais nova), a mais urgente primeiro', () => {
        const l = M.contasOutras([base({ nome: 'ContaC' }), base({ bencaos: 1, t: T - 10 * H }), base(), '{', base({ nome: 'ContaA', caca: { titulo: 'Y', paraEm: T + H } })], 'contaC', T);
        assert.deepStrictEqual(l.map(r => [r.nome, r.bencaos]), [['ContaA', 7], ['ContaB', 7]]);
    });
    await t('vm (celular): mostra as outras contas, escapa HTML, ignora gaveta estragada, e grava o resumo desta', async () => {
        const W = await mundo({ tb_helper_dono: '"A"', tb_helper_ui: UI, tb_helper_B_conta_resumo: base(), tb_helper_C_conta_resumo: '{estragado', tb_helper_D_conta_resumo: base({ nome: '<img src=x>' }) }, { accountId: 'A', name: 'ContaC', worldId: 'w' });
        W.ws.emit('resume', { huntId: 105, state: { party: [] }, account: conta, meta: { blessings: [2, 3, 4, 5, 6, 7, 8] }, roster: [{ vocation: 'KNIGHT' }] }); W.frame(); await W.passar(100);
        assert(/ContaB: aberta há 9 h, faltam ~3 h/.test(W.html()), W.html().slice(0, 600)); assert(!/<img src=x/.test(W.html()) && !/pg-bless-comprar/.test(W.html()));
        assert(/id="pg-best-bencaos"  style/.test(W.html()), 'a chave aparece e nasce desligada'); assert(/≈ 198\.000 por morte/.test(W.html()));
        await W.resumo();
        const r = JSON.parse(W.store.get('tb_helper_conta_resumo'));
        assert.deepStrictEqual([r.nome, r.caca.id, Math.round((r.caca.paraEm - r.t) / H), r.caca.k, r.caca.alvo, r.bencaos, r.ouro], ['ContaC', 105, 10, 5000, 12000, 7, 500000]);
        assert.strictEqual(Math.round((r.caca.fechaEm - r.t) / H), 7);
        assert(!new RegExp('ContaC: aberta').test(W.html()));
        W.ws.readyState = 3; await W.passar(60000); await W.resumo(); assert.strictEqual(JSON.parse(W.store.get('tb_helper_conta_resumo')).t, r.t, 'sem conexão fica o último bom');
    });
    await t('vm: com a "Sessão 24h" ativa a caçada vale 24 h; vencida, volta a 12 h', async () => {
        for (const [ate, esperado] of [["2099-01-01T00:00:00.000Z", 24], ["2001-01-01T00:00:00.000Z", 12], [null, 12]]) {
            const W = await mundo({ tb_helper_dono: '"A"', tb_helper_ui: UI }, { accountId: 'A', name: 'ContaC', worldId: 'w' });
            W.ws.emit('resume', { huntId: 105, state: { party: [] }, account: Object.assign({}, conta, { longSessionUntil: ate }), meta: { blessings: [2, 3, 4, 5, 6, 7, 8] }, roster: [{ vocation: 'KNIGHT' }] }); W.frame(); await W.passar(100); await W.resumo();
            const r = JSON.parse(W.store.get('tb_helper_conta_resumo'));
            assert.strictEqual(Math.round((r.caca.paraEm - r.t) / H), esperado - 2, String(ate));
        }
    });
    await t('vm (celular): morte zera as blessings, o aviso aparece, Comprar pede 2 toques e manda uma mensagem só', async () => {
        const W = await mundo({ tb_helper_dono: '"A"', tb_helper_ui: UI }, { accountId: 'A', name: 'ContaC', worldId: 'w' }); const compras = () => W.ws.env.filter(m => m.type === 'buy_all_blessings');
        W.ws.emit('resume', { huntId: 105, state: { party: [] }, account: conta, meta: { blessings: [2, 3, 4, 5, 6, 7, 8] }, roster: [{ vocation: 'KNIGHT' }] }); W.frame(); await W.passar(100);
        W.ws.emit('ended', { summary: { huntId: 105, reason: 'death' } }); W.ws.emit('chat', {}); W.ws.emit('welcome', { city: { pos: [0, 0, 7] }, account: conta, roster: [{ vocation: 'KNIGHT' }] }); await W.passar(100);
        assert(/<b>0\/7 blessings<\/b>/.test(W.html()) && /≈ 198\.000 de ouro/.test(W.html()), W.html().slice(0, 700));
        W.no('#pg-bless-comprar').onclick(); await W.passar(200); assert.strictEqual(compras().length, 0, '1º toque só pergunta');
        W.no('#pg-bless-comprar').onclick(); await W.passar(300); assert.strictEqual(compras().length, 1);
        W.ws.emit('meta_result', { action: 'buy_all_blessings', applied: true, requestId: compras()[0].data.requestId, gold: 702000, goldLocked: 0, meta: { blessings: [2, 3, 4, 5, 6, 7, 8] } }); await W.passar(1000);
        assert(!/pg-bless-comprar/.test(W.html())); assert(/comprei as 7/.test(W.store.get('tb_helper_log')));
    });
    await t('vm (celular): sem ouro não manda nada; Elite/Boss não zera a conta', async () => {
        const W = await mundo({ tb_helper_dono: '"A"', tb_helper_ui: UI }, { accountId: 'A', name: 'ContaC', worldId: 'w' });
        W.ws.emit('welcome', { city: { pos: [0, 0, 7] }, account: Object.assign({}, conta, { gold: 1000 }), meta: { blessings: [2, 3] }, roster: [{ vocation: 'KNIGHT' }] }); await W.passar(100);
        assert(/<b>2\/7 blessings<\/b>/.test(W.html()));
        W.no('#pg-bless-comprar').onclick(); W.no('#pg-bless-comprar').onclick(); await W.passar(500);
        assert(!W.ws.env.some(m => m.type === 'buy_all_blessings')); assert(/falta ouro/.test(W.store.get('tb_helper_log')));
        W.ws.emit('ended', { summary: { huntId: 800, reason: 'death' } }); W.ws.emit('welcome', { city: {}, account: conta, roster: [{ vocation: 'KNIGHT' }] }); await W.passar(100); assert(/2\/7/.test(W.html()));
    });
    await t('vm (celular): morreu com o jogo fechado → o resumo de antes (7) contra o de agora (0) marca a morte; sem queda, não marca', async () => {
        for (const [agora, marca] of [[[], true], [[2, 3, 4, 5, 6, 7, 8], false]]) {
            const W = await mundo({ tb_helper_dono: '"A"', tb_helper_ui: UI, tb_helper_conta_resumo: base({ nome: 'ContaC' }), tb_helper_best_estado: JSON.stringify({ ativo: true, fila: [{ id: 105, kills: 12000 }], idx: 0, foto: {} }) }, { accountId: 'A', name: 'ContaC', worldId: 'w' });
            W.ws.emit('welcome', { city: { pos: [0, 0, 7] }, account: conta, meta: { blessings: agora }, roster: [{ vocation: 'KNIGHT' }] }); await W.passar(100); await W.resumo();
            const m = JSON.parse(W.store.get('tb_helper_morte_fora') || 'null'); assert.strictEqual(m ? m.huntId : null, marca ? 105 : null);
            assert.strictEqual(JSON.parse(W.store.get('tb_helper_conta_resumo')).caca, null);
        }
    });
    console.log(n + ' testes ok');
})();
