// Roda: node testes/autohunt.test.js
// v2.11 — Auto Hunt + Scan. Três partes:
//  1. funções puras (@@AUTOHUNT-PURO): o que desmarcar na venda, por que o gatilho não
//     dispara, retomada do F5, veredito do Scan, `ended` no Scan;
//  2. a venda no NPC (@@AUTOHUNT-VENDA) contra um painel de venda FALSO (o formato real de
//     sell-check-<item> nunca foi visto logado — o painel falso segue o TIBIDLE.md §13);
//  3. o script INTEIRO num vm com um servidor de socket falso: morte no meio do Scan
//     (para, grava a parcial sem apagar o resultado bom, devolve os kits, não reentra)
//     e parar pelo botão (volta para o mapa e o lure de antes).
// Catálogos públicos em testes/fixtures (imbuements.json, venda-itens.json, itens.json).
const fs = require('fs'), path = require('path'), assert = require('assert'), vm = require('vm');
const raiz = path.join(__dirname, '..');
const ARQ = path.join(raiz, 'tibidle-helper.user.js');
const src = fs.readFileSync(ARQ, 'utf8');
const trecho = (a, b) => { const i = src.indexOf(a), f = src.indexOf(b); assert(i > 0 && f > i, 'marcador ausente: ' + a); return src.slice(i, f); };
const le = (p) => JSON.parse(fs.readFileSync(path.join(raiz, p), 'utf8'));
const IMBU = le('testes/fixtures/imbuements.json');
const VENDA = le('testes/fixtures/venda-itens.json').itens;
const ITENS = le('testes/fixtures/itens.json').itens;
const BASE = {}; for (const [n, it] of Object.entries(Object.assign({}, ITENS, VENDA))) BASE[n] = { id: it.id, attrs: it.attrs || {}, sell: it.sell || 0 };
const IDS = {}; for (const [n, b] of Object.entries(BASE)) IDS[n] = b.id;

const PURO = trecho('/* @@AUTOHUNT-PURO-INICIO */', '/* @@AUTOHUNT-PURO-FIM */');
const P = new Function(PURO + '\nreturn { normNomeItem, ehEquipamento, materiaisDoCatalogo, escolherDesmarcar, NUNCA_VENDER_OUTFIT, estadoMarcado, motivoNaoDisparaPuro, avisoInvasaoPuro, saiuSozinhaPuro, deveRetomarCiclo, CICLO_PENDENTE_MS, ciclosNaUltimaHora, encerramentoNoScan, mesclarResultadoScan, segundosDaJanela, ouroBase, xpBase, vereditosScan, fimDoScan };')();

let n = 0;
const falhas = [];
const t = async (nome, fn) => { try { await fn(); n++; console.log('ok  ', nome); } catch (e) { falhas.push(nome); console.log('FAIL', nome, '\n   ', e && e.stack ? e.stack.split('\n').slice(0, 3).join('\n    ') : e); process.exitCode = 1; } };

