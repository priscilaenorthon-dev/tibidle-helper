// Roda: node testes/auditoria.test.js
// Auditoria de 27/12 (2.99.11): cada bloco reproduz uma falha achada na tela ou no caminho das ações. Recorta a função pelo nome (4 espaços de recuo).
const L_ = {};
const fs = require('fs');
const SRC = fs.readFileSync(require('path').join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8').replace(/\r/g, '');
const L = SRC.split('\n');
L_.fn = (nome) => {
    const i = L.findIndex(x => x.startsWith('    async function ' + nome + '(') || x.startsWith('    function ' + nome + '(') || x.startsWith('    const ' + nome + ' = '));
    if (i < 0) throw new Error('não achei ' + nome);
    let j = i;
    while (L[j] !== '    }' && L[j] !== '    };') j++;
    return L.slice(i, j + 1).join('\n');
};
L_.linha = (trecho) => { const x = L.find(y => y.includes(trecho)); if (!x) throw new Error('sem linha ' + trecho); return x; };
L_.montar = (nomes, stubs) => new Function('S', 'with (S) {' + nomes.map(L_.fn).join('\n') + '\nreturn {' + nomes.join(',') + '};}')(stubs);
let ruim = 0;
L_.espera = (t, cond, det) => { if (!cond) ruim++; console.log((cond ? '  passou  ' : '  FALHOU  ') + t + (cond || !det ? '' : ' -> ' + det)); };
const L_ruim = () => { process.exitCode = ruim ? 1 : 0; return ruim; };

const { fn, linha, montar, espera } = L_;
(async () => {
    console.log('t1-boss-formacao');
    await (async () => {
async function roda(cacando) {
    const mem = { boss_foto: { boss: 'X', cfgs: { KNIGHT: { a: 1 }, DRUID: { a: 2 } }, form: { DRUID: '-2,0', SORCERER: '2,0' } } };
    const env = [], logs = [];
    const S = {
        VOCS: ['KNIGHT', 'DRUID'], ESTADO_WS: { boss: null }, ler: (k, d) => (k in mem ? mem[k] : d), guardar: (k, v) => { mem[k] = v; },
        caca: cacando, emHunt: () => S.caca, socketAberto: () => true, aplicarConfigSocket: async () => {}, dorme: async () => {}, falhou: (a, e) => { throw e; },
        indiceDaVoc: v => ['KNIGHT', 'DRUID'].indexOf(v), enviarWS: m => env.push(m), payloadBattleConfig: c => c, aplicarConfigLocal() {}, esperarQue: async f => f(),
        RAZAO: { posParty: { KNIGHT: '0,0', DRUID: '-4,0', SORCERER: '4,0' } }, log: t => logs.push(t),
        bossFormacaoPassos: (a, b) => Object.entries(b).filter(([v, p]) => a[v] !== p.join(','))
    };
    const { bossRestaurar } = montar(['bossRestaurar'], S);
    const n = () => env.filter(m => m.type === 'set_formation').length;
    await bossRestaurar(); const naHora = n();
    S.caca = true; await bossRestaurar(); // a próxima caçada
    return { naHora, depois: n(), foto: mem.boss_foto, logs };
}
await (async () => {
    const a = await roda(true); espera('controle: caçando, a formação volta', a.naHora === 2);
    const b = await roda(false); espera('desfeito na cidade, a formação volta na caçada seguinte', b.depois === 2, `set_formation enviados: ${b.depois}; foto: ${JSON.stringify(b.foto)}; log: ${b.logs[0]}`);
})();
    })();
    console.log('t2-aguentar-pular');
    await (async () => {
const R = { porVoc: { KNIGHT: {
    armor: { atual: { iid: 'a' }, melhor: { iid: 'magma', nome: 'magma coat', origem: 'mochila' }, ganho: 9 },
    legs: { atual: { iid: 'b' }, melhor: { iid: 'c', origem: 'mochila' }, ganho: 3 } } } };
const S = { EQUIP: { pular: new Set(['KNIGHT|armor']), res: R }, SLOTS_EQUIP: ['armor', 'legs'], trocaVale: () => true };
const { slotsTrocas } = montar(['slotsTrocas'], S);
espera('controle: no Equip o "pular" veta a armadura', slotsTrocas(['KNIGHT']).fila.length === 1);
const f = slotsTrocas(['KNIGHT'], R).fila.map(x => x.s);
espera('no Aguentar, a troca listada na tela entra na fila', f.includes('armor'), 'fila só com: ' + f);
    })();
    console.log('t3-pechincha-sem-resposta');
    await (async () => {
await (async () => {
    const mem = { pch_compras: [{ t: 1, n: 'k', nome: 'Key', qtd: 2, preco: 100, revenda: 500, tipo: 'arbitragem', compra: { id: 'B1', preco: 400, qtd: 2 }, media: 300 }] };
    const env = [], an = [];
    const S = {
        ler: (k, d) => mem[k] || d, guardar: (k, v) => { mem[k] = v; }, PCH: {}, MK: { ocupado: null }, mkImpedimento: () => null, avisar() {}, renderizar() {}, log() {},
        mkCarregarRest: async () => {}, mkRid: () => 'r', mkErroTexto: x => x, mkFmt: x => x, mkMin: x => x.toLowerCase(),
        mkPedir: async (t) => { env.push(t); return t === 'market_list' ? { ok: true, data: { orders: [{ id: 'B1', quantityRemaining: 2, unitPrice: 400 }] } } : { erro: 'sem_resposta' }; },
        mkAnunciarUm: async it => { an.push(it.qtd); return { ok: true }; }
    };
    await montar(['pchRevender'], S).pchRevender(0);
    espera('venda sem resposta (pode ter dado certo) não anuncia o mesmo lote de novo', an.length === 0, `mandou ${env} e depois anunciou ${an} un.`);
})();
    })();
    console.log('t4-comprar-e-montar');
    await (async () => {
const btn = {}, ch = [];
new Function('$', 'INV', 'invMaxFazer', 'falhou', 'ligarDoisToques', 'pgInt', linha("const bc = $('#pg-inv-comprar')"))(
    () => btn, { max: { fase: 'pronto', custo: 3000000 } }, async c => { ch.push(c); }, () => {}, () => {}, String);
if (btn.onclick) btn.onclick();
espera('um toque só não compra', ch.length === 0, 'invMaxFazer(' + ch[0] + ') chamado no 1º toque');
    })();
    console.log('t5-scan-ir');
    await (async () => {
const mk = m => ({ dataset: { scanIr: '7', scanModelo: m }, textContent: 'ir ›', classList: { add() {}, remove() {} } });
const A = mk('area'), B = mk('equilibrado'), foi = [];
new Function('garantirCssAH', '$$', 'MODELOS', 'scanIrPara', 'setTimeout',
    'let _doisToques = { chave: null, ate: 0 };\n' + fn('ligarDoisToques') + '\n' + linha("$$('[data-scan-ir]')"))(
    () => {}, () => [A, B], { area: 1, equilibrado: 1 }, (i, m) => foi.push(m), () => {});
A.onclick(); const rot = B.textContent; B.onclick();
espera('1º toque no cartão "área" não confirma o "equilibrado"', foi.length === 0, `executou ${foi} com o botão ainda escrito "${rot}"`);
    })();
    console.log('t6-forja-orcamento');
    await (async () => {
const el = {}, foi = [];
const $ = q => el[q] || (el[q] = {});
const FJ = { sel: 'p', rank: [{ peca: { iid: 'p' }, estrategias: [{}] }], estr: 0, orcamento: 100000, conf: 0 };
new Function('$', '$$', 'FJ', 'fjForjar', 'renderizar', 'ligarCalcForja', 'setTimeout', fn('ligarForja') + '\nligarForja();')(
    $, () => [], FJ, () => foi.push(FJ.orcamento), () => {}, () => {}, () => {});
el['#tb-fj-forjar'].onclick();
el['#tb-fj-orc'].value = '9000000'; el['#tb-fj-orc'].onchange();
el['#tb-fj-forjar'].onclick();
espera('mudar o orçamento derruba a confirmação armada', foi.length === 0, 'forjou com orçamento ' + foi[0]);
    })();
    console.log('t8-destrancar-calado');
    await (async () => {
await (async () => {
    let n = 0;
    const S = { INV: {}, socketAberto: () => true, MK: { ocupado: 'pechinchas' }, renderizar: () => n++, log: () => n++, avisar: () => n++ };
    await montar(['invDestrancar'], S).invDestrancar();
    espera('DESTRANCAR com o Mercado ocupado diz por quê', n > 0, 'nenhum aviso, log ou repinte');
})();
    })();
    console.log('t9-melhorias-parar');
    await (async () => {
await (async () => {
    const av = [];
    const S = {
        ML: {}, MK: { ocupado: null, copias: {} }, avisar: (a, t) => av.push(t), renderizar() {}, log() {}, socketAberto: () => true, mkPremiumAgora: () => true,
        EQUIP: { res: {}, t: Date.now() }, ML_CATS: ['a', 'b', 'c', 'd'], MK_CATS: {}, mkLerMinhas: async () => ({}),
        mkPedir: async (t, d) => { S.MK.copias['cat:' + d.category] = { copies: [] }; if (d.category === 'a') S.MK.parar = true; return { ok: true }; },
        mkErroTexto: x => x, MK_PARA_TUDO: new Set(), basePorNome: async () => ({}), mlRecalcular() { S.ML.nCands = 5; }
    };
    await montar(['mlProcurar'], S).mlProcurar();
    espera('PARAR no meio: o aviso diz que a leitura ficou pela metade', /interromp|parad|parcial|metade/i.test(av.join()), `leu ${Object.keys(S.MK.copias).length} de 4 categorias e avisou: "${av.join()}"`);
})();
    })();
    console.log('painel-recolocado');
    {
        const no = (id) => ({ id, isConnected: true }), filhos = (l) => ({ l, append(...x) { x.forEach(n => { n.isConnected = true; l.push(n); }); }, appendChild(n) { this.append(n); } });
        let desenhos = 0; const doc = { body: filhos([]), head: filhos([]), getElementById: () => doc.outro || null }, S = { document: doc, renderizar: () => { desenhos++; }, _painelNos: null };
        const { segurarPainel } = montar(['segurarPainel'], S);
        espera('sem painel montado não faz nada', segurarPainel() === false);
        S._painelNos = { st: no('st'), cx: no('cx'), m: no('m') };
        espera('painel no lugar: nada muda', segurarPainel() === false && doc.body.l.length === 0 && desenhos === 0);
        S._painelNos.st.isConnected = S._painelNos.cx.isConnected = false;
        espera('o jogo apagou: voltam os mesmos nós e o estilo', segurarPainel() === true && doc.body.l.length === 2 && doc.head.l.length === 1 && desenhos === 1 && segurarPainel() === false);
        S._painelNos.cx.isConnected = false; doc.outro = {};
        espera('outra cópia do Helper já tem painel: não duplica', segurarPainel() === false && doc.body.l.length === 2);
    }
    console.log('fila-se-solta-da-tela-da-invasao');
    {
        const ab = new Set(['invasao-close']); let agora = 1e12, scrims = 1, cliques = 0; const logs = [];
        const S = { _invParadaT: 0, _invParadaV: 0, tid: (k) => (ab.has(k) ? { click: () => { cliques++; ab.delete(k); } } : null), $$: () => Array(scrims).fill(0), Date: { now: () => agora }, log: (m) => logs.push(m) };
        const { bestSoltarInvasao } = montar(['bestSoltarInvasao'], S), anda = (s) => { let r = false; for (let i = 0; i < s; i += 5) { r = bestSoltarInvasao() || r; agora += 5000; } return r; };
        espera('antes de 90 s o dono pode estar lendo', !anda(80) && cliques === 0);
        espera('parada há 90 s: fecha e registra', anda(20) && cliques === 1 && logs.length === 1);
        ab.add('invasao-close'); scrims = 2;
        espera('outra janela junto: não mexe', !anda(200) && cliques === 1);
        scrims = 1; ab.add('summary-close');
        espera('com o resumo da caçada: não mexe', !anda(200) && cliques === 1);
    }
    console.log('confirmar-hunt-e-ranking-vazio');
    {
        const mem = {}; let telas = 0, no = { hunt: { id: 209, title: 'Madareth' } };
        const S = { _huntPorSocket: () => no, guardar: (k, v) => { mem[k] = v; }, _huntCache: null, tid: () => { telas++; return null; } };
        const { confirmarHuntPeloExplore } = montar(['confirmarHuntPeloExplore'], S);
        const r = await confirmarHuntPeloExplore();
        espera('confirmar hunt: usa o mapa do socket, sem abrir a tela', r.hunt && r.hunt.id === 209 && mem.hunt_id === 209 && mem.hunt_manual === 209 && telas === 0);
        no = null; const r2 = await confirmarHuntPeloExplore();
        espera('confirmar hunt: sem socket, tenta a tela', !!r2.erro && telas === 1);
        const falhas = [], INV = { hoje: { date: 'x' } };
        const S2 = { INV, INV_TELAS_REPLAY: [], invFecharTelas: async () => 0, socketAberto: () => true, renderizar() {}, tid: () => ({}), invPedirResposta: async () => ({ date: 'x', linhas: [] }), falhou: (a, e) => falhas.push(e.message) };
        const { invLerReplays } = montar(['invLerReplays'], S2);
        await invLerReplays(true);
        espera('ranking vazio sozinho: sem erro no Log nem aviso', !falhas.length && !INV.aviso && !INV.erro && INV.lendo === false);
        await invLerReplays(false);
        espera('ranking vazio pelo botão: explica', !falhas.length && /1ª janela/.test(INV.aviso) && INV.lendo === false);
    }
    console.log('tela-do-jogo-caiu');
    {
        const src = SRC, i = src.indexOf('    const telaQuebrada = '), f = src.indexOf('    const celularJogo = ', i), mem = {}; let recargas = 0, casca = false, titulo = 'Application error: a client-side exception has occurred';
        const X = new Function('tid', '$$', 'ler', 'guardar', 'log', 'location', src.slice(i, f) + 'return { telaQuebrada, podeRecarregar, recarregarQuebrada };')(
            (n) => (casca && n === 'mobile-shell' ? {} : null), () => [{ textContent: titulo }], (k, d) => mem[k] || d, (k, v) => { mem[k] = v; }, () => { }, { reload() { recargas++; } });
        espera('tela morta é reconhecida', X.telaQuebrada() === true);
        casca = true; espera('com o jogo aberto não', X.telaQuebrada() === false); casca = false; titulo = 'Seu grupo'; espera('outro título não', X.telaQuebrada() === false);
        for (let k = 0; k < 5; k++) X.recarregarQuebrada();
        espera('recarrega no máximo 3 vezes em 15 min', recargas === 3);
        espera('depois de 15 min pode de novo', X.podeRecarregar([1, 2, 3], 16 * 60000).length === 1);
    }
    console.log('volta-da-manutencao');
    {
        const i = SRC.indexOf('    const telaManutencao = '), f = SRC.indexOf('    const celularJogo = ', i), mem = {}; let recargas = 0, aviso = 'O jogo está em manutenção.', casca = false, saude = { ok: true, st: 'starting' };
        const X = new Function('tid', 'ler', 'guardar', 'log', 'location', 'fetch', SRC.slice(i, f) + 'return { telaManutencao, voltarDaManutencao };')(
            (n) => (n === 'not-allowed' && aviso ? { textContent: aviso } : casca && n === 'mobile-shell' ? {} : null), (k, d) => (k in mem ? mem[k] : d), (k, v) => { mem[k] = v; }, () => { }, { reload() { recargas++; } },
            async () => { if (saude === null) throw new Error('rede'); return { ok: saude.ok, json: async () => ({ status: saude.st }) }; });
        const T = 1e12;
        await X.voltarDaManutencao(T); espera('servidor ainda ligando: espera', recargas === 0);
        saude = { ok: false, st: 'ok' }; await X.voltarDaManutencao(T); saude = null; await X.voltarDaManutencao(T); espera('503 ou sem rede: espera, sem erro', recargas === 0);
        saude = { ok: true, st: 'ok' }; await X.voltarDaManutencao(T); espera('voltou: recarrega', recargas === 1);
        await X.voltarDaManutencao(T + 60000); espera('não recarrega de novo antes de 2 min', recargas === 1);
        await X.voltarDaManutencao(T + 121000); espera('aviso continua: tenta de novo', recargas === 2);
        casca = true; await X.voltarDaManutencao(T + 9e5); casca = false; aviso = 'Conta sem acesso'; await X.voltarDaManutencao(T + 9e5); aviso = null; await X.voltarDaManutencao(T + 9e5);
        espera('jogo aberto, outro aviso ou sem aviso: não mexe', recargas === 2);
    }
    console.log('celular-encerrar-cacada');
    {
        const env = (cel) => { const J = { cacando: true, cliques: 0 }; return Object.assign(J, { tid: (n) => (n === 'stop' && J.cacando ? { click() { J.cacando = false; J.cliques++; } } : n === 'actionbar-selling' && !cel && !J.cacando ? {} : null),
            $$: () => [], esperarQue: async (f) => f() || null, dorme: async () => { }, log() { }, emHunt: () => J.cacando, naCidade: () => cel && !J.cacando, finalizarHuntSocket: async () => ({ erro: 'não era para vir aqui' }) }); };
        for (const cel of [false, true]) { const J = env(cel), r = await montar(['finalizarHunt'], J).finalizarHunt(); espera((cel ? 'celular' : 'PC') + ': encerra e reconhece a cidade', r.ok === true && J.cliques === 1, JSON.stringify(r)); }
    }
    console.log(L_ruim() ? 'FALHARAM: ' + L_ruim() : 'auditoria ok');
})().catch(e => { console.log('FAIL', e); process.exitCode = 1; });
