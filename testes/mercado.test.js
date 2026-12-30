// Roda: node testes/mercado.test.js
// ABA MERCADO (2.11). Duas partes:
//  1) funções PURAS do trecho @@MERCADO-INICIO … @@MERCADO-PURO-FIM: regra de
//     preço (menor −1 sem contar as minhas ordens, empate, média 30 d), cópia
//     forjada (mesma raridade e mesmo refino), taxa, piso do NPC, exclusões
//     (selado, imbuído, protegido, usado, Equip, "nunca vender"), ritmo.
//  2) o userscript INTEIRO num vm com um servidor falso no WebSocket (mesmo
//     mundo de testes/fumaca.test.js): ATUALIZAR só lê; nada sai sem os 2
//     toques; fila depot_withdraw → market_create com o payload exato; erro
//     sem requestId (rate_limited, insufficient_item) casado pela janela de
//     tempo; conta sem Premium não anuncia.
'use strict';
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const raiz = path.join(__dirname, '..');
const SRC = fs.readFileSync(process.argv[2] || path.join(raiz, 'tibidle-helper.user.js'), 'utf8');
const le = (p) => JSON.parse(fs.readFileSync(path.join(raiz, p), 'utf8'));
const igual = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);
const trecho = (a, b) => { const i = SRC.indexOf(a), f = SRC.indexOf(b); assert(i > 0 && f > i, 'marcador ausente: ' + a); return SRC.slice(i, f); };

let n = 0, falhas = 0;
const testes = [];
const t = (nome, fn) => testes.push([nome, fn]);
async function rodar() {
    for (const [nome, fn] of testes) {
        try { await fn(); n++; console.log('ok  ', nome); }
        catch (e) { falhas++; console.log('FAIL', nome, '\n   ', (e && e.stack || String(e)).split('\n').slice(0, 5).join('\n    ')); }
    }
    console.log(`\n${n} testes ok` + (falhas ? ` · ${falhas} FALHARAM` : ''));
    if (falhas) process.exitCode = 1;
}

/* catálogos (recorte de /tradeable e /prices reais de 29/09) */
const TRAD = {
    'dragon ham': { cat: 'comida' }, 'small ruby': { cat: 'valiosos' }, 'orc tooth': { cat: 'despojos' }, 'wolf paw': { cat: 'despojos' },
    'elvish bow': { cat: 'armas', sub: 'distancia', hands: 2, forjavel: true }, 'plate armor': { cat: 'armaduras', forjavel: true }, 'might ring': { cat: 'aneis' }
};
const NPC = { 'dragon ham': 1, 'small ruby': 250, 'orc tooth': 150, 'wolf paw': 70, 'elvish bow': 200, 'plate armor': 400, 'might ring': 250, 'gold coin': 1 };
const ordem = (id, item, preco, x) => Object.assign({ id, side: 'SELL', asset: 'ITEM', itemName: item, unitPrice: preco, quantityTotal: 1, quantityRemaining: 1,
    escrowGold: 0, creationFeePaid: Math.max(1, Math.floor(preco * 0.05)), status: 'OPEN', expiresAt: 1759150000000 + 2 * 864e5 }, x || {});

/* ======================================================= 1) funções puras */
const P = new Function(`${trecho('/* @@MERCADO-INICIO', '/* @@MERCADO-PURO-FIM */')}
    return { mkTaxa, mkSugerir, mkMontar, mkRevisao, mkAbaixoDoNpc, mkEsperaNecessaria, mkMesmoCorte, mkPremium, mkAcoesNoMinuto, mkVendas, MK_ESPACO_MS, precoReferencia, mkDegrau };`)();
const base = (x) => Object.assign({ tradeable: TRAD, npc: NPC, taxa: 0.05, catalogo: {}, minhas: [], livros: {}, copias: {}, stats: {},
    prot: { nomes: [], iids: [] }, nunca: [], equip: { usadas: [], reservas: [] }, naCidade: true, digitados: {}, marcados: [] }, x || {});
const linha = (r, chave) => r.linhas.find(l => l.chave === chave);

t('2.35.4 cadeado: sem a lista de protegidos do jogo (protLido false) nada fica pronto; com ela, a cópia protegida sai da lista', () => {
    const cat = { 'small ruby': { trades30d: 4, avgPrice30d: 900 } };
    let r = P.mkMontar(base({ bag: { 'small ruby': 2 }, catalogo: cat, livros: { 'small ruby': { orders: [{ id: 'x', side: 'SELL', unitPrice: 950, quantityRemaining: 1 }] } }, protLido: false }));
    assert(/cadeado/.test(linha(r, 'n:small ruby').bloqueio), 'sem a lista do cadeado: ' + linha(r, 'n:small ruby').bloqueio);
    r = P.mkMontar(base({ bag: { 'small ruby': 2 }, catalogo: cat, livros: { 'small ruby': { orders: [{ id: 'x', side: 'SELL', unitPrice: 950, quantityRemaining: 1 }] } }, protLido: true }));
    assert(!/cadeado/.test(linha(r, 'n:small ruby').bloqueio || ''), 'com a lista lida e nada protegido, o cadeado não barra');
    r = P.mkMontar(base({ bagInst: [{ iid: 'e9', name: 'elvish bow', forja: { raridade: 1 } }], bag: { 'elvish bow': 1 }, protLido: true,
        prot: { nomes: [], iids: ['e9'] }, equip: { usadas: [], reservas: [], sobras: ['e9'] }, liberadas: ['e9'] }));
    assert(!linha(r, 'i:e9'), 'protegida virou linha mesmo liberada pelo Equip');
    assert(/protegido/.test((r.fora.find(f => f.iid === 'e9') || {}).motivo));
});
t('cópia presa num preset da Invasão não vira linha, nem liberada pelo Equip', () => {
    const r = P.mkMontar(base({ bagInst: [{ iid: 'e9', name: 'elvish bow', forja: { raridade: 1 } }], bag: { 'elvish bow': 1 }, protLido: true, pinadas: ['e9'], equip: { usadas: [], reservas: [], sobras: ['e9'] }, liberadas: ['e9'] }));
    assert(!linha(r, 'i:e9') && /Invasão/.test((r.fora.find(f => f.iid === 'e9') || {}).motivo));
});
t('taxa = max(1, floor(preço × qtd × 5 %)) — igual ao cliente', () => {
    assert.strictEqual(P.mkTaxa(100, 1, 0.05), 5);
    assert.strictEqual(P.mkTaxa(10, 1, 0.05), 1, 'mínimo de 1');
    assert.strictEqual(P.mkTaxa(99, 5, 0.05), 24, '495 × 5 % = 24,75 → 24');
    assert.strictEqual(P.mkTaxa(1000, 3), 150, 'sem alíquota: 5 % da wiki');
    assert.strictEqual(P.mkTaxa(0, 1, 0.05), null);
    assert.strictEqual(P.mkTaxa(1000, 1, 0.1), 100);
});

t('preço sugerido: menor de OUTRO −1; o meu não conta; empate vai −1; média 30 d; vazio', () => {
    igual(P.mkSugerir({ outros: [500, 480] }), { preco: 479, origem: 'menor', ref: 480 });
    igual(P.mkSugerir({ outros: [500], meus: [450] }), { preco: 450, origem: 'meu', ref: 450 }, 'o menor já é meu: fica o meu');
    igual(P.mkSugerir({ outros: [500], meus: [500] }), { preco: 499, origem: 'menor', ref: 500 }, 'empate não é "o menor é meu"');
    igual(P.mkSugerir({ outros: [500], meus: [620] }), { preco: 499, origem: 'menor', ref: 500 });
    igual(P.mkSugerir({ outros: [], meus: [], media: 333.6 }), { preco: 334, origem: 'media', ref: 333.6 });
    igual(P.mkSugerir({ meus: [700], media: 100 }), { preco: 700, origem: 'meu', ref: 700 }, 'sem outro vendedor e com anúncio meu: fica o meu');
    igual(P.mkSugerir({}), { preco: null, origem: 'vazio', ref: null });
    igual(P.mkSugerir({ outros: [1] }), { preco: 1, origem: 'menor', ref: 1 }, 'nunca abaixo de 1');
});

t('empilhável: mochila + depósito, menor −1 do catálogo, retirar do depósito, líquido e NPC', () => {
    const r = P.mkMontar(base({ bag: { 'small ruby': 3 }, depot: [{ itemName: 'small ruby', count: 2 }],
        catalogo: { 'small ruby': { name: 'small ruby', sellOrders: 4, minSell: 900, trades30d: 10 } }, marcados: ['n:small ruby'] }));
    const l = linha(r, 'n:small ruby');
    assert(l, 'linha do small ruby não montou');
    assert.strictEqual(l.qtd, 5); assert.strictEqual(l.preco, 899); assert.strictEqual(l.origem, 'menor');
    igual(l.retirar, [{ name: 'small ruby', count: 2 }]);
    assert.strictEqual(l.taxa, 224); assert.strictEqual(l.liquido, 899 * 5 - 224); assert.strictEqual(l.npcTotal, 1250);
    assert.strictEqual(l.bloqueio, null); assert.strictEqual(l.marcado, true);
    assert.strictEqual(r.plano.n, 1); assert.strictEqual(r.plano.taxa, 224);
    assert(r.pendencias.every(x => x.tipo === 'market_stats'), '2.27.0: o único pedido extra é a média de 30 d (piso), que não segura o preço: ' + JSON.stringify(r.pendencias));
});

t('minhas ordens não contam: livro só quando o menor pode ser meu; o menor já é meu = mantém', () => {
    const cat = (minSell, sellOrders) => ({ 'small ruby': { name: 'small ruby', sellOrders, minSell, trades30d: 10 } });
    const minhas = [ordem('m1', 'small ruby', 900)];
    // catálogo diz 900 (o meu) e há outras 3 ordens: precisa do livro
    let r = P.mkMontar(base({ bag: { 'small ruby': 2 }, catalogo: cat(900, 4), minhas }));
    igual(r.pendencias.map(p => [p.tipo, p.data]), [['market_list', { asset: 'ITEM', itemName: 'small ruby' }]]);
    assert(/falta ler o preço/.test(linha(r, 'n:small ruby').bloqueio));
    // livro: a minha a 900 (ignorada), outro a 950, uma compra a 800 (ignorada) → o menor é o meu: fica 900
    const livro = (outro) => ({ 'small ruby': { orders: [{ id: 'm1', side: 'SELL', unitPrice: 900, quantityRemaining: 1 }, { id: 'x2', side: 'SELL', unitPrice: outro, quantityRemaining: 3 }, { id: 'x3', side: 'BUY', unitPrice: 800, quantityRemaining: 1 }] } });
    r = P.mkMontar(base({ bag: { 'small ruby': 2 }, catalogo: cat(900, 4), minhas, livros: livro(950) }));
    let l = linha(r, 'n:small ruby'); assert.strictEqual(l.preco, 900); assert.strictEqual(l.origem, 'meu');
    // outro vendedor mais barato que eu no livro: −1 dele
    r = P.mkMontar(base({ bag: { 'small ruby': 2 }, catalogo: cat(900, 4), minhas, livros: livro(880) }));
    l = linha(r, 'n:small ruby'); assert.strictEqual(l.preco, 879); assert.strictEqual(l.origem, 'menor');
    // catálogo já mostra alguém abaixo do meu: sem livro
    r = P.mkMontar(base({ bag: { 'small ruby': 2 }, catalogo: cat(850, 4), minhas }));
    assert(r.pendencias.every(x => x.tipo === 'market_stats'), 'sem livro (2.27.0: só a média entra na fila)'); assert.strictEqual(linha(r, 'n:small ruby').preco, 849);
    // todas as ordens do livro são minhas: sem livro, fica o meu
    r = P.mkMontar(base({ bag: { 'small ruby': 2 }, catalogo: cat(900, 1), minhas }));
    assert(r.pendencias.every(x => x.tipo === 'market_stats'), 'sem livro (2.27.0: só a média entra na fila)'); assert.strictEqual(linha(r, 'n:small ruby').preco, 900);
});

t('2.94.0 — lote minúsculo não faz o preço: segue o degrau seguinte (order fragment t2 ao vivo em 25/12)', () => {
    const o = (id, p, q) => ({ id, side: 'SELL', unitPrice: p, quantityRemaining: q });
    const fila = [o('a', 10900, 10), o('b', 15950, 918), o('c', 15999, 128)];
    igual(P.mkDegrau(fila), { ref: 15950, menor: 10900, un: 10, unDegrau: 1046 });
    igual(P.mkDegrau([o('a', 399, 6), o('b', 494, 16542), o('c', 495, 7583)]).ref, 494, 'cleansing fragment t1');
    // os outros do mesmo dia NÃO pulam
    assert.strictEqual(P.mkDegrau([o('a', 33999, 100), o('b', 34000, 500), o('c', 48000, 500)]), null, 'cleansing t2: 600 un. no preço baixo é preço de verdade');
    assert.strictEqual(P.mkDegrau([o('a', 7389, 47), o('b', 7390, 2937)]), null, 'sem salto');
    assert.strictEqual(P.mkDegrau([o('a', 3400, 10)]), null, 'sozinho');
    assert.strictEqual(P.mkDegrau([o('a', 100, 5), o('b', 5000, 9000)]), null, 'parede fantasiosa: acima do dobro não pula');
    assert.strictEqual(P.mkDegrau([o('a', 100, 5), o('b', 150, 20)]), null, 'poucas unidades em cima não são parede');
    igual(P.mkDegrau([o('a', 100, 5), o('b', 130, 5), o('c', 160, 3000)]), { ref: 160, menor: 100, un: 10, unDegrau: 3000 }, 'dois lotes minúsculos seguidos');
    const n = 'small ruby', cat = { [n]: { name: n, sellOrders: 3, sellUnits: 1056, minSell: 10900, trades30d: 846 } }, stats = { [n]: { stats: { avg: 9781 } } };
    let r = P.mkMontar(base({ bag: { [n]: 24 }, catalogo: cat, stats }));
    igual(r.pendencias.filter(p => p.tipo === 'market_list').length, 1, 'com 100+ un. à venda a fila é lida'); assert(/falta ler o preço/.test(linha(r, 'n:' + n).bloqueio), 'sem ler, não anuncia no escuro');
    r = P.mkMontar(base({ bag: { [n]: 24 }, catalogo: cat, stats, livros: { [n]: { orders: fila } } }));
    let l = linha(r, 'n:' + n); assert.strictEqual(l.preco, 15949); assert(/só 10 un\./.test(l.nota), l.nota);
    r = P.mkMontar(base({ bag: { [n]: 24 }, catalogo: cat, stats, livros: { [n]: { erro: 'rate' } } }));
    assert.strictEqual(linha(r, 'n:' + n).preco, 10899, 'fila com erro: volta à regra antiga');
    // REVISAR: o anúncio que saiu a 10.899 é apontado; o de ganho pequeno não
    const rev = (preco, q) => P.mkRevisao({ minhas: [ordem('m', n, preco, { quantityRemaining: q, quantityTotal: q })], catalogo: { [n]: Object.assign({}, cat[n], { sellOrders: 4, minSell: preco }) }, tradeable: TRAD, taxa: 0.05, livros: { [n]: { orders: fila.concat([o('m', preco, q)]) } }, copias: {}, stats }).linhas[0];
    l = rev(10899, 24); assert.strictEqual(l.situacao, 'degrau'); assert.strictEqual(l.novo, 15949);
    l = rev(14000, 24); assert.strictEqual(l.situacao, 'menor', 'o ganho não paga 5× a taxa nova'); assert.strictEqual(l.novo, null);
    l = rev(15949, 24); assert.strictEqual(l.situacao, 'menor'); assert.strictEqual(l.novo, null);
});
t('sem concorrente: média de 30 dias (arredondada); sem histórico: vazio, sem pedido; digitado vale', () => {
    const cat = (tr) => ({ 'orc tooth': { name: 'orc tooth', sellOrders: 0, minSell: null, trades30d: tr } });
    let r = P.mkMontar(base({ bag: { 'orc tooth': 4 }, catalogo: cat(5) }));
    igual(r.pendencias.map(p => [p.tipo, p.data]), [['market_stats', { itemName: 'orc tooth' }]]);
    r = P.mkMontar(base({ bag: { 'orc tooth': 4 }, catalogo: cat(5), stats: { 'orc tooth': { stats: { avg: 412.4, min: 300, max: 500, samples: 9 } } } }));
    let l = linha(r, 'n:orc tooth'); assert.strictEqual(l.preco, 412); assert.strictEqual(l.origem, 'media');
    r = P.mkMontar(base({ bag: { 'orc tooth': 4 }, catalogo: cat(0) }));
    l = linha(r, 'n:orc tooth');
    assert.strictEqual(r.pendencias.length, 0, 'sem negócio em 30 d não pede média');
    assert.strictEqual(l.preco, null); assert.strictEqual(l.origem, 'npc', '2.64.0: a origem diz "vender no NPC"'); assert.strictEqual(l.bloqueio, 'vender no NPC', '2.16.5: sem negócio em 30 d e o NPC compra → NPC, não "digite"');
    r = P.mkMontar(base({ bag: { 'orc tooth': 4 }, catalogo: cat(0), digitados: { 'n:orc tooth': '300' }, marcados: ['n:orc tooth'] }));
    l = linha(r, 'n:orc tooth'); assert.strictEqual(l.preco, 300); assert.strictEqual(l.origem, 'digitado'); assert.strictEqual(l.bloqueio, null);
    assert.strictEqual(r.plano.n, 1);
    // item nunca listado nem negociado (fora do catálogo do mercado): vazio, sem pedido
    r = P.mkMontar(base({ bag: { 'wolf paw': 2 }, catalogo: {} }));
    assert.strictEqual(r.pendencias.length, 0); assert.strictEqual(linha(r, 'n:wolf paw').origem, 'npc', '2.64.0: o NPC compra (70) → "vender no NPC"');
});