(async () => {
    await t('aviso da Invasão: 60 s à vista e fecha só com automação ligada', () => {
        const a = P.avisoInvasaoPuro({ aberta: true, desde: 0, agora: 1000, ligado: true });
        assert.deepStrictEqual(a, { desde: 1000, fechar: false });
        assert.strictEqual(P.avisoInvasaoPuro({ aberta: true, desde: 1000, agora: 60000, ligado: true }).fechar, false);
        assert.strictEqual(P.avisoInvasaoPuro({ aberta: true, desde: 1000, agora: 61000, ligado: true }).fechar, true);
        assert.strictEqual(P.avisoInvasaoPuro({ aberta: true, desde: 1000, agora: 999999, ligado: false }).fechar, false);
        assert.deepStrictEqual(P.avisoInvasaoPuro({ aberta: false, desde: 1000, agora: 999999, ligado: true }), { desde: 0, fechar: false });
    });
/* ------------------------------------------------------------------ 1. puras */
const MATS = P.materiaisDoCatalogo(IMBU);
const nomesNorm = {}; for (const k of Object.keys(IDS)) { nomesNorm[P.normNomeItem(k)] = k; nomesNorm[String(IDS[k])] = k; }
const prot = (x) => Object.assign({ equip: true, imbu: true, lista: [], materiais: MATS, nomes: nomesNorm, base: BASE }, x);

await t('equipamento = tem lugar no corpo (/item/info); munição e produto de criatura não', () => {
    for (const nome of ['elvish bow', 'leather boots', 'chain armor', 'life ring', 'wolf tooth chain', 'spellbook', 'crossbow']) assert(P.ehEquipamento(BASE[nome]), nome + ' devia ser equipamento');
    for (const nome of ['arrow', 'sniper arrow', 'goblin ear', 'vampire teeth', 'small axe', 'white mushroom', 'gold coin']) assert(!P.ehEquipamento(BASE[nome]), nome + ' não é equipamento');
});
await t('materiais de imbuement saem do imbuements.json real', () => {
    assert(MATS.length >= 20, 'poucos materiais: ' + MATS.length);
    for (const m of ['vampire teeth', 'bloody pincers', 'rope belt', 'piece of dead brain']) assert(MATS.includes(m), m + ' devia ser material');
    assert(!MATS.includes('gold coin') && !MATS.includes('goblin ear'), 'gold coin/goblin ear não são material');
});
await t('2.35.8 itens de outfit/montaria (Hugo/Palomino) ficam sempre, com ou sem "nunca vender" equipamento/imbuement; maiúscula não importa', () => {
    for (const o of [prot(), prot({ equip: false, imbu: false })]) {
        const r = P.escolherDesmarcar(['wolf paw', 'Draken Crest', "Wayfarer's Map", 'goblin ear'].map(nome => ({ nome })), o);
        const g = Object.fromEntries(r.guardar.map(x => [x.nome, x.motivo]));
        assert(/outfit\/montaria/.test(g['wolf paw']) && /outfit\/montaria/.test(g['Draken Crest']) && /outfit\/montaria/.test(g["Wayfarer's Map"]), JSON.stringify(g));
        assert.deepStrictEqual(r.vender, ['goblin ear']);
    }
    assert(P.NUNCA_VENDER_OUTFIT.length === 22 && P.NUNCA_VENDER_OUTFIT.includes('vibrant egg') && P.NUNCA_VENDER_OUTFIT.includes('bunch of troll hair'), 'os 12 do Hugo + 10 do Palomino');
});
await t('venda do ciclo de 21:3x: elvish bow e leather boots ficam; lixo vende', () => {
    const linhas = ['elvish bow', 'leather boots', 'goblin ear', 'orc tooth', 'vampire teeth', 'white mushroom', 'chain armor', 'arrow', 'small_axe', 'cenoura mágica'].map(nome => ({ nome }));
    const r = P.escolherDesmarcar(linhas, prot({ lista: ['White Mushroom'] }));
    const g = Object.fromEntries(r.guardar.map(x => [x.nome, x.motivo]));
    assert(/equipamento/.test(g['elvish bow']) && /equipamento \(feet\)/.test(g['leather boots']) && /equipamento/.test(g['chain armor']), 'equipamento não guardado: ' + JSON.stringify(g));
    assert.strictEqual(g['vampire teeth'], 'material de imbuement');
    assert.strictEqual(g['white mushroom'], 'sua lista', 'lista do dono ignora maiúscula');
    assert(/não reconhecido/.test(g['cenoura mágica']), 'item desconhecido fica guardado por segurança');
    assert.deepStrictEqual(r.vender.sort(), ['arrow', 'goblin ear', 'orc tooth', 'small axe'], 'vende só o lixo (slug small_axe resolvido): ' + r.vender);
});
await t('venda: sell-check-<id> numérico também resolve; proteções desligadas vendem', () => {
    const r = P.escolherDesmarcar([{ nome: '7438' }, { nome: '11539' }], prot());
    assert.deepStrictEqual(r.guardar.map(x => x.nome), ['elvish bow']);
    assert.deepStrictEqual(r.vender, ['goblin ear']);
    const r2 = P.escolherDesmarcar([{ nome: 'elvish bow' }, { nome: 'vampire teeth' }, { nome: 'cenoura' }], prot({ equip: false, imbu: false }));
    assert.strictEqual(r2.guardar.length, 0, 'tudo desligado → nada guardado');
    const r3 = P.escolherDesmarcar([{ nome: 'elvish bow' }], prot({ base: {} }));
    assert(/sem dados/.test(r3.guardar[0].motivo), '/item/info falhou → guarda');
});
await t('2.11.7: nome do catálogo em outra caixa ("wild honey" × "Wild Honey") e NPC que paga 0', () => {
    /* ao vivo, 29/09: items-by-name tem "wild honey", o /item/info devolve "Wild Honey"
     * e o NPC paga 0 — "vender" jogava fora um item de ~40 no Mercado */
    const o = { equip: true, imbu: false, lista: [], materiais: [], nomes: { 'wild honey': 'wild honey', 'grave flower': 'grave flower' },
                base: { 'Wild Honey': { attrs: { weight: 50 }, sell: 0 }, 'grave flower': { attrs: { weight: 30 }, sell: 25 } } };
    const r = P.escolherDesmarcar([{ nome: 'Wild Honey' }, { nome: 'grave flower' }], o);
    assert(r.guardar.length === 1 && /paga 0/.test(r.guardar[0].motivo), 'mel deveria ficar guardado por pagar 0: ' + JSON.stringify(r.guardar));
    assert.deepStrictEqual(r.vender, ['grave flower']);
});
await t('estado da caixa de marcar do painel', () => {
    const el = (o) => Object.assign({ tagName: 'DIV', className: '', textContent: '', getAttribute: () => null, querySelector: () => null }, o);
    assert.strictEqual(P.estadoMarcado(el({ tagName: 'INPUT', checked: false })), false);
    assert.strictEqual(P.estadoMarcado(el({ querySelector: () => ({ checked: true }) })), true);
    assert.strictEqual(P.estadoMarcado(el({ getAttribute: k => k === 'aria-checked' ? 'false' : null })), false);
    assert.strictEqual(P.estadoMarcado(el({ className: 's-sell-check s-sell-check--on' })), true);
    assert.strictEqual(P.estadoMarcado(el({ className: 's-sell-check s-sell-check--off' })), false);
    assert.strictEqual(P.estadoMarcado(el({ textContent: '✓' })), true);
    assert.strictEqual(P.estadoMarcado(el({ className: 's-sell-check' })), null, 'sem pista → null (quem decide é o total)');
    // formato real do jogo (Diagnóstico ao vivo, 29/09): <span class="s-sellp-check" data-testid="sell-check-<nome>">✓</span>
    const real = (txt) => el({ tagName: 'SPAN', className: 's-sellp-check', textContent: txt, getAttribute: k => k === 'data-testid' ? 'sell-check-silver brooch' : null });
    assert.strictEqual(P.estadoMarcado(real('✓')), true, 'caixa real marcada');
    assert.strictEqual(P.estadoMarcado(real('')), false, 'caixa real sem ✓ = desmarcada');
});
const pronto = { on: true, huntId: 5, boss: false, scan: null, ciclo: false, trava: null, aprendendo: false, outraAba: false, emHunt: true, modal: false, resta: 0, noLimite: true };
await t('motivoNaoDispara: pronto dispara; boss, Scan ocupado, ciclo e trava seguram', () => {
    assert.strictEqual(P.motivoNaoDisparaPuro(pronto), '');
    assert.strictEqual(P.motivoNaoDisparaPuro(Object.assign({}, pronto, { noLimite: false })), null);
    assert.strictEqual(P.motivoNaoDisparaPuro(Object.assign({}, pronto, { boss: true })), 'boss em andamento');
    assert(/Sobreviv/.test(P.motivoNaoDisparaPuro(Object.assign({}, pronto, { partida: true }))));
    assert.strictEqual(P.motivoNaoDisparaPuro(Object.assign({}, pronto, { scan: 'Scan terminando/restaurando' })), 'Scan terminando/restaurando', 'Scan desligado mas ainda indo para o melhor mapa');
    assert.strictEqual(P.motivoNaoDisparaPuro(Object.assign({}, pronto, { ciclo: true })), 'ciclo em andamento');
    assert.strictEqual(P.motivoNaoDisparaPuro(Object.assign({}, pronto, { trava: 'troca de mapa' })), 'troca de mapa em andamento');
    assert(/trava de 5 min/.test(P.motivoNaoDisparaPuro(Object.assign({}, pronto, { resta: 42000 }))));
    assert.strictEqual(P.motivoNaoDisparaPuro(Object.assign({}, pronto, { on: false, boss: true })), 'chave desligada');
});
await t('o jogo encerrou sozinho (12 h / Auto Exit de mochila): o Auto Hunt segue; parada do dono, morte, outro mapa e ciclo já feito não', () => {
    const agora = 1e12, b = { en: { t: agora - 60000, huntId: 5, reason: 'expired', boss: null }, voltar: true, huntId: 5, best: false, emHunt: false, agora, ultimoCiclo: 0 };
    const com = (x, en) => P.saiuSozinhaPuro(Object.assign({}, b, x, { en: Object.assign({}, b.en, en) }));
    assert.strictEqual(com(), true); assert.strictEqual(com({}, { reason: 'cap_full' }), true);
    for (const reason of ['stop', 'death', 'no_gold', 'level_cap', 'victory', null]) assert.strictEqual(com({}, { reason }), false, String(reason));
    assert.strictEqual(com({}, { huntId: 7 }), false); assert.strictEqual(com({}, { boss: 'X' }), false); assert.strictEqual(com({ voltar: false }), false);
    assert.strictEqual(com({ best: true }), false); assert.strictEqual(com({ ultimoCiclo: agora - 1000 }), false); assert.strictEqual(com({}, { t: agora - 16 * 60000 }), false);
    assert.strictEqual(P.saiuSozinhaPuro(Object.assign({}, b, { en: null })), false);
    assert.strictEqual(P.motivoNaoDisparaPuro(Object.assign({}, pronto, { emHunt: false, noLimite: false, saiuSozinha: true })), '');
    assert(/fora da caçada/.test(P.motivoNaoDisparaPuro(Object.assign({}, pronto, { emHunt: false }))));
});
await t('esperarQue: prazo vencido dentro do sono (aba em 2º plano) ainda olha uma última vez', async () => {
    const E = new Function('dorme', trecho('async function esperarQue(', '/* @@ARMAZEM-INICIO') + 'return esperarQue;');
    let feito = false;
    assert.strictEqual(await E(async () => { await new Promise(r => setTimeout(r, 30)); feito = true; })(() => feito, 5, 1), true);
    assert.strictEqual(await E(async () => { await new Promise(r => setTimeout(r, 10)); })(() => false, 5, 1), null);
});
await t('F5: retoma só com ciclo_pendente recente (< 10 min) e chave ligada', () => {
    const a = { on: true, huntId: 5 }, agora = 1e12;
    assert.strictEqual(P.deveRetomarCiclo(a, null, agora), false, 'sem marca = o dono ficou na cidade');
    assert.strictEqual(P.deveRetomarCiclo(a, { t: agora - 60000 }, agora), true);
    assert.strictEqual(P.deveRetomarCiclo(a, { t: agora - P.CICLO_PENDENTE_MS - 1 }, agora), false, 'marca velha');
    assert.strictEqual(P.deveRetomarCiclo(a, { t: agora + 60000 }, agora), false, 'relógio torto');
    assert.strictEqual(P.deveRetomarCiclo({ on: false, huntId: 5 }, { t: agora }, agora), false);
    assert.strictEqual(P.deveRetomarCiclo({ on: true, huntId: null }, { t: agora }, agora), false);
});
await t('alarme: conta só ciclos automáticos da última hora', () => {
    const agora = 1e12, h = [{ origem: 'auto', t: agora - 5 * 60000 }, { origem: 'auto', t: agora - 20 * 60000 }, { origem: 'venda', t: agora - 10 * 60000 }, { origem: 'auto', t: agora - 61 * 60000 }];
    assert.strictEqual(P.ciclosNaUltimaHora(h, agora), 2);
});
await t('veredito do Scan: xp raw decide, suja e outro nível ficam fora, erro some', () => {
    const r = (o) => Object.assign({ id: o.id, title: 'M' + o.id, nivel: 62, suja: false, erro: null, ouroH: 1000, estavelH: 800 }, o);
    const todos = [
        r({ id: 1, xpH: 120000, xpRawH: 80000 }),            // boost/prey inflou o xp
        r({ id: 2, xpH: 100000, xpRawH: 95000 }),
        r({ id: 3, xpH: 200000, xpRawH: 190000, suja: true }),
        r({ id: 4, xpH: 150000, xpRawH: 150000, nivel: 50 }),
        r({ id: 5, xpH: 90000, xpRawH: 88000, nivel: 61 }),  // ±2: compete
        r({ id: 6, xpH: 91000 }),                             // resultado antigo sem raw: usa xp
        r({ id: 7, xpH: 300000, erro: 'morreu (death)' })
    ];
    const v = P.vereditosScan(todos, 62);
    assert.strictEqual(v.topXp.id, 2, 'melhor XP pelo raw, não pelo xp com boost');
    assert(!v.lista.some(x => x.id === 7), 'resultado com erro não entra na lista');
    const por = Object.fromEntries(v.lista.map(x => [x.id, x]));
    assert.strictEqual(por[3].fora, 'suja'); assert.strictEqual(por[3].veredito, 'suja (mochila)');
    assert.strictEqual(por[4].fora, 'nivel'); assert(/outro nível \(50\)/.test(por[4].veredito));
    assert.strictEqual(por[5].fora, null, 'nível 61 com referência 62 compete');
    assert(por[1].pXp < 90 && !/XP|Os dois/.test(por[1].veredito), '80k raw é < 90% de 95k: ' + por[1].veredito);
    assert.strictEqual(por[2].veredito, 'Os dois', 'melhor raw e ouro igual aos outros');
    assert.deepStrictEqual(v.rank.map(x => x.id).sort(), [1, 2, 5, 6]);
    assert.strictEqual(v.lista[v.lista.length - 1].fora != null, true, 'fora do ranking vai para o fim');
    const semRef = P.vereditosScan(todos, null);
    assert.strictEqual(semRef.nivelRef, 62, 'sem nível conhecido usa o maior medido');
});
await t('ended no Scan: stop do próprio Scan é esperado; morte e fim por fora são falha', () => {
    assert.strictEqual(P.encerramentoNoScan({ ativo: true, esperado: true, reason: 'stopped' }), null);
    assert.strictEqual(P.encerramentoNoScan({ ativo: false, esperado: false, reason: 'death' }), null);
    const m = P.encerramentoNoScan({ ativo: true, esperado: false, reason: 'party_dead' });
    assert(m.falha && m.morte && m.motivo === 'morreu (party_dead)', JSON.stringify(m));
    const e = P.encerramentoNoScan({ ativo: true, esperado: false, reason: 'auto_exit' });
    assert(e.falha && !e.morte && e.motivo === 'encerrou (auto_exit)');
    assert.strictEqual(P.encerramentoNoScan({ ativo: true, esperado: false }).motivo, 'encerrou');
});
await t('falha não apaga resultado bom anterior', () => {
    const bom = { id: 5, xpH: 50000, erro: null, t: 1 }, ruim = { id: 5, xpH: 1200, erro: 'morreu (death) — parcial de 1 min', t: 2, seg: 70 };
    const x = P.mesclarResultadoScan(bom, ruim);
    assert.strictEqual(x.xpH, 50000); assert.strictEqual(x.erro, null); assert(/morreu/.test(x.ultimaFalha.erro)); assert.strictEqual(x.ultimaFalha.seg, 70);
    assert.strictEqual(P.mesclarResultadoScan(undefined, ruim), ruim, 'sem anterior, a falha aparece');
    assert.strictEqual(P.mesclarResultadoScan(bom, { id: 5, xpH: 60000, erro: null }).xpH, 60000, 'medida boa nova substitui');
});
await t('janela pelo elapsedMs do analisador; relógio da página só de reserva', () => {
    assert.strictEqual(P.segundosDaJanela(305000, 5000, 999), 300);
    assert.strictEqual(P.segundosDaJanela(5000, 5000, 42), 42, 'analisador parado → página');
    assert.strictEqual(P.segundosDaJanela(undefined, undefined, 0), 1);
});
await t('ao terminar: "ficar" só vale se escolhido; padrão volta como estava', () => {
    assert.strictEqual(P.fimDoScan({}), 'voltar');
    assert.strictEqual(P.fimDoScan({ fim: 'ficar' }), 'voltar', 'config antiga com o padrão ficar');
    assert.strictEqual(P.fimDoScan({ fim: 'ficar', fimEscolhido: true }), 'ficar');
    assert.strictEqual(P.fimDoScan({ fim: 'xp' }), 'xp');
});

/* ------------------------------------------------------- 2. venda contra painel falso */
const NOMES_SRC = trecho('/* @@NOMES-PURO-INICIO', '/* @@NOMES-PURO-FIM */');
const VENDA_SRC = trecho('/* @@AUTOHUNT-VENDA-INICIO */', '/* @@AUTOHUNT-VENDA-FIM */');
function montarVenda(itens, opc) {
    opc = opc || {};
    const J = { itens: itens.map(i => Object.assign({ marcado: true }, i)), ouro: 1000, aberto: false, confirmou: false, vendidos: null, logs: [] };
    const total = () => J.itens.filter(i => i.marcado).reduce((s, i) => s + i.valor, 0);
    const el = (testid, o) => Object.assign({ isConnected: true, tagName: 'DIV', className: '', textContent: '', getAttribute: k => (k === 'data-testid' ? testid : null),
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 10, height: 10 }), dispatchEvent() { }, click() { }, querySelector: () => null }, o);
    const idDe = opc.testid || (nome => 'sell-check-' + nome);
    const checks = J.itens.map(i => {
        const e = el(idDe(i.nome));
        e.getAttribute = k => k === 'data-testid' ? idDe(i.nome) : (k === 'aria-checked' && !opc.semEstado ? String(i.marcado) : null);
        e.click = () => { if (!(opc.ignora || []).includes(i.nome)) i.marcado = !i.marcado; };
        return e;
    });
    const totalEl = el('sell-total'); Object.defineProperty(totalEl, 'textContent', { get: () => (opc.totalTravado != null ? opc.totalTravado : total()).toLocaleString('pt-BR') });
    const confirm = el('sell-confirm'); Object.defineProperty(confirm, 'disabled', { get: () => total() === 0 });
    confirm.click = () => { J.confirmou = true; J.vendidos = J.itens.filter(i => i.marcado).map(i => i.nome); J.ouro += total(); J.aberto = false; };
    const doc = {
        'actionbar-selling': el('actionbar-selling', { click: () => { J.aberto = true; } }),
        'sell-cancel': el('sell-cancel', { click: () => { J.aberto = false; } })
    };
    const tid = (k) => {
        if (k === 'sell-panel') return J.aberto ? el('sell-panel') : null;
        if (k === 'sell-total') return J.aberto ? totalEl : null;
        if (k === 'sell-confirm') return J.aberto ? confirm : null;
        if (k === 'hud-gold') return { textContent: String(J.ouro) };
        if (k === 'confirm-ok') return null;
        return doc[k] || null;
    };
    const $$ = (sel) => {
        if (!J.aberto) return [];
        return sel.split(',').flatMap(s => {
            const pre = s.match(/\[data-testid\^="([^"]+)"\]/), eq = s.match(/\[data-testid="([^"]+)"\]/);
            const lista = opc.semLinhas ? [] : checks;
            if (pre) return lista.filter(c => c.getAttribute('data-testid').startsWith(pre[1]));
            if (eq) return lista.filter(c => c.getAttribute('data-testid') === eq[1]);
            return [];
        });
    };
    const autoHunt = () => Object.assign({ nvEquip: true, nvImbu: true, nuncaVender: [] }, opc.ah || {});
    const MEM = {};
    /* 2.30.0: o teto era 400 ms e o teste da venda falhava com a máquina carregada (CI e local) */
    const esperarQue = async (fn, timeoutMs) => { const fim = Date.now() + Math.min(timeoutMs, 1500); while (Date.now() < fim) { try { const v = fn(); if (v) return v; } catch (e) { } await new Promise(r => setTimeout(r, 3)); } return null; };
    const F = new Function('ctx', `
        const { tid, $$, autoHunt, esperarQue, J, IDS, BASE, IMBU, MEM, opc } = ctx;
        const dorme = async () => {}; const log = (m, tipo) => J.logs.push((tipo || 'info') + ': ' + m);
        const ler = (k, p) => (k in MEM ? MEM[k] : p), guardar = (k, v) => { MEM[k] = v; };
        if (opc.pinos) MEM.inv_pinos = opc.pinos;
        const buscarJSON = async (c) => { if (opc.semRede) throw new Error('offline'); if (/imbuements/.test(c)) return IMBU; throw new Error('404 ' + c); };
        const buscarAsset = (arq) => buscarJSON("/assets/v170/" + arq);
        const idsPorNome = async () => { if (opc.semRede) throw new Error('offline'); return IDS; };
        const basePorNome = async (nomes) => BASE;
        const cliqueCompleto = (e) => e.click();
        const lerOuroNum = () => J.ouro;
        class MouseEvent { constructor(t) { this.type = t; } } class PointerEvent extends MouseEvent { }
        /* 2.36.1 — a cópia Comum do equipamento sai pelo socket depois do painel (venderEquipComunsSocket) */
        const falhou = (onde, e) => J.logs.push('erro: ' + onde + ': ' + (e && e.message));
        const socketAberto = () => !!opc.socket, frameFresco = () => false, EQUIP = { res: opc.equipRes || null }, MK = {}, escolhasEquip = () => opc.escolhas || [];
        const lerShellFibra = () => (opc.socket ? { bag: opc.socket.bag, bagInstances: opc.socket.inst } : null);
        const mkPedir = async (tipo, d) => { J.socket = (J.socket || []).concat([{ tipo, d }]); const rec = opc.recusa && opc.recusa(d.items); if (rec) return rec; return { data: { goldCredited: 77 * d.items.length } }; };
        const estaProtegida = (p) => (opc.cadeado || []).includes(p.iid), mkMin = s => String(s || '').toLowerCase(), mkFmt = String, mkErroTexto = String;
        const RAR_PT = ['Comum', 'Incomum', 'Raro', 'Épico'], POTENCIA_BASE_ALTA = 400, RARIDADE_BASE_FORJA = 3, potenciaDe = p => Number(p.forja.potenciaBase) || 0;
        ${NOMES_SRC}
        const NOMES = nomesCriar(); if (opc.dic) NOMES.carregar(opc.dic);
        ${PURO}
        ${VENDA_SRC}
        return { venderNoNpc };
    `);
    return { J, venderNoNpc: F({ tid, $$, autoHunt, esperarQue, J, IDS, BASE, IMBU, MEM, opc }).venderNoNpc };
}
const loteIncidente = () => [{ nome: 'elvish bow', valor: 200 }, { nome: 'leather boots', valor: 2 }, { nome: 'goblin ear', valor: 20 * 7 }, { nome: 'orc tooth', valor: 150 * 3 }, { nome: 'vampire teeth', valor: 275 * 4 }, { nome: 'white mushroom', valor: 12 }];

