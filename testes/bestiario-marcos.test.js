// Roda: node testes/bestiario-marcos.test.js
// Fila do Bestiário (trecho @@BEST-FLUXO do userscript) contra um jogo de mentira: marcos da Invasão (2.92.0) e o Completar de sempre.
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8').replace(/\r\n/g, '\n');
const corta = (a, b) => { const i = src.indexOf('/* @@' + a), f = src.indexOf('/* @@' + b); assert(i > 0 && f > i, a); return src.slice(i, f); };
const PURO = corta('PROGRESSO-INICIO', 'PROGRESSO-FIM'), FLUXO = corta('BEST-FLUXO-INICIO', 'BEST-FLUXO-FIM');
const caca = (id, title, bonus, st) => ({ id, title, levelMin: 1, lureTiers: [{}, {}, {}, {}], monsters: [], bestiary: { bonus, stages: st.map(([kills, value]) => ({ kills, value })) } });
const HUNTS = [caca(105, 'Giant Spiders POH', 'attack', [[4000, 0], [12000, 1], [50000, 3]]), caca(49, 'Pits', 'magicLevel', [[12000, 1], [50000, 2]]), caca(222, 'Shadow Nexus', 'maxHealth', [[1000, 1]])];
/* disco = localStorage; jogo = servidor; cada pagina() é uma página recém-carregada */
function pagina(disco, jogo) {
    const S = { log: [], entradas: [], kits: 0, vendas: 0, tela: true };
    const ESTADO_WS = { perfisDoServidor: true, get huntId() { return S.tela ? jogo.huntId : null; }, get frame() { return { lureTier: jogo.lure }; }, ultimoEnded: null, boss: null };
    const dep = {
        CAT: { hunts: HUNTS }, PROG: { best: jogo.best }, ESTADO_WS, SCAN: {}, VOCS: [], SETUPS_DISCORD: [], CICLO_INTERVALO_MIN_MS: 0, BD_FOLGA_NIVEL: 15,
        ler: (k, d) => (k in disco ? JSON.parse(disco[k]) : d), guardar: (k, v) => { disco[k] = JSON.stringify(v); },
        log: (x) => S.log.push(x), avisar: (a, x) => S.log.push(x), falhou: (o, e) => { throw e; }, renderizar() { }, nivelAtual: () => 200, partyMedida: () => null,
        mkPremiumAgora: () => true, pgMedidos: () => ({}), pesosDaVoc: () => ({}), pgHuntCat: (id) => HUNTS.find(h => h.id === id) || null, fotoPerfis: () => ({ KNIGHT: {} }),
        socketAberto: () => true, travaJogo: () => null, scanOcupado: () => false, cicloTravadoPorOutraAba: () => false, modalAberto: () => false, mochilaNoLimite: () => false,
        frameFresco: () => S.tela && jogo.huntId != null, emHunt: () => S.tela && jogo.huntId != null, autoHunt: () => ({ on: true }), guardarAutoHunt() { }, tid: (n) => (n === 'actionbar-hunt' && S.tela && jogo.huntId == null ? {} : null),
        dorme: async () => { }, esperarQue: async (f) => f(), bestiarioHunt: async () => { }, aplicarEmTodos: async () => { S.kits++; }, dcSetupsDaHunt: () => [], bdMelhorSetup: () => null, bdResumo: () => '', nomeModelo: (x) => x, pgBonusTxt: (b, v) => b + ' +' + v,
        cicloDeVenda: async () => { S.vendas++; jogo.huntId = null; return true; },
        scanEntrar: async (h, o) => { if (jogo.recusa > 0) { jogo.recusa--; return { erro: 'recusado' }; } jogo.huntId = h.id; jogo.lure = o.lure; S.entradas.push([h.id, o.lure]); return { ok: true, lure: o.lure }; },
        _scanRestaurar: async (foto, modo) => { S.restaurou = modo; S.fotoPerfis = foto.profiles; if (modo === 'tudo') { jogo.huntId = foto.huntId; jogo.lure = foto.lureTier; } return true; }
    };
    const f = new Function(...Object.keys(dep), 'let _travaJogo = null, _cicloEmCurso = false, _aprendendo = false, _aplicando = false, _ultimoCiclo = 0;\n' + PURO + FLUXO + '\nreturn { BEST, bestIniciar, bestPasso, bestRecarregar, bestEncerrar, bestCfg };');
    return Object.assign(S, { ws: ESTADO_WS }, f(...Object.values(dep)));
}
const novo = () => [{}, { huntId: 222, lure: 3, best: { 222: 5000, 105: 8000, 49: 1000 }, recusa: 0 }];
const PEDIDOS = [{ id: 105, kills: 12000 }, { id: 49, kills: 12000 }];
const passos = async (p, n) => { for (let i = 0; i < n; i++) await p.bestPasso(); };
let n = 0;
const t = async (nome, fn) => { try { await fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.stack); process.exitCode = 1; } };
(async () => {
    await t('marcos: para no marco pedido (não no último), na ordem, passa na cidade, não mexe na barra e volta com a mesma lure', async () => {
        const [d, j] = novo(), p = pagina(d, j);
        p.bestIniciar(PEDIDOS); await passos(p, 4);
        assert.deepStrictEqual([j.huntId, j.lure], [105, 4]);
        await passos(p, 3); assert.strictEqual(p.entradas.length, 1, 'fica no mapa enquanto falta');
        j.best[105] = 12000; await passos(p, 4); assert.strictEqual(j.huntId, 49);
        j.best[49] = 12001; await passos(p, 4);
        assert.deepStrictEqual(p.entradas, [[105, 4], [49, 4], [222, 3]]);
        assert.deepStrictEqual([p.BEST.ativo, p.kits, p.vendas, JSON.parse(d.best_estado)], [false, 0, 3, null]);
        assert.strictEqual(d.best_cfg, undefined, 'a lista do Completar não muda');
    });
    await t('marcos: página recarregada espera o 1º frame e continua a fila; a volta também sobrevive', async () => {
        const [d, j] = novo(); let p = pagina(d, j);
        p.bestIniciar(PEDIDOS); await passos(p, 4); j.best[105] = 12000;
        p = pagina(d, j); p.tela = false; p.bestRecarregar(); await passos(p, 5);
        assert.deepStrictEqual([p.entradas.length, p.BEST.ativo, p.BEST.falhas], [0, true, 0], 'no lobby não tenta entrar');
        p.tela = true; await passos(p, 4); assert.strictEqual(j.huntId, 49);
        j.best[49] = 12000; await passos(p, 2); assert.strictEqual(j.huntId, null, 'vendendo na cidade');
        p = pagina(d, j); p.bestRecarregar(); p.BEST.carregou -= 20000; await passos(p, 2);
        assert.deepStrictEqual([j.huntId, j.lure, p.BEST.ativo], [222, 3, false]);
    });
    await t('marcos: a volta recusada é tentada de novo; 5 recusas desligam com aviso', async () => {
        for (const [rec, volta] of [[3, true], [9, false]]) {
            const [d, j] = novo(), p = pagina(d, j);
            p.bestIniciar([PEDIDOS[0]]); await passos(p, 4); j.best[105] = 12000; await passos(p, 2); j.recusa = rec; await passos(p, 8);
            assert.deepStrictEqual([j.huntId === 222, p.BEST.ativo], [volta, false]);
            if (!volta) assert(p.log.some(x => /NÃO voltei/.test(x)));
        }
    });
    await t('marcos: morte para a fila sem reentrar; PARAR volta à caçada; fora de caçada ou com fila ligada não começa', async () => {
        let [d, j] = novo(), p = pagina(d, j);
        p.bestIniciar(PEDIDOS); await passos(p, 4); j.huntId = null; p.ws.ultimoEnded = { t: Date.now() + 1000, reason: 'death' }; await passos(p, 4);
        assert.deepStrictEqual([p.BEST.ativo, p.restaurou, p.entradas.length], [false, 'perfis', 1]);
        [d, j] = novo(); p = pagina(d, j); p.bestIniciar(PEDIDOS); await passos(p, 4);
        p.bestIniciar([PEDIDOS[1]]); assert.strictEqual(p.BEST.fila.length, 2, 'a fila em andamento não é trocada');
        await p.bestEncerrar('parado', 'info', 'tudo'); assert.deepStrictEqual([j.huntId, j.lure, p.fotoPerfis], [222, 3, null]);
        j.huntId = null; p.bestIniciar(PEDIDOS); assert.strictEqual(p.BEST.ativo, false);
    });
    await t('Completar de sempre: vai ao último marco, aplica o kit e devolve os de antes', async () => {
        const [d, j] = novo(); d.best_cfg = JSON.stringify({ marcados: [105] }); const p = pagina(d, j);
        p.bestIniciar(); assert.deepStrictEqual([p.BEST.fila[0].kills, p.BEST.modo], [50000, null]);
        await passos(p, 4); assert.strictEqual(p.kits, 1);
        j.best[105] = 50000; await passos(p, 4);
        assert.deepStrictEqual([p.BEST.ativo, j.huntId, p.restaurou], [false, 222, 'tudo']); assert(p.fotoPerfis);
    });
    await t('Completar ligado já dentro do 1º mapa: aplica o setup do mapa uma vez; F5 não repete; marcos não mexem', async () => {
        const [d, j] = novo(); j.huntId = 105; d.best_cfg = JSON.stringify({ marcados: [105] }); let p = pagina(d, j);
        p.bestIniciar(); await passos(p, 5); assert.deepStrictEqual([p.kits, p.entradas.length, p.BEST.kit], [1, 0, 105]);
        p = pagina(d, j); p.bestRecarregar(); await passos(p, 3); assert.strictEqual(p.kits, 0, 'página recarregada não aplica de novo');
        const e = JSON.parse(d.best_estado); delete e.kit; d.best_estado = JSON.stringify(e);
        p = pagina(d, j); p.bestRecarregar(); await passos(p, 3); assert.strictEqual(p.kits, 0, 'estado de versão antiga');
        const [d2, j2] = novo(); j2.huntId = 105; p = pagina(d2, j2); p.bestIniciar([PEDIDOS[0]]); await passos(p, 3); assert.strictEqual(p.kits, 0);
    });
    await t('tela: nada vem marcado; marcados, o botão conta mapas e horas; com a fila andando some o botão', async () => {
        const i = src.indexOf('    const invMarcosSel ='), f = src.indexOf('    function invHistoricoTela', i); assert(i > 0 && f > i);
        const tela = (sel, ativo) => new Function('ler', 'pgInt', 'pgDec', 'escHtml', 'VOC_CURTO', 'BEST', src.slice(i, f) + 'return invGratisTela;')(() => sel, String, (x) => Number(x).toFixed(1), String, {}, { ativo })(
            { marcos: [{ id: 105, titulo: 'POH', premio: '+1 ataque', ganho: 500, hoje: 700, falta: 10, horas: 2 }, { id: 49, titulo: 'Pits', premio: '+1 nível mágico', ganho: 900, hoje: null, falta: 10, horas: 3 }] });
        const a = tela([], false); assert(!/checked/.test(a) && /id="pg-inv-marcos"[^>]*disabled/.test(a) && /marque os mapas/.test(a));
        const b = tela([49, 105, 999], false); assert.strictEqual((b.match(/ checked/g) || []).length, 2); assert(/CAÇAR 2 MARCOS E VOLTAR · ~5.0 h/.test(b));
        const c = tela([49], true); assert(!/pg-inv-marcos"/.test(c) && /disabled/.test(c));
    });
    console.log(n + ' testes ok');
})();
