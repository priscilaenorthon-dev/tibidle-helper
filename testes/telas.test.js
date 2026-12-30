// Roda: node testes/telas.test.js
// Onda 2 (D2) da 2.11 — CONTEÚDO DAS TELAS Status, Magia, Equip, Progresso (era o Analisador) e Log.
// Carrega o userscript INTEIRO num vm (mesmo padrão de testes/fumaca.test.js) com um
// DOM falso um pouco mais rico: o innerHTML cria um elemento por id="…" com a tag, o
// `disabled` e o pai (contains), há document.activeElement, focus/blur e ouvintes.
// Confere: escHtml em cada tela com nomes maliciosos (<img src=x onerror=…>), o
// repinte não reabilita botão ocupado, o select mantém o foco, "mana Mana" sumiu,
// "OURO —" sem saldo, a caixa do "copiar JSON" sobrevive ao repinte, Equip em
// português, Magia com controle segmentado e perfisDoServidor.
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const raiz = path.join(__dirname, '..');
const SRC = fs.readFileSync(process.argv[2] || path.join(raiz, 'tibidle-helper.user.js'), 'utf8');
const le = (p) => JSON.parse(fs.readFileSync(path.join(raiz, p), 'utf8'));
const ITENS = le('testes/fixtures/itens.json').itens;

const XSS = (n) => `<img src=x onerror="window.__xss=${n}">`;
const HUNT_MAL = 'Orc ' + XSS(1) + ' Fortress';
const BOSS_MAL = 'Pesso&Vesso"><img src=x onerror=alert(2)>';
const MAGIA_MAL = 'Berserk' + XSS(3);
const SPELLS = le('testes/fixtures/spells.json').magias.map(m => m.name === 'Berserk' ? Object.assign({}, m, { name: MAGIA_MAL }) : m);
const HUNTS = [
    { id: 34, title: HUNT_MAL, levelMin: 40, island: 'tibidle_island', lureTiers: [{ min: 1, max: 5 }, { min: 6, max: 7 }],
      bestiary: { bonus: 'dano ' + XSS(4), stages: [{ kills: 1500, value: 1 }] },
      monsters: [{ name: 'Orc Berserker', health: 210, experience: 195, weight: 1, elements: [] }, { name: 'Orc Leader', health: 450, experience: 240, weight: 1, elements: [] }] },
    { id: 32, title: 'Elfs Shadowthorn', levelMin: 30, island: 'tibidle_island', lureTiers: [{ min: 1, max: 3 }, { min: 4, max: 4 }, { min: 5, max: 5 }],
      monsters: [{ name: 'Elf Arcanist', health: 220, experience: 175, weight: 1, elements: [] }] }
];
const ROTAS = { '/hunts/select': HUNTS, '/spells': SPELLS, '/potions': le('testes/fixtures/potions.json').pocoes, '/buy-prices': { 'great fireball rune': 32 },
    '/bosses/select': [{ name: 'Renegade Orc', health: 3000, elements: [] }, { name: BOSS_MAL, health: 5000, elements: [{ type: 'COMBAT_FIREDAMAGE', percent: 20 }] }],
    '/hunt/lootTable': [{ chance: 50000, value: 40, maxCount: 1 }], '/bestiary/creature': { armor: 10, defense: 10 } };
const d62 = (min, max) => ({ min, max, nivel: 62 });
const DANOS = {
    KNIGHT: { 'Lesser Front Sweep': d62(40, 70), 'Brutal Strike': d62(60, 110), [MAGIA_MAL]: d62(60, 110) },
    PALADIN: { 'Ethereal Spear': d62(40, 70), 'Divine Missile': d62(50, 80), 'Divine Caldera': d62(45, 75), 'great fireball rune': d62(27, 49) },
    SORCERER: { 'Energy Wave': d62(70, 110), 'Great Fire Wave': d62(55, 85), 'Energy Strike': d62(50, 70), 'Flame Strike': d62(50, 70) },
    DRUID: { 'Ice Wave': d62(28, 42), 'Strong Ice Wave': d62(70, 110), 'Terra Wave': d62(60, 90), 'Ice Strike': d62(50, 70) }
};

/* ------------------------------------------------------------------ mundo */
function criarMundo(opts) {
    opts = opts || {};
    let AGORA = 1759150000000;
    const porId = new Map(), porTestid = new Map(), fila = [], errosTimer = [], avisos = [];
    let seq = 0;
    const doc = {};
    class El {
        constructor(tag) {
            this.tagName = String(tag || 'div').toUpperCase(); this._id = ''; this.style = {}; this.dataset = {}; this.attrs = {};
            this._filhos = []; this.pai = null; this._html = ''; this.sets = 0; this.textContent = ''; this.isConnected = true;
            this.disabled = false; this.value = ''; this.className = ''; this.scrollTop = 0; this.open = false; this.hidden = false; this.title = '';
            this.ouvintes = {}; this.cliques = 0; this.selecionou = 0;
            const cls = new Set();
            this.classList = { add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)),
                toggle: (c, f) => { const on = f === undefined ? !cls.has(c) : !!f; if (on) cls.add(c); else cls.delete(c); return on; }, contains: (c) => cls.has(c) };
        }
        get id() { return this._id; }
        set id(v) { this._id = v; porId.set(v, this); }
        get innerHTML() { return this._html; }
        set innerHTML(v) {
            this._html = String(v); this.sets++;
            const tirar = (e) => { e.isConnected = false; if (doc.activeElement === e) doc.activeElement = doc.body; e._filhos.forEach(tirar); };
            this._filhos.forEach(tirar); this._filhos = [];
            for (const m of this._html.matchAll(/<([a-zA-Z][\w-]*)\b([^>]*?)\bid="([^"]+)"([^>]*)>/g)) {
                const e = new El(m[1]); e._id = m[3]; porId.set(m[3], e); e.pai = this; this._filhos.push(e);
                const at = (m[2] + ' ' + m[4]).replace(/"[^"]*"/g, '""');
                e.disabled = /(^|\s)disabled(\s|=|$)/.test(at);
                const val = /\bvalue="([^"]*)"/.exec(m[2] + ' ' + m[4]); if (val) e.value = val[1];
            }
        }
        get offsetWidth() { return 44; } get offsetHeight() { return 60; } get innerText() { return this.textContent; }
        getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; } setAttribute(k, v) { this.attrs[k] = String(v); } hasAttribute(k) { return k in this.attrs; }
        append(...k) { k.forEach(x => { if (x && typeof x === 'object') x.pai = this; }); } appendChild(c) { if (c && typeof c === 'object') c.pai = this; return c; }
        replaceChildren(...k) { this._filhos = k; this.textContent = k.map(x => x.textContent || '').join(''); }
        insertAdjacentElement() { } remove() { this.isConnected = false; }
        focus() { doc.activeElement = this; for (let e = this; e; e = e.pai) e.disparar('focusin', { target: this }); } // focusin sobe, como no navegador
        blur() { if (doc.activeElement === this) doc.activeElement = doc.body; this.disparar('blur', {}); }
        select() { this.selecionou++; }
        contains(x) { for (let e = x; e; e = e.pai) if (e === this) return true; return false; }
        addEventListener(t, f, o) { (this.ouvintes[t] = this.ouvintes[t] || []).push({ f, once: !!(o && o.once) }); }
        removeEventListener() { } dispatchEvent() { return true; }
        disparar(t, ev) { const l = this.ouvintes[t] || []; this.ouvintes[t] = l.filter(x => !x.once); for (const x of l) x.f(Object.assign({ target: this, preventDefault() { }, stopPropagation() { } }, ev)); }
        click() { this.cliques++; if (typeof this.onclick === 'function') return this.onclick({ target: this }); }
        closest() { return null; } matches() { return false; } querySelector(s) { return consulta(s); } querySelectorAll() { return []; }
        getBoundingClientRect() { return { left: 0, top: 0, width: 10, height: 10, right: 10, bottom: 10 }; }
    }
    const consulta = (sel) => {
        let m = /^#([\w-]+)$/.exec(sel); if (m) { const e = porId.get(m[1]); return e && e.isConnected ? e : null; }
        m = /^\[data-testid="([^"]+)"\]$/.exec(sel); if (m) return porTestid.get(m[1]) || null;
        return null;
    };
    const extrasQSA = { button: [] };
    const plantar = (testid, texto) => { const e = new El('div'); e.attrs['data-testid'] = testid; e.textContent = texto || ''; porTestid.set(testid, e); return e; };
    Object.assign(doc, { readyState: 'complete', head: new El('head'), body: new El('body'), documentElement: new El('html'),
        createElement: (t) => new El(t), querySelector: consulta, querySelectorAll: (s) => extrasQSA[s] || [], addEventListener() { },
        getElementById: (id) => porId.get(id) || null });
    doc.activeElement = doc.body;

    const store = new Map(Object.entries(opts.ls || {}));
    const ls = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); },
        key: (i) => [...store.keys()][i] || null, clear: () => store.clear(), get length() { return store.size; } };
    const localStorage = new Proxy(ls, { ownKeys: () => [...store.keys()],
        getOwnPropertyDescriptor: (t, k) => (store.has(k) ? { enumerable: true, configurable: true, value: store.get(k) } : undefined) });

    class FakeWS {
        constructor(url) { this.url = url; this.readyState = 1; this.ouvintes = {}; this.saida = []; }
        addEventListener(t, f) { (this.ouvintes[t] = this.ouvintes[t] || []).push(f); }
        send(d) { this.saida.push(d); }
        emitir(o) { const data = JSON.stringify(o); for (const f of (this.ouvintes.message || [])) f({ data }); }
    }
    FakeWS.CONNECTING = 0; FakeWS.OPEN = 1; FakeWS.CLOSING = 2; FakeWS.CLOSED = 3;

    class FDate extends Date { constructor(...a) { if (a.length) super(...a); else super(AGORA); } static now() { return AGORA; } }
    const setTimeout_ = (f, ms) => { const id = ++seq; fila.push({ id, t: AGORA + Math.max(0, Number(ms) || 0), f }); return id; };
    const setInterval_ = (f, ms) => { const id = ++seq; fila.push({ id, t: AGORA + Math.max(1, Number(ms) || 0), f, rep: true, ms: Math.max(1, Number(ms) || 0) }); return id; };
    const limpar = (id) => { const i = fila.findIndex(x => x.id === id); if (i >= 0) fila.splice(i, 1); };
    const drenar = async (n) => { for (let i = 0; i < (n || 4); i++) await new Promise(r => setImmediate(r)); };
    async function avancar(ms) {
        const alvo = AGORA + (ms || 0);
        await drenar();
        for (let guarda = 0; guarda < 200000; guarda++) {
            fila.sort((a, b) => a.t - b.t || a.id - b.id);
            const x = fila[0];
            if (!x || x.t > alvo) break;
            fila.shift();
            if (x.t > AGORA) AGORA = x.t;
            if (x.rep) { x.t = AGORA + x.ms; fila.push(x); }
            try { x.f(); } catch (e) { errosTimer.push(e); }
            await drenar(2);
        }
        AGORA = alvo;
        await drenar();
    }
    const rotas = Object.assign({}, ROTAS, opts.rotas || {});
    const fetch = async (url) => {
        if (opts.atrasoFetch) await new Promise(r => setTimeout_(r, opts.atrasoFetch)); // 2.71.1: aplicação que demora
        const caminho = String(url).includes('raw.githubusercontent') ? 'raw' : String(url).replace('https://play.tibidle.com', '').split('?')[0];
        const r = rotas[caminho];
        if (r === undefined) return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
        return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(r)), text: async () => JSON.stringify(r) };
    };
    const clip = { escritos: [], bloqueado: opts.clipboardBloqueado !== false };
    const navigator = { clipboard: { writeText: (t) => { clip.escritos.push(t); return clip.bloqueado ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve(); } } };
    const window = { WebSocket: FakeWS, addEventListener() { }, innerWidth: 1400, innerHeight: 900, open() { }, document: doc, localStorage };
    const console_ = { log() { }, info() { }, warn: (...a) => avisos.push(a.map(String).join(' ')), error: (...a) => avisos.push('ERRO ' + a.map(x => (x && x.stack) || String(x)).join(' ')) };
    const ctx = { window, document: doc, localStorage, WebSocket: FakeWS, console: console_, fetch, Date: FDate,
        setTimeout: setTimeout_, setInterval: setInterval_, clearTimeout: limpar, clearInterval: limpar,
        requestAnimationFrame: (f) => setTimeout_(f, 16), getComputedStyle: () => ({}), navigator, location: { href: 'https://play.tibidle.com/' }, crypto: {},
        MouseEvent: class { }, PointerEvent: class { }, KeyboardEvent: class { }, Event: class { }, MutationObserver: class { observe() { } disconnect() { } } };
    vm.createContext(ctx);
    vm.runInContext(SRC, ctx, { filename: 'tibidle-helper.user.js' });
    const lsGet = (k) => { const v = store.get(k); return v == null ? undefined : JSON.parse(v); };
    const corpo = () => porId.get('tb-corpo');
    const el = (id) => { const e = porId.get(id); return e && e.isConnected ? e : null; };
    return { ctx, window, doc, porId, el, corpo, plantar, store, lsGet, avancar, errosTimer, avisos, extrasQSA, clip, El,
             get agora() { return AGORA; }, get H() { return window.__tbHelper; }, html: () => corpo()._html };
}