await t('venda: desmarca equipamento, material e a lista do dono; vende o resto', async () => {
    const V = montarVenda(loteIncidente(), { ah: { nuncaVender: ['white mushroom'] } });
    const r = await V.venderNoNpc();
    assert(r.ok && !r.erro, JSON.stringify(r));
    assert.deepStrictEqual(V.J.vendidos.sort(), ['goblin ear', 'orc tooth']);
    assert.strictEqual(r.total, 140 + 450, 'o total vendido é só o do lixo');
    assert.deepStrictEqual(r.guardados.map(g => g.nome).sort(), ['elvish bow', 'leather boots', 'vampire teeth', 'white mushroom']);
});
/* 2.77.0 — desde 15/12 o data-testid da venda traz o CÓDIGO do item (sell-check-<uuid>) */
const COD = {}; loteIncidente().forEach((i, k) => { COD[i.nome] = '00000000-0000-4000-8000-' + String(k).padStart(12, '0'); });
const DIC_VENDA = { porNome: COD, porUuid: Object.fromEntries(Object.entries(COD).map(([nm, u]) => [u, nm])) };
await t('venda (2.77.0): com o código no lugar do nome, a lista "nunca vender" continua valendo', async () => {
    const V = montarVenda(loteIncidente(), { ah: { nuncaVender: ['white mushroom'] }, testid: nome => 'sell-check-' + COD[nome], dic: DIC_VENDA });
    const r = await V.venderNoNpc();
    assert(r.ok && !r.erro, JSON.stringify(r));
    assert.deepStrictEqual(V.J.vendidos.sort(), ['goblin ear', 'orc tooth']);
});
await t('venda (2.77.0): sem o dicionário dos nomes, NADA é vendido', async () => {
    const V = montarVenda(loteIncidente(), { testid: nome => 'sell-check-' + COD[nome] });
    const r = await V.venderNoNpc();
    assert(/nomes dos itens/.test(r.erro || ''), JSON.stringify(r)); assert.strictEqual(V.J.vendidos, null);
});
/* 2.36.1 — dono, 30/10: "tem que vender item comum de equipamento, mesmo com potência alta". O painel vende por nome e guarda a linha;
 * depois, pelo socket e com o iid, saem só as cópias Comuns sem refino (potência alta ou não); forjada, refinada, cadeado, a que o Equip
 * usa e a sem forja ficam. Sem o socket, tudo fica no depot como antes. */