t('cópia forjada: só mesma raridade E mesmo refino; minha cópia não conta; 1 pedido por categoria', () => {
    const catalogo = { 'elvish bow': { name: 'elvish bow', sellOrders: 0, minSell: null, copyOrders: 5, trades30d: 3 } };
    const e = { bagInst: [{ iid: 'b1', name: 'elvish bow', forja: { raridade: 2, refino: 3 } }],
                depot: [{ itemName: 'elvish bow', count: 1, iid: 'b2', forja: { raridade: 1, refino: 0 }, slot: 'weapon' }], bag: { 'elvish bow': 1 }, catalogo };
    let r = P.mkMontar(base(e));
    igual(r.pendencias.map(p => [p.tipo, p.data]), [['market_copies', { category: 'armas' }]], 'duas peças da mesma categoria = um pedido');
    const cp = (orderId, preco, rar, ref) => ({ orderId, itemName: 'elvish bow', unitPrice: preco, sellerName: 'x', instance: { iid: 'i' + orderId, name: 'elvish bow', forja: { raridade: rar, refino: ref } }, expiresAt: 1 });
    const copias = { 'cat:armas': { copies: [cp('m9', 5000, 2, 3), cp('o1', 5200, 2, 3), cp('o2', 3000, 2, 2), cp('o3', 2500, 1, 0), cp('o4', 900, 3, 3)] } };
    r = P.mkMontar(base(Object.assign({}, e, { copias, minhas: [ordem('m9', 'elvish bow', 5000, { forja: { raridade: 2, refino: 3 } })] })));
    const b1 = linha(r, 'i:b1'), b2 = linha(r, 'i:b2');
    assert.strictEqual(b1.preco, 5000, 'minha cópia (m9) é a menor do corte raro +3: fica a minha'); assert.strictEqual(b1.origem, 'meu');
    assert.strictEqual(b2.preco, 2499, 'incomum +0: só a o3 (2500) é do mesmo corte'); assert.strictEqual(b2.origem, 'menor');
    assert.strictEqual(b2.tipo, 'copia'); assert.strictEqual(b2.qtd, 1);
    igual(b2.retirar, [{ name: 'elvish bow', count: 1, iid: 'b2' }]);
    // sem a minha: o menor do corte raro +3 é o o1 (5200), não o o2 (+2) nem o o4 (épico)
    r = P.mkMontar(base(Object.assign({}, e, { copias: { 'cat:armas': { copies: copias['cat:armas'].copies.filter(c => c.orderId !== 'm9') } } })));
    assert.strictEqual(linha(r, 'i:b1').preco, 5199);
    // 2.11.8 — sem cópia do mesmo corte: SEM sugestão (a média de 30 d mistura raridades: dress comum a 104.790 ao vivo)
    r = P.mkMontar(base(Object.assign({}, e, { copias: { 'cat:armas': { copies: [cp('o4', 900, 3, 3)] } }, stats: { 'elvish bow': { stats: { avg: 4100.2 } } } })));
    const l = linha(r, 'i:b1'); assert.strictEqual(l.preco, null); assert.strictEqual(l.origem, 'vazio'); assert(/digite/.test(l.bloqueio)); assert(/todas as raridades/.test(l.nota));
    assert(!r.pendencias.some(p => p.tipo === 'market_stats'), 'cópia não pede a média de 30 d');
    // 2.11.20 — lista branca: com a leitura do Equip, só a cópia que ele pôs nas SOBRAS pode ser marcada
    r = P.mkMontar(base(Object.assign({}, e, { copias, equip: { usadas: [], reservas: [], sobras: ['b2'] } })));
    assert(r.fora.some(f => f.iid === 'b1' && /não pôs nas sobras/.test(f.motivo)), 'b1 fora das sobras tem que ser barrada: ' + JSON.stringify(r.fora));
    assert(linha(r, 'i:b2'), 'b2 está nas sobras: pode ser anunciada');
    // Equip não calculado: cópia não pode ser marcada
    r = P.mkMontar(base(Object.assign({}, e, { copias, equip: null })));
    assert(/ATUALIZAR no Equip/.test(linha(r, 'i:b1').bloqueio));
    assert(P.mkMesmoCorte({ raridade: 0 }, { raridade: 0, refino: 0 }) && !P.mkMesmoCorte({ raridade: 0 }, { refino: 0 }), 'corte ausente do anúncio = −1 (como o cliente)');
});

t('2.14.12 — cópia forjada: o ENCAIXE faz o preço — só cópias com os mesmos atributos contam (06/10: dark armor regen mana 250k × resist 9k)', () => {
    const catalogo = { 'plate armor': { name: 'plate armor', sellOrders: 0, minSell: null, copyOrders: 9, trades30d: 85 } };
    const fj = (rar, atrs, pot) => ({ fonte: 'drop', raridade: rar, refino: 0, potenciaBase: pot || 100, atributos: atrs.map(([id, valor]) => ({ id, valor })) });
    const cp = (orderId, preco, forja) => ({ orderId, itemName: 'plate armor', unitPrice: preco, sellerName: 'x', instance: { iid: 'i' + orderId, name: 'plate armor', forja }, expiresAt: 1 });
    const copias = { 'cat:armaduras': { copies: [
        cp('c1', 850, fj(0, [], 292)), cp('c2', 8999, fj(1, [['regen_vida', 1.7]], 194)), cp('c3', 9999, fj(1, [['resist_gelo', 0.9]], 9)),
        cp('c4', 250000, fj(1, [['regen_mana', 1.2]], 306)), cp('c5', 280000, fj(1, [['regen_mana', 1.2]], 59)), cp('c6', 450000, fj(1, [['Regen-Mana', '1,2']], 46)),
        cp('c7', 14999, fj(2, [['resist_gelo', 0.6], ['max_mana', 36]], 186)), cp('c8', 450000, fj(2, [['resist_sagrado', 0.8], ['regen_mana', 1.2]], 62)),
        cp('c9', 94000, fj(1, [['resist_morte', 1]], 193)) ] } };
    const e = { bagInst: [
        { iid: 'a1', name: 'plate armor', forja: fj(1, [['regen_mana', 1.3]], 34) },
        { iid: 'a2', name: 'plate armor', forja: fj(1, [['resist_gelo', 1.2]], 220) },
        { iid: 'a3', name: 'plate armor', forja: fj(1, [['max_hp', 17]], 171) },
        { iid: 'a4', name: 'plate armor', forja: fj(2, [['regen_mana', 1.1], ['resist_sagrado', 0.9]], 80) },
        { iid: 'a5', name: 'plate armor', forja: fj(0, [], 292) } ], bag: { 'plate armor': 5 }, catalogo, copias };
    const r = P.mkMontar(base(e));
    const a1 = linha(r, 'i:a1');
    /* 2.27.0 — as três regen 1,2 têm potência 306/59/46 contra a minha 34: com as linhas iguais a potência desempata → todas são
     * "melhores"; o justo desce pela curva a partir da mais barata (250 mil) e multiplica pela potência (34/306)^0,35 travada em ×0,75 */
    assert.strictEqual(a1.preco, 187499, 'regen mana: a 1,2 a 250 mil é melhor (potência) — justo = 249.999 × 0,75: ' + JSON.stringify(a1.sug));
    assert.strictEqual(a1.sug.ref, 250000); assert.strictEqual(a1.origem, 'justo');
    assert(/regen mana/.test(a1.encaixe || ''), 'a linha diz qual encaixe serviu de referência: ' + a1.encaixe);
    /* 2.27.0 — resist gelo 1,2 (pot. 220) contra a c3 resist gelo 0,9 (pot. 9) a 9.999: a c3 é INFERIOR (valor e potência) → justo:
     * 9.999 × (1,2/0,9)^1,5 ≈ 15.395 × potência (220/9)^0,35 travada em ×1,4 → 21.552 (era 9.998: a mais barata −1) */
    assert.strictEqual(linha(r, 'i:a2').preco, 21552, 'resist gelo: a c3 (resist gelo) é a referência, inferior → sobe');
    const a3 = linha(r, 'i:a3');
    /* 2.27.0 — sem igual nem parecida: a MEDIANA do corte (incomum +0: 8.999, 9.999, 94.000, 250.000, 280.000, 450.000 → 94.000); era a mais barata −1 */
    assert.strictEqual(a3.preco, 94000); assert.strictEqual(a3.origem, 'faixa'); assert.strictEqual(a3.bloqueio, null);
    assert(/8\.999|8999/.test(a3.nota) && /confira/.test(a3.nota), 'a nota diz de onde veio o preço: ' + a3.nota);
    /* 2.27.0 — a igual Raro (c8) daria 449.999, mas as Incomum regen 1,2 (raridade abaixo, mesma nobre, linha não mais que 15 % melhor) vão a
     * 450 mil: peça de raridade maior vale mais que a inferior → piso 450.000 × 1,1 */
    assert.strictEqual(linha(r, 'i:a4').preco, 495000, 'raro: os mesmos 2 atributos (c8) são a referência, mas o piso da Incomum regen a 450 mil × 1,1 manda');
    assert.strictEqual(linha(r, 'i:a5').preco, 849, 'comum: sem atributos, como antes');
    // a minha ordem só conta como "meu" se tiver o mesmo encaixe
    let r2 = P.mkMontar(base(Object.assign({}, e, { minhas: [ordem('m1', 'plate armor', 240000, { forja: fj(1, [['regen_mana', 1.4]], 300) })] }))); // 2.16.5: "meu" também pede valor igual (±10 %)
    assert.strictEqual(linha(r2, 'i:a1').preco, 240000); assert.strictEqual(linha(r2, 'i:a1').origem, 'meu');
    r2 = P.mkMontar(base(Object.assign({}, e, { minhas: [ordem('m1', 'plate armor', 9999, { forja: fj(1, [['regen_vida', 2]], 300) })] })));
    assert.strictEqual(linha(r2, 'i:a1').preco, 187499, 'minha ordem de OUTRO encaixe (regen vida) não é "meu" para a regen mana (2.27.0: justo pela potência, como a1)');
    // mkMesmoCorte
    assert(P.mkMesmoCorte(fj(1, [['regen_mana', 1.3]]), fj(1, [['Regen Mana', '1,2']])), 'mesmo id normalizado, valor diferente = mesmo encaixe');
    assert(!P.mkMesmoCorte(fj(1, [['regen_mana', 1.3]]), fj(1, [['regen_vida', 1.3]])));
    assert(!P.mkMesmoCorte(fj(1, [['regen_mana', 1.3]]), { raridade: 1, refino: 0 }), 'anúncio incomum SEM a lista de atributos não serve de referência');
    assert(P.mkMesmoCorte({ raridade: 2, refino: 3 }, { raridade: 2, refino: 3 }), 'sem lista dos dois lados: raridade e refino bastam');
    assert(!P.mkMesmoCorte(fj(2, [['a', 1], ['b', 1]]), fj(2, [['a', 1], ['c', 1]])));
    /* 2.16.5 — o VALOR da linha nobre: mkMesmoCorte = igual ou melhor (≥ 90 %) */
    assert(!P.mkMesmoCorte(fj(1, [['regen_mana', 1.4]]), fj(1, [['regen_mana', 1.1]])), 'regen 1,1 não é referência para a 1,4');
    assert(P.mkMesmoCorte(fj(1, [['regen_mana', 1.4]]), fj(1, [['regen_mana', 2]])), 'regen 2,0 (melhor) conta como igual ou melhor');
    assert(!P.mkMesmoCorte(fj(1, [['resist_gelo', 1.9]]), fj(1, [['resist_gelo', 0.6]])), '2.27.0: o valor de TODA linha entra — resist. gelo 0,6 não é referência para a 1,9');
    assert(P.mkMesmoCorte(fj(1, [['resist_gelo', 1.9]]), fj(1, [['resist_gelo', 1.8]])), 'resist. gelo 1,8 (±10 %) é igual');
    assert(!P.mkMesmoCorte(fj(0, [], 324), fj(0, [], 138)), '2.27.0: potência 138 não é referência para a 324 (fator 1,35)');
    assert(P.mkMesmoCorte(fj(0, [], 138), fj(0, [], 324)), 'potência maior é igual ou melhor');
});

t('2.16.5 — preço justo pelo valor: inferior e melhor com o mesmo encaixe ajustam; revisão não diz "barato" contra a inferior', () => {
    const fj = (rar, atrs) => ({ raridade: rar, refino: 0, potenciaBase: 100, atributos: atrs.map(([id, valor]) => ({ id, valor })) });
    const cp = (orderId, preco, forja) => ({ orderId, itemName: 'black shield', unitPrice: preco, sellerName: 'x', instance: { iid: 'i' + orderId, name: 'black shield', forja } });
    const catalogo = { 'black shield': { name: 'black shield', sellOrders: 0, minSell: null, copyOrders: 9, trades30d: 40 } };
    const copias = { 'cat:escudos': { copies: [cp('c1', 25000, fj(1, [['regen_mana', 1.1]])), cp('c2', 450000, fj(1, [['regen_mana', 2]])), cp('c3', 850000, fj(1, [['regen_mana', 2.2]]))] } };
    const trad = Object.assign({}, TRAD, { 'black shield': { cat: 'escudos', forjavel: true }, 'red apple': { cat: 'comida' } });
    const e = { bagInst: [{ iid: 'a1', name: 'black shield', forja: fj(1, [['regen_mana', 1.4]]) }, { iid: 'a2', name: 'black shield', forja: fj(1, [['regen_mana', 1]]) }], bag: { 'black shield': 2 }, catalogo, copias, tradeable: trad };
    const r = P.mkMontar(base(e));
    const a1 = linha(r, 'i:a1');
    /* entre a 1,1 a 25 mil e a 2,0 a 450 mil: expoente medido ln(18)/ln(1,818) ≈ 4,83 → 25.000 × (1,4/1,1)^4,83 ≈ 80 mil */
    assert.strictEqual(a1.origem, 'justo', JSON.stringify(a1.sug)); assert(a1.preco > 60000 && a1.preco < 100000, 'justo entre a inferior e a melhor: ' + a1.preco);
    assert(/inferior a 25\.000|inferior a 25000/.test(a1.nota) && /melhor a 450\.000|melhor a 450000/.test(a1.nota), 'nota diz de onde veio: ' + a1.nota);
    const a2 = linha(r, 'i:a2');
    assert.strictEqual(a2.preco, 24999, 'a 1,0 compara com a 1,1 (±10 %)'); assert.strictEqual(a2.origem, 'menor');
    /* só uma inferior à venda: extrapola (no máximo ×3) e a nota diz */
    const so = { 'cat:escudos': { copies: [cp('c1', 25000, fj(1, [['regen_mana', 1.1]]))] } };
    const b1 = linha(P.mkMontar(base(Object.assign({}, e, { copias: so }))), 'i:a1');
    assert.strictEqual(b1.origem, 'justo'); assert.strictEqual(b1.preco, Math.round(25000 * Math.pow(1.4 / 1.1, 4))); assert.strictEqual(b1.bloqueio, null);
    /* só uma melhor: desce pela mesma curva, nunca acima dela −1 */
    const soM = { 'cat:escudos': { copies: [cp('c2', 450000, fj(1, [['regen_mana', 2]]))] } };
    const b2 = linha(P.mkMontar(base(Object.assign({}, e, { copias: soM }))), 'i:a1');
    assert.strictEqual(b2.origem, 'justo'); assert.strictEqual(b2.preco, Math.round(Math.max(450000 / 10, 450000 * Math.pow(1.4 / 2, 4))), 'só uma melhor: desce pela curva, mas no máximo ÷10 (2.27.0)');
    /* revisão: a minha 1,4 a 100 mil NÃO está "barato" contra a 1,1 a 25 mil; é "menor" que a 2,0; a inferior aparece como piso */
    const minhas = [ordem('m', 'black shield', 100000, { forja: fj(1, [['regen_mana', 1.4]]) }), ordem('m2', 'black shield', 600000, { forja: fj(1, [['regen_mana', 1.3]]) })];
    const rv = P.mkRevisao({ minhas, catalogo, tradeable: trad, taxa: 0.05, livros: {}, copias });
    const l = rv.linhas[0];
    assert.strictEqual(l.situacao, 'menor', JSON.stringify(l)); assert.strictEqual(l.menor, 450000); assert.strictEqual(l.inferior, 25000); assert(l.justo > 60000 && l.justo < 100000);
    const l2 = rv.linhas[1];
    assert.strictEqual(l2.situacao, 'barato', 'a 2,0 (melhor) a 450 mil está mais barata que a minha 1,3 a 600 mil: ' + JSON.stringify(l2));
    assert.strictEqual(l2.novo, l2.justo, 'refazer no preço justo da MINHA linha (não a 449.999 da melhor)'); assert(l2.justo < 100000);
    /* sem a melhor à venda: só a inferior a 25 mil → "acima" do justo, refazer no justo */
    const rv2 = P.mkRevisao({ minhas: [minhas[1]], catalogo, tradeable: trad, taxa: 0.05, livros: {}, copias: so });
    assert.strictEqual(rv2.linhas[0].situacao, 'acima', JSON.stringify(rv2.linhas[0])); assert.strictEqual(rv2.linhas[0].novo, rv2.linhas[0].justo);
    /* empilhável sem negócio em 30 dias e com preço no NPC: "vender no NPC", não "digite" */
    const pil = P.mkMontar(base({ bag: { 'red apple': 3 }, catalogo: { 'red apple': { name: 'red apple', sellOrders: 0, minSell: null, trades30d: 0 } }, npc: Object.assign({}, NPC, { 'red apple': 1 }), tradeable: trad }));
    assert.strictEqual(linha(pil, 'n:red apple').bloqueio, 'vender no NPC');
});

t('2.99.7 — revisão: nunca manda refazer num preço que rende menos que o NPC', () => {
    const o = (orderId, unitPrice, q) => ({ orderId, unitPrice, quantityRemaining: q });
    const e = { minhas: [ordem('m', 'red apple', 20, { quantityRemaining: 100, quantityTotal: 100 })], catalogo: { 'red apple': { name: 'red apple', sellOrders: 2, minSell: 10 } }, tradeable: { 'red apple': true },
                taxa: 0.05, livros: { 'red apple': { orders: [o('x', 10, 500), o('m', 20, 100)] } }, copias: {} };
    const com = P.mkRevisao(Object.assign({}, e, { npc: { 'red apple': 12 } })).linhas[0], sem = P.mkRevisao(e).linhas[0];
    assert.strictEqual(sem.novo, 9, JSON.stringify(sem)); assert.strictEqual(sem.abaixoNpc, false);
    assert.strictEqual(com.novo, null, JSON.stringify(com)); assert.strictEqual(com.abaixoNpc, true); assert.strictEqual(com.npc, 12); assert.strictEqual(com.taxaNova, null);
});
t('2.14.12 — revisão: menor de outro só com o MESMO encaixe; ordem minha abaixo dele mostra a folga', () => {
    const fj = (rar, atrs, pot) => ({ raridade: rar, refino: 0, potenciaBase: pot || 100, atributos: atrs.map(([id, valor]) => ({ id, valor })) });
    const cp = (orderId, preco, forja) => ({ orderId, itemName: 'plate armor', unitPrice: preco, instance: { name: 'plate armor', forja } });
    const copias = { 'cat:armaduras': { copies: [cp('d1', 9999, fj(1, [['regen_vida', 2]], 338)), cp('x1', 8999, fj(1, [['resist_gelo', 0.9]], 9)), cp('x2', 95000, fj(1, [['regen_vida', 2.4]], 239))] } };
    const r = P.mkRevisao(base({ catalogo: { 'plate armor': { name: 'plate armor', copyOrders: 3, sellOrders: 0 } }, copias,
        minhas: [ordem('d1', 'plate armor', 9999, { forja: fj(1, [['regen_vida', 2]], 338) })] }));
    const l = r.linhas[0];
    assert.strictEqual(l.menor, 95000, 'o resist a 8.999 não é concorrente da regen vida: ' + JSON.stringify(l));
    /* 2.27.0 — a minha regen. de vida 2,0 (pot. 338) a 9.999 está ABAIXO do valor: a única igual-ou-melhor é a 2,4 a 95 mil → justo pela
     * curva (95.000 × (2/2,4)^4 ≈ 45.800) × potência (338/239)^0,35 ≈ 1,13 → ≈ 51.700; 9.999 < 70 % disso → 'baixo', refazer no justo */
    assert.strictEqual(l.situacao, 'baixo', JSON.stringify(l)); assert(l.novo > 45000 && l.novo < 60000, 'novo = justo pelas linhas e potência: ' + l.novo);
    assert.strictEqual(l.folga, 85001, 'quanto a minha está ABAIXO do menor de outro com o mesmo encaixe');
    assert(/regen vida/.test(l.encaixe || ''));
});