/* ------------------------------------------------------------------ apoio */
let n = 0, falhas = 0;
const testes = [];
const t = (nome, fn) => testes.push([nome, fn]);
async function rodar() {
    for (const [nome, fn] of testes) {
        try { await fn(); n++; console.log('ok  ', nome); }
        catch (e) { falhas++; console.log('FAIL', nome, '\n   ', (e && e.stack || String(e)).split('\n').slice(0, 4).join('\n    ')); }
    }
    console.log(`\n${n} testes ok` + (falhas ? ` · ${falhas} FALHARAM` : ''));
    if (falhas) process.exitCode = 1;
}
const BASE = { tb_helper_debug: 'true', tb_helper_nivel_manual: '62', tb_helper_era: '"2026-09-wipe"' };
const comAba = (aba, extra) => {
    const ls = Object.assign({}, BASE, { tb_helper_ui: JSON.stringify({ aba, aberta: true, livre: false, oculto: false, logLido: 1 }) }, extra || {});
    for (const [v, x] of Object.entries(DANOS)) ls['tb_helper_danos_' + v] = JSON.stringify(x);
    return ls;
};
const party4 = () => ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID'].map(v => ({ vocation: v, hp: 500, maxHp: 500, mana: 200, maxMana: 300 }));
const frame = (st, an) => ({ type: 'frame', data: { state: Object.assign({ cap: { used: 100, total: 1000 }, balance: 5000, lureTier: 2, character: { level: 62 }, party: party4() }, st || {}),
    analyzer: Object.assign({ elapsedMs: 1000, xp: 100, xpRaw: 80, killsTotal: 3, lootGold: 50, suppliesGold: 10 }, an || {}) } });