await t('venda (2.36.1): o painel guarda o equipamento; depois as cópias Comuns saem pelo socket com o iid, mesmo com potência alta', async () => {
    const inst = [{ iid: 'b1', name: 'Elvish Bow', forja: { raridade: 0, potenciaBase: 480 } }, { iid: 'b2', name: 'Elvish Bow', forja: { raridade: 1, potenciaBase: 90 } },
                  { iid: 'b3', name: 'Elvish Bow', forja: { raridade: 0, refino: 2 } }, { iid: 'b4', name: 'Elvish Bow', forja: { raridade: 0 } }, { iid: 'b5', name: 'Elvish Bow', forja: { raridade: 0 } },
                  { iid: 'b6', name: 'Elvish Bow' }, { iid: 'l1', name: 'leather boots', forja: { raridade: 0, potenciaBase: 30 } }];
    const V = montarVenda(loteIncidente(), { socket: { bag: { 'Elvish Bow': 6, 'leather boots': 1 }, inst }, cadeado: ['b4'], equipRes: { usadas: ['b5'], reservas: [] } });
    const r = await V.venderNoNpc();
    assert(r.ok && !r.erro, JSON.stringify(r));
    assert.deepStrictEqual(V.J.vendidos.sort(), ['goblin ear', 'orc tooth', 'white mushroom'], 'o painel continua sem vender equipamento');
    assert.strictEqual(V.J.socket.length, 1);
    assert.deepStrictEqual(V.J.socket[0].d.items, [{ name: 'Elvish Bow', count: 1, iid: 'b1' }, { name: 'leather boots', count: 1, iid: 'l1' }], 'só as Comuns sem refino, pelo nome da mochila');
    assert.strictEqual(r.total, 140 + 450 + 12 + 154, 'o total soma o painel e o socket');
    const lg = V.J.logs.join('\n');
    assert(/forjada \(Incomum\)/.test(lg) && /refinada \(\+2\)/.test(lg) && /cadeado/.test(lg) && /o Equip usa/.test(lg) && /sem a forja da cópia/.test(lg) && /equipamento Comum vendido/.test(lg), lg);
    const V2 = montarVenda(loteIncidente(), { socket: { bag: { 'Elvish Bow': 1 }, inst: [{ iid: 'b2', name: 'Elvish Bow', forja: { raridade: 2, potenciaBase: 90 } }] }, ah: { nvEquip: false } });
    const r2 = await V2.venderNoNpc();
    assert(r2.ok && !V2.J.vendidos.includes('elvish bow') && V2.J.socket[0].d.items[0].iid === 'b2', '"nunca vender equipamento" desligado: a forjada fraca vende, mas pela cópia (socket), não pelo nome');
    const V3 = montarVenda(loteIncidente());
    const r3 = await V3.venderNoNpc();
    assert(r3.ok && !V3.J.socket && r3.total === 602 &&/socket do jogo não está à mão/.test(V3.J.logs.join('\n')), 'sem socket: o equipamento fica');
});
/* 2.99.2 — 26/12, ContaB 17:16: uma calça já usada fez o NPC recusar o lote e 56 peças foram para o depósito. Resposta copiada do jogo. */
const COPIA_USADA = (usadas) => (items) => { const x = items.find(i => usadas.includes(i.iid)); return x ? { erro: 'invalid_sale', key: 'server.gate.copiaUsada', params: { iid: x.iid, item: x.name } } : null; };
const comuns = n => Array.from({ length: n }, (_, i) => ({ iid: 'c' + (i + 1), name: 'Elvish Bow', forja: { raridade: 0 } }));
await t('venda (2.99.2): peça usada recusada pelo NPC sai do lote e o resto é vendido', async () => {
    const V = montarVenda(loteIncidente(), { socket: { bag: { 'Elvish Bow': 25 }, inst: comuns(25) }, recusa: COPIA_USADA(['c5', 'c9', 'c23']) });
    const r = await V.venderNoNpc();
    assert(r.ok && !r.erro, JSON.stringify(r));
    assert.deepStrictEqual(V.J.socket.map(x => x.d.items.length), [20, 19, 18, 5, 4], 'só repete o lote recusado, sem a peça usada');
    const aceitos = V.J.socket.filter(x => !COPIA_USADA(['c5', 'c9', 'c23'])(x.d.items)).flatMap(x => x.d.items.map(i => i.iid));
    assert.strictEqual(aceitos.length, 22); assert.strictEqual(new Set(aceitos).size, 22, 'nenhuma peça mandada duas vezes depois de aceita');
    assert.strictEqual(r.total, 140 + 450 + 12 + 77 * 22, 'só soma o que o NPC pagou');
    const lg = V.J.logs.join('\n');
    assert(/equipamento Comum vendido.*22 peça\(s\)/.test(lg) && /3 peça\(s\) já usada\(s\)/.test(lg) && !/fica no depot/.test(lg), lg);
});
await t('venda (2.99.2): só peça usada no lote — nada vendido, sem erro; recusa sem a peça ou de peça fora do lote para como antes', async () => {
    const V = montarVenda(loteIncidente(), { socket: { bag: { 'Elvish Bow': 2 }, inst: comuns(2) }, recusa: COPIA_USADA(['c1', 'c2']) });
    const r = await V.venderNoNpc();
    assert(r.ok && r.total === 602 && V.J.socket.length === 2, JSON.stringify(r)); assert(!/equipamento Comum vendido/.test(V.J.logs.join('\n')), V.J.logs.join('\n'));
    for (const rec of [{ erro: 'invalid_sale', key: 'server.gate.copiaUsada', params: { iid: 'outra' } }, { erro: 'invalid_sale', key: 'server.gate.copiaUsada' }, { erro: 'invalid_sale', key: 'server.gate.foraDaMochila', params: { iid: 'c1' } }, { erro: 'sem_resposta' }]) {
        const W = montarVenda(loteIncidente(), { socket: { bag: { 'Elvish Bow': 3 }, inst: comuns(3) }, recusa: () => rec });
        await W.venderNoNpc();
        assert.strictEqual(W.J.socket.length, 1, 'repetiu sem saber qual peça: ' + JSON.stringify(rec)); assert(/o resto fica no depot/.test(W.J.logs.join('\n')));
    }
});
await t('venda (2.99.2): muitas peças usadas — para de insistir e não segura a party na cidade', async () => {
    const V = montarVenda(loteIncidente(), { socket: { bag: { 'Elvish Bow': 60 }, inst: comuns(60) }, recusa: COPIA_USADA(comuns(60).map(x => x.iid)) });
    const r = await V.venderNoNpc();
    assert(r.ok, JSON.stringify(r)); assert.strictEqual(V.J.socket.length, 30); assert(/recusas demais/.test(V.J.logs.join('\n')), V.J.logs.join('\n'));
});
await t('venda (2.99.7): a peça que o dono comprou/equipou pelo helper não sai, mesmo sem o Equip lido (depois do F5)', async () => {
    const inst = [{ iid: 'b1', name: 'Elvish Bow', forja: { raridade: 0 } }, { iid: 'b2', name: 'Elvish Bow', forja: { raridade: 0 } }];
    const V = montarVenda(loteIncidente(), { socket: { bag: { 'Elvish Bow': 2 }, inst }, escolhas: ['b2'] });
    const r = await V.venderNoNpc();
    assert(r.ok && !r.erro, JSON.stringify(r));
    assert.deepStrictEqual(V.J.socket[0].d.items.map(i => i.iid), ['b1']);
});
await t('venda: Comum imbuída ou presa num preset da Invasão nunca sai, com "nunca vender equipamento" ligado ou desligado', async () => {
    const C = { raridade: 0, potenciaBase: 30 };
    const inst = [{ iid: 'p1', name: 'Elvish Bow', forja: C, imbuements: [{ base: 'Vampirism' }] }, { iid: 'p2', name: 'Elvish Bow', forja: C }, { iid: 'p3', name: 'Elvish Bow', forja: C, imbuements: [null] },
                  { iid: 'p4', name: 'Elvish Bow', forja: { raridade: 2, refino: 3 } }, { iid: 'p5', name: 'Elvish Bow', forja: { raridade: 3 } }, { iid: 'p6', name: 'Elvish Bow', forja: C }];
    for (const nvEquip of [true, false]) {
        const V = montarVenda(loteIncidente(), { socket: { bag: { 'Elvish Bow': 6 }, inst }, pinos: { 'dia-1': ['p2'] }, equipRes: { usadas: ['p6'], reservas: [] }, ah: { nvEquip } });
        const r = await V.venderNoNpc();
        assert(r.ok, JSON.stringify(r));
        assert(!V.J.vendidos.includes('elvish bow') && !V.J.vendidos.includes('leather boots'), 'equipamento saiu pelo NOME no painel: ' + V.J.vendidos);
        assert.deepStrictEqual(V.J.socket.flatMap(x => x.d.items.map(i => i.iid)), ['p3'], 'nvEquip ' + nvEquip);
        assert(/imbuída/.test(V.J.logs.join()) && /preset da Invasão/.test(V.J.logs.join()));
    }
});
await t('venda: caixa que não desmarca = NADA vendido, painel fechado', async () => {
    const V = montarVenda(loteIncidente(), { ignora: ['elvish bow'] });
    const r = await V.venderNoNpc();
    assert(r.erro && /elvish bow/.test(r.erro) && /NADA vendido/.test(r.erro), JSON.stringify(r));
    assert.strictEqual(V.J.confirmou, false, 'não pode ter confirmado'); assert.strictEqual(V.J.aberto, false, 'painel fechado');
    assert.strictEqual(V.J.ouro, 1000);
});
await t('venda: sem pista de estado na caixa, o total baixando basta; total travado = não vende', async () => {
    const V = montarVenda(loteIncidente(), { semEstado: true });
    const r = await V.venderNoNpc();
    assert(r.ok && V.J.confirmou && V.J.vendidos.sort().join() === 'goblin ear,orc tooth,white mushroom', JSON.stringify(r) + ' ' + V.J.vendidos);
    const V2 = montarVenda(loteIncidente(), { semEstado: true, totalTravado: 1904 });
    const r2 = await V2.venderNoNpc();
    assert(r2.erro && !V2.J.confirmou, 'total que não baixa não prova nada — não vende: ' + JSON.stringify(r2));
});
await t('venda: painel sem linhas, ou sem rede para a lista, não vende', async () => {
    const V = montarVenda(loteIncidente(), { semLinhas: true });
    const r = await V.venderNoNpc();
    assert(r.erro && /sem linhas/.test(r.erro) && !V.J.confirmou, JSON.stringify(r));
    const V2 = montarVenda(loteIncidente(), { semRede: true });
    const r2 = await V2.venderNoNpc();
    assert(r2.erro && /nunca vender/.test(r2.erro) && !V2.J.aberto && !V2.J.confirmou, JSON.stringify(r2));
});
await t('venda: só itens protegidos → nada para vender, ok', async () => {
    const V = montarVenda([{ nome: 'elvish bow', valor: 200 }, { nome: 'vampire teeth', valor: 275 }]);
    const r = await V.venderNoNpc();
    assert(r.ok && r.vazio && !V.J.confirmou && r.guardados.length === 2, JSON.stringify(r));
});
/* 2.15.0 — VENDER NO NPC das sobras do Equip: venderNoNpc({ apenas }) desmarca tudo que NÃO está na lista e vende o resto.
 * A lightning robe é equipamento (a lista "nunca vender" normal a guardaria) e a rede está fora (protecaoVenda falharia):
 * com `apenas`, nem a proteção é montada — a lista do Equip é a única regra. */