t('2.14.12 — vendidos: market_history type sell agrupado por item e preço, o mais recente primeiro; compra e criação ficam de fora', () => {
    const e = (id, type, itemName, quantity, unitPrice, at, extra) => Object.assign({ id, type, side: 'SELL', asset: 'ITEM', itemName, quantity, unitPrice, total: quantity * unitPrice, fee: Math.floor(quantity * unitPrice * 0.05), at }, extra || {});
    const hist = [e('1', 'sell', 'dark armor', 1, 9999, 1000), e('2', 'sell', 'dark armor', 1, 9999, 3000), e('3', 'sell', 'Wild Honey', 8, 799, 2000),
                  e('4', 'created', 'dark armor', 1, 9999, 4000), e('5', 'buy', 'small ruby', 3, 250, 5000, { side: 'BUY' }), e('6', 'cancelled', 'crowbar', 1, 999, 6000),
                  e('7', 'sell', 'dark armor', 1, 14999, 500)];
    const v = P.mkVendas(hist, 10000);
    assert.strictEqual(v.n, 4); assert.strictEqual(v.unidades, 11);
    assert.strictEqual(v.total, 9999 * 2 + 8 * 799 + 14999); assert.strictEqual(v.taxa, 499 * 2 + Math.floor(8 * 799 * 0.05) + 749);
    igual(v.linhas.map(l => [l.nome, l.qtd, l.preco, l.vezes, l.ultimo]), [['dark armor', 2, 9999, 2, 3000], ['Wild Honey', 8, 799, 1, 2000], ['dark armor', 1, 14999, 1, 500]]);
    // período: só o que cabe na janela
    assert.strictEqual(P.mkVendas(hist, 10000, 8000).n, 2, 'as vendas de at=500 e at=1000 (há 9.500 e 9.000) ficam fora de uma janela de 8.000; at=2000 (há 8.000) fica');
    igual(P.mkVendas([], 1), { linhas: [], n: 0, unidades: 0, total: 0, taxa: 0 });
    igual(P.mkVendas(null, 1).linhas, []);
});

t('piso do NPC: líquido ≤ NPC × qtd vira "vender no NPC" e não entra no plano', () => {
    // orc tooth: NPC paga 150. 157 − taxa 7 = 150 (empate → NPC); 158 − 7 = 151 → mercado
    let r = P.mkMontar(base({ bag: { 'orc tooth': 1 }, catalogo: { 'orc tooth': { sellOrders: 1, minSell: 158, trades30d: 1 } }, marcados: ['n:orc tooth'] }));
    let l = linha(r, 'n:orc tooth'); assert.strictEqual(l.preco, 157); assert.strictEqual(l.bloqueio, 'vender no NPC'); assert.strictEqual(l.marcado, false);
    assert.strictEqual(r.plano.n, 0, 'item abaixo do NPC entrou no plano');
    r = P.mkMontar(base({ bag: { 'orc tooth': 1 }, catalogo: { 'orc tooth': { sellOrders: 1, minSell: 159, trades30d: 1 } }, marcados: ['n:orc tooth'] }));
    l = linha(r, 'n:orc tooth'); assert.strictEqual(l.preco, 158); assert.strictEqual(l.bloqueio, null); assert.strictEqual(r.plano.n, 1);
    assert.strictEqual(P.mkAbaixoDoNpc(157, 1, 150, 0.05), true); assert.strictEqual(P.mkAbaixoDoNpc(158, 1, 150, 0.05), false);
    assert.strictEqual(P.mkAbaixoDoNpc(158, 1, null, 0.05), null, 'sem tabela do NPC: não sei');
    // compra aberta ≥ o preço: aviso (aceitar é sem taxa) — o mercado não cruza ordens
    r = P.mkMontar(base({ bag: { 'orc tooth': 1 }, catalogo: { 'orc tooth': { sellOrders: 1, minSell: 400, maxBuy: 420, trades30d: 1 } } }));
    assert(/COMPRA aberta a 420/.test(linha(r, 'n:orc tooth').nota), 'sem aviso da compra aberta acima do preço');
    r = P.mkMontar(base({ bag: { 'orc tooth': 1 }, catalogo: { 'orc tooth': { sellOrders: 1, minSell: 400, maxBuy: 300, trades30d: 1 } } }));
    assert.strictEqual(linha(r, 'n:orc tooth').nota, null);
    // sem /prices a lista inteira fica travada
    r = P.mkMontar(base({ npc: null, bag: { 'orc tooth': 1 }, catalogo: { 'orc tooth': { sellOrders: 1, minSell: 900, trades30d: 1 } }, marcados: ['n:orc tooth'] }));
    assert(/prices/.test(linha(r, 'n:orc tooth').bloqueio)); assert.strictEqual(r.plano.n, 0);
});

t('exclusões: selado, imbuído, usado, protegido (nome e iid), Equip, "nunca vender", não negociável', () => {
    const r = P.mkMontar(base({
        bag: { 'wolf paw': 3, 'dragon ham': 5, 'gold coin': 40, 'might ring': 2, 'plate armor': 3, 'elvish bow': 2 },
        bagInst: [
            { iid: 'p1', name: 'plate armor', forja: { selado: true } },
            { iid: 'p2', name: 'plate armor', forja: { raridade: 1 }, imbuements: [{ id: 'vampirism' }] },
            { iid: 'p3', name: 'plate armor', forja: { raridade: 1 } },
            { iid: 'r1', name: 'might ring', wear: { chargesLeft: 12 } },
            { iid: 'e1', name: 'elvish bow', forja: { raridade: 2 } },
            { iid: 'e2', name: 'elvish bow', forja: { raridade: 0 } }
        ],
        prot: { nomes: ['dragon ham'], iids: ['e2'] }, nunca: ['Wolf-Paw'], equip: { usadas: ['e1'], reservas: ['p3'] },
        catalogo: {}
    }));
    const motivo = (nome, iid) => (r.fora.find(f => f.nome === nome && (!iid || f.iid === iid)) || {}).motivo;
    assert(/selado/.test(motivo('plate armor', 'p1')));
    assert.strictEqual(motivo('plate armor', 'p2'), 'imbuído');
    assert(/Equip/.test(motivo('plate armor', 'p3')), 'reserva do Equip entrou na lista');
    assert(/corpo/.test(motivo('elvish bow', 'e1')), 'melhor do Equip (no corpo) entrou na lista'); // 2.15.0 — peça no corpo tem motivo próprio
    assert(/protegido/.test(motivo('elvish bow', 'e2')));
    assert(/protegido/.test(motivo('dragon ham')));
    assert(/nunca vender/.test(motivo('wolf paw')), 'lista pessoal "nunca vender" (com hífen e maiúscula) não valeu');
    assert(/não é negociável/.test(motivo('gold coin')));
    assert(/usado/.test(motivo('might ring', 'r1')));
    // o might ring solto (sem iid) continua vendável por nome, e só 1 (o usado saiu)
    const ring = linha(r, 'n:might ring');
    assert(ring && ring.qtd === 1, 'might ring solto: ' + JSON.stringify(ring && ring.qtd));
    for (const l of r.linhas) assert(!['plate armor', 'elvish bow', 'wolf paw', 'dragon ham', 'gold coin'].includes(l.nome), 'excluído virou linha: ' + l.nome);
    // "plate armor" ×3 na mochila = as 3 peças (sem sobra solta) — nenhuma linha fantasma
    assert(!r.fora.some(f => f.nome === 'plate armor' && /sem iid/.test(f.motivo)));
});

t('caçando: depósito só é lido — linha só do depósito fica travada, a mista anuncia só a mochila', () => {
    const r = P.mkMontar(base({ naCidade: false, bag: { 'small ruby': 2 }, depot: [{ itemName: 'small ruby', count: 3 }, { itemName: 'wolf paw', count: 9 }],
        catalogo: { 'small ruby': { sellOrders: 1, minSell: 900, trades30d: 1 }, 'wolf paw': { sellOrders: 1, minSell: 200, trades30d: 1 } } }));
    const rb = linha(r, 'n:small ruby'), wp = linha(r, 'n:wolf paw');
    assert.strictEqual(rb.qtd, 2); igual(rb.retirar, []);
    assert.strictEqual(wp.qtd, 0); assert(/só na cidade/.test(wp.bloqueio));
});

t('ritmo: 3,5 s entre pedidos, pausa do rate_limited, no máximo 16 ações por minuto', () => {
    const E = P.mkEsperaNecessaria;
    assert.strictEqual(P.MK_ESPACO_MS, 3500);
    assert.strictEqual(E({ agora: 10000, ultimo: 9000, envios: [] }), 2500);
    assert.strictEqual(E({ agora: 10000, ultimo: 1000, envios: [] }), 0);
    assert.strictEqual(E({ agora: 10000, ultimo: 1000, pausaAte: 30000, envios: [] }), 20000);
    const envios = Array.from({ length: 16 }, (_, i) => ({ t: 100000 + i * 3500, acao: true }));
    const agora = 100000 + 16 * 3500;
    assert.strictEqual(E({ agora, ultimo: agora - 3500, envios, acao: true }), 100000 + 60000 - agora, '16 ações no minuto: espera a mais antiga sair');
    assert.strictEqual(E({ agora, ultimo: agora - 3500, envios, acao: false }), 0, 'leitura não conta no limite de ações');
    assert.strictEqual(P.mkAcoesNoMinuto(envios, agora), 16);
});

t('revisão: você é o menor / alguém mais barato / sem concorrente / cópia do mesmo corte; custo de refazer', () => {
    const minhas = [ordem('a', 'small ruby', 900, { quantityRemaining: 4 }), ordem('b', 'orc tooth', 500), ordem('c', 'wolf paw', 300),
                    ordem('d', 'elvish bow', 5000, { forja: { raridade: 1, refino: 0 } }), ordem('e', 'dragon ham', 20, { side: 'BUY' })];
    const catalogo = { 'small ruby': { sellOrders: 3, minSell: 850 }, 'orc tooth': { sellOrders: 2, minSell: 500 }, 'wolf paw': { sellOrders: 1, minSell: 300 },
                       'elvish bow': { sellOrders: 0, minSell: null, copyOrders: 3 } };
    let rv = P.mkRevisao({ minhas, catalogo, tradeable: TRAD, taxa: 0.05, livros: {}, copias: {} });
    const por = (id) => rv.linhas.find(l => l.id === id);
    assert.strictEqual(por('a').situacao, 'barato'); assert.strictEqual(por('a').menor, 850); assert.strictEqual(por('a').novo, 849);
    assert.strictEqual(por('a').taxaNova, Math.floor(849 * 4 * 0.05)); assert.strictEqual(por('a').taxaPaga, 45);
    assert.strictEqual(por('b').situacao, 'pendente', 'menor pode ser o meu: precisa do livro');
    assert.strictEqual(por('c').situacao, 'sozinho');
    assert.strictEqual(por('d').situacao, 'pendente');
    assert.strictEqual(por('e').situacao, 'compra');
    igual(rv.pendencias.map(p => [p.tipo, p.data]).sort(), [['market_copies', { category: 'armas' }], ['market_list', { asset: 'ITEM', itemName: 'orc tooth' }]]);
    const cp = (orderId, preco, rar, ref) => ({ orderId, itemName: 'elvish bow', unitPrice: preco, instance: { name: 'elvish bow', forja: { raridade: rar, refino: ref } } });
    rv = P.mkRevisao({ minhas, catalogo, tradeable: TRAD, taxa: 0.05,
        livros: { 'orc tooth': { orders: [{ id: 'b', side: 'SELL', unitPrice: 500 }, { id: 'z', side: 'SELL', unitPrice: 520 }] } },
        copias: { 'cat:armas': { copies: [cp('d', 5000, 1, 0), cp('q', 4800, 1, 0), cp('w', 100, 2, 0)] } } });
    assert.strictEqual(por('b').situacao, 'menor'); assert.strictEqual(por('b').novo, null);
    assert.strictEqual(por('d').situacao, 'barato'); assert.strictEqual(por('d').menor, 4800, 'cópia de outra raridade (w) contou');
});

t('premium: welcome sem o campo = não sei; null = sem; data futura = sim', () => {
    const agora = Date.parse('2026-09-29T12:00:00Z');
    assert.strictEqual(P.mkPremium(undefined, agora), null);
    assert.strictEqual(P.mkPremium(null, agora), false);
    assert.strictEqual(P.mkPremium('2026-10-20T00:00:00Z', agora), true);
    assert.strictEqual(P.mkPremium('2026-09-01T00:00:00Z', agora), false);
});

/* 2.15.0 — preço de referência de uma peça forjada (igual / parecida / faixa / vazio) */
const cp = (item, preco, rar, atrs, orderId) => ({ orderId: orderId || 'o' + preco, itemName: item, unitPrice: preco, sellerName: 'x',
    instance: { iid: 'i' + preco, name: item, forja: { raridade: rar, refino: 0, atributos: atrs.map(([id, valor]) => ({ id, valor })) } } });