const logTxt = (W) => (W.lsGet('tb_helper_log') || []).map(l => l.msg).join('\n');
/* HTML "seguro": nenhuma tag <img> nem atributo on…= fora de texto escapado */
const semXss = (html, onde) => {
    assert(!/<img\b/i.test(html), `${onde}: <img> cru no HTML: …${(html.match(/.{0,60}<img\b.{0,40}/i) || [''])[0]}…`);
    /* valor de atributo entre aspas é texto (a aspa de dentro vira &quot;): tira antes de procurar on…= solto */
    const tags = html.replace(/"[^"]*"/g, '""');
    assert(!/<[^>]+\son\w+=/i.test(tags), `${onde}: atributo on…= numa tag: ${(tags.match(/<[^>]+\son\w+=.{0,30}/i) || [''])[0]}`);
};
const botao = (html, id) => { const m = new RegExp(`<button\\b[^>]*\\bid="${id}"[^>]*>([^<]*)`).exec(html); return m ? { tag: m[0], texto: m[1], disabled: /\sdisabled(\s|>|=|$)/.test(m[0].replace(/"[^"]*"/g, '""')) } : null; };

/* ================================================================ testes */
t('marcadores do DIAGNÓSTICO: um bloco só; o botão do Status chama rodarDiagnostico', async () => {
    const i = SRC.indexOf('/* @@DIAGNOSTICO-INICIO */'), f = SRC.indexOf('/* @@DIAGNOSTICO-FIM */');
    assert(i > 0 && f > i, 'bloco @@DIAGNOSTICO ausente');
    assert.strictEqual(SRC.indexOf('/* @@DIAGNOSTICO-INICIO */', i + 1), -1, 'bloco repetido');
    assert(/function rodarDiagnostico\(/.test(SRC.slice(i, f)), 'rodarDiagnostico fora do bloco');
    const W = criarMundo({ ls: comAba('estado') });
    await W.avancar(0);
    const b = botao(W.html(), 'tb-diagnostico');
    assert(b && /DIAGNÓSTICO/.test(b.texto) && !b.disabled, 'botão DIAGNÓSTICO ausente no Status');
    await W.el('tb-diagnostico').click();
    await W.avancar(0);
    assert(/diagnóstico: \d+ ok · \d+ faltando · \d+ a conferir/.test(logTxt(W)), 'o diagnóstico não rodou: ' + logTxt(W).slice(-300));
});

t('Status: "OURO —" sem saldo lido; HUD e frame dão o número em pt-BR', async () => {
    const W = criarMundo({ ls: comAba('estado') });
    await W.avancar(0);
    assert(/<small>OURO<\/small><b class="tb-vazio">—<\/b>/.test(W.html()), 'sem leitura o card deveria dizer —: ' + (W.html().match(/OURO.{0,60}/) || [''])[0]);
    W.plantar('hud-gold', '1.234.567');
    await W.avancar(4000);                                   // repinte de 4 s do Status
    assert(/<small>OURO<\/small><b>1\.234\.567<\/b>/.test(W.html()), 'HUD não virou número: ' + (W.html().match(/OURO.{0,60}/) || [''])[0]);
    const W2 = criarMundo({ ls: comAba('estado') });
    await W2.avancar(0);
    const ws = new W2.window.WebSocket('wss://jogo');
    ws.emitir({ type: 'welcome', data: {} });
    ws.emitir({ type: 'hunt_started', data: { huntId: 32, state: { party: party4() } } });
    ws.emitir(frame({ balance: 0 }));
    await W2.avancar(0);
    assert(/<small>OURO<\/small><b>0<\/b>/.test(W2.html()), 'saldo 0 do frame é número, não —');
    assert(/● caçando/.test(W2.html()));
});

t('Status: Auto-sell ocupado — o repinte não reabilita o botão e o 2º clique é recusado', async () => {
    const W = criarMundo({ ls: comAba('estado') });
    await W.avancar(0);
    const loot = new W.El('button'); loot.textContent = 'LOOT';
    W.extrasQSA.button = [loot];
    assert(!botao(W.html(), 'tb-autosell').disabled);
    W.el('tb-autosell').click();                             // 1º clique: abre LOOT e espera a janela (3 s)
    await W.avancar(0);
    assert.strictEqual(loot.cliques, 1);
    let b = botao(W.html(), 'tb-autosell');
    assert(b.disabled && /marcando/.test(b.texto), 'ocupado não aparece no HTML: ' + b.tag);
    /* força uma RECONSTRUÇÃO no meio (saldo muda → o Status muda) e o repinte de 4 s */
    const ws = new W.window.WebSocket('wss://jogo');
    ws.emitir({ type: 'welcome', data: {} });
    ws.emitir({ type: 'hunt_started', data: { huntId: 32, state: { party: party4() } } });
    ws.emitir(frame({ balance: 777 }));
    const antes = W.corpo().sets;
    await W.avancar(1500);
    assert(W.corpo().sets > antes && /777/.test(W.html()), 'o Status não foi reconstruído no meio (teste inválido)');
    b = botao(W.html(), 'tb-autosell');
    assert(b.disabled, 'o repinte reabilitou #tb-autosell no meio da operação (bug da 2.9)');
    W.el('tb-autosell').click();                             // 2º clique, com o HTML ainda "ocupado" (clique programático passa pelo disabled)
    await W.avancar(0);
    assert.strictEqual(loot.cliques, 1, 'o 2º clique abriu a janela de loot de novo');
    await W.avancar(4000);                                   // esperarQue(3 s) esgota
    b = botao(W.html(), 'tb-autosell');
    assert(!b.disabled && /Auto-sell/.test(b.texto), 'não voltou ao normal depois de terminar');
    assert(/auto-sell falhou: janela de loot não abriu/.test(logTxt(W)));
    assert(/auto-sell falhou/.test(W.el('tb-faixa') ? W.porId.get('tb-faixa').title : ''), 'o resultado não foi para a faixa da aba (avisar)');
});

t('Status: boss com nome malicioso na linha de cima sai escapado', async () => {
    const W = criarMundo({ ls: comAba('estado') });
    await W.avancar(0);
    const ws = new W.window.WebSocket('wss://jogo');
    ws.emitir({ type: 'welcome', data: {} });
    ws.send(JSON.stringify({ type: 'start_hunt', data: { huntId: 1, lure: 1, bossId: BOSS_MAL } }));
    ws.emitir({ type: 'hunt_started', data: { huntId: 800, state: { party: party4() } } });
    await W.avancar(0);
    assert(/boss Pesso&amp;Vesso&quot;&gt;&lt;img/.test(W.html()), 'boss não apareceu escapado: ' + (W.html().match(/tb-st-hunt.{0,120}/) || [''])[0]);
    semXss(W.html(), 'Status');
});

t('Magia no modelo Discord: o seletor de caçada só lista as hunts com setup da comunidade (2.26.1)', async () => {
    const mon = [{ name: 'X', health: 100, experience: 10, weight: 1, elements: [] }];
    const hunts = HUNTS.concat([{ id: 199, title: 'Hive Queen Chamber', levelMin: 80, island: 'zao', lureTiers: [{ min: 4, max: 8 }], monsters: mon },
        { id: 151, title: 'Bog Raiders Yalahar', levelMin: 70, island: 'yalahar', lureTiers: [{ min: 4, max: 8 }], monsters: mon },
        { id: 999, title: 'Mapa Sem Post', levelMin: 1, island: 'tibidle_island', lureTiers: [{ min: 1, max: 4 }], monsters: mon }]);
    const W = criarMundo({ rotas: { '/hunts/select': hunts }, ls: comAba('magia', { tb_helper_hunt_id: '199', tb_helper_modelo: '"discord"' }) });
    await W.avancar(0); await W.avancar(200);                // catálogo de hunts chega → repinte
    const sel = (W.html().match(/<select id="tb-hunt"[\s\S]*?<\/select>/) || [''])[0];
    const ops = [...sel.matchAll(/<option value="(\d+)"/g)].map(m => Number(m[1]));
    /* 2.33.0: Elfs Shadowthorn (32) e Orc Fortress (34), do HUNTS, ganharam "Helper - <mapa>" de nível baixo; o 999 não tem setup */
    assert.deepStrictEqual(ops.slice().sort((x, y) => x - y), [32, 34, 151, 199], 'só os mapas com setup: ' + ops.join(','));
    assert.match(sel, /4 com setup do Discord/);
    assert.match(sel, /value="199" selected/);
    const W2 = criarMundo({ rotas: { '/hunts/select': hunts }, ls: comAba('magia', { tb_helper_hunt_id: '199', tb_helper_modelo: '"area"' }) });
    await W2.avancar(0); await W2.avancar(200);
    const sel2 = (W2.html().match(/<select id="tb-hunt"[\s\S]*?<\/select>/) || [''])[0];
    assert.strictEqual([...sel2.matchAll(/<option value="(\d+)"/g)].length, 5, 'nos outros modelos a lista é inteira');
    assert(!/com setup do Discord/.test(sel2));
});
t('Magia: controle segmentado (Eco · Equil · Área · Mana · Boss · Discord) com aria-pressed — o Inteligente saiu e entrou o Mana (2.37.0)', async () => {
    const W = criarMundo({ ls: comAba('magia', { tb_helper_hunt_id: '34', tb_helper_modelo: '"area"' }) });
    await W.avancar(0);
    const seg = (W.html().match(/<div class="tb-seg"[\s\S]*?<\/div>/) || [''])[0];
    const bts = [...seg.matchAll(/<button[^>]*data-modelo="(\w+)"[^>]*aria-pressed="(true|false)"[^>]*>([^<]*)<\/button>/g)].map(m => [m[1], m[2], m[3]]);
    assert.deepStrictEqual(bts.map(b => b[2]), ['Eco', 'Equil', 'Área', 'Mana', 'Boss', 'Discord']);
    assert.deepStrictEqual(bts.filter(b => b[1] === 'true').map(b => b[0]), ['area']);
});

t('Magia: escape de hunt, boss, magia e bestiário; "2+ alvos" (sem "mana Mana")', async () => {
    const W = criarMundo({ ls: comAba('magia', { tb_helper_hunt_id: '34', tb_helper_modelo: '"area"' }) });
    await W.avancar(0);
    await W.avancar(200);                                    // loot e bestiário chegam → repinte com o selo
    const h = W.html();
    semXss(h, 'Magia');
    assert(/Orc &lt;img src=x onerror=&quot;window.__xss=1&quot;&gt; Fortress/.test(h), 'título da hunt não escapado no <option>');
    assert(/Berserk&lt;img/.test(h), 'nome da magia não escapado na ficha');
    assert(/dano &lt;img/.test(h), 'bônus do bestiário não escapado');
    assert(!/mana Mana/.test(h), '"mana Mana" voltou');
    assert(/data-modelo="area" aria-pressed="true"/.test(h), 'Em área selecionado');
    assert(/\d\+ alvos?/.test(h) && !/≥\d/.test(h.replace(/≤\d+/g, '')), 'fichas ainda com "≥": ' + (h.match(/.{20}≥\d.{10}/) || [''])[0]);
    assert(/tb-vsel (ok|ruim)">(✓ se paga|✗ não se paga)</.test(h), 'selo do veredito ausente');
    assert(/teto [\d.,]+ o/.test(h) && /\(80 % do loot de 20 o do catálogo\)/.test(h), 'veredito sem teto/loot em pt-BR: ' + (h.match(/tb-ver.{0,300}/) || [''])[0]);
    // o boss malicioso no <option value="…">
    const W2 = criarMundo({ ls: comAba('magia', { tb_helper_hunt_id: '34', tb_helper_modelo: '"boss"', tb_helper_boss_nome: JSON.stringify(BOSS_MAL) }) });
    await W2.avancar(0); await W2.avancar(200);
    const h2 = W2.html();
    semXss(h2, 'Magia/boss');
    assert(h2.includes('<option value="Pesso&amp;Vesso&quot;&gt;&lt;img src=x onerror=alert(2)&gt;" selected>'), 'option do boss não escapada/selecionada');
    assert(!/\bvalue="[^"]*"[^ >]/.test(h2.replace(/<option value="[^"]*"( selected)?>/g, '')), 'aspas soltas num value');
});

t('Magia 2.37.0: o Inteligente guardado (e as variantes) vira Em área; o Mana não pede caçada e mostra ENCHER', async () => {
    const W = criarMundo({ ls: comAba('magia', { tb_helper_hunt_id: '34', tb_helper_modelo: '"inteligente_mana"' }) });
    await W.avancar(0);
    await W.avancar(200);
    assert.strictEqual(W.lsGet('tb_helper_modelo'), 'area', 'inteligente_mana guardado não virou Em área');
    assert(!/tb-int-calc|Ajuste fino/.test(W.html()), 'sobrou UI do Inteligente');
    const W2 = criarMundo({ ls: comAba('magia', { tb_helper_modelo: '"mana"' }) });
    await W2.avancar(0);
    await W2.avancar(200);
    const h = W2.html();
    semXss(h, 'Magia/Mana');
    assert(/data-modelo="mana" aria-pressed="true"/.test(h), 'Mana selecionado');
    assert(/Encher vida e mana/.test(h) && /id="tb-aplicar-todos"/.test(h) && !/escolha a caçada para ver o plano/.test(h), 'tela do Mana');
    assert(/SÓ com poções/.test(h) && /Sem ataque, sem cura e sem suporte/.test(h), 'texto do Mana 2.70.0');
});

t('Mana 2.70.0: só as poções MAIS FORTES do nível a ≤100 % — ataque, curas e suportes vazios (dono, 30/11)', async () => {
    const W = criarMundo({ ls: comAba('magia', { tb_helper_modelo: '"mana"' }) });
    await W.avancar(0);
    await W.avancar(200);
    const H = W.window.__tbHelper, J = (x) => JSON.parse(JSON.stringify(x)); // objetos do vm têm outro protótipo
    const barra = { heals: [{ name: 'Health Potion', percent: 50 }, { name: 'Ultimate Healing', percent: 60 }, { name: 'Mass Healing', percent: 70 }],
        manaPotion: { name: 'Mana Potion', percent: 20 }, skills: ['Strong Ice Wave', 'avalanche rune', null, 'Energy Strike'],
        minCreatures: { 'Strong Ice Wave': 1, 'avalanche rune': 2 }, supports: ['Heal Party', 'Magic Shield'] };
    const dru = H.configMana('DRUID', barra, 261);
    assert.strictEqual(dru.mana, 'Ultimate Mana Potion', 'Druida: a mana que mais enche no 261');
    assert.strictEqual(dru.vida, 'Health Potion', 'Druida: a única de vida que ele bebe');
    assert.deepStrictEqual(J(dru.cfg.heals), [{ name: 'Health Potion', percent: 100 }], 'curas fora, só a poção a 100');
    assert.deepStrictEqual(J(dru.cfg.manaPotion), { name: 'Ultimate Mana Potion', percent: 100 });
    assert.deepStrictEqual(J(dru.cfg.skills), [null, null, null, null], 'zero ataque');
    assert.deepStrictEqual(J(dru.cfg.minCreatures), {});
    assert.deepStrictEqual(J(dru.cfg.supports), [null, null], 'suporte também gasta mana');
    const cav = H.configMana('KNIGHT', { heals: [{ name: 'Health Potion', percent: 40 }], manaPotion: { name: 'Mana Potion', percent: 8 }, skills: ['Berserk'], supports: ['Train Party'] }, 261);
    assert.strictEqual(cav.vida, 'Supreme Health Potion', 'Cavaleiro: a sua poção fraca não fica mais');
    assert.strictEqual(cav.mana, 'Strong Mana Potion');
    const pal = H.configMana('PALADIN', { heals: [], skills: [] }, 261);
    assert.strictEqual(pal.vida, 'Ultimate Spirit Potion');
    assert.strictEqual(pal.mana, 'Great Mana Potion');
    /* nível baixo: só o que a vocação alcança */
    assert.strictEqual(H.configMana('SORCERER', {}, 40).mana, 'Mana Potion');
});

t('Magia 2.11.2: com ≥10 min no mapa o selo é o MEDIDO pelo jogo (Banshee: 143 estimado × 28,6 real)', async () => {
    const W = criarMundo({ ls: comAba('magia', { tb_helper_hunt_id: '34', tb_helper_modelo: '"area"' }) });
    await W.avancar(0);
    const ws = new W.window.WebSocket('wss://jogo');
    ws.emitir({ type: 'welcome', data: {} });
    ws.emitir({ type: 'hunt_started', data: { huntId: 34, state: { party: party4() } } });
    /* 9 min: ainda a estimativa */
    ws.emitir(frame({}, { elapsedMs: 9 * 60000, killsTotal: 140, lootGold: 140 * 45.5, suppliesGold: 140 * 28.6 }));
    await W.avancar(200);
    assert(!/medido no jogo/.test(W.html()), 'com 9 min não deveria haver selo medido');
    /* 12 min: selo do jogo (28,6 ≤ 80 % de 45,5 = 36,4 → se paga), estimativa embaixo sem selo próprio */
    ws.emitir(frame({}, { elapsedMs: 12 * 60000, killsTotal: 190, lootGold: 190 * 45.5, suppliesGold: 190 * 28.6 }));
    await W.avancar(200);
    const h = W.html();
    assert(/tb-vsel ok">✓ se paga<\/span>medido no jogo \(12 min, kit atual\): gasto <b>28,6 o<\/b>\/abate · teto 36,4 o/.test(h), 'selo medido: ' + (h.match(/tb-ver.{0,260}/) || [''])[0]);
    assert.strictEqual((h.match(/tb-vsel/g) || []).length, 1, 'só um selo: a estimativa não pode dizer o contrário do medido');
    assert(/estimativa deste kit: /.test(h), 'a estimativa continua para comparar kits');
    /* o dono escolhe OUTRO mapa na lista (a party segue no 34): o medido não vale para ele */
    const sel = W.el('tb-hunt'); sel.value = '32'; sel.onchange();
    await W.avancar(200);
    assert(/Elfs Shadowthorn/.test(W.html()) && !/medido no jogo/.test(W.html()), 'medido de outro mapa não pode virar selo do mapa escolhido');
});

t('Magia: loot que não veio aparece como tal e é pedido de novo 1 min depois (a busca saiu do desenho)', async () => {
    const pedidos = [];
    const rotaLoot = { falha: true };
    const W = criarMundo({ ls: comAba('magia', { tb_helper_hunt_id: '32', tb_helper_modelo: '"equilibrado"' }),
        rotas: { '/hunt/lootTable': undefined } });
    W.ctx.fetch = ((orig) => async (url) => { if (/lootTable/.test(url)) { pedidos.push(url); if (rotaLoot.falha) throw new Error('rede'); return { ok: true, status: 200, json: async () => [{ chance: 50000, value: 40, maxCount: 1 }] }; } return orig(url); })(W.ctx.fetch);
    await W.avancar(0); await W.avancar(200);
    assert(/a tabela de loot desta hunt não veio/.test(W.html()), 'falha do loot não aparece: ' + (W.html().match(/veredito.{0,80}/) || [''])[0]);
    const n1 = pedidos.length;
    assert(n1 >= 1);
    const ws = new W.window.WebSocket('wss://jogo');
    for (let i = 0; i < 5; i++) { ws.emitir({ type: 'welcome', data: {} }); await W.avancar(1000); }
    assert.strictEqual(pedidos.length, n1, 'repinte refez a busca antes de 1 min');
    rotaLoot.falha = false;
    await W.avancar(60000);
    assert(pedidos.length > n1, 'não tentou de novo depois de 1 min');
    assert(/tb-vsel/.test(W.html()), 'o veredito não apareceu depois do loot chegar');
});

t('Magia: "aplica pelo socket" só com perfis vindos do servidor (perfisDoServidor)', async () => {
    const W = criarMundo({ ls: comAba('magia', { tb_helper_hunt_id: '32', tb_helper_modelo: '"equilibrado"' }) });
    await W.avancar(0);
    const ws = new W.window.WebSocket('wss://jogo');
    // o CLIENTE salvou um perfil (ESTADO_WS.profiles existe, mas não veio do servidor)
    ws.send(JSON.stringify({ type: 'profiles_set', data: { vocation: 'KNIGHT', profiles: { active: 0, list: [{ config: {} }] } } }));
    ws.emitir({ type: 'hunt_started', data: { huntId: 32 } });
    await W.avancar(0);
    assert(/Aplica pelos diálogos do jogo/.test(W.html()), 'com perfil só do cliente não pode dizer "pelo socket"');
    const perfil = { active: 0, list: [{ config: { heals: [], manaPotion: { percent: 0 }, skills: [null, null, null, null], supports: [null, null], minCreatures: {} } }] };
    ws.emitir({ type: 'welcome', data: { profiles: { KNIGHT: perfil, PALADIN: perfil, SORCERER: perfil, DRUID: perfil } } });
    await W.avancar(0);
    assert(/Aplica pelo socket, sem abrir janela/.test(W.html()), 'perfis do welcome deveriam liberar o socket');
});

t('Magia: o select da hunt mantém o foco — repinte de fundo espera o blur; a mudança do dono repinta', async () => {
    const W = criarMundo({ ls: comAba('magia', { tb_helper_hunt_id: '34', tb_helper_modelo: '"equilibrado"' }) });
    await W.avancar(0); await W.avancar(200);
    const c = W.corpo(), s0 = c.sets;
    const ws = new W.window.WebSocket('wss://jogo');
    ws.emitir({ type: 'welcome', data: {} });                // renderizar() sem mudança nenhuma
    await W.avancar(0);
    assert.strictEqual(c.sets, s0, 'HTML igual foi reescrito (o select fecharia na mão do dono)');
    const sel = W.el('tb-hunt');
    sel.focus();
    ws.send(JSON.stringify({ type: 'start_hunt', data: { huntId: 1, lure: 1, bossId: 'Renegade Orc' } }));
    ws.emitir({ type: 'hunt_started', data: { huntId: 800 } });   // "boss em andamento" muda o HTML
    await W.avancar(0);
    assert.strictEqual(c.sets, s0, 'repintou com o select em uso');
    assert.strictEqual(W.doc.activeElement, sel, 'o select perdeu o foco');
    assert(sel.isConnected, 'o select saiu da página');
    sel.blur();                                              // saiu do select: o repinte adiado sai
    await W.avancar(0);
    assert.strictEqual(c.sets, s0 + 1, 'o repinte adiado não saiu no blur');
    assert(/boss em andamento/.test(W.html()));
    // mudança feita PELO DONO no select: repinta na hora, mesmo com o foco nele
    const sel2 = W.el('tb-hunt'); sel2.focus();
    c.disparar('change', { target: sel2 });                  // a casca marca a ação do dono (captura)
    sel2.value = '32'; sel2.onchange();
    await W.avancar(0);                                      // (+ o repinte de quando o loot da hunt 32 chega)
    assert(c.sets >= s0 + 2, 'a troca de hunt do dono não repintou');
    assert.strictEqual(W.lsGet('tb_helper_hunt_id'), 32);
    assert(/<option value="32" selected>/.test(W.html()), 'a hunt escolhida não ficou selecionada');
});

t('Magia 2.71.1: o fim de uma aplicação repinta na hora mesmo com a lista focada (o botão não fica em "APLICANDO…")', async () => {
    const W = criarMundo({ ls: comAba('magia', { tb_helper_hunt_id: '34', tb_helper_modelo: '"equilibrado"' }) });
    await W.avancar(0); await W.avancar(200);
    const ws = new W.window.WebSocket('wss://jogo');
    const perfil = { active: 0, list: [{ config: { heals: [], manaPotion: { percent: 0 }, skills: [null, null, null, null], supports: [null, null], minCreatures: {} } }] };
    ws.emitir({ type: 'welcome', data: { profiles: { KNIGHT: perfil, PALADIN: perfil, SORCERER: perfil, DRUID: perfil } } });
    ws.emitir({ type: 'hunt_started', data: { huntId: 34 } });   // caçando: cada barra espera o eco do servidor (que não vem)
    ws.emitir(frame());
    await W.avancar(0); await W.avancar(200);
    const c = W.corpo();
    const sel = W.el('tb-hunt'); sel.focus();                // escolheu na lista: o foco fica nela
    c.disparar('change', { target: sel });                   // a mudança do dono (a casca marca)
    W.el('tb-aplicar-todos').onclick();                      // = o onchange do setup (2.71.0): aplica em seguida
    await W.avancar(50);                                     // o repinte sai num timer
    const pintouAplicando = /APLICANDO…/.test(W.html());
    W.el('tb-hunt').focus();                                 // no navegador a casca devolve o foco à lista depois do repinte
    for (let k = 0; k < 120; k++) await W.avancar(250);      // a aplicação passa de 1,5 s e termina
    assert(pintouAplicando, 'o APLICANDO… nem apareceu (o cenário não reproduz)');
    assert(/aplicando Equilibrado/.test(logTxt(W)), 'a aplicação não começou');
    assert(!/APLICANDO…/.test(W.html()), 'o botão ficou em APLICANDO… depois de terminar');
});

t('Magia 2.46.0: select esquecido com foco (iPhone) — passou de 20 s sem mexer, a hunt nova repinta', async () => {
    const W = criarMundo({ ls: comAba('magia', { tb_helper_hunt_id: '34', tb_helper_modelo: '"equilibrado"' }) });
    await W.avancar(0); await W.avancar(200);
    const c = W.corpo();
    const ws = new W.window.WebSocket('wss://jogo');
    ws.emitir({ type: 'welcome', data: {} });
    await W.avancar(0);
    const sel = W.el('tb-hunt'); sel.focus();               // o Safari deixa o foco aqui depois de escolher
    await W.avancar(25000);                                  // o dono foi para o jogo (toque no canvas não tira o foco no iOS)
    const s0 = c.sets;
    ws.emitir({ type: 'hunt_started', data: { huntId: 32 } }); // entrou num mapa novo
    await W.avancar(0);
    assert(c.sets > s0, 'a Magia não repintou com o select parado há 25 s');
    assert(/<option value="32" selected>/.test(W.html()), 'o mapa novo não apareceu selecionado');
});

t('Equip: escape de itens, slots e vocações em português, "8 slots" como interruptor, slot vazio', async () => {
    const W = criarMundo({ ls: comAba('equip') });
    await W.avancar(0);
    const H = W.H, base = {};
    for (const [nome, it] of Object.entries(ITENS)) base[nome] = { id: it.id, attrs: it.attrs || {}, sell: it.sell || 0, equipPreview: it.equipPreview || null };
    const MAL = 'knight axe' + XSS(7);
    base[MAL] = base['knight axe'];
    const F = { raridade: 0, atributos: [] };
    /* 2.15.0 — fixture que enche as 4 caixinhas de destino: duas bases só de uma vocação (vocation = só o Cavaleiro /
     * só os magos) para a peça de encaixe nobre do Cavaleiro não virar reserva dos magos. Conferido pelo bloco puro:
     * NPC = d3 (plate armor comum) · Mercado = m1 (leather incomum) · base = b1 (épico) · nobre = n1 (regen. de vida,
     * supera a fur armor do corpo) · reservas = c1 (mace), d2 (plate armor), r2 (mage robe). */
    base['knight armor'] = { id: 99001, attrs: { slot: 'armor', armor: 2, vocation: 'knights' }, sell: 300, equipPreview: null };
    base['mage robe'] = { id: 99002, attrs: { slot: 'armor', armor: 1, vocation: 'sorcerers, druids and paladins' }, sell: 100, equipPreview: null };
    const FA = (r, ...at) => ({ raridade: r, atributos: at.map(([id, valor]) => ({ id, valor })) });
    const robe = (iid) => ({ armor: { name: 'blue robe', iid, forja: FA(1, ['regen_mana', 5]) } });
    const roster = [{ vocation: 'KNIGHT', equipment: { weapon: { name: 'mace', iid: 'c1', forja: F }, armor: { name: 'fur armor', iid: 'c5', forja: F } } },
                    { vocation: 'PALADIN', equipment: robe('c2') }, { vocation: 'SORCERER', equipment: robe('c3') }, { vocation: 'DRUID', equipment: robe('c4') }];
    const depot = { entries: [{ itemName: MAL, iid: 'd1', slot: 'weapon', forja: F }, { itemName: 'plate armor', iid: 'd2', slot: 'armor', forja: F },
        { itemName: 'plate armor', iid: 'd3', slot: 'armor', forja: F }, { itemName: 'mage robe', iid: 'r2', slot: 'armor', forja: FA(1, ['regen_mana', 3]) },
        { itemName: 'leather armor', iid: 'm1', slot: 'armor', forja: FA(1, ['resist_fogo', 1]) },
        /* 2.16.1 — base de forja exige linha útil (3 resistências de 1 % já não seguram um Épico); 2.23.1: regen. de vida 1,5 —
         * com regen. de mana 1,2 o Cavaleiro (que agora a vale a 2,5 HP/s por mana/s) passaria a vesti-la no lugar da fur armor */
        { itemName: 'leather armor', iid: 'b1', slot: 'armor', forja: FA(3, ['regen_vida', 1.5], ['resist_gelo', 1], ['resist_terra', 1]) },
        { itemName: 'knight armor', iid: 'n1', slot: 'armor', forja: FA(1, ['regen_vida', 1.1]) }] };
    const E = H.EQUIP; E.base = base; E.ctx = { nivel: 62, sk: {}, fracMagica: {}, notas: null, mapa: 'Mapa ' + XSS(8) };
    E.res = H.distribuirEquip(H.candidatosEquip(roster, depot, base, []), undefined, E.ctx); E.t = W.agora; E.voc = 'KNIGHT';
    const ws = new W.window.WebSocket('wss://jogo');
    ws.emitir({ type: 'depot_state', data: { entries: [] } });     // a aba Equip repinta com depot_state
    await W.avancar(0);
    let h = W.html();
    semXss(h, 'Equip');
    /* 2.36.0 — RELATÓRIO: botão no Equip gera o JSON de todo o equipamento numa caixa (baixar/copiar); sem segredo; XSS escapado */
    assert(/id="tb-eq-relatorio"/.test(h), 'botão RELATÓRIO');
    E.pecas = H.candidatosEquip(roster, depot, base, []);
    W.porId.get('tb-eq-relatorio').onclick(); await W.avancar(5000);
    const hr = W.html(); semXss(hr, 'Equip (relatório)');
    assert(/id="tb-eq-rel-caixa"/.test(hr) && /tibidle-helper equipamento/.test(hr) && /id="tb-eq-rel-baixar"/.test(hr) && /id="tb-eq-rel-copiar"/.test(hr), 'caixa do relatório');
    const rel = JSON.parse(H.EQUIP.relatorio.texto);
    assert(rel.itens.length === E.pecas.length && rel.itens.some(i => i.origem === 'depósito' && i.porVoc) && rel.personagens.KNIGHT && /^tibidle-equip-.*\.json$/.test(H.EQUIP.relatorio.nome), 'conteúdo: ' + rel.itens.length + ' itens, ' + H.EQUIP.relatorio.nome);
    assert(!/token|ticket|senha/i.test(H.EQUIP.relatorio.texto), 'segredo no relatório');
    assert(/relatório de equipamento: \d+ itens/.test(logTxt(W)), logTxt(W));
    W.porId.get('tb-eq-rel-fechar').onclick(); await W.avancar(0);
    assert(!/id="tb-eq-rel-caixa"/.test(W.html()), 'fechar some com a caixa');
    h = W.html();
    /* 2.15.0 — as caixinhas viram destinos com botão: NPC, Mercado, bases, encaixe nobre; links da wiki nas peças */
    assert(/id="tb-eq-vender-npc"/.test(h), 'botão VENDER NO NPC');
    assert(/id="tb-eq-anunciar-sobras"/.test(h) && /id="tb-eq-anunciar-nobres"/.test(h) && /id="tb-eq-anunciar-bases"/.test(h), 'botões ANUNCIAR');
    assert(/href="https:\/\/tibidle\.com\/wiki\/database\/equipamentos\/[a-z0-9-]+"/.test(h), 'link da wiki nas peças');
    assert(/encaixe que o Mercado paga \(1\)/.test(h) && /vender no NPC \(1 · 400 o\)/.test(h) && /anunciar no Mercado \(1\)/.test(h) && /bases de forja \(1\)/.test(h), 'títulos das caixinhas: ' + (h.match(/<summary>[^<]*<\/summary>/g) || []).join(' '));
    assert(!/não são a melhor nem uma das 2 reservas/.test(h) && !/guardar: encaixe bom/.test(h), 'texto antigo das caixinhas ainda na tela');
    assert(/reserva de Cavaleiro · armadura · 12,2 pt \(a do corpo tem 14,3 pt\)/.test(h), 'linha da reserva sem o dono, o slot e os pontos: ' + (h.match(/reserva de[^<]*/g) || []).join(' | '));
    assert(/ref\. Mercado: aba Mercado → ATUALIZAR/.test(h), 'sem cópias lidas, a referência manda para o ATUALIZAR do Mercado');
    assert(/href="https:\/\/tibidle\.com\/wiki\/forja"/.test(h), 'link "como forjar" nas bases');
    assert(/knight axe&lt;img/.test(h), 'item malicioso não escapado');
    assert(/Mapa &lt;img/.test(h), 'mapa não escapado');
    assert(/<span class="s">arma<\/span>/.test(h) && !/<span class="s">weapon<\/span>/.test(h), 'slot não traduzido');
    const b1 = botao(h, 'tb-eq-equipar1');
    assert(b1 && /^só Cav \(\d+\)$/.test(b1.texto) && /Cavaleiro/.test(b1.tag), 'botão "só Cav (n)" errado: ' + (b1 && b1.tag));
    assert(!/Knight/.test(h), 'sobrou "Knight" na tela');
    assert(/<div class="tb-eq-bts">/.test(h) && botao(h, 'tb-eq-atualizar') && botao(h, 'tb-eq-equipar4'), 'botões fora da linha única');
    assert(/data-voc="KNIGHT" aria-pressed="true"/.test(h), 'aba de vocação sem aria-pressed');
    const sw = /<button[^>]*id="tb-eq-tudo"[^>]*>/.exec(h);
    assert(sw && /role="switch"/.test(sw[0]) && /aria-checked="false"/.test(sw[0]), '"8 slots" não é interruptor');
    assert(!/<div class="tb-sub[^"]*"[^>]*>(?:(?!<\/div>)[\s\S])*tb-eq-tudo/.test(h), '"8 slots" ainda dentro das abas de vocação');
    W.el('tb-eq-tudo').click();
    await W.avancar(0);
    h = W.html();
    assert(/aria-checked="true"/.test(/<button[^>]*id="tb-eq-tudo"[^>]*>/.exec(h)[0]));
    assert(/<span class="s">anel<\/span>[\s\S]*?nada melhor no estoque/.test(h), 'slot vazio sem nada melhor deveria dizer "nada melhor no estoque"');
    assert(/<span class="s">(elmo|calça|bota|colar|anel|escudo|armadura)<\/span>/.test(h));
    /* 2.15.0 — ANUNCIAR NO MERCADO só libera e marca (MK.liberadas, 'i:'+iid) e abre a aba Mercado em "anunciar";
     * a comum (destino NPC) fica de fora; nada é anunciado (a confirmação de 2 toques continua lá) */
    const MKs = H.MERCADO;
    W.el('tb-eq-anunciar-sobras').click();
    await W.avancar(0);
    assert(MKs.liberadas.has('m1') && MKs.marcados.has('i:m1'), 'a sobra incomum não foi liberada/marcada: ' + [...MKs.liberadas] + ' / ' + [...MKs.marcados]);
    assert(!MKs.liberadas.has('d3') && !MKs.marcados.has('i:d3'), 'a comum (destino NPC) não deveria ir para o Mercado');
    assert.strictEqual(W.lsGet('tb_helper_ui').aba, 'mercado', 'não abriu a aba Mercado');
    assert.strictEqual(W.lsGet('tb_helper_mercado_sub'), 'anunciar', 'a aba Mercado não abriu em "anunciar"');
    assert(/1 peça\(s\) marcada\(s\) para anunciar/.test(logTxt(W)), 'o Log não diz o que foi marcado: ' + logTxt(W).split('\n').slice(-3).join(' | '));
    assert(!/anunciado/.test(logTxt(W)), 'nada pode ter sido anunciado');
});

t('Progresso (treinador): "analise" salva abre aqui; 10 cartões, passo com botão curto, texto do jogo escapado, nada enviado', async () => {
    /* sessões medidas: Orc (nome malicioso, hunt 34) rende 3× a caçada de agora (Elfs, 32) → "Upar em Orc…" com Ir (ir-mapa) */
    const ini = 1759150000000 - 2 * 3600e3;
    const sess = [{ hunt: HUNT_MAL, huntId: 34, inicio: ini, dur: 1800, expRawH: 900000, ouroH: 1000 },
                  { hunt: 'Elfs Shadowthorn', huntId: 32, inicio: ini + 1900e3, dur: 1800, expRawH: 300000, ouroH: 500 }];
    const W = criarMundo({ ls: comAba('analise', { tb_helper_hunt_id: '32', tb_helper_sessoes: JSON.stringify(sess) }) });
    await W.avancar(0);
    const ws = new W.window.WebSocket('wss://jogo');
    ws.emitir({ type: 'welcome', data: {} });
    ws.emitir({ type: 'hunt_started', data: { huntId: 32, state: { party: party4() } } });
    ws.emitir(frame({ lureTier: 3 }, { elapsedMs: 600000, xpRaw: 50000 }));
    await W.avancar(0);
    await W.avancar(5000); // freio de 5 s do "Atualizar"
    ws.emitir(frame({ lureTier: 3 }, { elapsedMs: 605000, xpRaw: 50500 }));
    await W.avancar(0);
    W.el('tr-atualizar').click(); // a foto do 1º desenho é de antes do frame: "Atualizar" recalcula
    await W.avancar(0);
    const h = W.html();
    assert(/id="tr-tela"/.test(h), 'a aba "analise" salva não abriu o Progresso: ' + h.slice(0, 200));
    semXss(h, 'Progresso');
    assert.strictEqual((h.match(/<details class="tr-card"/g) || []).length, 10, '10 cartões');
    assert(/Próximos passos/.test(h) && /id="tr-atualizar"/.test(h) && /id="tr-topo"/.test(h) && /id="tb-exportar"/.test(h), 'passos e rodapé');
    assert(!/Upar em Dream Talisman/.test(h), 'marca de nível 486 não vira conselho para conta baixa (2.99.9)');
    assert(/Upar em Orc &lt;img/.test(h), 'o passo do mapa com nome do jogo (escapado) não apareceu: ' + (h.match(/Próximos passos.{0,600}/) || [''])[0]);
    const m = /<button[^>]*data-tr="p:upar_3Amapa"[^>]*>([^<]*)</.exec(h);
    assert(m && m[1] === 'Ir', 'botão curto "Ir" no passo: ' + (m ? m[0] : 'sem botão'));
    assert(!/start_hunt|prey_|buy_|selo_|island_|boss_deliver|invasion_join|market_execute|set_lure/.test(ws.saida.join('\n')), 'o Progresso mandou ação ao jogo sozinho: ' + ws.saida.join(' | '));
    /* "Ir" tira a party da caçada: o 1º toque só vira "confirmar?" (nada enviado) */
    const idIr = (/<button[^>]*id="(tr-b-\d+)" data-tr="p:upar_3Amapa"/.exec(W.html()) || [])[1], ir = idIr && W.el(idIr);
    assert(ir, 'o botão Ir não foi ligado');
    ir.click(); await W.avancar(0);
    assert(/confirmar\?/.test(ir.textContent), '1º toque: ' + ir.textContent);
    assert(!/start_hunt/.test(ws.saida.join('\n')), '1 toque não pode trocar de mapa');
    /* "Comparar com o topo": o /leaderboard não existe aqui → o resultado vai para o Log como "treinador: …" e o botão volta */
    W.el('tr-topo').click();
    await W.avancar(2000);
    assert(/não consegui ler o topo/.test(logTxt(W)), 'resultado do topo fora do Log: ' + logTxt(W).split('\n').slice(-3).join(' | '));
    assert(!W.H.TR.agindo && !W.H.TR.topo.lendo, 'a ação ficou presa');
    assert(botao(W.html(), 'tr-topo') && !botao(W.html(), 'tr-topo').disabled, 'o botão do topo não voltou');
});

t('Progresso 2.67.5: Atualizar diz a hora e o que mudou; 2º clique dentro de 5 s avisa (não fica mudo); nada vai ao jogo', async () => {
    const W = criarMundo({ ls: comAba('treinador', { tb_helper_hunt_id: '32' }) });
    await W.avancar(0);
    const ws = new W.window.WebSocket('wss://jogo');
    ws.emitir({ type: 'welcome', data: {} });
    ws.emitir({ type: 'hunt_started', data: { huntId: 32, state: { party: party4() } } });
    ws.emitir(frame({ lureTier: 3 }, { elapsedMs: 600000, xpRaw: 50000 }));
    await W.avancar(0);
    assert(/calculado às \d\d:\d\d:\d\d/.test(W.html()), 'o rodapé diz a hora do cálculo: ' + (W.html().match(/Radar[^<]*/) || [''])[0]);
    await W.avancar(6000);
    const n0 = ws.saida.length;
    W.el('tr-atualizar').click(); await W.avancar(0);
    assert(/recalculado às \d\d:\d\d:\d\d · (nada mudou nos próximos passos|os próximos passos mudaram)/.test(W.html()), 'sem retorno do Atualizar: ' + (W.html().match(/tr-rod[^>]*>[^<]*/g) || []).join(' | '));
    W.el('tr-atualizar').click(); await W.avancar(0);
    assert(/acabei de recalcular \(há \d+ s\)/.test(W.html()), '2º clique dentro do freio ficou mudo');
    assert.strictEqual(ws.saida.length, n0, 'o Atualizar não manda nada ao jogo');
});

t('Progresso: Selo — o 2º toque manda exatamente 1 mensagem; sem resposta em 8 s libera a tela; selo_state empurrado de outro Selo não encerra a espera', async () => {
    const W = criarMundo({ ls: comAba('treinador', { tb_helper_hunt_id: '32' }) });
    await W.avancar(0);
    const ws = new W.window.WebSocket('wss://jogo');
    ws.emitir({ type: 'welcome', data: {} });
    ws.emitir({ type: 'hunt_started', data: { huntId: 32, state: { party: party4() } } });
    const pactos = [{ tier: 3, buff: 'abundante', debuff: 'fragil' }];
    ws.emitir({ type: 'selo_state', data: { ativo: true, selos: [{ huntId: 32, ligado: false, pausa: null, pactos }] } });
    const fresco = async () => { ws.emitir(frame({ lureTier: 1 }, { elapsedMs: 600000, xpRaw: 50000 })); await W.avancar(0); };
    const idSelo = () => (/<button[^>]*id="(tr-b-\d+)" data-tr="[pc]:mult_3Aselo"/.exec(W.html()) || [])[1];
    const recalcular = async () => { await fresco(); W.el('tr-atualizar').click(); await W.avancar(0); };
    await W.avancar(5000); await recalcular();
    let id = idSelo();
    assert(id, 'sem o botão do Selo: ' + (W.html().match(/Multiplicadores.{0,500}/) || [''])[0]);
    const n0 = ws.saida.length;
    W.el(id).click(); await W.avancar(0);
    assert.strictEqual(ws.saida.length, n0, 'o 1º toque não pode enviar nada');
    W.el(idSelo()).click(); await W.avancar(0);
    const novos = ws.saida.slice(n0).map(x => JSON.parse(x));
    assert.deepStrictEqual(novos.map(m => [m.type, m.data]), [['selo_ligar', { huntId: 32 }]], 'o 2º toque manda só o selo_ligar');
    assert(W.H.TR.agindo && W.H.TR.pend, 'esperando a resposta');
    await W.avancar(14000); // prazo de 8 s (e a tela já pode recalcular: freio de 5 s do Atualizar)
    assert(!W.H.TR.agindo && !W.H.TR.pend, 'o prazo não liberou TR.agindo/TR.pend');
    assert(/treinador: Selo: não confirmou/.test(logTxt(W)), 'sem resposta não avisou: ' + logTxt(W).split('\n').slice(-3).join(' | '));
    // de novo: antes do selo_state certo chegam um de outra caçada (ligado) e o desta pausado — os dois ignorados
    await recalcular();
    id = idSelo(); assert(id, 'o botão do Selo sumiu');
    W.el(id).click(); await W.avancar(0);
    W.el(idSelo()).click(); await W.avancar(0);
    ws.emitir({ type: 'selo_state', data: { ativo: true, selos: [{ huntId: 176, ligado: true, pactos }] } });
    ws.emitir({ type: 'selo_state', data: { ativo: true, selos: [{ huntId: 32, ligado: false, pausa: 'gold', pactos }] } });
    await W.avancar(500);
    assert(W.H.TR.pend, 'mensagem empurrada encerrou a espera');
    ws.emitir({ type: 'selo_state', data: { ativo: true, selos: [{ huntId: 32, ligado: true, pausa: null, pactos }] } });
    await W.avancar(500);
    assert(!W.H.TR.pend && !W.H.TR.agindo, 'a resposta certa não encerrou');
    assert(/treinador: Selo ligado/.test(logTxt(W)), 'resultado: ' + logTxt(W).split('\n').slice(-2).join(' | '));
});
t('Progresso (rodapé das sessões): "copiar JSON" com a área de transferência bloqueada — a caixa fica no repinte', async () => {
    const W = criarMundo({ ls: comAba('treinador') });
    await W.avancar(0);
    W.el('tb-exportar').click();
    await W.avancar(0);
    assert.strictEqual(W.clip.escritos.length, 1, 'não tentou a área de transferência');
    let cx = W.el('tb-exportar-caixa');
    assert(cx, 'a caixa não apareceu');
    assert(/"sessoes"/.test(cx.value), 'a caixa não tem o JSON');
    assert(/área de transferência bloqueada/.test(W.html()), 'o aviso de bloqueio não aparece');
    assert(/área de transferência bloqueada/.test(logTxt(W)), 'resultado não registrado');
    W.doc.activeElement = W.doc.body;
    const ws = new W.window.WebSocket('wss://jogo');
    ws.emitir({ type: 'welcome', data: {} });                // repinte com a caixa aberta
    await W.avancar(4000);
    cx = W.el('tb-exportar-caixa');
    assert(cx && /"sessoes"/.test(cx.value), 'a caixa sumiu (ou ficou vazia) no repinte');
    W.el('tb-exportar-fechar').click();
    await W.avancar(0);
    assert(!W.el('tb-exportar-caixa'), '"fechar" não fechou');
});

t('Log: mensagem maliciosa escapada; sem mudança o Log não é reescrito', async () => {
    const W = criarMundo({ ls: comAba('log', { tb_helper_log: JSON.stringify([{ t: 1759149000000, msg: 'hunt memorizada: ' + XSS(11), tipo: 'ok' }]) }) });
    await W.avancar(0);
    const lg = W.el('tb-log');
    assert(lg, 'Log não montou');
    semXss(lg._html, 'Log');
    assert(/&lt;img src=x/.test(lg._html));
    const s0 = lg.sets;
    await W.avancar(8000);
    const ws = new W.window.WebSocket('wss://jogo');
    ws.emitir({ type: 'welcome', data: {} });
    await W.avancar(0);
    assert(lg.isConnected, 'o #tb-log foi recriado sem mudança');
});

/* 2.34.4 — dono, 29/10: "a tela ficou gigante e complicada; os nomes do que sugeriu comprar ficaram gigantes" */
t('Sobreviver compacta: plano em 1 linha por item, trocas/consumíveis/Mercado em linhas com nome curto e detalhe no title; no máximo 8 compras', async () => {
    const W = criarMundo({ ls: comAba('sobreviver', { tb_helper_hunt_id: '34', tb_helper_sb_alvo: '"hunt:34"' }) });
    await W.avancar(0);
    const H = W.H, SB = H.SB;
    const F = (r, ...at) => ({ raridade: r, atributos: at.map(([id, valor]) => ({ id, valor })) });
    const peca = (iid, nome, slot, forja, origem) => ({ iid, nome, slot, attrs: { slot, armor: 8 }, forja: Object.assign(F(2, ['resist_fisica', 2], ['regen_mana', 1.2]), forja || {}), origem: origem || 'corpo' });
    const longo = 'Calça Mítica do Guardião da Montanha Eterna ' + XSS(3);
    SB.ctx = null; SB.medido = false;
    SB.plano = [{ chave: 'medida', nivel: 'av', titulo: 'Sem medição deste alvo', texto: 'texto longo da medida '.repeat(8) },
                { chave: 'prey', nivel: 'ruim', titulo: 'Prey de DEFESA no Cavaleiro', texto: 'cada estrela tira 4 %' },
                { chave: 'lure', nivel: 'ok', titulo: 'Lure baixo primeiro', texto: 'entre na lure 1 ou 2' }];
    SB.res = { porVoc: { KNIGHT: { legs: { atual: peca('a', longo, 'legs'), melhor: null, ganho: 2 } }, PALADIN: {}, SORCERER: {}, DRUID: {} } };
    SB.cons = [{ voc: 'DRUID', slot: 'ring', peca: peca('c', 'might ring', 'ring', { raridade: 0, atributos: [] }, 'depósito'), ganho: 1.4 }];
    Object.assign(SB.cons[0].peca.attrs, { charges: 20 });
    const oferta = (n) => ({ voc: 'SORCERER', slot: 'legs', orderId: 'o' + n, nome: longo + ' ' + n, preco: 1000 * n, ganho: 10 - n / 10, recomendada: true, cabe: n !== 2, refino: n === 1 ? 3 : 0, fontes: [{ id: 'resist_fisica', pt: 2.2 }], vendedor: 'Fulano' });
    SB.mercado = { porVoc: { SORCERER: { legs: { ofertas: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(oferta) } } } };
    new W.window.WebSocket('wss://jogo').emitir({ type: 'welcome', data: {} }); // repinta
    await W.avancar(0);
    const h = W.html(), sb = h.slice(h.indexOf('id="tb-sb"'));
    semXss(h, 'Sobreviver');
    assert.strictEqual((sb.match(/class="tb-sb-it"/g) || []).length, 3, 'plano: uma linha por item');
    assert(/tb-sb-it" title="texto longo da medida/.test(sb) && /⚠<\/span> Sem medição/.test(sb) && /✗<\/span> Prey de DEFESA/.test(sb) && /✓<\/span> Lure baixo/.test(sb), 'plano: ícone + título, texto no title');
    assert(/data-k="sb-plano-pq"/.test(sb) && !/<table/.test(sb), 'detalhes atrás de "por quê"; sem tabela');
    assert(/tb-sb-q" title="Cavaleiro">Cav · calça<\/span>/.test(sb), 'quem: abreviado com o nome inteiro no title');
    assert(/tb-sb-nome" style="max-width:120px" title="Calça Mítica[^"]*· Raro · [0-9,]+ pt · regen mana 1,2 = [0-9,]+ pt, armor 8 = [0-9,]+ pt, resist física 2 = [0-9,]+ pt"/.test(sb), 'troca: nome com reticências e o detalhe (raridade, pt, linhas) no title');
    assert(/Dru · anel<\/span>[\s\S]{0,400}20 cargas/.test(sb), 'consumível em linha com as cargas');
    assert.strictEqual((sb.match(/data-sb-comprar=/g) || []).length, 8, 'Mercado: no máximo 8 compras');
    assert(/as 8 melhores de 10/.test(sb), 'diz quantas ficaram de fora');
    assert(/data-sb-comprar="o2" disabled title="sem ouro para esta"/.test(sb), 'sem ouro: botão desligado com o motivo no title');
    assert(/tb-sb-nome" style="max-width:130px" title="Calça Mítica[^"]*\+3 · 1\.000 de ouro · \+9,9 pt · resist física 2,2 pt · Fulano"><b>Calça Mítica/.test(sb), 'compra: nome curto, detalhe no title');
    assert(sb.length < 14000, 'tela compacta: ' + sb.length + ' chars');
});
/* 2.45.3 — celular: a Magia acha o mapa pelo socket (hunt_started/resume), sem a tela do computador */
t('Magia acha a caçada de agora pelo socket (hunt_started + frame), sem escolha manual e sem a tela do computador; na cidade sem hunt, não inventa', async () => {
    const W = criarMundo({ ls: comAba('magia', {}) });
    await W.avancar(0);
    const ws = new W.window.WebSocket('wss://jogo');
    ws.emitir({ type: 'hunt_started', data: { huntId: 34 } });
    ws.emitir(frame());
    await W.avancar(0); await W.avancar(2500);
    assert(W.H.huntAtual() && W.H.huntAtual().id === 34, 'huntAtual = 34 pelo socket');
    const h = W.html(), alvo = HUNT_MAL.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    assert(h.includes(alvo) || h.includes(HUNT_MAL.replace(/</g, '&lt;').replace(/>/g, '&gt;')), 'a Magia mostra a caçada 34 vinda do socket; tela: ' + h.replace(/<style[\s\S]*?<\/style>/g, '').slice(0, 700));
    /* fora da caçada (ended) o socket zera o huntId: a fonte "caçada de agora" some (o que a tela ainda mostra é palpite por título, como antes) */
    ws.emitir({ type: 'ended', data: { summary: { reason: 'stop', huntId: 34 } } });
    await W.avancar(3000);
    assert.strictEqual(W.H.estadoWS().huntId, null, 'ended zera a caçada do socket');
});
t('sobe sem exceção e sem erro de timer em nenhuma aba', async () => {
    for (const aba of ['estado', 'magia', 'equip', 'treinador', 'sobreviver', 'log']) { // 2.34.2: Sobreviver também (o Evento saiu na 2.42.0)
        const W = criarMundo({ ls: comAba(aba, { tb_helper_hunt_id: '34', tb_helper_sb_alvo: '"hunt:34"' }) });
        await W.avancar(0); await W.avancar(5000);
        assert(!W.errosTimer.length, aba + ': timer estourou: ' + W.errosTimer.join(' | '));
        assert(!W.avisos.some(a => /ERRO|falhou em desenhar/.test(a)), aba + ': ' + W.avisos.filter(a => /ERRO|falhou/.test(a)).join(' | '));
        assert(!/falha em desenhar a tela/.test(logTxt(W)), aba + ': ' + logTxt(W));
        if (aba === 'sobreviver') { const h = W.html(); assert(/O QUE VESTIR PARA AGUENTAR/.test(h) && /id="tb-sb-alvo"/.test(h) && /todos os mapas/.test(h) && /Clique em O QUE VESTIR/.test(h), 'Sobreviver: botão, seletor de alvo e dica'); }
    }
});

rodar();