await t('venderNoNpc({apenas}): desmarca tudo que não está na lista e vende o resto', async () => {
    const V = montarVenda([{ nome: 'lightning robe', valor: 11000 }, { nome: 'dragon ham', valor: 1 }], { semRede: true });
    const r = await V.venderNoNpc({ apenas: new Set(['lightning robe']) });
    assert(r.ok && !r.erro && V.J.confirmou, JSON.stringify(r));
    assert.deepStrictEqual(V.J.vendidos, ['lightning robe'], 'só a sobra do Equip deveria ser vendida: ' + V.J.vendidos);
    assert.strictEqual(r.total, 11000, 'o total é só o da sobra (a dragon ham saiu antes do VENDER)');
    assert.deepStrictEqual(r.guardados.map(g => g.nome), ['dragon ham']);
    assert(/não é sobra do Equip/.test(r.guardados[0].motivo), 'motivo: ' + r.guardados[0].motivo);
    assert(V.J.logs.some(l => /fora das sobras: dragon ham/.test(l)), 'o Log não diz o que ficou: ' + V.J.logs.join(' | '));
    /* sem nada da lista no painel: nada vendido, painel fechado */
    const V2 = montarVenda([{ nome: 'dragon ham', valor: 1 }], { semRede: true });
    const r2 = await V2.venderNoNpc({ apenas: new Set(['lightning robe']) });
    assert(r2.ok && r2.vazio && !V2.J.confirmou && !V2.J.aberto, JSON.stringify(r2));
});

