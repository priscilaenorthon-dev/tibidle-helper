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
    const ESTADO_WS = { perfisDoServidor: true, get huntId() { return S.tela ? jogo.huntId : null; }, get frame() { return { lureTier: jogo.lure, t: S.quadroT }; }, ultimoEnded: null, boss: null };
    const dep = {
        CAT: { hunts: HUNTS }, PROG: { best: jogo.best }, ESTADO_WS, SCAN: {}, VOCS: [], SETUPS_DISCORD: [], CICLO_INTERVALO_MIN_MS: 0, BD_FOLGA_NIVEL: 15,
        ler: (k, d) => (k in disco ? JSON.parse(disco[k]) : d), guardar: (k, v) => { disco[k] = JSON.stringify(v); },
        log: (x) => S.log.push(x), avisar: (a, x) => S.log.push(x), falhou: (o, e) => { throw e; }, renderizar() { }, nivelAtual: () => 200, partyMedida: () => null,
        mkPremiumAgora: () => true, pgMedidos: () => ({}), pesosDaVoc: () => ({}), pgHuntCat: (id) => HUNTS.find(h => h.id === id) || null, fotoPerfis: () => ({ KNIGHT: {} }), fotoParaDevolver: () => ({ KNIGHT: {} }),
        socketAberto: () => true, travaJogo: () => null, scanOcupado: () => false, cicloTravadoPorOutraAba: () => false, svPartidaViva: () => !!S.partida, modalAberto: () => !!S.resumo, mochilaNoLimite: () => false,
        frameFresco: () => S.tela && !S.travou && jogo.huntId != null, emHunt: () => S.tela && jogo.huntId != null, naCidade: () => naCidadeDe(dep.tid, ESTADO_WS, dep.emHunt), autoHunt: () => ({ on: true }), guardarAutoHunt() { }, tid: (n) => (n === 'summary-close' ? (S.resumo ? { click() { S.resumo = false; } } : null) : n === 'mobile-shell' ? (S.celular ? {} : null) : n === 'actionbar-hunt' && !S.celular && S.tela && jogo.huntId == null ? {} : null),
        dorme: async () => { }, esperarQue: async (f) => f(), bestiarioHunt: async () => { }, aplicarEmTodos: async () => { S.kits++; }, dcSetupsDaHunt: () => [], bdMelhorSetup: () => null, bdResumo: () => '', nomeModelo: (x) => x, pgBonusTxt: (b, v) => b + ' +' + v,
        contaResumoSalvar: () => { if (S.aoResumir) S.aoResumir(); }, trOcupado: () => null,
        bencaosComprar: async () => { S.compras = (S.compras || 0) + 1; return S.semOuro ? { erro: true, msg: 'blessings: falta ouro' } : { msg: 'blessings: comprei' }; },
        cicloDeVenda: async () => { S.vendas++; jogo.huntId = null; return true; },
        scanEntrar: async (h, o) => { if (jogo.recusa > 0) { jogo.recusa--; return { erro: 'recusado' }; } jogo.huntId = h.id; jogo.lure = o.lure; S.entradas.push([h.id, o.lure]); return { ok: true, lure: o.lure }; },
        _scanRestaurar: async (foto, modo) => { S.restaurou = modo; S.fotoPerfis = foto.profiles; if (modo === 'tudo') { jogo.huntId = foto.huntId; jogo.lure = foto.lureTier; } return true; }
    };
    /* a de verdade, com a espera de 10 s encurtada pelo dorme do teste */
    const iIns = src.indexOf('    async function scanEntrarInsistindo('), fIns = src.indexOf('    async function scanVoltarMapa(', iIns); assert(iIns > 0 && fIns > iIns);
    dep.scanEntrarInsistindo = new Function('scanEntrar', 'ESTADO_WS', 'socketAberto', 'log', 'dorme', src.slice(iIns, fIns) + 'return scanEntrarInsistindo;')((...a) => dep.scanEntrar(...a), ESTADO_WS, dep.socketAberto, dep.log, dep.dorme);
    const f = new Function(...Object.keys(dep), 'let _travaJogo = null, _cicloEmCurso = false, _aprendendo = false, _aplicando = false, _ultimoCiclo = 0;\n' + PURO + FLUXO + '\nreturn { BEST, bestIniciar, bestPasso, bestRecarregar, bestEncerrar, bestCfg, bestIncluir, bestTirar };');
    return Object.assign(S, { ws: ESTADO_WS }, f(...Object.values(dep)));
}
/* 2.99.15 — naCidade de verdade, para valer também no celular (sem o botão JOGAR na tela) */
function naCidadeDe(tid, ESTADO_WS, emHunt) {
    const i = src.indexOf('    const celularJogo = '), f = src.indexOf('    async function finalizarHuntSocket(', i); assert(i > 0 && f > i);
    return new Function('tid', 'ESTADO_WS', 'emHunt', src.slice(i, f) + 'return naCidade();')(tid, ESTADO_WS, emHunt);
}
const novo = () => [{}, { huntId: 222, lure: 3, best: { 222: 5000, 105: 8000, 49: 1000 }, recusa: 0 }];
const PEDIDOS = [{ id: 105, kills: 12000 }, { id: 49, kills: 12000 }];
const passos = async (p, n) => { for (let i = 0; i < n; i++) await p.bestPasso(); };
let n = 0;
const t = async (nome, fn) => { try { await fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.stack); process.exitCode = 1; } };
(async () => {
    await t('celular: recarregou na cidade sem o botão JOGAR → a fila segue pelo que o servidor disse', async () => {
        const [d, j] = novo(); pagina(d, j).bestIniciar(PEDIDOS); j.huntId = null;
        const cel = (cidade) => { const p = pagina(d, j); p.celular = true; p.ws.cidade = cidade; p.BEST.ativo = false; p.bestRecarregar(); p.BEST.carregou = Date.now() - 16000; return p; };
        const a = cel(undefined); await passos(a, 3); assert.strictEqual(a.entradas.length, 0, 'sem saber se está na cidade, espera');
        const b = cel(true); await passos(b, 3); assert.deepStrictEqual(b.entradas, [[105, 4]]);
        const tela = (ids) => (n) => (ids.includes(n) ? {} : null);
        assert.strictEqual(naCidadeDe(tela(['mobile-shell']), { cidade: true }, () => true), false, 'caçando não é cidade');
        assert.strictEqual(naCidadeDe(tela(['shell']), { cidade: true }, () => false), false, 'no PC manda o botão');
        assert.strictEqual(naCidadeDe(tela(['shell', 'actionbar-hunt']), {}, () => false), true);
    });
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
    await t('fila andando: inclui no fim, não repete, tira só o que não começou, e sobrevive ao F5', async () => {
        const [d, j] = novo(); d.best_cfg = JSON.stringify({ marcados: [105] }); let p = pagina(d, j);
        assert.strictEqual(p.bestIncluir(49), false, 'desligada não inclui');
        p.bestIniciar(); await passos(p, 4);
        assert.deepStrictEqual([p.bestIncluir(49), p.bestIncluir(49), p.bestIncluir(105), p.bestIncluir(999)], [true, false, false, false]);
        assert.deepStrictEqual(p.BEST.fila.map(f => [f.id, f.kills]), [[105, 50000], [49, 50000]]);
        assert.deepStrictEqual(p.bestCfg().marcados, [105, 49]);
        p = pagina(d, j); p.bestRecarregar(); assert.strictEqual(p.BEST.fila.length, 2, 'F5');
        assert.deepStrictEqual([p.bestTirar(105), p.bestTirar(49), p.BEST.fila.length], [false, true, 1], 'o mapa em curso não sai');
        assert.strictEqual(p.bestIncluir(49), true);
        j.best[105] = 50000; await passos(p, 4); assert.strictEqual(j.huntId, 49, 'o incluído é caçado');
        assert.strictEqual(p.bestTirar(105), false, 'o que já fechou fica no histórico');
    });
    await t('servidor travado sem fim de caçada: espera em vez de pedir para entrar; depois de 3 min tenta; caçando de novo zera as falhas', async () => {
        const [d, j] = novo(); d.best_cfg = JSON.stringify({ marcados: [105] }); const p = pagina(d, j);
        p.bestIniciar(); await passos(p, 4); assert.strictEqual(p.entradas.length, 1);
        p.travou = true; p.quadroT = Date.now() - 50000; await passos(p, 5);
        assert.deepStrictEqual([p.entradas.length, p.BEST.falhas, p.BEST.ativo], [1, 0, true]);
        j.recusa = 2; p.quadroT = Date.now() - 200000; await passos(p, 2); assert.strictEqual(p.BEST.falhas, 2);
        p.travou = false; await passos(p, 1); assert.deepStrictEqual([p.BEST.falhas, p.BEST.ativo], [0, true]);
        p.travou = true; p.quadroT = Date.now() - 50000; p.ws.ultimoEnded = { t: Date.now(), reason: 'cap_full' }; await passos(p, 1);
        assert.strictEqual(p.entradas.length, 2, 'a caçada acabou de verdade: entra');
    });
    await t('fila andando: com a party vendendo o próximo ainda sai; nos marcos da Invasão nada muda', async () => {
        let [d, j] = novo(); d.best_cfg = JSON.stringify({ marcados: [105, 49] }); let p = pagina(d, j);
        p.bestIniciar(); await passos(p, 4); j.best[105] = 50000; await passos(p, 1);
        assert.deepStrictEqual([p.BEST.vender, p.bestTirar(49)], [true, true]); await passos(p, 4);
        assert.deepStrictEqual([p.BEST.ativo, p.entradas.map(e => e[0])], [false, [105]]);
        [d, j] = novo(); p = pagina(d, j); p.bestIniciar(PEDIDOS);
        assert.deepStrictEqual([p.bestIncluir(222), p.bestTirar(49), p.BEST.fila.length], [false, false, 2]);
    });
    await t('2.99.7 — o jogo encerrou a caçada e deixou o resumo aberto: a fila fecha o resumo, vende e volta', async () => {
        const [d, j] = novo(); d.best_cfg = JSON.stringify({ marcados: [105] }); const p = pagina(d, j);
        p.bestIniciar(); await passos(p, 4); assert.strictEqual(j.huntId, 105);
        j.huntId = null; p.resumo = true; p.ws.ultimoEnded = { t: Date.now() + 1, reason: 'expired' };
        await passos(p, 4); assert.deepStrictEqual([p.resumo, j.huntId], [false, 105]);
        j.best[105] = 50000; await passos(p, 1); assert.strictEqual(p.BEST.vender, true);
        j.huntId = null; p.resumo = true; const v = p.vendas; await passos(p, 4); assert.deepStrictEqual([p.resumo, p.vendas], [false, v + 1]);
    });
    await t('2.99.8 — partida da Sobrevivência em andamento: a fila não vende nem troca de mapa; depois dela, segue', async () => {
        const [d, j] = novo(); d.best_cfg = JSON.stringify({ marcados: [105, 49] }); const p = pagina(d, j);
        p.bestIniciar(); await passos(p, 4); j.best[105] = 50000; p.partida = true; const v = p.vendas; await passos(p, 5);
        assert.deepStrictEqual([j.huntId, p.vendas], [105, v]);
        p.partida = false; await passos(p, 5); assert.deepStrictEqual([j.huntId, p.vendas], [49, v + 1]);
    });
    await t('2.99.7 — destino do fim: 4 recusas não deixam a party na cidade, e entra na lure salva do mapa (não na máxima)', async () => {
        for (const [salva, esperado] of [[{ 222: 2 }, 2], [{}, 1]]) {
            const [d, j] = novo(); d.best_cfg = JSON.stringify({ marcados: [105], fim: 'hunt', fimHunt: 222 }); j.huntId = null; const p = pagina(d, j);
            p.ws.lureTierByHunt = salva; p.bestIniciar(); await passos(p, 3); j.best[105] = 50000; await passos(p, 2); j.recusa = 4; await passos(p, 3);
            assert.deepStrictEqual([j.huntId, j.lure, p.BEST.ativo], [222, esperado, false], p.log.slice(-4).join(' | '));
        }
    });
    await t('2.99.7 — a foto dos kits fica guardada durante o PARAR e só some quando a devolução dá certo', async () => {
        const [d, j] = novo(); d.best_cfg = JSON.stringify({ marcados: [105] }); const p = pagina(d, j);
        p.bestIniciar(); await passos(p, 4); const fim = p.bestEncerrar('parado', 'info');
        assert.strictEqual(JSON.parse(d.scan_foto).de, 'Bestiário', 'F5 aqui ainda acha a foto'); assert.strictEqual(JSON.parse(d.best_estado), null);
        await fim; assert.strictEqual(JSON.parse(d.scan_foto), null);
    });
    await t('tela: nada vem marcado; marcados, o botão conta mapas e horas; com a fila andando some o botão', async () => {
        const i = src.indexOf('    const invMarcosSel ='), f = src.indexOf('    function invHistoricoTela', i); assert(i > 0 && f > i);
        const tela = (sel, ativo) => new Function('ler', 'pgInt', 'pgDec', 'escHtml', 'VOC_CURTO', 'BEST', src.slice(i, f) + 'return invGratisTela;')(() => sel, String, (x) => Number(x).toFixed(1), String, {}, { ativo })(
            { marcos: [{ id: 105, titulo: 'POH', premio: '+1 ataque', ganho: 500, hoje: 700, falta: 10, horas: 2 }, { id: 49, titulo: 'Pits', premio: '+1 nível mágico', ganho: 900, hoje: null, falta: 10, horas: 3 }] });
        const a = tela([], false); assert(!/checked/.test(a) && /id="pg-inv-marcos"[^>]*disabled/.test(a) && /marque os mapas/.test(a));
        const b = tela([49, 105, 999], false); assert.strictEqual((b.match(/ checked/g) || []).length, 2); assert(/CAÇAR 2 MARCOS E VOLTAR · ~5.0 h/.test(b));
        const c = tela([49], true); assert(!/pg-inv-marcos"/.test(c) && /disabled/.test(c));
    });
    /* 2.99.17 — blessings depois de uma morte */
    const morre = (p, j, id) => { j.huntId = null; p.ws.ultimoEnded = { t: Date.now() + 1000, huntId: id || 105, reason: 'death' }; };
    const ligada = (bencaos) => { const [d, j] = novo(); d.best_cfg = JSON.stringify({ marcados: [105, 49], bencaos }); return [d, j, pagina(d, j)]; };
    await t('blessings: chave desligada (padrão) → não compra e a morte para a fila, como antes', async () => {
        for (const v of [undefined, false]) {
            const [, j, p] = ligada(v); p.bestIniciar(); await passos(p, 4); morre(p, j); await passos(p, 4);
            assert.deepStrictEqual([p.compras, p.BEST.ativo, p.entradas.length, p.restaurou], [undefined, false, 1, 'perfis']);
        }
    });
    await t('blessings: 1ª morte compra uma vez e volta ao mesmo mapa; 2ª no mesmo mapa só avisa, sem comprar nem trocar', async () => {
        const [, j, p] = ligada(true); p.bestIniciar(); await passos(p, 4); morre(p, j); await passos(p, 1);
        assert.deepStrictEqual([p.compras, p.entradas.length], [1, 1], 'compra antes de entrar');
        p.ws.ultimoEnded.t = Date.now() - 1; await passos(p, 4);
        assert.deepStrictEqual([p.compras, p.BEST.ativo, p.entradas], [1, true, [[105, 4], [105, 4]]]);
        morre(p, j); await passos(p, 4);
        assert.deepStrictEqual([p.compras, p.BEST.ativo, j.huntId, p.entradas.length], [1, false, null, 2]);
        assert(p.log.some(x => /2ª morte em Giant Spiders POH/.test(x)));
    });
    await t('blessings: compra falhou → registra no Log e a fila para, como hoje; sem nova tentativa', async () => {
        const [, j, p] = ligada(true); p.semOuro = true; p.bestIniciar(); await passos(p, 4); morre(p, j); await passos(p, 5);
        assert.deepStrictEqual([p.compras, p.BEST.ativo, p.entradas.length], [1, false, 1]); assert(p.log.some(x => /falta ouro/.test(x)));
    });
    await t('blessings: Auto Exit por ouro, morte no boss ou em outro mapa e marcos da Invasão não compram', async () => {
        for (const muda of [{ reason: 'no_gold' }, { boss: 'Zushuka' }, { huntId: 49 }]) {
            const [, j, p] = ligada(true); p.bestIniciar(); await passos(p, 4); morre(p, j); Object.assign(p.ws.ultimoEnded, muda); await passos(p, 4);
            assert.deepStrictEqual([p.compras, p.BEST.ativo], [undefined, false], JSON.stringify(muda));
        }
        const [, j, p] = ligada(true); p.bestIniciar(PEDIDOS); await passos(p, 4); morre(p, j); await passos(p, 4);
        assert.deepStrictEqual([p.compras, p.BEST.ativo], [undefined, false]);
    });
    await t('blessings: morte com o jogo fechado → ao abrir, compra e volta; falhou, segue como hoje; a contagem sobrevive ao F5', async () => {
        for (const semOuro of [false, true]) {
            const [d, j, p0] = ligada(true); p0.bestIniciar(); await passos(p0, 4); j.huntId = null;
            const abre = () => { const p = pagina(d, j); p.semOuro = semOuro; p.bestRecarregar(); p.BEST.carregou -= 20000; let foi = false; p.aoResumir = () => { if (!foi) { foi = true; d.morte_fora = JSON.stringify({ t: 1, huntId: 105 }); } }; return p; };
            let p = abre(); await passos(p, 5); assert.deepStrictEqual([p.compras, p.BEST.ativo, j.huntId], [1, true, 105]); assert.strictEqual(JSON.parse(d.morte_fora), null);
            j.huntId = null; p = abre(); await passos(p, 5); assert.deepStrictEqual([p.compras, p.BEST.ativo, j.huntId], [undefined, false, null], '2ª morte');
        }
    });
    await t('blessings: PARAR no meio da compra vale; a fila nova zera a contagem de mortes', async () => {
        const [d, j, p] = ligada(true); p.bestIniciar(); await passos(p, 4); morre(p, j);
        const passo = p.bestPasso(), parar = p.bestEncerrar('parado', 'info', 'nada'); await passo; await parar; await passos(p, 3);
        assert.deepStrictEqual([p.BEST.ativo, p.entradas.length], [false, 1]);
        p.ws.ultimoEnded = null; p.bestIniciar(); assert.deepStrictEqual(JSON.parse(d.best_estado).mortes, {});
    });
    console.log(n + ' testes ok');
})();