const F1 = (rar, ...atrs) => ({ raridade: rar, refino: 0, atributos: atrs.map(([id, valor]) => ({ id, valor })) });
t('precoReferencia: igual (mesmo corte) → menor −1; o meu anúncio não conta', () => {
    const copias = { 'cat:armaduras': { copies: [cp('dark armor', 300000, 1, [['regen_mana', 1.3]]), cp('dark armor', 450000, 1, [['regen_mana', 1.2]]), cp('dark armor', 9999, 1, [['resist_gelo', 1]]), cp('dark armor', 100, 1, [['regen_mana', 2]], 'meu')] } };
    igual(P.precoReferencia({ nome: 'dark armor', forja: F1(1, ['regen_mana', 1.4]) }, copias, new Set(['meu'])), { preco: 299999, origem: 'igual', ref: 300000, potFator: 1, teto: null });
    /* 2.16.5 — só cópias inferiores (1,1 e 1,2 contra a minha 1,4): a mais próxima (1,2 a 450 mil) sobe pela curva */
    const inf = { 'cat:armaduras': { copies: [cp('dark armor', 300000, 1, [['regen_mana', 1.1]]), cp('dark armor', 450000, 1, [['regen_mana', 1.2]])] } };
    const j = P.precoReferencia({ nome: 'dark armor', forja: F1(1, ['regen_mana', 1.4]) }, inf, new Set());
    assert.strictEqual(j.origem, 'justo'); assert.strictEqual(j.ref, 450000); assert.strictEqual(j.preco, Math.round(450000 * Math.pow(1.4 / 1.2, 4)));
});
t('precoReferencia: parecida só com o encaixe nobre em comum (regen. de mana não casa com resistência)', () => {
    const copias = { 'cat:armaduras': { copies: [cp('dark armor', 450000, 2, [['resist_sagrado', 0.8], ['regen_mana', 1.2]]), cp('dark armor', 14999, 2, [['resist_morte', 1.2], ['resist_gelo', 1]])] } };
    /* 2.16.5 — a parecida tem regen 1,2 contra a minha 1,4: não é igual, é inferior → justo (sobe pela curva, no máximo ×3) */
    const j = P.precoReferencia({ nome: 'dark armor', forja: F1(2, ['regen_mana', 1.4], ['resist_morte', 2.1]) }, copias, new Set());
    assert.strictEqual(j.origem, 'justo'); assert.strictEqual(j.ref, 450000); assert.strictEqual(j.preco, Math.round(450000 * Math.pow(1.4 / 1.2, 4))); assert(j.parecida);
    const igualP = { 'cat:armaduras': { copies: [cp('dark armor', 450000, 2, [['resist_sagrado', 0.8], ['regen_mana', 1.3]])] } };
    igual(P.precoReferencia({ nome: 'dark armor', forja: F1(2, ['regen_mana', 1.4], ['resist_morte', 2.1]) }, igualP, new Set()), { preco: 449999, origem: 'parecida', ref: 450000, parecida: true, potFator: 1, teto: null });
});
t('precoReferencia: sem nobre, parecida = qualquer atributo em comum; senão faixa; senão vazio', () => {
    const copias = { 'cat:armaduras': { copies: [cp('plate armor', 65000, 2, [['resist_gelo', 2.1], ['resist_energia', 1.6]]), cp('plate armor', 70000, 2, [['max_mana', 55], ['protecao_magica', 0.4]])] } };
    /* 2.27.0 — a linha em comum (resist. energia 1,9 contra 1,6) agora tem valor: a cópia é inferior → justo com expoente 1,5 (65.000 × (1,9/1,6)^1,5 ≈ 84.113) */
    const pj = P.precoReferencia({ nome: 'plate armor', forja: F1(2, ['resist_sagrado', 1.4], ['resist_energia', 1.9]) }, copias, new Set());
    assert.strictEqual(pj.origem, 'justo'); assert.strictEqual(pj.preco, 84113); assert(pj.parecida);
    /* 2.27.0 — sem parecida: a MEDIANA da mesma raridade (65.000, 70.000 → 65.000); sem a raridade, a mais cara da raridade abaixo × 1,25 */
    igual(P.precoReferencia({ nome: 'plate armor', forja: F1(2, ['max_hp', 20], ['cura_propria', 1]) }, copias, new Set()), { preco: 65000, origem: 'faixa', ref: 65000, min: 65000, max: 70000, mediana: true });
    igual(P.precoReferencia({ nome: 'plate armor', forja: F1(3, ['max_hp', 20]) }, copias, new Set()), { preco: 87500, origem: 'faixa', ref: 70000, min: 65000, max: 70000, abaixo: true });
    igual(P.precoReferencia({ nome: 'plate armor', forja: F1(0) }, null, null), { preco: null, origem: 'vazio', ref: null });
});
t('precoReferencia: nobre casa só com o MESMO conjunto de nobres (5b) — peça sem nobre × cópia com nobre = faixa; 1 nobre × 2 nobres = não casa', () => {
    /* peça só com resistências × cópia com regen. de mana + a mesma resistência (450k): a resistência em comum não a
     * torna parecida — a cópia vale pelo nobre que a peça não tem → faixa */
    const semNobre = { 'cat:armaduras': { copies: [cp('dark armor', 450000, 1, [['regen_mana', 1.2], ['resist_gelo', 1]])] } };
    igual(P.precoReferencia({ nome: 'dark armor', forja: F1(1, ['resist_gelo', 1.1], ['resist_energia', 0.9]) }, semNobre, new Set()), { preco: 450000, origem: 'faixa', ref: 450000, min: 450000, max: 450000, mediana: true });
    /* peça com 1 nobre × cópia com 2 nobres (900k): não casa → faixa; com uma cópia de nobre igual, essa é a parecida */
    const doisNobres = { 'cat:armaduras': { copies: [cp('dark armor', 900000, 1, [['regen_mana', 1.2], ['regen_vida', 1.5]])] } };
    /* 2.27.0 — linha NOBRE sem cópia parecida: nunca a faixa do corte; o dono digita ('nobre', com a faixa como dica) */
    igual(P.precoReferencia({ nome: 'dark armor', forja: F1(1, ['regen_mana', 1.4]) }, doisNobres, new Set()), { preco: null, origem: 'nobre', ref: null, min: 900000, max: 900000 });
    const mista = { 'cat:armaduras': { copies: [...doisNobres['cat:armaduras'].copies, cp('dark armor', 300000, 1, [['regen_mana', 1.0], ['resist_morte', 1]])] } };
    /* 2.27.0 — parecida com regen 1,0 contra a minha 1,4: inferior → justo pela curva (300 mil × 1,4^4 ≈ 1,15 M); a trava de extrapolação é ×10 */
    const jm = P.precoReferencia({ nome: 'dark armor', forja: F1(1, ['regen_mana', 1.4]) }, mista, new Set());
    assert.strictEqual(jm.origem, 'justo'); assert.strictEqual(jm.preco, Math.round(300000 * Math.pow(1.4, 4))); assert.strictEqual(jm.ref, 300000);
    /* nobre sem cópia da mesma raridade: também fica para o dono (sem dica de faixa) */
    igual(P.precoReferencia({ nome: 'dark armor', forja: F1(2, ['regen_mana', 1.4]) }, doisNobres, new Set()), { preco: null, origem: 'nobre', ref: null, min: null, max: null });
});
t('2.27.0 — piso: peça COM linha nunca abaixo das cópias SEM linha (mediana × 1,25), mesmo com cópia igual mais barata', () => {
    const copias = { 'cat:armaduras': { copies: [cp('terra mantle', 5000, 1, [['resist_gelo', 1.0]]), cp('terra mantle', 20000, 0, []), cp('terra mantle', 30000, 0, []), cp('terra mantle', 100000, 0, [])] } };
    const r = P.precoReferencia({ nome: 'terra mantle', forja: F1(1, ['resist_gelo', 1.0]) }, copias, new Set());
    assert.strictEqual(r.origem, 'igual'); assert.strictEqual(r.preco, 37500, 'mediana das sem linha 30.000 × 1,25'); assert.strictEqual(r.piso, 37500);
    const semPiso = P.precoReferencia({ nome: 'terra mantle', forja: F1(0) }, copias, new Set());
    assert.strictEqual(semPiso.preco, 19999, 'peça sem linha: a igual mais barata −1, sem piso'); assert.strictEqual(semPiso.piso, undefined);
});
t('2.27.1 — revisão de empilhável: pede a média de 30 d antes de sugerir descer; com a média, o menor −1 abaixo dela vira o piso; já no piso = "piso"', () => {
    const catalogo = { 'cleansing fragment t1': { name: 'cleansing fragment t1', sellOrders: 3, minSell: 66, trades30d: 2477 } };
    const minhas = [ordem('m', 'cleansing fragment t1', 328, { quantityRemaining: 49, quantityTotal: 49 })];
    let r = P.mkRevisao({ minhas, catalogo, tradeable: TRAD, taxa: 0.05, livros: {}, copias: {}, stats: {} });
    assert.strictEqual(r.linhas[0].situacao, 'pendente', JSON.stringify(r.linhas[0])); igual(r.pendencias.map(p => [p.tipo, p.data]), [['market_stats', { itemName: 'cleansing fragment t1' }]]);
    r = P.mkRevisao({ minhas, catalogo, tradeable: TRAD, taxa: 0.05, livros: {}, copias: {}, stats: { 'cleansing fragment t1': { stats: { avg: 184.3 } } } });
    assert.strictEqual(r.linhas[0].situacao, 'barato'); assert.strictEqual(r.linhas[0].novo, 184, 'não desce ao 65: o piso é a média de 30 d');
    r = P.mkRevisao({ minhas: [ordem('m', 'cleansing fragment t1', 180, { quantityRemaining: 49, quantityTotal: 49 })], catalogo, tradeable: TRAD, taxa: 0.05, livros: {}, copias: {}, stats: { 'cleansing fragment t1': { stats: { avg: 184.3 } } } });
    assert.strictEqual(r.linhas[0].situacao, 'piso'); assert.strictEqual(r.linhas[0].novo, null, 'já abaixo da média: nada a refazer');
});
t('2.27.3 — teto: nunca acima da cópia MELHOR mais barata (war hammer Comum pot. 38 a 259 mil com 21 Comum de potência maior entre 150 e 200 mil)', () => {
    const fjp = (rar, atrs, pot) => ({ raridade: rar, refino: 0, potenciaBase: pot, atributos: atrs.map(([id, valor]) => ({ id, valor })) });
    const cpp = (preco, forja) => ({ orderId: 'o' + preco + forja.potenciaBase, itemName: 'war hammer', unitPrice: preco, sellerName: 'x', instance: { name: 'war hammer', forja } });
    const copias = { 'cat:armas': { copies: [cpp(150000, fjp(0, [], 300)), cpp(180000, fjp(0, [], 250)), cpp(200000, fjp(0, [], 40)), cpp(200000, fjp(0, [], 20))] } };
    const r = P.precoReferencia({ nome: 'war hammer', forja: fjp(0, [], 38) }, copias, new Set());
    assert.strictEqual(r.preco, 149999, 'a pot. 20 a 200 mil é inferior e a pot. 40 é igual (×1,0): 199.999 — mas as de pot. 250/300 a 150 e 180 mil são melhores e mais baratas → teto 149.999: ' + JSON.stringify(r));
    assert.strictEqual(r.teto, 149999);
    /* o piso também respeita o teto */
    const copias2 = { 'cat:armaduras': { copies: [cpp(5000, fjp(1, [['resist_gelo', 1.0]], 100)), cpp(20000, fjp(1, [['resist_gelo', 2.0]], 100)), cpp(30000, fjp(0, [], 100)), cpp(100000, fjp(0, [], 100))] } };
    const r2 = P.precoReferencia({ nome: 'war hammer', forja: fjp(1, [['resist_gelo', 1.0]], 100) }, copias2, new Set());
    assert.strictEqual(r2.preco, 19999, 'piso das sem linha seria 37.500, mas a resist. 2,0 (melhor) está a 20 mil → 19.999: ' + JSON.stringify(r2));
});
t('2.27.0 — regras do dono: 1,6 de regen vale mais que a 1,3 a 1 M; peça mais forte (potência) com status um pouco menor vale mais que a inferior; raridade maior com a mesma nobre vale mais', () => {
    const fjp = (rar, atrs, pot) => ({ raridade: rar, refino: 0, potenciaBase: pot, atributos: atrs.map(([id, valor]) => ({ id, valor })) });
    const cpp = (preco, forja) => ({ orderId: 'o' + preco, itemName: 'terra mantle', unitPrice: preco, sellerName: 'x', instance: { name: 'terra mantle', forja } });
    /* 1) a 1,3 a 1 M é inferior à minha 1,6: sobe pela curva (expoente 4): 1 M × (1,6/1,3)^4 ≈ 2,29 M */
    let r = P.precoReferencia({ nome: 'terra mantle', forja: fjp(1, [['regen_mana', 1.6]], 250) }, { 'cat:armaduras': { copies: [cpp(1000000, fjp(1, [['regen_mana', 1.3]], 250))] } }, new Set());
    assert.strictEqual(r.origem, 'justo'); assert.strictEqual(r.preco, Math.round(1000000 * Math.pow(1.6 / 1.3, 4))); assert(r.preco > 1000000);
    /* 2) cópia com regen 1,5 mas potência 120 contra a minha 1,4 com potência 340: linhas perto (±15 %) → a potência decide: a cópia é inferior → a minha fica acima dela */
    r = P.precoReferencia({ nome: 'terra mantle', forja: fjp(1, [['regen_mana', 1.4]], 340) }, { 'cat:armaduras': { copies: [cpp(800000, fjp(1, [['regen_mana', 1.5]], 120))] } }, new Set());
    assert.strictEqual(r.origem, 'justo'); assert(r.preco > 800000, 'mais forte com status um pouco menor tem que ser mais caro: ' + r.preco); assert(r.inferior && r.inferior.p === 800000);
    /* 3) Raro regen 1,4 sem cópia Raro: a Incomum regen 1,5 a 600 mil é de raridade menor → piso = 600 mil × 1,1 (e a peça é nobre: o dono digita, mas o piso aparece) */
    r = P.precoReferencia({ nome: 'terra mantle', forja: fjp(2, [['regen_mana', 1.4]], 250) }, { 'cat:armaduras': { copies: [cpp(600000, fjp(1, [['regen_mana', 1.5]], 250)), cpp(200000, fjp(0, [], 250))] } }, new Set());
    assert.strictEqual(r.origem, 'nobre'); assert.strictEqual(r.preco, null);
    /* 3b) a mesma situação com linha não nobre: Raro resist. fogo 1,4 contra Incomum resist. fogo 1,5 a 300 mil → mediana do corte não existe → piso 330 mil */
    r = P.precoReferencia({ nome: 'terra mantle', forja: fjp(2, [['resist_fogo', 1.4]], 250) }, { 'cat:armaduras': { copies: [cpp(300000, fjp(1, [['resist_fogo', 1.5]], 250)), cpp(200000, fjp(0, [], 250)), cpp(310000, fjp(2, [['max_hp', 20]], 250))] } }, new Set());
    assert.strictEqual(r.origem, 'faixa'); assert.strictEqual(r.preco, 330000, 'mediana do corte raro (310 mil) < piso da Incomum parecida × 1,1 = 330 mil: ' + JSON.stringify(r)); assert.strictEqual(r.piso, 330000);
});
t('mkMontar: cópia sem igual mas com parecida recebe o preço (origem "parecida"); sem parecida continua "digite"', () => {
    const copias = { 'cat:armaduras': { copies: [cp('plate armor', 65000, 2, [['resist_gelo', 2.1], ['resist_energia', 1.6]])] } };
    const e = base({ depot: [{ itemName: 'plate armor', count: 1, iid: 'pa1', forja: F1(2, ['resist_sagrado', 1.4], ['resist_energia', 1.9]) }],
        catalogo: { 'plate armor': { name: 'plate armor', sellOrders: 1, minSell: 65000, trades30d: 5, copyOrders: 1 } }, copias, equip: { usadas: [], reservas: [], sobras: ['pa1'] } });
    const l = linha(P.mkMontar(e), 'i:pa1');
    assert.strictEqual(l.preco, 84113, '2.27.0: a cópia parecida tem resist. energia menor → justo'); assert.strictEqual(l.origem, 'justo'); assert.strictEqual(l.bloqueio, null);
    assert(/faixa dos outros encaixes raro \+0: de 65\.000 a 65\.000/.test(l.nota) && !/digite/.test(l.nota), 'com parecida a nota traz a faixa, sem "digite": ' + l.nota);
    const e2 = base({ depot: [{ itemName: 'plate armor', count: 1, iid: 'pa2', forja: F1(2, ['max_hp', 20], ['cura_propria', 1]) }],
        catalogo: { 'plate armor': { name: 'plate armor', sellOrders: 1, minSell: 65000, trades30d: 5, copyOrders: 1 } }, copias, equip: { usadas: [], reservas: [], sobras: ['pa2'] } });
    const l2 = linha(P.mkMontar(e2), 'i:pa2');
    /* 2.27.0 — sem parecida: a MEDIANA da raridade dá o preço e a nota diz */
    assert.strictEqual(l2.preco, 65000); assert.strictEqual(l2.origem, 'faixa'); assert.strictEqual(l2.bloqueio, null); assert(/MEDIANA raro \+0/.test(l2.nota), l2.nota);
});
t('mkMontar: liberadas tira a barreira "melhor ou reserva" só para o iid liberado; peça no corpo nunca', () => {
    const dep = [{ itemName: 'plate armor', count: 1, iid: 'res1', forja: F1(1, ['regen_mana', 1.3]) }, { itemName: 'plate armor', count: 1, iid: 'res2', forja: F1(1, ['regen_vida', 1.3]) }];
    const e = (lib) => base({ depot: dep, catalogo: { 'plate armor': { name: 'plate armor', sellOrders: 0, trades30d: 5 } },
        equip: { usadas: ['usa1'], reservas: ['res1', 'res2'], sobras: [] }, liberadas: lib });
    const sem = P.mkMontar(e([]));
    assert(sem.fora.some(f => f.iid === 'res1' && /melhor ou reserva/.test(f.motivo)), 'sem liberar: fora');
    const com = P.mkMontar(e(['res1']));
    assert(linha(com, 'i:res1'), 'liberada entra na lista'); assert(com.fora.some(f => f.iid === 'res2'), 'a outra reserva continua fora');
    const corpo = P.mkMontar(base({ bagInst: [{ iid: 'usa1', name: 'plate armor', forja: F1(0) }], catalogo: {}, equip: { usadas: ['usa1'], reservas: [], sobras: [] }, liberadas: ['usa1'] }));
    assert(corpo.fora.some(f => f.iid === 'usa1' && /corpo/.test(f.motivo)), 'o que está no corpo nunca é liberado');
});

/* ============================================ 2) o script inteiro num vm */
const SPELLS = le('testes/fixtures/spells.json').magias, POTIONS = le('testes/fixtures/potions.json').pocoes;
const HUNTS = [{ id: 34, title: 'Orc Fortress', levelMin: 40, island: 'tibidle_island', lureTiers: [{ min: 1, max: 5 }], monsters: [{ name: 'Orc Berserker', health: 210, experience: 195, weight: 1, elements: [] }] }];
const ROTAS = { '/hunts/select': HUNTS, '/spells': SPELLS, '/potions': POTIONS, '/buy-prices': {}, '/bosses/select': [],
                '/tradeable': TRAD, '/market/fees': { creationFeeRate: 0.05 }, '/prices': NPC };

/* mundo do testes/fumaca.test.js (DOM falso mínimo, relógio falso, localStorage),
 * com o WebSocket falso avisando cada envio (aoEnviar) e crypto.randomUUID */
function criarMundo(opts) {
    opts = opts || {};
    let AGORA = 1759150000000, seq = 0, rid = 0;
    const porId = new Map(), fila = [], errosTimer = [];
    class El {
        constructor(tag) {
            this.tagName = String(tag || 'div').toUpperCase(); this._id = ''; this.style = {}; this.dataset = {}; this.attrs = {};
            this.children = []; this._html = ''; this.textContent = ''; this.isConnected = true; this.disabled = false; this.value = ''; this.className = ''; this.scrollTop = 0;
            const cls = new Set();
            this.classList = { add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)),
                toggle: (c, f) => { const on = f === undefined ? !cls.has(c) : !!f; if (on) cls.add(c); else cls.delete(c); return on; }, contains: (c) => cls.has(c) };
        }
        get id() { return this._id; }
        set id(v) { this._id = v; porId.set(v, this); }
        get innerHTML() { return this._html; }
        set innerHTML(v) {
            this._html = String(v);
            for (const m of this._html.matchAll(/<(\w+)[^>]*\bid="([^"]+)"[^>]*>/g)) {
                const e = new El(m[1]); e._id = m[2]; porId.set(m[2], e);
                if (/\bchecked\b/.test(m[0])) e.checked = true;
                if (/\bdisabled\b/.test(m[0])) e.disabled = true;
                const val = /\bvalue="([^"]*)"/.exec(m[0]); if (val) e.value = val[1];
                const txt = new RegExp(`id="${m[2]}"[^>]*>([^<]*)`).exec(this._html); if (txt) e.textContent = txt[1];
            }
        }
        get offsetWidth() { return 44; } get offsetHeight() { return 60; } get innerText() { return this.textContent; }
        getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; } setAttribute(k, v) { this.attrs[k] = String(v); }
        append() { } appendChild(c) { return c; } insertAdjacentElement() { } remove() { } focus() { } select() { } replaceChildren() { }
        addEventListener() { } removeEventListener() { } dispatchEvent() { return true; }
        closest() { return null; } querySelector(s) { return consulta(s); } querySelectorAll() { return []; }
        getBoundingClientRect() { return { left: 0, top: 0, width: 10, height: 10, right: 10, bottom: 10 }; }
    }
    const consulta = (sel) => { const m = /^#([\w-]+)$/.exec(sel); return m ? porId.get(m[1]) || null : null; };
    const document = { readyState: 'complete', head: new El('head'), body: new El('body'), documentElement: new El('html'),
        createElement: (tg) => new El(tg), querySelector: consulta, querySelectorAll: () => [], addEventListener() { }, getElementById: (id) => porId.get(id) || null };
    const store = new Map(Object.entries(opts.ls || {}));
    const ls = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); },
                 key: (i) => [...store.keys()][i] || null, clear: () => store.clear(), get length() { return store.size; } };
    const localStorage = new Proxy(ls, { ownKeys: () => [...store.keys()],
        getOwnPropertyDescriptor: (tg, k) => (store.has(k) ? { enumerable: true, configurable: true, value: store.get(k) } : undefined) });
    class FakeWS {
        constructor(url) { this.url = url; this.readyState = 1; this.ouvintes = {}; this.saida = []; }
        addEventListener(tp, f) { (this.ouvintes[tp] = this.ouvintes[tp] || []).push(f); }
        send(d) { this.saida.push({ t: AGORA, d }); if (typeof this.aoEnviar === 'function') this.aoEnviar(d); }
        emitir(o) { const data = typeof o === 'string' ? o : JSON.stringify(o); for (const f of (this.ouvintes.message || [])) f({ data }); }
    }
    FakeWS.CONNECTING = 0; FakeWS.OPEN = 1; FakeWS.CLOSING = 2; FakeWS.CLOSED = 3;
    class FDate extends Date { constructor(...a) { if (a.length) super(...a); else super(AGORA); } static now() { return AGORA; } }
    const setTimeout_ = (f, ms) => { const id = ++seq; fila.push({ id, t: AGORA + Math.max(0, Number(ms) || 0), f }); return id; };
    const setInterval_ = (f, ms) => { const id = ++seq; fila.push({ id, t: AGORA + Math.max(1, Number(ms) || 0), f, rep: true, ms: Math.max(1, Number(ms) || 0) }); return id; };
    const limpar = (id) => { const i = fila.findIndex(x => x.id === id); if (i >= 0) fila.splice(i, 1); };
    const drenar = async (k) => { for (let i = 0; i < (k || 4); i++) await new Promise(r => setImmediate(r)); };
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
        const u = String(url);
        const caminho = u.includes('raw.githubusercontent') ? 'raw' : u.replace('https://play.tibidle.com', '').split('?')[0];
        const r = rotas[caminho];
        if (r instanceof Error) throw r;
        if (r === undefined) return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
        return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(r)), text: async () => JSON.stringify(r) };
    };
    const crypto = { randomUUID: () => 'rid-' + (++rid) };
    const window = { WebSocket: FakeWS, addEventListener() { }, innerWidth: 1400, innerHeight: 900, open() { }, document, localStorage, crypto };
    const console_ = { log() { }, info() { }, warn() { }, error() { } };
    const ctx = { window, document, localStorage, WebSocket: FakeWS, console: console_, fetch, Date: FDate, crypto,
        setTimeout: setTimeout_, setInterval: setInterval_, clearTimeout: limpar, clearInterval: limpar,
        requestAnimationFrame: (f) => setTimeout_(f, 16), getComputedStyle: () => ({}), navigator: {}, location: { href: 'https://play.tibidle.com/' },
        MouseEvent: class { }, PointerEvent: class { }, KeyboardEvent: class { }, Event: class { }, MutationObserver: class { observe() { } disconnect() { } } };
    vm.createContext(ctx);
    vm.runInContext(SRC, ctx, { filename: 'tibidle-helper.user.js' });
    const lsGet = (k) => { const v = store.get(k); return v == null ? undefined : JSON.parse(v); };
    return { ctx, window, porId, store, lsGet, avancar, errosTimer, get agora() { return AGORA; }, get H() { return window.__tbHelper; } };
}

/* servidor falso: responde cada pedido do helper como o jogo (estado de
 * mochila e depósito de verdade); `interceptar(o, n)` troca a resposta do
 * n-ésimo pedido daquele tipo (lista = várias mensagens em sequência;
 * null = não responde) */