/* --------------------------------- 3. script inteiro no vm: morte no Scan e restauração */
await (async () => {
    const store = new Map();
    const ls = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: k => { store.delete(k); }, key: i => [...store.keys()][i], get length() { return store.size; } };
    const lsProxy = new Proxy(ls, { ownKeys: () => [...store.keys()], getOwnPropertyDescriptor: (o, k) => store.has(k) ? { enumerable: true, configurable: true, value: store.get(k) } : undefined });
    const G = (k, v) => store.set('tb_helper_' + k, JSON.stringify(v)), L = (k) => JSON.parse(store.get('tb_helper_' + k) || 'null');
    G('era', (src.match(/const ERA = '([^']+)'/) || [])[1]);
    const HUNTS = [{ id: 5, title: 'Mapa A', levelMin: 1, lureTiers: [{ max: 3 }, { max: 5 }, { max: 7 }], monsters: [] },
                   { id: 7, title: 'Mapa B', levelMin: 1, lureTiers: [{ max: 3 }, { max: 6 }], monsters: [] }];
    /* servidor falso */
    const S = { sock: null, huntId: null, lure: 1, elapsed: 0, xp: 0, jogando: false, resumo: false, enviados: [] };
    const emitir = (o) => { if (S.sock) (S.sock.l.message || []).forEach(f => f({ data: JSON.stringify(o) })); };
    const servidor = (o) => {
        S.enviados.push(o);
        const d = o.data || {};
        if (o.type === 'start_hunt') { Object.assign(S, { huntId: d.huntId, lure: d.lure, elapsed: 0, xp: 0, jogando: true }); setTimeout(() => emitir({ type: 'hunt_started', data: { huntId: d.huntId, lure: d.lure } }), 10); }
        else if (o.type === 'stop') { S.jogando = false; setTimeout(() => { S.resumo = true; emitir({ type: 'ended', data: { summary: { huntId: S.huntId, reason: 'stopped' } } }); }, 10); }
        else if (o.type === 'analyzer_reset') { S.elapsed = 0; S.xp = 0; }
        else if (o.type === 'presets_set' && S.presets) {
            if (S.erroAlheio) setTimeout(() => emitir({ type: 'error', data: { code: 'occupied' } }), 5);
            if (S.recusa) setTimeout(() => emitir({ type: 'error', data: { code: 'invalid', requestId: d.requestId } }), 20);
            else { S.presets = { active: d.active, list: d.list }; setTimeout(() => emitir({ type: 'presets', data: Object.assign({ requestId: d.requestId }, S.presets) }), 40); }
        }
        else if (o.type === 'forge_lastro') setTimeout(() => emitir({ type: 'forge_lastro_result', data: { requestId: d.requestId, n: d.n } }), 30);
        else if (o.type === 'set_lure') S.lure = d.tier;
    };
    const PARTY = ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID'].map(v => ({ vocation: v, hp: 100, maxHp: 100, mana: 50, maxMana: 100, suppliesGold: 0, supplyUsed: {} }));
    const relogio = setInterval(() => {
        if (!S.jogando) return;
        S.elapsed += 3000; S.xp += 500;
        emitir({ type: 'frame', data: { state: { cap: { used: 300, total: 1000 }, balance: 5000, lureTier: S.lure, character: { level: 62 }, party: PARTY, active: [] },
            analyzer: { elapsedMs: S.elapsed, xp: S.xp, xpRaw: S.xp * 0.8, xpPerHour: 0, killsTotal: S.xp / 100, lootGold: S.xp, suppliesGold: S.xp / 10, drops: {} } } });
    }, 20);
    class FakeWS { constructor(u) { this.url = u; this.readyState = 1; this.l = {}; } addEventListener(tp, f) { (this.l[tp] = this.l[tp] || []).push(f); } send(d) { servidor(JSON.parse(d)); } }
    const fakeEl = () => ({ style: {}, dataset: {}, classList: { toggle() { }, add() { }, remove() { }, contains: () => false }, children: [], innerHTML: '', textContent: '',
        append() { }, appendChild() { }, addEventListener() { }, removeEventListener() { }, querySelector: () => null, querySelectorAll: () => [], getAttribute: () => null, setAttribute() { }, insertAdjacentElement() { }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 }) });
    const document = { readyState: 'complete', head: fakeEl(), body: fakeEl(), documentElement: fakeEl(), createElement: () => fakeEl(), getElementById: () => null, addEventListener() { }, removeEventListener() { },
        querySelector: (sel) => (sel === '[data-testid="summary-close"]' && S.resumo) ? { click: () => { S.resumo = false; } } : null, querySelectorAll: () => [] };
    const intervalos = [], erros = [];
    const resp = (j) => ({ ok: true, status: 200, json: async () => j, text: async () => JSON.stringify(j) });
    const fetch = async (u) => { const c = String(u).replace(/^https?:\/\/[^/]+/, '').split('?')[0]; if (c === '/hunts/select') return resp(HUNTS); if (c === '/spells') return resp([]); return { ok: false, status: 404, json: async () => ({}), text: async () => '' }; };
    const window = { WebSocket: FakeWS, addEventListener() { }, removeEventListener() { }, innerWidth: 1400, innerHeight: 900, open() { }, matchMedia: () => ({ matches: false, addEventListener() { } }) };
    const ctx = { window, document, localStorage: lsProxy, WebSocket: FakeWS, fetch, navigator: {}, location: { href: 'https://play.tibidle.com/' },
        console: { log() { }, warn() { }, info() { }, error: (...a) => erros.push(a.map(String).join(' ')) },
        setTimeout, clearTimeout, setInterval: (f, ms) => { intervalos.push({ f, ms }); return intervalos.length; }, clearInterval() { },
        requestAnimationFrame: (f) => setTimeout(f, 0), cancelAnimationFrame() { }, performance: { now: () => Date.now() },
        MouseEvent: class { }, PointerEvent: class { }, KeyboardEvent: class { }, Event: class { }, MutationObserver: class { observe() { } disconnect() { } },
        getComputedStyle: () => ({}), structuredClone: (x) => JSON.parse(JSON.stringify(x)), crypto: {}, Uint8Array, TextDecoder };
    ctx.globalThis = ctx; window.localStorage = lsProxy; window.document = document;
    /* gancho só do teste: expõe o que o teste dirige, sem depender do window.__tbHelper */
    const ancora = "\n    if (document.readyState === 'loading')";
    assert(src.includes(ancora), 'âncora do gancho de teste sumiu do script');
    const codigo = src.replace(ancora, "\n    window.__tbTeste = { scanIniciar, scanParar, amostrar, scanDevolverKits, ler, guardar, mkPedir, MK, presetGravar, bossAutoAplicar, aplicarConfigLocal, scanEntrar, cicloDeVenda, equiparTrocas, EQUIP, get SCAN() { return SCAN; }, get ESTADO_WS() { return ESTADO_WS; } };" + ancora);
    vm.createContext(ctx);
    vm.runInContext(codigo, ctx, { filename: 'tibidle-helper.user.js' });
    const T = window.__tbTeste;
    const espera = async (fn, ms, passo) => { const fim = Date.now() + ms; while (Date.now() < fim) { try { if (fn()) return true; } catch (e) { } await new Promise(r => setTimeout(r, passo || 30)); } return false; };
    const amostrar = () => { const a = intervalos.find(x => x.ms === 3000); if (a) a.f(); else T.amostrar(); };
    const girar = async (fn, ms) => espera(() => { amostrar(); return fn(); }, ms, 60);
    try {
        await espera(() => intervalos.some(x => x.ms === 3000), 5000);
        S.sock = new window.WebSocket('wss://x');
        const perfil = (voc, skill) => ({ active: 0, list: [{ name: '1', config: { heals: [{ name: 'Light Healing', percent: 60 }], manaPotion: null, skills: [skill, null, null, null], minCreatures: {}, supports: [] } }, { name: '2', config: null }] });
        const PERFIS = { KNIGHT: perfil('KNIGHT', 'Brutal Strike'), PALADIN: perfil('PALADIN', 'Divine Missile'), SORCERER: perfil('SORCERER', 'Energy Strike'), DRUID: perfil('DRUID', 'Ice Strike') };
        emitir({ type: 'welcome', data: { worldToken: 'tok', profiles: PERFIS, roster: PARTY.map(p => ({ vocation: p.vocation })) } });
        await espera(() => T.ESTADO_WS.profiles, 2000);

        await t('vm: morte no meio do Scan para, grava a parcial sem apagar o bom, devolve os kits e não reentra', async () => {
            G('scan_cfg', { mapas: [5], minutos: 1, lureMax: true, fim: 'voltar' });
            G('scan_resultados', { 5: { id: 5, title: 'Mapa A', xpH: 99999, xpRawH: 88888, ouroH: 1000, nivel: 62, erro: null, t: 1 } });
            assert.strictEqual(T.scanIniciar(), true, 'Scan não ligou');
            assert(await girar(() => T.SCAN.fase === 'medindo' && T.SCAN.vivo && T.SCAN.vivo.seg >= 6, 20000), 'não chegou a medir: fase ' + T.SCAN.fase);
            /* o "Scan" mexeu no kit do Knight (como o aplicarEmTodos faria) */
            S.sock.send(JSON.stringify({ type: 'profiles_set', data: { vocation: 'KNIGHT', profiles: perfil('KNIGHT', 'Groundshaker') } }));
            const k = S.enviados.length;
            S.jogando = false;
            emitir({ type: 'ended', data: { summary: { huntId: 5, reason: 'party_dead' } } });
            assert(await girar(() => !T.SCAN.ativo && !T.SCAN.restaurando && !T.SCAN.ocupado, 10000), 'Scan não parou depois da morte');
            const r = L('scan_resultados')[5];
            assert.strictEqual(r.xpH, 99999, 'o resultado bom anterior foi apagado');
            assert(r.ultimaFalha && /morreu \(party_dead\)/.test(r.ultimaFalha.erro) && /parcial/.test(r.ultimaFalha.erro), 'falha não registrada: ' + JSON.stringify(r.ultimaFalha));
            const depois = S.enviados.slice(k);
            assert(!depois.some(o => o.type === 'start_hunt'), 'reentrou em caçada depois da morte: ' + JSON.stringify(depois.map(o => o.type)));
            const ps = depois.filter(o => o.type === 'profiles_set');
            assert(ps.length === 1 && ps[0].data.vocation === 'KNIGHT' && ps[0].data.profiles.list[0].config.skills[0] === 'Brutal Strike', 'kit do Knight não devolvido: ' + JSON.stringify(ps));
            assert(/MORTE/.test(JSON.stringify(L('log'))), 'log não fala da morte');
        });

        await t('vm: parar pelo botão volta para o mapa e o lure de antes (o ended do próprio Scan não é falha)', async () => {
            S.resumo = false;
            Object.assign(S, { huntId: 7, lure: 2, elapsed: 0, xp: 0, jogando: true });
            emitir({ type: 'hunt_started', data: { huntId: 7, lure: 2 } });
            assert(await espera(() => T.ESTADO_WS.huntId === 7 && T.ESTADO_WS.frame && T.ESTADO_WS.frame.lureTier === 2, 3000), 'party não está no Mapa B');
            G('scan_cfg', { mapas: [5], minutos: 1, lureMax: true, fim: 'voltar' });
            assert.strictEqual(T.scanIniciar(), true, 'Scan não ligou');
            assert.strictEqual(T.SCAN.foto.huntId, 7); assert.strictEqual(T.SCAN.foto.lureTier, 2);
            assert(await girar(() => T.SCAN.fase === 'medindo', 20000), 'não chegou a medir: fase ' + T.SCAN.fase);
            assert.strictEqual(T.SCAN.ativo, true, 'o ended do stop do próprio Scan derrubou o Scan');
            const st = S.enviados.filter(o => o.type === 'start_hunt').pop();
            assert.deepStrictEqual(st.data, { huntId: 5, lure: 3 }, 'Scan entrou sem o lure máximo');
            const k = S.enviados.length;
            T.scanParar('pelo botão');
            assert(await espera(() => !T.SCAN.restaurando && !T.SCAN.ocupado, 20000), 'restauração não terminou');
            const volta = S.enviados.slice(k).filter(o => o.type === 'start_hunt');
            assert(volta.length === 1 && volta[0].data.huntId === 7 && volta[0].data.lure === 2, 'não voltou para o Mapa B no lure 2: ' + JSON.stringify(volta));
            assert.strictEqual(S.huntId, 7);
            assert.strictEqual(T.ler('scan_foto', null), null, 'devolveu tudo: a foto guardada sai');
        });
        await t('vm: "lure como está" entra com a lure salva do mapa, não com a 1', async () => {
            G('scan_cfg', { mapas: [5], minutos: 1, lureMax: false, fim: 'voltar' });
            T.ESTADO_WS.lureTierByHunt = { 5: 2 };
            const r = await T.scanEntrar(HUNTS[0]);
            assert(r.ok && r.lure === 2, JSON.stringify(r));
            assert.strictEqual(S.enviados.filter(o => o.type === 'start_hunt').pop().data.lure, 2);
        });
        await t('vm: Equip segura a trava comum: o ciclo de venda recusa e o Equip recusa com o jogo ocupado', async () => {
            S.jogando = false; emitir({ type: 'ended', data: { summary: { huntId: 5, reason: 'stop' } } });
            T.ESTADO_WS.frame = null; T.SCAN.ocupado = true; T.EQUIP.res = { porVoc: {} };
            const k = L('log').length; await T.equiparTrocas(['KNIGHT']);
            T.SCAN.ocupado = false; T.EQUIP.res = null;
            assert(/equip: Scan .*em andamento/.test(JSON.stringify(L('log').slice(k - 1))), JSON.stringify(L('log').slice(-2)));
        });
        /* presets da conta (25/11): vínculo de caçada, recusa e erro de outra mensagem */
        const kit = (s) => ({ skills: [s, null, null, null], heals: [], supports: [null, null], minCreatures: {} });
        const PR = () => ({ active: 0, list: ['A', 'B'].map(nm => ({ name: 'Preset ' + nm, kits: { KNIGHT: kit('de antes ' + nm) } })) });
        const nomes = () => S.presets.list.map(p => p.kits.KNIGHT.skills[0]);
        await t('vm: a caçada vinculada troca o preset ativo e o Scan grava nele; F5 no meio; DEVOLVER traz os dois presets e o ativo', async () => {
            S.presets = PR(); emitir({ type: 'presets', data: S.presets });
            const foto = { t: 1, profiles: { _presets: PR() } };
            T.guardar('scan_foto', foto);
            assert.strictEqual(T.scanIniciar({ mapas: [5] }), false, 'Scan novo por cima da foto pendente');
            assert((await T.presetGravar({ KNIGHT: kit('do Scan') }, null)).ok);
            emitir({ type: 'presets', data: { active: 1, list: S.presets.list, fromLink: true } });
            assert((await T.presetGravar({ KNIGHT: kit('do Scan') }, null)).ok);
            assert.deepStrictEqual(nomes(), ['do Scan', 'do Scan']);
            S.recusa = true; await T.scanDevolverKits(); S.recusa = false;
            assert(T.ler('scan_foto', null), 'recusado: a foto tem de ficar');
            await T.scanDevolverKits();
            assert.deepStrictEqual(nomes(), ['de antes A', 'de antes B']); assert.strictEqual(S.presets.active, 0);
            assert.strictEqual(T.ler('scan_foto', null), null);
        });
        await t('vm: erro sem requestId de outra mensagem não vira recusa do preset', async () => {
            S.erroAlheio = true; const g = await T.presetGravar({ KNIGHT: kit('novo') }, null); S.erroAlheio = false;
            assert(g.ok && !g.semEco, JSON.stringify(g)); assert.strictEqual(T.ESTADO_WS.presets.list[0].kits.KNIGHT.skills[0], 'novo');
        });
        await t('vm: preset gravado na cidade derruba a barra guardada do boss; conta só com presets não estoura no eco da barra', async () => {
            T.guardar('boss_foto', { t: 1, boss: 'X', cfgs: {} });
            T.ESTADO_WS.boss = null; await T.presetGravar({ KNIGHT: kit('meu') }, null);
            assert.strictEqual(T.ler('boss_foto', null), null);
            const pf = T.ESTADO_WS.profiles; T.ESTADO_WS.profiles = null;
            T.aplicarConfigLocal('KNIGHT', kit('x')); T.ESTADO_WS.profiles = pf;
        });
        await t('vm: dois mkPedir ao mesmo tempo saem em fila e cada um recebe a sua resposta', async () => {
            const [a, b] = await Promise.all([1, 2].map(k => T.mkPedir('forge_lastro', { requestId: 'q' + k, n: k })));
            assert(a.data && b.data && a.data.n === 1 && b.data.n === 2, JSON.stringify([a, b]));
        });
    } finally {
        clearInterval(relogio);
        const graves = erros.filter(e => !/painel/.test(e));
        if (graves.length) console.log('   (console.error do script no vm: ' + graves.slice(0, 3).join(' | ') + ')');
    }
})();

console.log(`\n${n} testes ok` + (falhas.length ? ` · ${falhas.length} FALHARAM: ${falhas.join(' · ')}` : ''));
process.exit(process.exitCode || 0);
})();