function servidor(W, ws, cfg) {
    const S = { bag: Object.assign({}, cfg.bag), inst: (cfg.inst || []).slice(), depot: (cfg.depot || []).map(x => Object.assign({}, x)), minhas: (cfg.minhas || []).slice(),
                recebidos: [], contagem: {}, idOrdem: 0 };
    const dep = () => ({ entries: S.depot.filter(x => x.count > 0).map(x => Object.assign({}, x)), used: S.depot.length, total: 100 });
    const padrao = (o) => {
        const d = o.data || {};
        switch (o.type) {
            case 'depot_get': return { type: 'depot_state', data: dep() };
            case 'market_catalog': return { type: 'market_catalog_result', data: { asOf: W.agora, items: cfg.catalogo || [], recentTrades: [], recentListed: [], kpis: { volume24h: 0, trades24h: 0, openOrders: 0 } } };
            case 'market_my_orders': return { type: 'market_my_orders_result', data: { orders: S.minhas, page: 0 } };
            case 'market_inbox': return { type: 'market_inbox_result', data: { entries: cfg.caixa || [], page: 0 } };
            case 'market_stats': return { type: 'market_stats_result', data: { itemName: d.itemName, stats: (cfg.stats || {})[d.itemName] || null, recentTrades: [], daily: [] } };
            case 'market_list': return { type: 'market_list_result', data: { asset: 'ITEM', itemName: d.itemName, orders: (cfg.livros || {})[d.itemName] || [], page: 0 } };
            case 'market_copies': return { type: 'market_copies_result', data: { copies: (cfg.copias || {})[d.category || d.itemName] || [] } };
            case 'depot_withdraw': {
                for (const it of d.items) {
                    const e = S.depot.find(x => x.itemName === it.name && (it.iid ? x.iid === it.iid : !x.iid));
                    if (!e || e.count < it.count) return { type: 'error', data: { code: 'insufficient_item', key: 'server.depot.x' } };
                    e.count -= it.count; S.bag[it.name] = (S.bag[it.name] || 0) + it.count;
                    if (it.iid) S.inst.push({ iid: it.iid, name: it.name, forja: e.forja });
                }
                return { type: 'depot_result', data: Object.assign({ requestId: d.requestId, bag: Object.assign({}, S.bag), bagInstances: S.inst.slice(), cap: { used: 10, total: 1000 } }, dep()) };
            }
            case 'market_create': {
                if ((S.bag[d.itemName] || 0) < d.quantity) return { type: 'error', data: { code: 'insufficient_item', key: 'server.mercado.semItemParaOrdem' } };
                S.bag[d.itemName] -= d.quantity; if (d.iid) S.inst = S.inst.filter(x => x.iid !== d.iid);
                const order = { id: 'novo' + (++S.idOrdem), side: 'SELL', asset: 'ITEM', itemName: d.itemName, unitPrice: d.unitPrice, quantityTotal: d.quantity, quantityRemaining: d.quantity,
                                escrowGold: 0, creationFeePaid: Math.max(1, Math.floor(d.unitPrice * d.quantity * 0.05)), status: 'OPEN', expiresAt: W.agora + 3 * 864e5 };
                S.minhas.push(order);
                return { type: 'market_create_result', data: { requestId: d.requestId, order, gold: 100000, goldLocked: 0, bag: Object.assign({}, S.bag), bagInstances: S.inst.slice(), coins: 0 } };
            }
            case 'market_cancel': {
                const o2 = S.minhas.find(x => x.id === d.orderId); S.minhas = S.minhas.filter(x => x.id !== d.orderId);
                return { type: 'market_cancel_result', data: { requestId: d.requestId, order: Object.assign({}, o2, { status: 'CANCELLED' }), gold: 1, goldLocked: 0, bag: S.bag, coins: 0 } };
            }
            case 'market_claim': {
                const en = (cfg.caixa || []).find(x => x.id === d.entryId); cfg.caixa = (cfg.caixa || []).filter(x => x.id !== d.entryId);
                return { type: 'market_claim_result', data: { requestId: d.requestId, entry: en, gold: 1, goldLocked: 0, bag: S.bag, coins: 0 } };
            }
            default: return undefined;
        }
    };
    ws.aoEnviar = (s) => {
        let o; try { o = JSON.parse(s); } catch (e) { return; }
        if (!o || o.type === 'auth') return;
        S.contagem[o.type] = (S.contagem[o.type] || 0) + 1;
        S.recebidos.push({ t: W.agora, o });
        let r = cfg.interceptar ? cfg.interceptar(o, S.contagem[o.type]) : undefined;
        if (r === undefined) r = padrao(o);
        if (r === null || r === undefined) return;
        const lista = Array.isArray(r) ? r : [r];
        Promise.resolve().then(() => { for (const m of lista) ws.emitir(m); });
    };
    S.tipos = (...tp) => S.recebidos.filter(x => tp.includes(x.o.type));
    return S;
}
const ESCRITA = ['depot_withdraw', 'market_create', 'market_cancel', 'market_claim', 'market_execute'];
const logTxt = (W) => (W.lsGet('tb_helper_log') || []).map(l => l.msg).join('\n');

async function mundoMercado(cfg) {
    cfg = cfg || {};
    const W = criarMundo({ rotas: cfg.rotas, ls: Object.assign({ tb_helper_debug: 'true', tb_helper_nivel_manual: '62', tb_helper_era: '"2026-09-wipe"',
        tb_helper_ui: JSON.stringify({ aba: 'mercado', aberta: true, oculto: false }) }, cfg.ls || {}) });
    await W.avancar(0);
    const ws = new W.window.WebSocket('wss://jogo');
    const S = servidor(W, ws, cfg);
    ws.emitir({ type: 'welcome', data: { account: { name: 'Helper', mainVocation: 'KNIGHT', premiumUntil: 'premium' in cfg ? cfg.premium : '2026-12-31T00:00:00Z' },
        bag: Object.assign({}, S.bag), bagInstances: S.inst.slice(), meta: { protected: cfg.protegidos || [], protectedIids: [] } } });
    if (cfg.equip) W.H.EQUIP.res = { porVoc: {}, usadas: new Set(cfg.equip.usadas || []), reservas: new Set(cfg.equip.reservas || []), dispensaveis: (cfg.equip.sobras || []).map(iid => ({ iid })), temporarios: [] };
    await W.avancar(0);
    const clicar = async (id) => { await W.avancar(0); const b = W.porId.get(id); assert(b && typeof b.onclick === 'function', 'botão ausente: ' + id); b.onclick(); await W.avancar(0); };
    const indice = (chave) => { const i = W.H.MERCADO.pintadas.findIndex(l => l.chave === chave); assert(i >= 0, 'linha ausente: ' + chave + ' — tem: ' + W.H.MERCADO.pintadas.map(l => l.chave)); return i; };
    const marcar = async (chave) => { await W.avancar(0); const c = W.porId.get('tb-mk-c-' + indice(chave)); assert(!c.disabled, 'caixa travada: ' + chave + ' (' + W.H.MERCADO.pintadas[indice(chave)].bloqueio + ')'); c.checked = true; c.onchange(); await W.avancar(0); };
    const atualizar = async () => { await clicar('tb-mk-atualizar'); await W.avancar(60000); assert.strictEqual(W.H.MERCADO.ocupado, null, 'ATUALIZAR não terminou'); };
    return { W, ws, S, clicar, marcar, atualizar, indice };
}
const CAT_BASE = [{ name: 'small ruby', sellOrders: 4, sellUnits: 9, minSell: 900, maxBuy: null, trades30d: 10 },
                  { name: 'orc tooth', sellOrders: 0, sellUnits: 0, minSell: null, maxBuy: null, trades30d: 6 },
                  { name: 'elvish bow', sellOrders: 0, sellUnits: 0, minSell: null, maxBuy: null, trades30d: 2, copyOrders: 2, minCopySell: 2000 }];
const semRid = (d) => { const x = Object.assign({}, d); delete x.requestId; return x; };

t('vm: ATUALIZAR só LÊ (catálogo, ordens, caixa, média) e monta a lista com o preço certo', async () => {
    const M = await mundoMercado({ bag: { 'small ruby': 3, 'orc tooth': 2 }, depot: [{ itemName: 'small ruby', count: 2 }], catalogo: CAT_BASE,
        stats: { 'orc tooth': { avg: 412.4, min: 300, max: 500, samples: 9 } } });
    await M.atualizar();
    assert.strictEqual(M.S.tipos(...ESCRITA).length, 0, 'ATUALIZAR mandou escrita: ' + M.S.tipos(...ESCRITA).map(x => x.o.type));
    igual(M.S.recebidos.map(x => x.o.type), ['depot_get', 'market_catalog', 'market_my_orders', 'market_inbox', 'market_stats', 'market_stats', 'market_history'], '2.27.0: a média é lida também para o small ruby (piso); 2.64.0: o histórico (escada) é lido — só leitura');
    igual(M.S.tipos('market_stats').map(x => x.o.data.itemName).sort(), ['orc tooth', 'small ruby']);
    const mk = M.S.recebidos.filter(x => /^market_/.test(x.o.type));
    for (let i = 1; i < mk.length; i++) assert(mk[i].t - mk[i - 1].t >= 3500, 'pedidos ao mercado a menos de 3,5 s: ' + (mk[i].t - mk[i - 1].t));
    const L = M.W.H.MERCADO.pintadas;
    const rb = L.find(l => l.chave === 'n:small ruby'), ot = L.find(l => l.chave === 'n:orc tooth');
    assert.strictEqual(rb.preco, 899); assert.strictEqual(rb.qtd, 5); assert.strictEqual(ot.preco, 412); assert.strictEqual(ot.origem, 'media');
    const html = M.W.porId.get('tb-corpo').innerHTML;
    assert(/ANUNCIAR \(0\)/.test(html) && /Premium ✓/.test(html) && /taxa 5%/.test(html), 'topo/rodapé da aba não pintou');
    assert(!M.W.errosTimer.length, 'timer estourou: ' + M.W.errosTimer.join(' | '));
});

t('vm (2.13.5): "suas ordens" vêm em páginas de 50 — o ATUALIZAR lê todas (01/10: 55 abertas, o helper via 50)', async () => {
    const minhas = Array.from({ length: 55 }, (_, i) => ({ id: 'o' + i, side: 'SELL', asset: 'ITEM', itemName: i === 54 ? 'refine fragment t1' : 'item ' + i, unitPrice: 100 + i,
        quantityTotal: 1, quantityRemaining: 1, escrowGold: 0, creationFeePaid: 5, status: 'OPEN', expiresAt: 1790000000000 + i }));
    const M = await mundoMercado({ bag: { 'small ruby': 3 }, catalogo: CAT_BASE, minhas,
        interceptar: (o) => {
            if (o.type !== 'market_my_orders') return undefined;
            const p = Number(o.data && o.data.page) || 0;
            return { type: 'market_my_orders_result', data: { orders: minhas.slice(p * 50, p * 50 + 50), page: p } };
        } });
    await M.atualizar();
    const pedidos = M.S.tipos('market_my_orders').map(x => Number(x.o.data && x.o.data.page) || 0);
    igual(pedidos, [0, 1]);
    assert.strictEqual(M.W.H.MERCADO.minhas.length, 55, 'ordens lidas: ' + M.W.H.MERCADO.minhas.length);
    assert(M.W.H.MERCADO.minhas.some(x => x.itemName === 'refine fragment t1'), 'a ordem da página 2 ficou de fora');
    assert(/id="tb-mk-sub-meus"[^>]*>Meus anúncios <b>55<\/b>/.test(M.W.porId.get('tb-corpo').innerHTML), 'contador de Meus anúncios');
    assert.strictEqual(M.S.tipos(...ESCRITA).length, 0);
});
t('vm: nada é enviado sem o 2º toque (e o 1º toque expira em 4 s)', async () => {
    const M = await mundoMercado({ bag: { 'small ruby': 3 }, catalogo: CAT_BASE });
    await M.atualizar();
    await M.marcar('n:small ruby');
    await M.clicar('tb-mk-anunciar');
    assert(/CONFIRMAR: anunciar 1/.test(M.W.porId.get('tb-mk-anunciar').textContent), 'o 1º toque não armou a confirmação');
    await M.W.avancar(10000);
    assert.strictEqual(M.S.tipos(...ESCRITA).length, 0, 'enviou com UM toque');
    await M.clicar('tb-mk-anunciar');                  // confirmação expirou: este é um novo 1º toque
    await M.W.avancar(1000);
    assert.strictEqual(M.S.tipos(...ESCRITA).length, 0, 'toque depois de expirar valeu como confirmação');
    await M.clicar('tb-mk-anunciar');                  // 2º toque dentro dos 4 s
    await M.W.avancar(20000);
    assert.strictEqual(M.S.tipos('market_create').length, 1, 'o 2º toque não anunciou');
});

t('vm: fila depósito → mochila → market_create com o payload exato; cópia vai com iid e qtd 1', async () => {
    const copias = { armas: [{ orderId: 'o1', itemName: 'elvish bow', unitPrice: 2500, sellerName: 'Outro', instance: { iid: 'z1', name: 'elvish bow', forja: { raridade: 1, refino: 0 } }, expiresAt: 1 }] };
    const M = await mundoMercado({ bag: { 'small ruby': 3, 'elvish bow': 1 }, inst: [{ iid: 'b1', name: 'elvish bow', forja: { raridade: 1, refino: 0 } }],
        depot: [{ itemName: 'small ruby', count: 2 }], catalogo: CAT_BASE, copias, equip: { usadas: [], reservas: [], sobras: ['b1'] } });
    await M.atualizar();
    igual(M.S.tipos('market_copies').map(x => x.o.data), [{ category: 'armas' }]);
    await M.marcar('n:small ruby');
    await M.marcar('i:b1');
    await M.clicar('tb-mk-anunciar'); await M.clicar('tb-mk-anunciar');
    await M.W.avancar(60000);
    const esc = M.S.tipos(...ESCRITA);
    /* 2.84.1: tudo o que sai do depósito sai antes, em bloco; depois a fila segue a ordem da lista (Armas antes de Valiosos) */
    igual(esc.map(x => x.o.type), ['depot_withdraw', 'market_create', 'market_create'], 'ordem da fila');
    igual(semRid(esc[0].o.data), { items: [{ name: 'small ruby', count: 2 }] });
    igual(semRid(esc[1].o.data), { side: 'SELL', asset: 'ITEM', itemName: 'elvish bow', unitPrice: 2499, quantity: 1, iid: 'b1' });
    igual(semRid(esc[2].o.data), { side: 'SELL', asset: 'ITEM', itemName: 'small ruby', unitPrice: 899, quantity: 5 });
    for (const x of esc) assert(typeof x.o.data.requestId === 'string' && x.o.data.requestId.length > 3, 'sem requestId');
    assert.strictEqual(new Set(esc.map(x => x.o.data.requestId)).size, 3, 'requestId repetido entre pedidos diferentes');
    assert(esc[1].t - esc[0].t >= 3500 && esc[2].t - esc[1].t >= 3500, 'fila fora do ritmo de 3,5 s');
    const log = logTxt(M.W);
    assert(/anunciado 5× small ruby a 899/.test(log) && /anunciado 1× elvish bow a 2\.499/.test(log), 'log sem o resultado de cada anúncio:\n' + log.slice(-600));
    assert.strictEqual(M.W.H.MERCADO.ocupado, null);
    assert.strictEqual(M.W.H.motivoNaoDispara(), 'chave desligada', 'a trava comum ficou presa depois da fila');
    assert.strictEqual(M.W.H.MERCADO.marcados.size, 0, 'os anunciados continuaram marcados');
});

const CAT_3 = CAT_BASE.concat([{ name: 'wolf paw', sellOrders: 1, sellUnits: 1, minSell: 400, maxBuy: null, trades30d: 1 }]);
const DEP_3 = [{ itemName: 'small ruby', count: 2 }, { itemName: 'orc tooth', count: 3 }, { itemName: 'wolf paw', count: 4 }];
t('vm (2.84.1): retirada em BLOCO — os 3 itens do depósito saem num depot_withdraw só, depois 3 anúncios (1 pedido por anúncio)', async () => {
    const M = await mundoMercado({ bag: {}, depot: DEP_3.map(x => Object.assign({}, x)), catalogo: CAT_3, stats: { 'orc tooth': { avg: 412, min: 1, max: 1, samples: 1 } } });
    await M.atualizar();
    for (const k of ['n:small ruby', 'n:orc tooth', 'n:wolf paw']) await M.marcar(k);
    await M.clicar('tb-mk-anunciar'); await M.clicar('tb-mk-anunciar');
    await M.W.avancar(90000);
    const esc = M.S.tipos(...ESCRITA);
    igual(esc.map(x => x.o.type), ['depot_withdraw', 'market_create', 'market_create', 'market_create'], 'um bloco de retirada e três anúncios');
    igual(esc[0].o.data.items.map(x => x.name).sort(), ['orc tooth', 'small ruby', 'wolf paw']);
    igual(M.S.tipos('market_create').map(x => [x.o.data.itemName, x.o.data.quantity]).sort(), [['orc tooth', 3], ['small ruby', 2], ['wolf paw', 4]]);
    for (let i = 1; i < esc.length; i++) assert(esc[i].t - esc[i - 1].t >= 3500, 'fora do ritmo de 3,5 s');
    const log = logTxt(M.W);
    assert(/3 item\(ns\) retirado\(s\) do depósito em 1 pedido/.test(log) && /3 anunciado\(s\)/.test(log), log.slice(-600));
    assert(!/não está na mochila/.test(log), log.slice(-600));
});
t('vm (2.84.1): bloco recusado — os itens dele voltam ao caminho antigo (uma retirada por item) e todos são anunciados', async () => {
    const M = await mundoMercado({ bag: {}, depot: DEP_3.map(x => Object.assign({}, x)), catalogo: CAT_3, stats: { 'orc tooth': { avg: 412, min: 1, max: 1, samples: 1 } },
        interceptar: (o, n) => (o.type === 'depot_withdraw' && n === 1 ? { type: 'error', data: { code: 'bag_full', key: 'server.depot.mochilaCheia' } } : undefined) });
    await M.atualizar();
    for (const k of ['n:small ruby', 'n:orc tooth', 'n:wolf paw']) await M.marcar(k);
    await M.clicar('tb-mk-anunciar'); await M.clicar('tb-mk-anunciar');
    await M.W.avancar(120000);
    const tipos = M.S.tipos(...ESCRITA).map(x => x.o.type);
    igual(tipos, ['depot_withdraw', 'depot_withdraw', 'market_create', 'depot_withdraw', 'market_create', 'depot_withdraw', 'market_create'], 'o bloco falhou e cada item retirou o seu');
    const log = logTxt(M.W);
    assert(/retirada em bloco \(3 item\(ns\)\) falhou/.test(log) && /3 anunciado\(s\)/.test(log), log.slice(-800));
});
t('vm (2.84.2): fila parada depois da retirada em bloco — o que não virou anúncio volta ao depósito num pedido só', async () => {
    const guardados = [];
    const M = await mundoMercado({ bag: {}, depot: DEP_3.map(x => Object.assign({}, x)), catalogo: CAT_3, stats: { 'orc tooth': { avg: 412, min: 1, max: 1, samples: 1 } },
        interceptar: (o) => {
            if (o.type === 'market_create') return { type: 'error', data: { code: 'rate_limited', key: 'server.mercado.rateLimited' } };
            if (o.type === 'depot_store') { guardados.push(...o.data.items); return { type: 'depot_result', data: { requestId: o.data.requestId, bag: {}, bagInstances: [], entries: [], used: 0, total: 100 } }; }
            return undefined;
        } });
    await M.atualizar();
    for (const k of ['n:small ruby', 'n:orc tooth', 'n:wolf paw']) await M.marcar(k);
    await M.clicar('tb-mk-anunciar'); await M.clicar('tb-mk-anunciar');
    await M.W.avancar(120000);
    igual(M.S.tipos('depot_withdraw', 'market_create', 'depot_store').map(x => x.o.type), ['depot_withdraw', 'market_create', 'market_create', 'depot_store'], 'parou no rate_limited e devolveu');
    igual(guardados.map(x => x.name + '×' + x.count).sort(), ['orc tooth×3', 'small ruby×2', 'wolf paw×4']);
    const log = logTxt(M.W);
    assert(/3 item\(ns\) retirado\(s\) e não anunciado\(s\) voltaram ao depósito/.test(log), log.slice(-600));
});
t('vm (2.84.2): devolver ao depósito falhou — o aviso diz quantos ficaram na mochila', async () => {
    const M = await mundoMercado({ bag: {}, depot: DEP_3.map(x => Object.assign({}, x)), catalogo: CAT_3, stats: { 'orc tooth': { avg: 412, min: 1, max: 1, samples: 1 } },
        interceptar: (o) => {
            if (o.type === 'market_create') return { type: 'error', data: { code: 'rate_limited', key: 'server.mercado.rateLimited' } };
            if (o.type === 'depot_store') return { type: 'error', data: { code: 'not_in_city', key: 'server.cidade.soNaCidade' } };
            return undefined;
        } });
    await M.atualizar();
    for (const k of ['n:small ruby', 'n:orc tooth', 'n:wolf paw']) await M.marcar(k);
    await M.clicar('tb-mk-anunciar'); await M.clicar('tb-mk-anunciar');
    await M.W.avancar(120000);
    const log = logTxt(M.W);
    assert(/3 item\(ns\) retirado\(s\) e não anunciado\(s\) ficaram NA MOCHILA/.test(log), log.slice(-600));
    assert(/⚠ 3 item\(ns\) ficaram na mochila sem anúncio/.test(log), 'o aviso final não diz quantos ficaram:\n' + log.slice(-600));
});
t('vm (2.83.9): item de missão com iid no depósito (não é equipamento) — retira e anuncia uma ordem por peça, com o iid', async () => {
    /* como o jogo de 19/12: a peça retirada aparece só em bagInstances (a contagem por nome não a inclui) e o market_create pede o iid */
    const S0 = { inst: [] };
    const M = await mundoMercado({ bag: {}, depot: [{ itemName: 'might ring', count: 1, iid: 'q1' }, { itemName: 'might ring', count: 1, iid: 'q2' }],
        catalogo: [{ name: 'might ring', sellOrders: 1, sellUnits: 1, minSell: 1000, maxBuy: null, trades30d: 3 }],
        interceptar: (o) => {
            const d = o.data || {};
            if (o.type === 'depot_withdraw') {
                for (const it of d.items) if (it.iid) S0.inst.push({ iid: it.iid, name: it.name });
                return { type: 'depot_result', data: { requestId: d.requestId, bag: {}, bagInstances: S0.inst.slice(), entries: [], used: 0, total: 100 } };
            }
            if (o.type === 'market_create') {
                if (!d.iid || !S0.inst.some(x => x.iid === d.iid) || d.quantity !== 1) return { type: 'error', data: { code: 'insufficient_item', key: 'server.mercado.semItemParaOrdem' } };
                S0.inst = S0.inst.filter(x => x.iid !== d.iid);
                return { type: 'market_create_result', data: { requestId: d.requestId, order: { id: 'n' + d.iid, side: 'SELL', asset: 'ITEM', itemName: d.itemName, unitPrice: d.unitPrice,
                    quantityTotal: 1, quantityRemaining: 1, creationFeePaid: 50, status: 'OPEN', expiresAt: M.W.agora + 864e5 }, gold: 1, goldLocked: 0, bag: {}, bagInstances: S0.inst.slice() } };
            }
            return undefined;
        } });
    await M.atualizar();
    const l = M.W.H.MERCADO.pintadas.find(x => x.chave === 'n:might ring');
    assert(l && l.qtd === 2, 'a pilha das 2 peças não entrou na lista: ' + JSON.stringify(l));
    await M.marcar('n:might ring');
    await M.clicar('tb-mk-anunciar'); await M.clicar('tb-mk-anunciar');
    await M.W.avancar(60000);
    const cr = M.S.tipos('market_create').map(x => semRid(x.o.data));
    igual(cr, [{ side: 'SELL', asset: 'ITEM', itemName: 'might ring', unitPrice: 999, quantity: 1, iid: 'q1' },
               { side: 'SELL', asset: 'ITEM', itemName: 'might ring', unitPrice: 999, quantity: 1, iid: 'q2' }], 'uma ordem por peça, com o iid');
    const log = logTxt(M.W);
    assert(!/não está na mochila/.test(log), 'ainda diz "não está na mochila":\n' + log.slice(-400));
    assert(/anunciado 2× might ring a 999 \(uma ordem por peça/.test(log), 'log sem o resultado:\n' + log.slice(-400));
});
t('vm: rate_limited sem requestId → pausa de 20 s e repete o MESMO pedido; depois anuncia', async () => {
    const M = await mundoMercado({ bag: { 'small ruby': 3 }, catalogo: CAT_BASE,
        interceptar: (o, n) => (o.type === 'market_create' && n === 1 ? { type: 'error', data: { code: 'rate_limited', key: 'server.mercado.rateLimited' } } : undefined) });
    await M.atualizar();
    await M.marcar('n:small ruby');
    await M.clicar('tb-mk-anunciar'); await M.clicar('tb-mk-anunciar');
    await M.W.avancar(60000);
    const cr = M.S.tipos('market_create');
    assert.strictEqual(cr.length, 2, 'não repetiu depois do rate_limited');
    igual(cr[1].o.data, cr[0].o.data, 'a repetição mudou o payload (requestId tem que ser o mesmo)');
    assert(cr[1].t - cr[0].t >= 20000, 'repetiu antes da pausa de 20 s: ' + (cr[1].t - cr[0].t));
    const log = logTxt(M.W);
    assert(/rate_limited\) — pausa de 20 s/.test(log) && /anunciado 3× small ruby/.test(log), log.slice(-500));
});

t('vm: insufficient_item casado pela janela de tempo — o item falha, a fila segue; erro alheio com resultado não derruba', async () => {
    const M = await mundoMercado({ bag: { 'small ruby': 3, 'orc tooth': 2, 'wolf paw': 4 }, catalogo: CAT_BASE.concat([{ name: 'wolf paw', sellOrders: 1, minSell: 400, trades30d: 1 }]),
        stats: { 'orc tooth': { avg: 412, min: 1, max: 1, samples: 1 } },
        interceptar: (o, n) => {
            if (o.type !== 'market_create') return undefined;
            if (o.data.itemName === 'orc tooth') return { type: 'error', data: { code: 'insufficient_item', key: 'server.mercado.semItemParaOrdem' } };
            /* erro de OUTRA coisa chega junto, mas o resultado de verdade vem logo depois: vale o resultado */
            if (o.data.itemName === 'wolf paw') return [{ type: 'error', data: { code: 'not_hunting', key: 'x' } }, { type: 'market_create_result', data: { requestId: o.data.requestId,
                order: { id: 'w1', side: 'SELL', asset: 'ITEM', itemName: 'wolf paw', unitPrice: o.data.unitPrice, quantityTotal: 4, quantityRemaining: 4, escrowGold: 0, creationFeePaid: 79, status: 'OPEN', expiresAt: 1 },
                gold: 1, goldLocked: 0, bag: {}, coins: 0 } }];
            return undefined;
        } });
    await M.atualizar();
    for (const k of ['n:orc tooth', 'n:small ruby', 'n:wolf paw']) await M.marcar(k);
    await M.clicar('tb-mk-anunciar'); await M.clicar('tb-mk-anunciar');
    await M.W.avancar(90000);
    igual(M.S.tipos('market_create').map(x => x.o.data.itemName), ['small ruby', 'orc tooth', 'wolf paw'], 'a fila parou no erro de um item');
    const log = logTxt(M.W);
    assert(/2× orc tooth NÃO anunciado — o item não está na mochila nessa quantidade \(insufficient_item\)/.test(log), log.slice(-800));
    assert(/anunciado 3× small ruby/.test(log) && /anunciado 4× wolf paw/.test(log), 'erro alheio derrubou o anúncio que deu certo:\n' + log.slice(-800));
    assert(/2 anunciado\(s\).*1 não anunciado/.test(log));
});

t('vm: conta sem Premium não anuncia (nem com os 2 toques)', async () => {
    const M = await mundoMercado({ premium: null, bag: { 'small ruby': 3 }, catalogo: CAT_BASE });
    await M.atualizar();
    assert(/sem Premium/.test(M.W.porId.get('tb-corpo').innerHTML));
    await M.marcar('n:small ruby');
    await M.clicar('tb-mk-anunciar'); await M.clicar('tb-mk-anunciar');
    await M.W.avancar(20000);
    assert.strictEqual(M.S.tipos(...ESCRITA).length, 0, 'anunciou sem Premium');
    assert(/sem Premium/.test(logTxt(M.W)));
});

t('vm: revisar mostra quem está mais barato; cancelar pede 2 toques e manda market_cancel', async () => {
    const minhas = [ordem('m1', 'small ruby', 950, { quantityRemaining: 2 })];
    const M = await mundoMercado({ bag: {}, catalogo: CAT_BASE, minhas });
    await M.clicar('tb-mk-sub-meus');
    await M.clicar('tb-mk-revisar');
    await M.W.avancar(30000);
    assert.strictEqual(M.S.tipos(...ESCRITA).length, 0, 'revisar mandou escrita');
    const html = M.W.porId.get('tb-corpo').innerHTML;
    assert(/alguém está mais barato/.test(html) && /menor de outro: 900/.test(html) && /refazer a 899: taxa nova 89/.test(html), html.slice(0, 1500));
    await M.clicar('tb-mk-x-0');
    await M.W.avancar(1000);
    assert.strictEqual(M.S.tipos('market_cancel').length, 0, 'cancelou com UM toque');
    await M.clicar('tb-mk-x-0');
    await M.W.avancar(10000);
    const c = M.S.tipos('market_cancel');
    assert.strictEqual(c.length, 1); igual(semRid(c[0].o.data), { orderId: 'm1' });
    assert(/cancelada/.test(logTxt(M.W)));
});

t('vm: caixa de entrada — LER só lê; RESGATAR TUDO manda um market_claim por entrega, no ritmo', async () => {
    const caixa = [{ id: 'c1', currency: 'gold', itemName: 'small ruby', amount: 4495, reason: 'trade_proceeds', at: 1 },
                   { id: 'c2', currency: 'item', itemName: 'orc tooth', amount: 2, reason: 'order_expired', at: 2 }];
    const M = await mundoMercado({ bag: {}, catalogo: CAT_BASE, caixa });
    await M.clicar('tb-mk-sub-caixa');
    await M.clicar('tb-mk-caixa');
    await M.W.avancar(10000);
    assert.strictEqual(M.S.tipos(...ESCRITA).length, 0, 'LER CAIXA mandou escrita');
    assert(/RESGATAR TUDO \(2\)/.test(M.W.porId.get('tb-corpo').innerHTML));
    await M.clicar('tb-mk-resgatar');
    await M.W.avancar(30000);
    const cl = M.S.tipos('market_claim');
    igual(cl.map(x => semRid(x.o.data)), [{ entryId: 'c1' }, { entryId: 'c2' }]);
    assert(cl[1].t - cl[0].t >= 3500, 'resgates fora do ritmo');
    assert(/2 entrega\(s\) resgatada\(s\) · \+4\.495 ouro/.test(logTxt(M.W)), logTxt(M.W).slice(-400));
});

t('vm (2.15.0): MK.liberadas sobrevive ao ATUALIZAR do Mercado e cai ao desmarcar a peça, no "desmarcar" e depois de anunciar', async () => {
    const copias = { armas: [{ orderId: 'o1', itemName: 'elvish bow', unitPrice: 2500, sellerName: 'Outro', instance: { iid: 'z1', name: 'elvish bow', forja: { raridade: 1, refino: 0 } }, expiresAt: 1 }] };
    const mundo = () => mundoMercado({ bag: { 'elvish bow': 1 }, inst: [{ iid: 'b1', name: 'elvish bow', forja: { raridade: 1, refino: 0 } }],
        catalogo: CAT_BASE, copias, equip: { usadas: [], reservas: ['b1'], sobras: [] }, ls: { tb_helper_mk_guardar_reservas: 'true' } }); // 2.64.2: com "guardar" ligado a reserva fica fora
    /* reserva do Equip liberada antes do ATUALIZAR (é o que o botão da caixinha do Equip faz na Task 7) */
    const M = await mundo(); const MK = M.W.H.MERCADO;
    MK.liberadas.add('b1'); MK.marcados.add('i:b1');
    await M.atualizar();
    assert(MK.liberadas.has('b1'), 'o ATUALIZAR do Mercado (que relê o Equip por tabela) apagou a liberação');
    const l = MK.pintadas.find(x => x.chave === 'i:b1');
    assert(l && l.bloqueio === null && l.marcado, 'a reserva liberada não entrou marcada: ' + JSON.stringify(l && l.bloqueio));
    /* 1) desmarcar a caixa da peça desfaz a liberação */
    const c = M.W.porId.get('tb-mk-c-' + M.indice('i:b1')); c.checked = false; c.onchange(); await M.W.avancar(0);
    assert(!MK.liberadas.has('b1') && !MK.marcados.has('i:b1'), 'desmarcar não desfez a liberação');
    assert(!MK.pintadas.some(x => x.chave === 'i:b1'), 'sem liberação a reserva voltou a entrar na lista');
    /* 2) "desmarcar" (todos) limpa as liberações */
    MK.liberadas.add('b1'); MK.marcados.add('i:b1'); await M.clicar('tb-mk-sub-anunciar');
    assert(M.indice('i:b1') >= 0); await M.clicar('tb-mk-nenhum');
    assert.strictEqual(MK.liberadas.size, 0, '"desmarcar" não limpou as liberações');
    /* 3) anunciada: a liberação sai junto com a marca */
    MK.liberadas.add('b1'); MK.marcados.add('i:b1'); await M.clicar('tb-mk-sub-anunciar');
    await M.clicar('tb-mk-anunciar'); await M.clicar('tb-mk-anunciar'); await M.W.avancar(30000);
    const esc = M.S.tipos(...ESCRITA);
    igual(esc.map(x => semRid(x.o.data)), [{ side: 'SELL', asset: 'ITEM', itemName: 'elvish bow', unitPrice: 2499, quantity: 1, iid: 'b1' }]);
    assert.strictEqual(MK.liberadas.size, 0, 'anunciou e a liberação ficou'); assert.strictEqual(MK.marcados.size, 0);
});
t('vm (2.15.0): uma leitura do Equip pedida pelo dono (não a do ATUALIZAR do Mercado) derruba a liberação e a marca', async () => {
    /* sem EQUIP.res a linha da cópia fica travada e aparece o botão "ATUALIZAR o Equip agora" (equipAtualizar sem opções) */
    const M = await mundoMercado({ bag: { 'elvish bow': 1 }, inst: [{ iid: 'b1', name: 'elvish bow', forja: { raridade: 1, refino: 0 } }], catalogo: CAT_BASE, copias: { armas: [] } });
    const MK = M.W.H.MERCADO;
    MK.liberadas.add('b1'); MK.marcados.add('i:b1');
    await M.atualizar();
    assert(MK.liberadas.has('b1') && MK.marcados.has('i:b1'), 'o ATUALIZAR do Mercado apagou a liberação');
    await M.clicar('tb-mk-equip'); await M.W.avancar(1000);
    assert(!MK.liberadas.has('b1') && !MK.marcados.has('i:b1'), 'a leitura do Equip pedida pelo dono manteve a liberação');
});
t('vm (2.15.1): VENDER NO NPC das sobras — outra peça de mesmo nome na mochila que não é sobra aborta antes do painel', async () => {
    /* o painel de venda só conhece o NOME: a plate armor x9 (boa, na mochila) iria junto com a sobra p1 do depósito */
    const F0 = { raridade: 0, refino: 0, atributos: [] };
    const M = await mundoMercado({ ls: { tb_helper_ui: JSON.stringify({ aba: 'equip', aberta: true, oculto: false }) },
        bag: { 'plate armor': 1 }, inst: [{ iid: 'x9', name: 'plate armor', forja: F0 }],
        depot: [{ itemName: 'plate armor', iid: 'p1', count: 1, slot: 'armor', forja: F0 }] });
    const E = M.W.H.EQUIP, vazio = { KNIGHT: {}, PALADIN: {}, SORCERER: {}, DRUID: {} };
    E.res = { porVoc: vazio, usadas: new Set(), reservas: new Set(), temporarios: [], bases: [], nobres: [],
              dispensaveis: [{ iid: 'p1', nome: 'plate armor', slot: 'armor', origem: 'depósito', sell: 400, forja: F0, attrs: {}, motivo: 'nenhuma vocação usa' }] };
    E.t = M.W.agora;
    M.ws.emitir({ type: 'depot_state', data: { entries: [] } });   // repinta a aba Equip com o EQUIP.res plantado
    await M.W.avancar(0);
    assert(/vender no NPC \(1 · 400 o\)/.test(M.W.porId.get('tb-corpo').innerHTML), 'a sobra não apareceu na caixinha do NPC');
    await M.clicar('tb-eq-vender-npc');
    assert(/confirmar: vender 1/.test(M.W.porId.get('tb-eq-vender-npc').textContent), 'o 1º toque não armou a confirmação');
    assert.strictEqual(M.S.tipos('depot_withdraw').length, 0, 'retirou do depósito com UM toque');
    await M.clicar('tb-eq-vender-npc'); await M.W.avancar(30000);
    igual(M.S.tipos('depot_withdraw').map(x => x.o.data.items), [[{ name: 'plate armor', count: 1, iid: 'p1' }]], 'retirou mais (ou menos) que a sobra');
    const log = logTxt(M.W);
    assert(/há outra plate armor na mochila que não é sobra/.test(log), 'o Log não acusou a intrusa: ' + log.split('\n').slice(-4).join(' | '));
    assert(!/vendido no NPC|actionbar-selling|nada para vender/.test(log), 'tentou o painel de venda mesmo com a intrusa');
    assert(/há outra plate armor/.test(E.aviso || ''), 'o aviso da aba Equip não ficou depois da releitura: ' + E.aviso);
    assert(!E.vendendo && !E.equipando && E.vendaConf == null, 'a aba Equip ficou travada');
});

/* v2.18.0 — aba Melhorias: PROCURAR só lê; COMPRAR = 2 toques, relê o anúncio e manda market_execute {orderId, quantity, requestId} */
async function mundoMelhorias(extra) {
    /* 2.19.6: à venda, Steel Boots (armadura 3) — nível acima da Leather Boots (1) que o Druida veste; a Leather Boots do MESMO
     * nível com regen. 2,05 (c3) ganha < 1 pt pela régua e não aparece (2.34.2: só entra se o encaixe ganha ≥ 1 pt) */
    const cop = (orderId, preco, regen, nome) => ({ orderId, unitPrice: preco, sellerName: 'Outro', instance: { iid: 'i-' + orderId, name: nome || 'Steel Boots', forja: { raridade: 1, atributos: [{ id: 'regen_mana', valor: regen }] } } });
    const copias = { botas: [cop('c1', 1500, 3.4), cop('c2', 100, 1.0), cop('meu', 50, 5), cop('c3', 200, 2.05, 'Leather Boots')] };
    const M = await mundoMercado(Object.assign({ catalogo: CAT_BASE, copias, minhas: [{ id: 'meu', side: 'SELL', asset: 'ITEM', itemName: 'Steel Boots', unitPrice: 50, quantityTotal: 1, quantityRemaining: 1, status: 'OPEN', expiresAt: 1790000000000 }],
        ls: { tb_helper_ui: JSON.stringify({ aba: 'melhorias', aberta: true, oculto: false }) },
        rotas: { '/assets/v185/items-by-name.json': { 'Leather Boots': 3552, 'Steel Boots': 3554 },
                 '/item/info': [{ id: 3552, name: 'Leather Boots', attrs: { slot: 'feet', armor: 1 }, sell: 2 }, { id: 3554, name: 'Steel Boots', attrs: { slot: 'feet', armor: 3 }, sell: 30 }] } }, extra || {}));
    const atual = { iid: 'b-dru', nome: 'Leather Boots', slot: 'boots', attrs: { slot: 'feet', armor: 1 }, forja: { raridade: 1, atributos: [{ id: 'regen_mana', valor: 2 }] }, origem: 'corpo', dono: 'DRUID' };
    const E = M.W.H.EQUIP;
    E.res = { porVoc: { DRUID: { boots: { atual, atualPt: M.W.H.pontuarPeca(atual, 'DRUID', null).pontos, melhor: null, melhorPt: 0 } } }, usadas: new Set(), reservas: new Set(), dispensaveis: [], temporarios: [] };
    E.t = M.W.agora; E.base = {}; E.ctx = null;
    return M;
}
t('vm (2.18.0): Melhorias — PROCURAR só lê (ordens + 8 categorias), acha a bota de regen. 3,4 e nunca o próprio anúncio', async () => {
    const M = await mundoMelhorias();
    await M.clicar('tb-ml-procurar'); await M.W.avancar(90000);
    assert.strictEqual(M.S.tipos(...ESCRITA).length, 0, 'PROCURAR mandou escrita: ' + M.S.tipos(...ESCRITA).map(x => x.o.type));
    assert.strictEqual(M.S.tipos('market_copies').length, 8, 'as 8 categorias de equipamento');
    const ML = M.W.H.MELHORIAS, of = ML.res.porVoc.DRUID.boots.ofertas;
    assert.strictEqual(JSON.stringify(of.map(o => o.orderId)), '["c1"]', JSON.stringify(of.map(o => [o.orderId, o.ganho])));
    assert(of[0].seguro && of[0].ganho > 0);
    assert.strictEqual(ML.res.porVoc.DRUID.boots.escondidas.mesmoNivel, 1, 'a Leather Boots (mesmo nível) foi contada como escondida');
    assert(/PROCURAR MELHORIAS/.test(M.W.porId.get('tb-corpo').innerHTML) && M.W.porId.get('tb-ml-c-0'), 'botão de compra não pintou');
});
t('vm (2.18.0): COMPRAR — 1º toque não manda nada; 2º relê o anúncio e manda market_execute {orderId, quantity 1, requestId}', async () => {
    const M = await mundoMelhorias({ interceptar: (o) => o.type === 'market_execute' ? { type: 'market_execute_result', data: { requestId: o.data.requestId, trade: { id: 't1' }, gold: 1, goldLocked: 0, bag: {}, coins: 0 } } : undefined });
    await M.clicar('tb-ml-procurar'); await M.W.avancar(90000);
    const nCopias = M.S.tipos('market_copies').length;
    await M.clicar('tb-ml-c-0');
    await M.W.avancar(1000);
    assert.strictEqual(M.S.tipos('market_execute').length, 0, '1º toque comprou');
    await M.clicar('tb-ml-c-0'); await M.W.avancar(20000);
    assert.strictEqual(M.S.tipos('market_copies').length, nCopias + 1, 'não releu o anúncio antes de comprar');
    const ex = M.S.tipos('market_execute');
    assert.strictEqual(ex.length, 1);
    igual(semRid(ex[0].o.data), { orderId: 'c1', quantity: 1 });
    assert(ex[0].o.data.requestId, 'sem requestId');
    assert(/COMPRADO Steel Boots por 1\.500/.test(logTxt(M.W)), logTxt(M.W));
});
t('vm (2.18.0): COMPRAR — anúncio que sumiu na releitura: nada é comprado', async () => {
    let n = 0;
    const M = await mundoMelhorias({ interceptar: (o) => { if (o.type !== 'market_copies' || o.data.category !== 'botas') return undefined; n++; return n === 1 ? undefined : { type: 'market_copies_result', data: { copies: [] } }; } });
    await M.clicar('tb-ml-procurar'); await M.W.avancar(90000);
    await M.clicar('tb-ml-c-0'); await M.clicar('tb-ml-c-0'); await M.W.avancar(20000);
    assert.strictEqual(M.S.tipos('market_execute').length, 0, 'comprou anúncio que sumiu');
    assert(/não está mais à venda/.test(logTxt(M.W)), logTxt(M.W));
});
/* ===== 2.35.7 — CELULAR: sem os botões da tela do computador, cada passo do ciclo de venda vai pelo socket ===== */
const ROTAS_CIDADE = { '/assets/v185/items-by-name.json': { 'small ruby': 1, 'orc tooth': 2, 'leather boots': 3, 'wild honey': 4 },
    '/item/info': [{ id: 1, name: 'small ruby', attrs: {}, sell: 100 }, { id: 2, name: 'orc tooth', attrs: {}, sell: 0 }, { id: 3, name: 'leather boots', attrs: { slot: 'feet', armor: 1 }, sell: 2 }, { id: 4, name: 'wild honey', attrs: {}, sell: 40 }] };
const FRAME34 = (lure) => ({ type: 'frame', data: { state: { cap: { used: 990, total: 1000 }, balance: 5000, lureTier: lure || 3, character: { level: 62 }, party: [] }, analyzer: { elapsedMs: 1000, xp: 1, xpRaw: 1, killsTotal: 0, lootGold: 0, suppliesGold: 0 } } });
const cidadeSocket = (vendas) => (o) => {
    if (o.type === 'purify_all') return { type: 'purify_all_result', data: { requestId: o.data.requestId, ok: true } };
    if (o.type === 'sell_loot') { vendas.push(o.data.items); return { type: 'sell_result', data: { requestId: o.data.requestId, goldCredited: 300, bag: { 'orc tooth': 2, 'leather boots': 1, 'wild honey': 4 }, bagInstances: [{ iid: 'b1', name: 'leather boots', forja: { raridade: 0, atributos: [] } }] } }; }
    if (o.type === 'depot_store_all') return { type: 'depot_result', data: { requestId: o.data.requestId, entries: [], used: 7, total: 100, bag: {}, bagInstances: [] } };
    if (o.type === 'stop') return { type: 'ended', data: { summary: { reason: 'stop', huntId: 34 } } };
    if (o.type === 'start_hunt') return [{ type: 'hunt_started', data: { huntId: o.data.huntId } }, FRAME34(o.data.lure)];
    return undefined;
};
const LS_ESTADO = { tb_helper_ui: JSON.stringify({ aba: 'estado', aberta: true, oculto: false }), tb_helper_comum_assets_ver: '"v185"' };
t('vm (2.35.7) celular: Venda rápida na cidade sem a tela do computador — purify_all → sell_loot (só o que o NPC compra; equipamento Comum vai com o iid — 2.36.1; NPC 0 e cadeado ficam) → depot_store_all, pelo socket', async () => {
    const vendas = [];
    const M = await mundoMercado({ bag: { 'small ruby': 3, 'orc tooth': 2, 'leather boots': 1, 'wild honey': 4 }, inst: [{ iid: 'b1', name: 'leather boots', forja: { raridade: 0, atributos: [] } }],
        protegidos: ['wild honey'], rotas: ROTAS_CIDADE, interceptar: cidadeSocket(vendas),
        ls: Object.assign({ tb_helper_auto_hunt: JSON.stringify({ nvImbu: false }) }, LS_ESTADO) });
    assert.strictEqual(M.W.H.celularJogo(), false, 'o mundo de teste não tem tela nenhuma: não é "celular", mas também não tem os botões — vale o socket');
    await M.clicar('tb-venda-rapida'); // fora da caçada o 1.º toque já vale (não há o que confirmar)
    await M.W.avancar(90000);
    igual(M.S.recebidos.map(x => x.o.type).filter(t => !/^market_|^depot_get$/.test(t)), ['purify_all', 'sell_loot', 'depot_store_all'], 'passos pelo socket, sem stop (já na cidade) e sem start_hunt (Venda rápida fica na cidade)');
    igual(vendas, [[{ name: 'small ruby', count: 3 }, { name: 'leather boots', count: 1, iid: 'b1' }]], 'vende o small ruby e a leather boots Comum (2.36.1); orc tooth (NPC 0) e wild honey (cadeado) ficam');
    const lg = logTxt(M.W);
    assert(/purificados \(pelo socket\)/.test(lg) && /vendido ao NPC \(pelo socket\): 2 item\(ns\) por 300/.test(lg) && /guardei tudo pelo socket.*depot 7 de 100/.test(lg) && /ciclo de venda terminado/.test(lg), lg);
    assert(/orc tooth \(o NPC paga 0/.test(lg) && /wild honey \(cadeado/.test(lg) && !/leather boots \(/.test(lg), 'motivos: ' + lg);
});
t('vm (2.35.7) celular: Auto Hunt dispara em caçada — stop → ended → summary_closed → purify_all → sell_loot → depot_store_all → start_hunt com o lure salvo, pelo socket', async () => {
    const vendas = [];
    const M = await mundoMercado({ bag: { 'small ruby': 3 }, rotas: ROTAS_CIDADE, interceptar: cidadeSocket(vendas),
        ls: Object.assign({ tb_helper_auto_hunt: JSON.stringify({ on: true, huntId: 34, voltar: true, modo: 'pct', pct: 20, nvImbu: false }) }, LS_ESTADO) });
    M.ws.emitir({ type: 'meta_state', data: { lureTierByHunt: { 34: 3 } } });
    M.ws.emitir({ type: 'hunt_started', data: { huntId: 34 } }); M.ws.emitir(FRAME34(3));
    await M.W.avancar(0);
    assert.strictEqual(M.W.H.estadoWS().huntId, 34, 'em caçada');
    assert.strictEqual(M.W.H.motivoNaoDispara(), '', 'mochila no limite, Auto Hunt ligado: pode disparar');
    for (let i = 0; i < 4; i++) { await M.W.avancar(1500); if (!M.S.tipos('stop').length) M.ws.emitir(FRAME34(3)); }
    await M.W.avancar(120000);
    igual(M.S.recebidos.map(x => x.o.type).filter(t => !/^market_|^depot_get$/.test(t)), ['stop', 'summary_closed', 'purify_all', 'sell_loot', 'depot_store_all', 'start_hunt'], logTxt(M.W));
    igual(M.S.tipos('start_hunt')[0].o.data, { huntId: 34, lure: 3 }, 'volta com o lure salvo da caçada');
    assert.strictEqual(M.W.H.estadoWS().huntId, 34, 'de volta à caçada 34');
    const lg = logTxt(M.W);
    assert(/caçada encerrada \(pelo socket/.test(lg) && /de volta à caçada \(id 34, pelo socket, lure 3\)/.test(lg) && /ciclo de venda terminado/.test(lg), lg);
});
t('vm (2.35.8 → 2.36.1) celular: com "nunca vender equipamento" desligado, a Épico+ fica; a Comum vai com o iid mesmo com potência ≥ 400', async () => {
    const vendas = [];
    const M = await mundoMercado({ bag: { 'leather boots': 3 }, inst: [{ iid: 'e1', name: 'leather boots', forja: { raridade: 0, atributos: [], potenciaBase: 120 } }, { iid: 'e2', name: 'leather boots', forja: { raridade: 0, atributos: [], potenciaBase: 450 } }, { iid: 'e3', name: 'leather boots', forja: { raridade: 3, atributos: [], potenciaBase: 90 } }],
        rotas: ROTAS_CIDADE, interceptar: cidadeSocket(vendas),
        ls: Object.assign({ tb_helper_auto_hunt: JSON.stringify({ nvImbu: false, nvEquip: false }) }, LS_ESTADO) });
    await M.clicar('tb-venda-rapida'); await M.W.avancar(90000);
    igual(vendas, [[{ name: 'leather boots', count: 1, iid: 'e1' }, { name: 'leather boots', count: 1, iid: 'e2' }]], 'as duas Comuns (2.36.1: a de potência 450 também)');
    assert(/leather boots \(potência\/raridade de base de forja\)/.test(logTxt(M.W)), logTxt(M.W));
});
t('vm (2.99.2): o socket devolve copiaUsada com o iid → a peça sai do lote, o resto vende e o ciclo termina', async () => {
    const vendas = [], base = cidadeSocket(vendas);
    const M = await mundoMercado({ bag: { 'small ruby': 3, 'leather boots': 2 }, inst: ['u1', 'u2'].map(iid => ({ iid, name: 'leather boots', forja: { raridade: 0, atributos: [] } })), rotas: ROTAS_CIDADE,
        interceptar: (o) => o.type === 'sell_loot' && o.data.items.some(i => i.iid === 'u1') ? { type: 'error', data: { code: 'invalid_sale', key: 'server.gate.copiaUsada', params: { iid: 'u1', item: 'leather boots' } } } : base(o),
        ls: Object.assign({ tb_helper_auto_hunt: JSON.stringify({ nvImbu: false }) }, LS_ESTADO) });
    await M.clicar('tb-venda-rapida'); await M.W.avancar(90000);
    igual(vendas, [[{ name: 'small ruby', count: 3 }, { name: 'leather boots', count: 1, iid: 'u2' }]], logTxt(M.W));
    assert.strictEqual(M.S.tipos('sell_loot').length, 2); assert.strictEqual(M.S.tipos('depot_store_all').length, 1, 'guarda a usada e segue');
    assert(/vendido ao NPC \(pelo socket\): 2 item/.test(logTxt(M.W)) && /1 peça\(s\) já usada/.test(logTxt(M.W)) && /ciclo de venda terminado/.test(logTxt(M.W)), logTxt(M.W));
});
t('vm (2.35.7) celular: erro do servidor no sell_loot para o ciclo com o motivo e desliga o Auto Hunt; nada mais é mandado', async () => {
    const M = await mundoMercado({ bag: { 'small ruby': 3 }, rotas: ROTAS_CIDADE,
        interceptar: (o) => o.type === 'purify_all' ? { type: 'purify_all_result', data: { requestId: o.data.requestId } } : o.type === 'sell_loot' ? { type: 'error', data: { code: 'item_protected', key: 'x', requestId: o.data.requestId } } : undefined,
        ls: Object.assign({ tb_helper_auto_hunt: JSON.stringify({ on: true, huntId: 34, voltar: true, nvImbu: false }) }, LS_ESTADO) });
    await M.clicar('tb-venda-rapida'); await M.W.avancar(90000);
    assert.strictEqual(M.S.tipos('depot_store_all').length, 0, 'não guardou no depot depois do erro');
    assert(/parou no passo "vender": sell_loot pelo socket: item protegido/.test(logTxt(M.W)) && /automação DESLIGADA/.test(logTxt(M.W)), logTxt(M.W));
    assert.strictEqual(M.W.H.autoHunt().on, false);
});

/* ============ 2.64.0 — preço justo MEDIDO na categoria, vendas reais, escada −25 %, pilha de giro baixo */
const P2 = new Function(`${trecho('/* @@MERCADO-INICIO', '/* @@MERCADO-PURO-FIM */')}
    return { mkMontar, mkJustoMedido, mkjPreparar, mkEscadaDe };`)();
/* categoria sintética: 8 armaduras, preço = base do item × 2 por degrau de raridade × 3 com regen. de mana (ruído ±10 %) */
function catSintetica(semItem) {
    const itens = { 'leather armor': 2000, 'chain armor': 4000, 'brass armor': 6000, 'scale armor': 9000, 'plate armor': 15000, 'knight armor': 30000, 'crown armor': 60000, 'magic plate armor': 120000 };
    const copies = []; let k = 0;
    for (const [nome, b] of Object.entries(itens)) {
        if (nome === semItem) continue;
        for (let i = 0; i < 6; i++) {
            const rar = i % 3, mana = i >= 3, ruido = 1 + 0.1 * Math.sin(++k * 1.7);
            const atributos = mana ? [{ id: 'regen_mana', valor: 1.2 }] : [{ id: 'resist_gelo', valor: 0.8 }];
            copies.push({ orderId: 'o' + k, itemName: nome, unitPrice: Math.round(b * Math.pow(2, rar) * (mana ? 3 : 1) * ruido), sellerName: 'x',
                          instance: { iid: 'i' + k, name: nome, forja: { raridade: rar, refino: 0, potenciaBase: 200, atributos } }, expiresAt: 1 });
        }
    }
    return { 'cat:armaduras': { copies } };
}
const TRAD2 = Object.assign({}, TRAD, { 'crown armor': { cat: 'armaduras', forjavel: true } });
t('2.64.0 peça com linha nobre sem cópia parecida: preço MEDIDO nas cópias da categoria (não fica "digite")', () => {
    /* crown armor Raro com regen. de mana; à venda do item só cópias com resist. gelo (sem nobre) → antes: 'nobre', sem preço */
    const copias = catSintetica();
    copias['cat:armaduras'].copies = copias['cat:armaduras'].copies.filter(c => !(c.itemName === 'crown armor' && c.instance.forja.atributos[0].id === 'regen_mana'));
    const e = base({ tradeable: TRAD2, catalogo: { 'crown armor': { name: 'crown armor', copyOrders: 3, trades30d: 4 } }, copias,
        depot: [{ itemName: 'crown armor', count: 1, iid: 'c1', forja: { raridade: 2, refino: 0, potenciaBase: 200, atributos: [{ id: 'regen_mana', valor: 1.2 }] } }],
        equip: { usadas: [], reservas: [], sobras: ['c1'] } });
    const l = linha(P2.mkMontar(e), 'i:c1');
    assert.strictEqual(l.origem, 'medido-item', l.origem + ' · ' + l.nota);
    /* verdade da categoria: 60.000 × 4 (raro) × 3 (regen. de mana) = 720 mil; medido × 1,15 → perto de 830 mil */
    assert(l.preco > 500000 && l.preco < 1200000, 'preço medido fora da faixa: ' + l.preco);
    assert(l.faixa && l.faixa.rapido <= l.preco && l.preco <= l.faixa.paciente, JSON.stringify(l.faixa));
    assert(/3 cópias do item/.test(l.nota) && /regen\. de mana ×/.test(l.nota), l.nota);
    assert.strictEqual(l.bloqueio, null, 'a linha pode ser marcada: ' + l.bloqueio);
    /* teto: uma crown armor ÉPICA com regen. de mana 1,5 a 300 mil DOMINA a minha → nunca acima de 299.999 */
    copias['cat:armaduras'].copies.push({ orderId: 'top', itemName: 'crown armor', unitPrice: 300000, instance: { iid: 'top', name: 'crown armor', forja: { raridade: 3, refino: 0, potenciaBase: 250, atributos: [{ id: 'regen_mana', valor: 1.5 }] } } });
    const l2 = linha(P2.mkMontar(e), 'i:c1');
    assert.strictEqual(l2.preco, 299999, 'teto da melhor −1');
});
t('2.64.0 item sem nenhuma cópia à venda: lê as vendas (market_stats) e mede por elas; sem vendas nem ficha fica "digite"', () => {
    const copias = catSintetica('crown armor'), dep = [{ itemName: 'crown armor', count: 1, iid: 'c1', forja: { raridade: 0, refino: 0, potenciaBase: 200, atributos: [{ id: 'resist_gelo', valor: 0.8 }] } }];
    const e = (x) => base(Object.assign({ tradeable: TRAD2, catalogo: { 'crown armor': { name: 'crown armor', copyOrders: 0, trades30d: 5 } }, copias, depot: dep, equip: { usadas: [], reservas: [], sobras: ['c1'] } }, x || {}));
    let r = P2.mkMontar(e());
    igual(r.pendencias.map(p => [p.tipo, p.data]), [['market_stats', { itemName: 'crown armor' }]], 'pede as vendas do item');
    r = P2.mkMontar(e({ stats: { 'crown armor': { stats: { avg: 70000 }, vendas: [55000, 60000, 65000, 70000] } } }));
    const l = linha(r, 'i:c1');
    assert.strictEqual(l.origem, 'medido-vendas', l.nota); assert(l.preco > 20000 && l.preco < 200000, String(l.preco));
    r = P2.mkMontar(e({ stats: { 'crown armor': { stats: null, vendas: [] } } }));
    assert.strictEqual(linha(r, 'i:c1').preco, null, 'sem cópia, sem venda e sem ficha: o dono digita');
});
t('2.64.0 escada: o mesmo item voltou vencido perto do preço → −25 % sobre o da última volta; só as voltas depois da última venda', () => {
    const H = [{ type: 'expired', itemName: 'Small Ruby', unitPrice: 1000, at: 10 }, { type: 'sell', itemName: 'small ruby', unitPrice: 950, at: 20 },
               { type: 'expired', itemName: 'small ruby', unitPrice: 900, at: 30 }, { type: 'expired', itemName: 'small ruby', unitPrice: 920, at: 40 }, { type: 'created', itemName: 'small ruby', at: 50 }];
    igual(P2.mkEscadaDe(H), { 'small ruby': { seguidas: 2, ultPreco: 920, at: 40 } });
    const cat = { 'small ruby': { name: 'small ruby', sellOrders: 1, minSell: 950, trades30d: 4 } };
    let l = linha(P2.mkMontar(base({ bag: { 'small ruby': 2 }, catalogo: cat, stats: { 'small ruby': { stats: { avg: 900 } } }, escada: P2.mkEscadaDe(H) })), 'n:small ruby');
    assert.strictEqual(l.origem, 'escada'); assert.strictEqual(l.preco, 690); assert(/voltou 2× \(última a 920\) → −25 %/.test(l.nota), l.nota);
    /* preço muito acima da volta (outra peça de mesmo nome, bem melhor): a escada não mexe */
    l = linha(P2.mkMontar(base({ bag: { 'small ruby': 2 }, catalogo: { 'small ruby': { name: 'small ruby', sellOrders: 1, minSell: 5000, trades30d: 4 } }, stats: { 'small ruby': { stats: { avg: 900 } } }, escada: P2.mkEscadaDe(H) })), 'n:small ruby');
    assert.strictEqual(l.origem, 'menor'); assert.strictEqual(l.preco, 4999);
});
t('2.64.0 pilha grande de giro baixo: a nota avisa a taxa do lote inteiro e manda o resto ao NPC', () => {
    const cat = { 'orc tooth': { name: 'orc tooth', sellOrders: 1, minSell: 3001, trades30d: 1 } };
    const l = linha(P2.mkMontar(base({ bag: { 'orc tooth': 3000 }, catalogo: cat, stats: { 'orc tooth': { stats: { avg: 3000 } } } })), 'n:orc tooth');
    assert.strictEqual(l.preco, 3000); assert(/giro baixo: 1 negócio\(s\) em 30 dias/.test(l.nota) && /450\.000 de taxa/.test(l.nota), l.nota);
});

/* ============ 2.64.3 — conta de um lado só e pedido absurdo não fazem preço (ao vivo 26/11) */
t('2.64.3 piso da raridade de baixo ignora pedido absurdo (> 3× a mediana): trousers Rara não sai a 385 mil por uma Incomum a 350 mil', () => {
    const F = (rar, ...a) => ({ raridade: rar, refino: 0, potenciaBase: 200, atributos: a.map(([id, valor]) => ({ id, valor })) });
    const cp = (id, preco, f) => ({ orderId: id, itemName: 'plate legs', unitPrice: preco, instance: { iid: 'i' + id, name: 'plate legs', forja: f } });
    const copies = [cp('a', 15000, F(2, ['regen_vida', 1.7], ['resist_sagrado', 1.1])), cp('b', 15000, F(2, ['regen_vida', 1.2])),
        ...[1, 2, 3, 4, 5].map(i => cp('c' + i, 15000 + i, F(1, ['resist_fogo', 0.8]))), cp('x', 350000, F(1, ['resist_fogo', 0.8]))];
    const j = P.precoReferencia({ nome: 'plate legs', forja: F(2, ['resist_terra', 1.8], ['regen_vida', 2.3]) }, { 'cat:pernas': { copies } }, new Set());
    assert(j && j.preco != null, JSON.stringify(j));
    assert(j.preco < 100000 && !(j.piso > 20000), 'preço puxado pelo pedido absurdo: ' + JSON.stringify(j)); // antes: piso 385.000
});
t('2.64.3 só uma inferior (extrapola > 2×): manda o preço medido, nunca abaixo da inferior +1', () => {
    const copias = catSintetica();
    /* do item, só UMA crown armor Rara com regen. de mana 0,4 a 100 mil: a regra antiga extrapolava ×10 (1 milhão) */
    copias['cat:armaduras'].copies = copias['cat:armaduras'].copies.filter(c => c.itemName !== 'crown armor');
    copias['cat:armaduras'].copies.push({ orderId: 'inf', itemName: 'crown armor', unitPrice: 100000, instance: { iid: 'inf', name: 'crown armor', forja: { raridade: 2, refino: 0, potenciaBase: 200, atributos: [{ id: 'regen_mana', valor: 0.4 }] } } });
    const e = base({ tradeable: TRAD2, catalogo: { 'crown armor': { name: 'crown armor', copyOrders: 1, trades30d: 4 } }, copias,
        depot: [{ itemName: 'crown armor', count: 1, iid: 'c1', forja: { raridade: 2, refino: 0, potenciaBase: 200, atributos: [{ id: 'regen_mana', valor: 1.2 }] } }],
        equip: { usadas: [], reservas: [], sobras: ['c1'] } });
    const antigo = P.precoReferencia({ nome: 'crown armor', forja: e.depot[0].forja }, copias, new Set());
    assert(antigo.preco > 200000, 'a regra antiga extrapolava: ' + antigo.preco);
    const l = linha(P2.mkMontar(e), 'i:c1');
    assert.strictEqual(l.origem, 'medido-item', l.origem + ' · ' + l.nota);
    assert(l.preco > 100000 && l.preco < antigo.preco, `medido ${l.preco} entre a inferior (100.000) e o antigo (${antigo.preco})`);
    assert(l.faixa.rapido > 100000, 'nem o rápido desce abaixo da inferior: ' + l.faixa.rapido);
});

t('2.64.1 potência nunca barateia: piso = a mais cara das cópias iguais de potência menor (+1), sem pedido absurdo, até a de potência maior (−1)', () => {
    const cp = (id, preco, pot) => ({ orderId: id, itemName: 'plate armor', unitPrice: preco, instance: { iid: 'i' + id, name: 'plate armor', forja: { raridade: 0, refino: 0, potenciaBase: pot } } });
    const e = (copies) => base({ catalogo: { 'plate armor': { name: 'plate armor', copyOrders: copies.length, trades30d: 5 } }, copias: { 'cat:armaduras': { copies } },
        depot: [{ itemName: 'plate armor', count: 1, iid: 'p1', forja: { raridade: 0, refino: 0, potenciaBase: 328 } }], equip: { usadas: [], reservas: [], sobras: ['p1'] } });
    /* ao vivo (magma coat): a "igual" mais barata (potência 300) a 12.000; as de potência 144 e 140 a 15.000 e 14.000 */
    let l = linha(P2.mkMontar(e([cp('a', 12000, 300), cp('b', 15000, 144), cp('c', 14000, 140)])), 'i:p1');
    assert.strictEqual(l.preco, 15001); assert.strictEqual(l.origem, 'pisoPot'); assert(/potência 328: nunca abaixo de uma cópia igual de potência 144 a 15\.000/.test(l.nota), l.nota);
    /* pedido absurdo de uma fraca (10 milhões) não conta */
    l = linha(P2.mkMontar(e([cp('a', 12000, 300), cp('b', 15000, 144), cp('c', 14000, 140), cp('d', 14500, 150), cp('x', 10000000, 100)])), 'i:p1');
    assert.strictEqual(l.preco, 15001, 'o de 10 M é mais de 3× a mediana das fracas');
    /* uma de potência MAIOR a 13.000: o piso para em 12.999 */
    l = linha(P2.mkMontar(e([cp('a', 12000, 300), cp('b', 15000, 144), cp('f', 13000, 400)])), 'i:p1');
    assert.strictEqual(l.preco, 12999); assert(/limitado a 12\.999/.test(l.nota), l.nota);
    /* sem cópia mais fraca: menor −1 de sempre */
    l = linha(P2.mkMontar(e([cp('a', 12000, 300), cp('f', 13000, 400)])), 'i:p1');
    assert.strictEqual(l.preco, 11999); assert.strictEqual(l.origem, 'menor');
});

t('vm (2.64.2): o Equip só segura o melhor de cada um; encaixe que o Mercado paga, reserva e base de forja entram (a caixinha "guardar" segura as duas últimas)', async () => {
    const F = (atr) => ({ raridade: 1, refino: 0, potenciaBase: 200, atributos: atr || [] });
    const M = await mundoMercado({ ls: { tb_helper_ui: JSON.stringify({ aba: 'mercado', aberta: true, oculto: false }) } });
    M.W.H.EQUIP.res = { porVoc: { KNIGHT: {}, PALADIN: {}, SORCERER: {}, DRUID: {} }, usadas: new Set(['u1']), reservas: new Set(['r1']), temporarios: [],
                        bases: [{ iid: 'b1' }], nobres: [{ iid: 'n1' }], dispensaveis: [] };
    M.W.H.MERCADO.t = M.W.agora; M.W.H.MERCADO.tradeable = TRAD; M.W.H.MERCADO.npc = NPC;
    M.ws.emitir({ type: 'depot_result', data: { entries: [
        { itemName: 'plate armor', count: 1, iid: 'n1', forja: F([{ id: 'regen_mana', valor: 1.4 }]) },
        { itemName: 'plate armor', count: 1, iid: 'b1', forja: Object.assign(F(), { raridade: 3 }) },
        { itemName: 'plate armor', count: 1, iid: 'r1', forja: F() }, { itemName: 'plate armor', count: 1, iid: 'u1', forja: F() }] } });
    await M.W.avancar(0);
    let L = M.W.H.MERCADO.pintadas || [];
    igual(L.map(l => l.chave).sort(), ['i:b1', 'i:n1', 'i:r1'], 'padrão: só o melhor (u1) fica fora');
    M.W.store.set('tb_helper_mk_guardar_reservas', 'true');
    M.ws.emitir({ type: 'depot_result', data: { entries: M.W.H.MERCADO.pintadas ? [
        { itemName: 'plate armor', count: 1, iid: 'n1', forja: F([{ id: 'regen_mana', valor: 1.4 }]) },
        { itemName: 'plate armor', count: 1, iid: 'b1', forja: Object.assign(F(), { raridade: 3 }) },
        { itemName: 'plate armor', count: 1, iid: 'r1', forja: F() }] : [] } });
    await M.W.avancar(0);
    L = M.W.H.MERCADO.pintadas || [];
    igual(L.map(l => l.chave), ['i:n1'], 'com "guardar", reserva e base ficam fora');
    const html = M.W.porId.get('tb-corpo').innerHTML;
    assert(/base de forja \(Equip guarda para forjar/.test(html) && /melhor ou reserva de um personagem \(Equip\)/.test(html), 'motivos fora da lista');
});

t('2.84.3 teto da igual ou melhor: nenhuma sugestão passa de uma cópia de outro com o mesmo encaixe, valor ≥ e potência ≥ (−1); o digitado fica', () => {
    const fj = (v, pot) => ({ raridade: 1, refino: 0, potenciaBase: pot, atributos: [{ id: 'regen_vida', valor: v }] });
    const cp = (id, preco, forja) => ({ orderId: id, itemName: 'plate armor', unitPrice: preco, instance: { iid: 'i' + id, name: 'plate armor', forja } });
    const e = (x) => base(Object.assign({ catalogo: { 'plate armor': { name: 'plate armor', copyOrders: 1, trades30d: 5 } }, copias: { 'cat:armaduras': { copies: [cp('b', 20000, fj(1.5, 200))] } },
        depot: [{ itemName: 'plate armor', count: 1, iid: 'k1', forja: fj(1.3, 118) }], equip: { usadas: [], reservas: [], sobras: ['k1'] } }, x || {}));
    /* revisão de 19/12: a knight armor regen. de vida 1,3 ia a 50 mil (o meu anúncio da mesma peça) com uma 1,5 a 20 mil à venda */
    let l = linha(P2.mkMontar(e({ minhas: [ordem('m1', 'plate armor', 50000, { forja: fj(1.3, 118) })] })), 'i:k1');
    assert.strictEqual(l.preco, 19999, JSON.stringify(l.sug)); assert.strictEqual(l.origem, 'teto');
    assert(/teto: uma cópia de outro vendedor .* a 20\.000 — a sua não passa de 19\.999 \(a regra dava 50\.000\)/.test(l.nota), l.nota);
    /* a melhor de potência MENOR não é teto (fica com o piso da potência) */
    l = linha(P2.mkMontar(e({ copias: { 'cat:armaduras': { copies: [cp('b', 20000, fj(1.5, 100))] } }, minhas: [ordem('m1', 'plate armor', 50000, { forja: fj(1.3, 118) })] })), 'i:k1');
    assert.strictEqual(l.preco, 50000); assert.strictEqual(l.origem, 'meu');
    /* o preço que o dono digita não é mexido */
    l = linha(P2.mkMontar(e({ digitados: { 'i:k1': '45000' } })), 'i:k1');
    assert.strictEqual(l.preco, 45000); assert.strictEqual(l.origem, 'digitado');
});

t('2.84.3 revisão: régua de um lado só (extrapolou mais de 2× da única cópia) não julga "abaixo do valor"; o justo nunca passa da igual ou melhor −1', () => {
    const fj = (v, pot) => ({ raridade: 1, refino: 0, potenciaBase: pot, atributos: [{ id: 'regen_vida', valor: v }] });
    const cp = (id, preco, forja) => ({ orderId: id, itemName: 'plate armor', unitPrice: preco, instance: { name: 'plate armor', forja } });
    const rev = (copies, preco) => P.mkRevisao(base({ catalogo: { 'plate armor': { name: 'plate armor', copyOrders: copies.length + 1, sellOrders: 0 } }, copias: { 'cat:armaduras': { copies } },
        minhas: [ordem('m1', 'plate armor', preco, { forja: fj(2, 200) })] })).linhas[0];
    /* só uma INFERIOR (1,0 a 10 mil): a curva levaria a minha 2,0 a ~160 mil — 16× a única referência; o anúncio já não usa isso */
    const j = P.precoReferencia({ nome: 'plate armor', forja: fj(2, 200) }, { 'cat:armaduras': { copies: [cp('x', 10000, fj(1, 200))] } }, new Set());
    assert(j.preco > 2 * 10000, 'a régua antiga extrapola: ' + j.preco);
    let l = rev([cp('x', 10000, fj(1, 200))], 20000);
    assert.strictEqual(l.situacao, 'sozinho', JSON.stringify(l)); assert.strictEqual(l.novo, null);
    /* com as duas pontas (inferior e melhor), a régua vale; e o justo não passa da melhor −1 */
    l = rev([cp('x', 10000, fj(1, 200)), cp('y', 30000, fj(2.2, 250))], 9000);
    assert.strictEqual(l.situacao, 'baixo', JSON.stringify(l)); assert(l.novo <= 29999 && l.novo > 9000 / 0.7, String(l.novo));
});

t('2.93.0 teto da equivalente: golden armor Incomum potência 403 não sai a 95 mil com uma Comum de 415 a 20 mil', () => {
    const fj = (rar, pot, at) => ({ raridade: rar, refino: 0, potenciaBase: pot, atributos: (at || []).map(([id, valor]) => ({ id, valor })) });
    const cp = (id, preco, forja) => ({ orderId: id, itemName: 'plate armor', unitPrice: preco, instance: { iid: 'i' + id, name: 'plate armor', forja } });
    const roda = (forja, copies, x) => linha(P2.mkMontar(base(Object.assign({ catalogo: { 'plate armor': { name: 'plate armor', copyOrders: copies.length, trades30d: 5 } }, copias: { 'cat:armaduras': { copies } },
        depot: [{ itemName: 'plate armor', count: 1, iid: 'k1', forja }], equip: { usadas: [], reservas: [], sobras: ['k1'] } }, x || {}))), 'i:k1');
    const minha = fj(1, 403, [['resist_energia', 2]]), eu = (p) => ({ minhas: [ordem('m1', 'plate armor', p, { forja: minha })] });
    /* Comum mais potente a 20 mil: até 3× */
    let l = roda(minha, [cp('a', 20000, fj(0, 415)), cp('b', 50000, fj(1, 357, [['resist_gelo', 1.7]])), cp('c', 250000, fj(2, 184, [['max_mana', 36], ['capacidade', 56]]))], eu(95685));
    assert.strictEqual(l.preco, 60000, JSON.stringify(l.sug) + l.nota); assert.strictEqual(l.origem, 'teto'); assert(/equivalente/.test(l.nota), l.nota);
    /* mesma raridade, outra linha comum: não passa dela */
    l = roda(minha, [cp('b', 50000, fj(1, 410, [['resist_gelo', 1.7]]))], eu(95685)); assert.strictEqual(l.preco, 50000, l.nota);
    /* a da mesma raridade a 400 mil (absurda) não esconde a Comum de 20 mil */
    l = roda(minha, [cp('a', 20000, fj(0, 415)), cp('g', 400000, fj(1, 420, [['resist_gelo', 1]]))], eu(95685)); assert.strictEqual(l.preco, 60000, l.nota);
    /* potência menor que 400 não é equivalente de uma ≥ 400 (degrau com preço próprio) */
    l = roda(minha, [cp('d', 20000, fj(0, 395))], eu(95685)); assert.strictEqual(l.preco, 95685, l.nota);
    /* cópia com o MESMO encaixe à venda: ela é a referência, não a equivalente */
    l = roda(minha, [cp('a', 20000, fj(0, 415)), cp('f', 99000, fj(1, 380, [['resist_energia', 2]]))], eu(95685)); assert.strictEqual(l.preco, 95685, l.nota);
    /* linha nobre: cópia sem ela não segura o preço */
    const nobre = fj(1, 300, [['regen_mana', 1.6]]);
    l = roda(nobre, [cp('e', 20000, fj(1, 320, [['resist_gelo', 1.7]]))], { minhas: [ordem('m1', 'plate armor', 80000, { forja: nobre })] }); assert.strictEqual(l.preco, 80000, l.nota);
    /* o digitado fica */
    l = roda(minha, [cp('a', 20000, fj(0, 415))], { digitados: { 'i:k1': '60000' } }); assert.strictEqual(l.preco, 60000);
});

t('2.93.0 piso da sem linha: pedido absurdo em peça sem linha não passa da mediana das com linha da mesma raridade', () => {
    const cp = (id, preco, rar, at) => ({ orderId: id, itemName: 'plate armor', unitPrice: preco, instance: { name: 'plate armor', forja: { raridade: rar, refino: 0, potenciaBase: 100, atributos: at || [] } } });
    const raras = [cp('r1', 39900, 2, [{ id: 'resist_fogo', valor: 1 }]), cp('r2', 55000, 2, [{ id: 'resist_fogo', valor: 1.2 }])];
    const caras = [cp('s1', 4400, 0), cp('s2', 89000, 0), cp('s3', 89000, 0), cp('s4', 1000000, 0)];
    const x = { nome: 'plate armor', forja: { raridade: 2, refino: 0, potenciaBase: 100, atributos: [{ id: 'resist_fogo', valor: 1.1 }] } };
    const j = P.precoReferencia(x, { c: { copies: raras.concat(caras) } }, new Set());
    assert(j.preco >= 39900 && j.preco < 55000, JSON.stringify(j));
});

rodar();
