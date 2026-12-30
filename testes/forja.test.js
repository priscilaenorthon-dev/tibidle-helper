// Roda: node testes/forja.test.js
// Aba Forja (2.25.0): extrai EQUIP-PURO + MELHORIAS + FORJA do userscript e testa o bloco puro
// (estoque, custo das gemas, estratégias por peça, ranking e a máquina de decisão do botão FORJAR).
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8');
const trecho = (a, b) => { const i = src.indexOf(a), f = src.indexOf(b); assert(i > 0 && f > i, 'marcador ausente: ' + a); return src.slice(i, f); };
const M = new Function(trecho('/* @@EQUIP-PURO-INICIO */', '/* @@EQUIP-PURO-FIM */') + trecho('/* @@MELHORIAS-INICIO', '/* @@MELHORIAS-FIM */') + trecho('/* @@FORJA-INICIO', '/* @@FORJA-FIM */') +
    '\nreturn { fjCustoBolso, fjEstoque, fjCustoGemas, fjEstrategias, fjRanking, fjProximoPasso, fjPlanoCompra, forjaSimular, FJ_ITEM_GEMA, fjItemFragmento, FJ_GEMAS, FJ_GANHO_MIN, FJ_VALE_MIN, pontuarPeca, pesosDaVoc };')();
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };
const F = (r, refino, pot, ...at) => ({ raridade: r, refino, potenciaBase: pot, atributos: at.map(([id, valor]) => ({ id, valor })) });
const MPA = { iid: 'mpa', nome: 'magic plate armor', slot: 'armor', attrs: { slot: 'armor', armor: 17, vocation: 'Knight;true, Paladin;true, Elite Knight, Royal Paladin' }, forja: F(0, 0, 271) };
const SNAKE = { iid: 'snk', nome: 'snakebite rod', slot: 'weapon', attrs: { weaponType: 'wand', wandType: 'earth', level: 6, fromDamage: 8, toDamage: 18, mana: 2, vocation: 'Druid;true, Elder Druid' }, forja: F(1, 0, 271, ['nivel_magico', 1]) };
const ENTRADA = { iid: 'ent', nome: 'leather armor', slot: 'armor', attrs: { slot: 'armor', armor: 4 }, forja: F(0, 0, 50) };
const CTX = { nivel: 133 };
const LASTRO = { disponivel: true, ouroPorGema: { refino: 181640, garantia: 186640, limpeza: 186640, atributo: 225968, refazer: 225968, raridade: 270296, refino_maior: 309624, limpeza_maior: 314624, refazer_maior: 314624, ordem: 353952, raridade_maior: 393280 } };
const CAT = { 'refine fragment t1': { minSell: 180, sellOrders: 30, trades30d: 7934 }, 'rarity fragment t1': { minSell: 5150, sellOrders: 20, trades30d: 5086 }, 'attribute fragment t1': { minSell: 2800, sellOrders: 41, trades30d: 5267 }, 'guarantee fragment t1': { minSell: 599, sellOrders: 51, trades30d: 3371 } };

/* ===== Task 1: estoque e custo ===== */
t('fjEstoque: soma gemas e fragmentos da mochila e do depósito pelo nome do item; o resto é ignorado', () => {
    const e = M.fjEstoque({ 'refine gem t1': 2, 'attribute fragment t1': 30, bread: 5, 'Rarity Fragment T1': 1 }, [{ itemName: 'rarity fragment t1', count: 60 }, { itemName: 'refine fragment t1', count: 14 }, { itemName: 'yellow gem', count: 1 }]);
    assert.deepStrictEqual(e.gemas.refino, 2); assert.strictEqual(e.gemas.atributo, 0);
    assert.deepStrictEqual([e.fragmentos.atributo, e.fragmentos.raridade, e.fragmentos.refino], [30, 61, 14]);
    assert.strictEqual(M.fjItemFragmento('refino_maior'), 'refine fragment t2');
    assert.strictEqual(M.FJ_GEMAS.length, 11);
});
t('fjCustoGemas: com o lastro o ouro de criar é o do jogo; o fragmento vale o menor anúncio; custo da tentativa = criar + 100 fragmentos; disponíveis = prontas + floor(frag/100)', () => {
    const est = M.fjEstoque({ 'refine gem t1': 2 }, [{ itemName: 'refine fragment t1', count: 114 }]);
    const c = M.fjCustoGemas(LASTRO, CAT, est);
    assert.strictEqual(c.refino.ouroCriar, 181640);
    assert.strictEqual(c.refino.precoFrag, 180);
    assert.strictEqual(c.refino.custo, 181640 + 18000);
    assert.deepStrictEqual([c.refino.prontas, c.refino.fragmentos, c.refino.criaveis, c.refino.disponiveis], [2, 114, 1, 3]);
    assert.strictEqual(c.cotacao, 34328);
    assert.strictEqual(c.atributo.precoFrag, 2800);
    assert.strictEqual(c.ordem.precoFrag, 2000, 'sem anúncio: a estimativa dos vídeos (2 mil)');
});
t('fjCustoGemas: sem lastro usa a wiki (ouro base + coins × cotação dada); sem cotação, só o ouro base', () => {
    const c = M.fjCustoGemas(null, null, M.fjEstoque({}, []), { cotacao: 34328 });
    assert.strictEqual(c.refino.ouroCriar, 10000 + 5 * 34328);
    assert.strictEqual(c.raridade_maior.ouroCriar, 50000 + 10 * 34328);
    assert.strictEqual(M.fjCustoGemas(null, null, M.fjEstoque({}, [])).refino.ouroCriar, 10000);
});

/* ===== Task 2: forjaSimular estendido ===== */
t('forjaSimular: linha-alvo que NÃO é a última é re-sorteada com Refazer T1 (todas), não com Refazer T2', () => {
    const peca = { slot: 'armor', forja: F(2, 0, 300, ['regen_mana', 1.1], ['capacidade', 50]) };
    const r = M.forjaSimular(peca, { linhas: ['regen_mana'], valorMin: 2.0 }, { n: 300, seed: 5 });
    assert(r.sucesso > 0.9, 'faixa II vai até 2,5: dá para chegar a 2,0: ' + r.sucesso);
    assert(r.porGema.refazer > 0 && !(r.porGema.refazer_maior > 0), JSON.stringify(r.porGema));
    const r2 = M.forjaSimular({ slot: 'armor', forja: F(2, 0, 300, ['capacidade', 50], ['regen_mana', 1.1]) }, { linhas: ['regen_mana'], valorMin: 2.0 }, { n: 300, seed: 5 });
    assert(r2.porGema.refazer_maior > 0 && !(r2.porGema.refazer > 0), 'última linha: Refazer T2: ' + JSON.stringify(r2.porGema));
});
t('forjaSimular: opc.limite (o estoque) corta as tentativas por gema e a rodada que parou conta como falha; opc.custos dá o ouro por gema', () => {
    const peca = { slot: 'armor', forja: F(0, 0, 271) };
    const sem = M.forjaSimular(peca, { refino: 2 }, { n: 500, seed: 2 });
    assert.strictEqual(sem.sucesso, 1);
    const com = M.forjaSimular(peca, { refino: 2 }, { n: 500, seed: 2, limite: { refino: 2 } });
    assert(com.sucesso > 0.45 && com.sucesso < 0.67, '2 gemas para +2: 0,8 × 0,7 = 0,56: ' + com.sucesso);
    const c = M.forjaSimular(peca, { refino: 1 }, { n: 200, seed: 2, custos: { refino: 200000 } });
    assert(Math.abs(c.ouro / 200000 - c.porGema.refino) < 0.02, 'ouro = gemas × custo: ' + c.ouro + ' / ' + c.porGema.refino);
    assert(c.porGema90 && c.porGema90.refino >= 1, 'p90 por gema: ' + JSON.stringify(c.porGema90));
});

t('forjaSimular: alvo.limparTudo usa Limpeza T1 (apaga todas, barata) no lugar da T2 quando não há linha a preservar; alvo.refazerTudo usa Refazer T1 na última linha', () => {
    const peca = { slot: 'boots', forja: F(1, 0, 300, ['capacidade', 50]) };
    const t2 = M.forjaSimular(peca, { linhas: ['regen_mana'] }, { n: 300, seed: 5 });
    const t1 = M.forjaSimular(peca, { linhas: ['regen_mana'], limparTudo: true }, { n: 300, seed: 5 });
    assert(t2.porGema.limpeza_maior > 0 && !(t2.porGema.limpeza > 0), JSON.stringify(t2.porGema));
    assert(t1.porGema.limpeza > 0 && !(t1.porGema.limpeza_maior > 0), JSON.stringify(t1.porGema));
    const rod = { slot: 'weapon', forja: F(1, 3, 271, ['nivel_magico', 1]) };
    const a = M.forjaSimular(rod, { linhas: ['nivel_magico'], valorMin: 2 }, { n: 300, seed: 5 });
    const b = M.forjaSimular(rod, { linhas: ['nivel_magico'], valorMin: 2, refazerTudo: true }, { n: 300, seed: 5 });
    assert(a.porGema.refazer_maior > 0 && !(a.porGema.refazer > 0), JSON.stringify(a.porGema));
    assert(b.porGema.refazer > 0 && !(b.porGema.refazer_maior > 0), JSON.stringify(b.porGema));
});

/* ===== Task 3: estratégias ===== */
const custos = () => M.fjCustoGemas(LASTRO, CAT, M.fjEstoque({}, []));
t('fjEstrategias: magic plate armor +0 do Cavaleiro (fase 2) → refino até +4 com ganho na régua e ≈ 6,35 gemas; +5 só com garantia; nada de linha (sem encaixe, Comum)', () => {
    const es = M.fjEstrategias(MPA, 'KNIGHT', CTX, custos(), { seed: 3, n: 300 });
    const r4 = es.find(e => e.id === 'refino' && e.alvo.refino === 4);
    assert(r4, 'refino +4: ' + es.map(e => e.id + (e.alvo.refino || '')).join(','));
    assert(r4.ganhoPt > 10 && r4.gemasMedio > 5.5 && r4.gemasMedio < 7.5, JSON.stringify([r4.ganhoPt, r4.gemasMedio]));
    assert(r4.custoMedio > 1000000 && r4.custoMedio < 1600000, 'custo ≈ 6,35 × 200 k: ' + r4.custoMedio);
    assert(r4.passos.length >= 1 && /refin/i.test(r4.passos[0]));
    assert(!es.some(e => e.id === 'faixa' || e.id === 'valor'), 'sem linha de skill: nem faixa nem valor');
    const en = es.find(e => e.id === 'encaixe');
    assert(en && en.alvo.raridade === 1, 'Comum: a linha nova passa por Raridade T1 para abrir o encaixe: ' + JSON.stringify(en && en.alvo));
    const r5 = es.find(e => e.id === 'refino' && e.alvo.refino === 5);
    assert(!r5 || r5.alvo.garantia === true, '+5 só com garantia');
});
t('fjEstrategias: snakebite ML+1 potência 271 do Druida → "faixa + refazer": 3 refinos (421, faixa III) e ML até 2; com uma linha só, Refazer T1 (barato) no lugar do T2', () => {
    const es = M.fjEstrategias(SNAKE, 'DRUID', CTX, custos(), { seed: 3, n: 300 });
    const fx = es.find(e => e.id === 'faixa');
    assert(fx, 'estratégia faixa: ' + es.map(e => e.id).join(','));
    assert.deepStrictEqual([fx.alvo.refino, fx.alvo.linhas, fx.alvo.valorMin, fx.alvo.refazerTudo], [3, ['nivel_magico'], 2, true]);
    assert(fx.porGema.refazer > 0 && !(fx.porGema.refazer_maior > 0), 'Refazer T1 (421 k) e não T2 (4 M): ' + JSON.stringify(fx.porGema));
    assert(fx.ganhoPt > 0 && fx.chance > 0.5, JSON.stringify([fx.ganhoPt, fx.chance]));
});
t('fjEstrategias: encaixe novo mira só linhas de peso 10 que valem (nunca skill) e abre encaixe com Raridade quando não há vazio', () => {
    const bota = { iid: 'b', nome: 'fur boots', slot: 'boots', attrs: { slot: 'feet', armor: 2 }, forja: F(1, 0, 349, ['capacidade', 60]) };
    const es = M.fjEstrategias(bota, 'DRUID', CTX, custos(), { seed: 3, n: 300 });
    const en = es.find(e => e.id === 'encaixe');
    assert(en, 'encaixe: ' + es.map(e => e.id).join(','));
    assert.strictEqual(en.alvo.raridade, 2, 'Incomum cheio: sobe para Raro para abrir o encaixe');
    assert(en.alvo.linhas.includes('regen_mana') && !en.alvo.linhas.some(id => /nivel_magico|distancia|corpo_a_corpo/.test(id)), JSON.stringify(en.alvo.linhas));
    assert.strictEqual(en.alvo.limparTudo, true, 'capacidade 60 não vale nada para o Druida: Limpeza T1 (barata) apaga tudo');
    const bota2 = { iid: 'b2', nome: 'fur boots', slot: 'boots', attrs: { slot: 'feet', armor: 2 }, forja: F(2, 0, 349, ['regen_mana', 2.0]) };
    const en2 = M.fjEstrategias(bota2, 'DRUID', CTX, custos(), { seed: 3, n: 300 }).find(e => e.id === 'encaixe');
    assert(en2 && !en2.alvo.limparTudo, 'regen. de mana 2,0 vale: só Limpeza T2 (a última)');
});
t('fjProximoPasso: alvo.limparTudo pede Limpeza T1 com a peça cheia de linha ruim; refazerTudo pede Refazer T1 na última linha', () => {
    const est = { estoque: { gemas: { atributo: 1, limpeza: 1, limpeza_maior: 1, refazer: 1, refazer_maior: 1 }, fragmentos: {} }, gasto: 0, orcamento: 2000000, tentativas: 0, maxTentativas: 30 };
    assert.strictEqual(M.fjProximoPasso({ alvo: { linhas: ['regen_mana'], limparTudo: true } }, F(1, 0, 300, ['capacidade', 50]), est).acao, 'limpeza');
    assert.strictEqual(M.fjProximoPasso({ alvo: { linhas: ['nivel_magico'], valorMin: 2, refazerTudo: true } }, F(1, 3, 271, ['nivel_magico', 1]), est).acao, 'refazer');
});
t('fjEstrategias: peça de entrada (potência 50, Comum) não tem estratégia que valha o mínimo; estoque vazio marca cabe:false com o que falta', () => {
    const es = M.fjEstrategias(ENTRADA, 'KNIGHT', CTX, custos(), { seed: 3, n: 200 });
    assert(es.some(e => e.id === 'refino') && !es.some(e => e.id === 'faixa' || e.id === 'valor'), es.map(e => e.id + ' ' + e.ganhoPt).join(',')); // o refino rende (armadura é armadura); quem barra a peça de entrada é o ranking (não é BiS)
    const est = M.fjEstoque({}, []);
    const es2 = M.fjEstrategias(MPA, 'KNIGHT', CTX, M.fjCustoGemas(LASTRO, CAT, est), { seed: 3, n: 200, estoque: est });
    const r = es2.find(e => e.id === 'refino' && e.alvo.refino === 1);
    assert(r && r.cabe === false && /Refino T1/.test(r.falta), JSON.stringify([r && r.cabe, r && r.falta]));
    const est3 = M.fjEstoque({ 'refine gem t1': 3 }, []);
    const es3 = M.fjEstrategias(MPA, 'KNIGHT', CTX, M.fjCustoGemas(LASTRO, CAT, est3), { seed: 3, n: 200, estoque: est3 });
    assert(es3.find(e => e.id === 'refino' && e.alvo.refino === 1).cabe === true);
});

/* ===== Task 4: ranking ===== */
t('fjRanking: a BiS com ganho fica na frente com selo "vale"; sem estoque vira "estoque"; sem ouro "ouro"; item de entrada "nao"', () => {
    const porVoc = { KNIGHT: [{ peca: MPA, origem: 'bis', slot: 'armor' }, { peca: ENTRADA, origem: 'base', slot: 'armor' }], DRUID: [{ peca: SNAKE, origem: 'bis', slot: 'weapon' }] };
    const estCheio = M.fjEstoque({ 'refine gem t1': 10, 'reroll gem t1': 5, 'guarantee gem t1': 3 }, []);
    const r = M.fjRanking(porVoc, CTX, M.fjCustoGemas(LASTRO, CAT, estCheio), 4000000, estCheio, { seed: 3, n: 200 });
    assert(r.length === 3 && r[0].selo === 'vale' && r[0].peca.iid !== 'ent', r.map(x => x.peca.iid + ':' + x.selo).join(','));
    assert.strictEqual(r.find(x => x.peca.iid === 'ent').selo, 'nao');
    const vazio = M.fjEstoque({}, []);
    const r2 = M.fjRanking(porVoc, CTX, M.fjCustoGemas(LASTRO, CAT, vazio), 4000000, vazio, { seed: 3, n: 200 });
    assert.strictEqual(r2.find(x => x.peca.iid === 'mpa').selo, 'estoque');
    const r3 = M.fjRanking(porVoc, CTX, M.fjCustoGemas(LASTRO, CAT, estCheio), 100000, estCheio, { seed: 3, n: 200 });
    assert.strictEqual(r3.find(x => x.peca.iid === 'mpa').selo, 'ouro');
});

t('fjRanking: o "melhor" plano é o de MAIOR ganho entre os que rendem pelo menos 3/4 do melhor pt por milhão (refino +4 da MPA, não o +1); empate entre peças → potência maior primeiro', () => {
    const porVoc = { KNIGHT: [{ peca: MPA, origem: 'bis', slot: 'armor' }, { peca: Object.assign({}, MPA, { iid: 'mpa2', forja: F(0, 0, 100) }), origem: 'bis', slot: 'legs' }] };
    const est = M.fjEstoque({ 'refine gem t1': 30, 'guarantee gem t1': 10, 'refine gem t2': 5 }, []);
    const r = M.fjRanking(porVoc, CTX, M.fjCustoGemas(LASTRO, CAT, est), 10000000, est, { seed: 3, n: 300 });
    assert.strictEqual(r[0].melhor.alvo.refino, 4, 'o plano de maior ganho que ainda rende: ' + JSON.stringify([r[0].melhor.id, r[0].melhor.alvo, r[0].melhor.ptPorMilhao]));
    assert.strictEqual(r[0].peca.iid, 'mpa', 'empate: a de potência maior primeiro');
});

/* ===== Task 5: máquina de decisão ===== */
t('fjProximoPasso (2.99.7): criar a gema não pode passar do ouro máximo da forja', () => {
    const est = { estoque: { gemas: {}, fragmentos: { refino: 500 } }, gasto: 90000, orcamento: 100000, tentativas: 0, maxTentativas: 30, ouro: 4000000, ouroCriar: { refino: 20000 } };
    const p = M.fjProximoPasso({ alvo: { refino: 1 } }, F(0, 0, 271), est);
    assert.strictEqual(p.acao, 'parar', JSON.stringify(p)); assert(/ouro máximo/.test(p.motivo));
    assert.strictEqual(M.fjProximoPasso({ alvo: { refino: 1 } }, F(0, 0, 271), Object.assign({}, est, { gasto: 80000 })).acao, 'craft', 'exatamente no limite ainda cabe');
});
const E = (gemas, frags, extra) => Object.assign({ estoque: { gemas: Object.assign({}, gemas), fragmentos: Object.assign({}, frags || {}) }, gasto: 0, orcamento: 2000000, tentativas: 0, maxTentativas: 30, ouro: 4000000, ouroCriar: LASTRO.ouroPorGema }, extra || {});
t('fjProximoPasso: refino +0→+1 pede Refino T1 sem garantia; +4→+5 pede Refino T2 com garantia; alvo atingido → fim', () => {
    const plano = { alvo: { refino: 5 } };
    assert.deepStrictEqual(M.fjProximoPasso(plano, F(0, 0, 271), E({ refino: 1, refino_maior: 1, garantia: 1 })).acao, 'refino');
    const a = M.fjProximoPasso(plano, F(0, 0, 271), E({ refino: 1, refino_maior: 1, garantia: 1 }));
    assert.deepStrictEqual([a.gema, a.garantia], ['refino', false]);
    const b = M.fjProximoPasso(plano, F(0, 4, 271), E({ refino: 1, refino_maior: 1, garantia: 1 }));
    assert.deepStrictEqual([b.acao, b.gema, b.garantia], ['refino', 'refino_maior', true]);
    assert.strictEqual(M.fjProximoPasso(plano, F(0, 5, 271), E({})).acao, 'fim');
});
t('fjProximoPasso: sem a gema → craft se há 100 fragmentos e ouro; senão parar com o que falta; orçamento/tentativas estourados → parar', () => {
    const plano = { alvo: { refino: 1 } };
    assert.deepStrictEqual(M.fjProximoPasso(plano, F(0, 0, 271), E({}, { refino: 100 })).acao, 'craft');
    const p = M.fjProximoPasso(plano, F(0, 0, 271), E({}, { refino: 99 }));
    assert(p.acao === 'parar' && /Refino T1/.test(p.motivo), JSON.stringify(p));
    assert.strictEqual(M.fjProximoPasso(plano, F(0, 0, 271), E({ refino: 1 }, {}, { gasto: 2000001 })).acao, 'parar');
    assert.strictEqual(M.fjProximoPasso(plano, F(0, 0, 271), E({ refino: 1 }, {}, { tentativas: 30 })).acao, 'parar');
    const semOuro = M.fjProximoPasso(plano, F(0, 0, 271), E({}, { refino: 100 }, { ouro: 1000 }));
    assert(semOuro.acao === 'parar' && /ouro/i.test(semOuro.motivo), JSON.stringify(semOuro));
});
t('fjProximoPasso: linhas — encaixe livre pede Atributo; cheio com linha errada no fim pede Limpeza T2; linha-alvo abaixo do valor pede Refazer T2 (última) ou T1; alvo com valor → fim', () => {
    const plano = { alvo: { linhas: ['regen_mana'], valorMin: 2.0 } };
    const g = { atributo: 1, limpeza_maior: 1, refazer: 1, refazer_maior: 1, raridade: 1 };
    assert.strictEqual(M.fjProximoPasso(plano, F(1, 0, 300), E(g)).acao, 'atributo');
    assert.strictEqual(M.fjProximoPasso(plano, F(1, 0, 300, ['capacidade', 50]), E(g)).acao, 'limpeza_maior');
    assert.strictEqual(M.fjProximoPasso(plano, F(1, 0, 300, ['regen_mana', 1.2]), E(g)).acao, 'refazer_maior');
    assert.strictEqual(M.fjProximoPasso(plano, F(2, 0, 300, ['regen_mana', 1.2], ['capacidade', 50]), E(g)).acao, 'refazer');
    assert.strictEqual(M.fjProximoPasso(plano, F(1, 0, 300, ['regen_mana', 2.3]), E(g)).acao, 'fim');
    /* precisa abrir encaixe: raridade primeiro */
    assert.strictEqual(M.fjProximoPasso({ alvo: { raridade: 2, linhas: ['regen_mana'] } }, F(1, 0, 300, ['capacidade', 50]), E(g)).acao, 'raridade');
    /* Comum sem encaixe nenhum e sem raridade no alvo: parar */
    assert.strictEqual(M.fjProximoPasso(plano, F(0, 0, 300), E(g)).acao, 'parar');
});

/* ===== 2.25.2: COMPRAR O QUE FALTA (fragmentos no Mercado para o plano escolhido) ===== */
t('fjPlanoCompra: sem livro, estima os fragmentos que faltam pelo menor anúncio e o ouro de criar cada gema que falta', () => {
    const est = M.fjEstoque({}, [{ itemName: 'refine fragment t1', count: 14 }]);
    const custos = M.fjCustoGemas(LASTRO, CAT, est);
    const pc = M.fjPlanoCompra({ porGema90: { refino: 2 } }, est, custos);
    assert.deepStrictEqual(pc.itens.map(x => [x.gema, x.item, x.gemasCriar, x.fragmentos]), [['refino', 'refine fragment t1', 2, 186]]);
    assert.strictEqual(pc.estimado, 186 * 180);
    assert.strictEqual(pc.criar, 2 * 181640);
    assert.strictEqual(pc.compras, null, 'sem livro não há ordens para executar');
    assert.strictEqual(pc.faltam, null);
});
t('fjPlanoCompra: gema pronta e fragmentos já na conta abatem o que comprar; nada a comprar → itens vazio', () => {
    const est = M.fjEstoque({ 'refine gem t1': 1 }, [{ itemName: 'refine fragment t1', count: 120 }]);
    const custos = M.fjCustoGemas(LASTRO, CAT, est);
    const pc = M.fjPlanoCompra({ porGema90: { refino: 2 } }, est, custos);
    assert.deepStrictEqual(pc.itens, []);
    assert.strictEqual(pc.estimado, 0);
    const pc3 = M.fjPlanoCompra({ porGema90: { refino: 3 } }, est, custos);
    assert.deepStrictEqual(pc3.itens.map(x => [x.gemasCriar, x.fragmentos]), [[2, 80]]);
});
t('fjPlanoCompra: com o livro, só ordens SELL do mais barato ao mais caro, até 1,5× o menor anúncio; o que não dá para cobrir vai em "faltam"', () => {
    const est = M.fjEstoque({}, [{ itemName: 'refine fragment t1', count: 14 }]);
    const custos = M.fjCustoGemas(LASTRO, CAT, est);
    const livros = { refino: [
        { id: 'c', side: 'SELL', unitPrice: 300, quantityRemaining: 500 },   // 300 > 1,5 × 180 = 270: não compra
        { id: 'a', side: 'SELL', unitPrice: 180, quantityRemaining: 50 },
        { id: 'x', side: 'BUY', unitPrice: 170, quantityRemaining: 999 },    // ordem de compra: ignora
        { id: 'b', side: 'SELL', unitPrice: 200, quantityRemaining: 100 }] };
    const pc = M.fjPlanoCompra({ porGema90: { refino: 2 } }, est, custos, livros);
    assert.deepStrictEqual(pc.compras.map(c => [c.orderId, c.quantity, c.unitPrice]), [['a', 50, 180], ['b', 100, 200]]);
    assert.strictEqual(pc.total, 50 * 180 + 100 * 200);
    assert.deepStrictEqual(pc.faltam, { refino: 36 });
    assert.strictEqual(pc.ok, false);
    const pc2 = M.fjPlanoCompra({ porGema90: { refino: 2 } }, est, custos, { refino: livros.refino.concat([{ id: 'd', side: 'SELL', unitPrice: 250, quantityRemaining: 40 }]) }, { ouro: 1e9 });
    assert.deepStrictEqual(pc2.compras.map(c => [c.orderId, c.quantity]), [['a', 50], ['b', 100], ['d', 36]]);
    assert.strictEqual(pc2.faltam, null); assert.strictEqual(pc2.ok, true);
    const pc3 = M.fjPlanoCompra({ porGema90: { refino: 2 } }, est, custos, livros, { ouro: 10000 });
    assert.strictEqual(pc3.ok, false); assert.match(pc3.motivo, /ouro/);
});

/* ===== 2.25.3: peça do baú medida contra a vestida; desempate sem ruído ===== */
t('fjRanking: uma base do depósito só rende o que passa da peça vestida no mesmo slot (o ganho desconta a lacuna); lacuna maior que o ganho → "nao"', () => {
    // plate legs vestida forte (armor 7 +4 refino) × plate legs do baú +0: as duas ganham +4 armadura no refino, mas a do baú tem antes de alcançar a vestida
    const vestida = { iid: 'pl-corpo', nome: 'plate legs', slot: 'legs', attrs: { slot: 'legs', armor: 7, vocation: 'Knight;true' }, forja: F(0, 4, 306) };
    // raridade de base (3) para contar como base de forja (senão é "item de entrada" antes de olhar a lacuna)
    const bau = { iid: 'pl-bau', nome: 'plate legs', slot: 'legs', attrs: { slot: 'legs', armor: 7, vocation: 'Knight;true' }, forja: F(3, 0, 65) };
    const est = M.fjEstoque({ 'refine gem t1': 30 }, []);
    const custos = M.fjCustoGemas(LASTRO, CAT, est);
    const r = M.fjRanking({ KNIGHT: [{ peca: vestida, origem: 'bis', slot: 'legs' }, { peca: bau, origem: 'base', slot: 'legs', atual: vestida }] }, CTX, custos, 1e7, est, { seed: 3, n: 200 });
    const lv = r.find(x => x.peca.iid === 'pl-corpo'), lb = r.find(x => x.peca.iid === 'pl-bau');
    assert(lv.melhor && lv.melhor.ganhoPt > 10, 'a vestida rende: ' + JSON.stringify(lv.melhor && lv.melhor.ganhoPt));
    // a do baú +4 só empata com a vestida +4: todo plano de refino puro some (lacuna = ganho); o que sobra é só a linha nova (Épico tem encaixe vazio) ou o Completo
    assert(lb.estrategias.every(e => e.id !== 'refino'), 'refino puro não passa da vestida: ' + lb.estrategias.map(e => e.id + ' ' + e.ganhoPt).join(','));
    assert(!lb.melhor || lb.melhor.ganhoPt < 6, 'o que sobra é o valor da linha nova: ' + JSON.stringify(lb.melhor && [lb.melhor.id, lb.melhor.ganhoPt]));
    assert.strictEqual(lb.lacuna > 20, true, 'lacuna = 4 pontos de armadura: ' + lb.lacuna);
    assert.strictEqual(r[0].peca.iid, 'pl-corpo');
    // sem encaixe para preencher (Mítico cheio de linha ruim: nem raridade sobe) e lacuna maior que tudo → "nao" com o motivo da vestida
    const bauCheio = Object.assign({}, bau, { iid: 'pl-bau2', forja: F(5, 0, 65, ['capacidade', 40], ['resist_gelo', 0.3], ['max_mana', 10], ['resist_sagrado', 0.4], ['resist_energia', 0.2]) });
    const rc = M.fjRanking({ KNIGHT: [{ peca: bauCheio, origem: 'base', slot: 'legs', atual: vestida }] }, CTX, custos, 1e7, est, { seed: 3, n: 200 });
    assert.strictEqual(rc[0].selo, 'nao', JSON.stringify(rc[0].melhor && [rc[0].melhor.id, rc[0].melhor.ganhoPt]));
    assert.match(rc[0].motivo, /vestida/);
    // sem "atual" (a vestida é ela mesma, ou o slot está vazio) nada muda
    const r2 = M.fjRanking({ KNIGHT: [{ peca: bau, origem: 'base', slot: 'legs' }] }, CTX, custos, 1e7, est, { seed: 3, n: 200 });
    assert(r2[0].melhor && r2[0].melhor.ganhoPt > 10);
});
t('fjRanking: pt por milhão e ganho a menos de 5 % são empate; aí a peça vestida (bis) vem antes da base do baú, e depois a de base maior', () => {
    const corpo = { iid: 'mpa-corpo', nome: 'magic plate armor', slot: 'armor', attrs: { slot: 'armor', armor: 17, vocation: 'Knight;true' }, forja: F(0, 0, 271) };
    const bau = { iid: 'pl-bau', nome: 'plate legs', slot: 'legs', attrs: { slot: 'legs', armor: 7, vocation: 'Knight;true' }, forja: F(0, 0, 300) };
    const est = M.fjEstoque({ 'refine gem t1': 30 }, []);
    const custos = M.fjCustoGemas(LASTRO, CAT, est);
    // sementes diferentes dão custos médios ligeiramente diferentes (ruído de 0,01 pt/milhão): mesmo assim a vestida vem primeiro
    for (const seed of [1, 2, 3, 4]) {
        const r = M.fjRanking({ KNIGHT: [{ peca: bau, origem: 'base', slot: 'legs' }, { peca: corpo, origem: 'bis', slot: 'armor' }] }, CTX, custos, 1e7, est, { seed, n: 150 });
        assert.strictEqual(r[0].peca.iid, 'mpa-corpo', 'seed ' + seed + ': ' + r.map(x => x.peca.iid + ' ' + (x.melhor && x.melhor.ptPorMilhao)).join(' | '));
    }
});

/* ===== 2.25.4: plano "Completo" (refino + linhas); uma linha por peça, na vocação em que rende mais ===== */
t('fjEstrategias: "Completo" junta o melhor refino com o melhor plano de linha (MPA Comum: +4 e Linha nova), ganho = soma, alvo com refino e linhas', () => {
    const es = M.fjEstrategias(MPA, 'KNIGHT', CTX, custos(), { seed: 3, n: 300 });
    const c = es.find(e => e.id === 'completo'), r4 = es.find(e => e.id === 'refino' && e.alvo.refino === 4), en = es.find(e => e.id === 'encaixe');
    assert(c && r4 && en, es.map(e => e.id + (e.alvo.refino ? '+' + e.alvo.refino : '')).join(','));
    assert.strictEqual(c.alvo.refino, 4);
    assert.strictEqual(c.alvo.raridade, 1, 'Comum não tem encaixe: sobe para Incomum');
    assert(Array.isArray(c.alvo.linhas) && c.alvo.linhas.length, 'linhas-alvo');
    assert(Math.abs(c.ganhoPt - (r4.ganhoPt + en.ganhoLinha)) < 0.05, `${c.ganhoPt} ≈ ${r4.ganhoPt} + ${en.ganhoLinha} (2.43.0: a Linha nova já inclui o refino +2 que leva a 371; o Completo soma o +4 com a linha só)`);
    assert(c.custoMedio > r4.custoMedio && c.custoMedio > en.custoMedio, 'custa mais que cada parte');
    assert(c.passos.length >= r4.passos.length + en.passosLinha.length);
    assert.strictEqual(en.alvo.refino, 2, '2.43.0: a Linha nova da MPA 271 refina até +2 primeiro (371 ≥ 350)');
    // a máquina de decisão segue a ordem: refino primeiro, depois raridade, depois linhas
    assert.strictEqual(M.fjProximoPasso({ alvo: c.alvo }, F(0, 0, 271), E({ refino: 9, raridade: 9, atributo: 9, limpeza: 9 })).acao, 'refino');
    assert.strictEqual(M.fjProximoPasso({ alvo: c.alvo }, F(0, 4, 271), E({ refino: 9, raridade: 9, atributo: 9, limpeza: 9 })).acao, 'raridade');
    assert.strictEqual(M.fjProximoPasso({ alvo: c.alvo }, F(1, 4, 271), E({ refino: 9, raridade: 9, atributo: 9, limpeza: 9 })).acao, 'atributo');
});
t('fjRanking: a mesma peça do baú avaliada para duas vocações vira UMA linha, na vocação em que rende mais; a vestida de alguém fica só com ele', () => {
    const vestida = { iid: 'pl-corpo', nome: 'plate legs', slot: 'legs', attrs: { slot: 'legs', armor: 7, vocation: 'Knight;true' }, forja: F(0, 4, 306) };
    const bau = { iid: 'sh-bau', nome: 'steel helmet', slot: 'head', attrs: { slot: 'head', armor: 6, vocation: 'Knight;true, Sorcerer;true' }, forja: F(3, 0, 293, ['regen_mana', 2.1]) };
    const vestidaCav = { iid: 'sh-cav', nome: 'steel helmet', slot: 'head', attrs: { slot: 'head', armor: 6, vocation: 'Knight;true' }, forja: F(1, 4, 226, ['regen_mana', 2.5]) };
    const est = M.fjEstoque({ 'refine gem t1': 30, 'rarity gem t1': 10, 'attribute gem t1': 10, 'cleansing gem t1': 5 }, []);
    const custos = M.fjCustoGemas(LASTRO, CAT, est);
    const porVoc = { KNIGHT: [{ peca: vestida, origem: 'bis', slot: 'legs' }, { peca: bau, origem: 'base', slot: 'head', atual: vestidaCav }], SORCERER: [{ peca: bau, origem: 'base', slot: 'head', atual: null }] };
    const r = M.fjRanking(porVoc, CTX, custos, 1e7, est, { seed: 3, n: 150 });
    const linhas = r.filter(x => x.peca.iid === 'sh-bau');
    assert.strictEqual(linhas.length, 1, 'uma linha por peça: ' + r.map(x => x.peca.iid + '/' + x.voc).join(','));
    assert(linhas[0].vocs && linhas[0].vocs.length === 2, 'guarda as vocações avaliadas: ' + JSON.stringify(linhas[0].vocs));
    assert.strictEqual(r.find(x => x.peca.iid === 'pl-corpo').voc, 'KNIGHT');
    const r2 = M.fjRanking(porVoc, CTX, custos, 1e7, est, { seed: 3, n: 150, umaPorPeca: false });
    assert.strictEqual(r2.filter(x => x.peca.iid === 'sh-bau').length, 2);
    assert.strictEqual(r.find(x => x.peca.iid === 'sh-bau').vestida, null, 'sem vestida no slot na vocação escolhida (Feiticeiro) → null');
    const lk = r2.find(x => x.peca.iid === 'sh-bau' && x.voc === 'KNIGHT');
    assert(lk.vestida && lk.vestida.iid === 'sh-cav', 'a linha do Cavaleiro diz qual vestida ela substitui');
});

/* ===== 2.25.4: Lendária com 4 encaixes — n linhas boas (minLinhas) ===== */
t('forjaSimular: alvo.minLinhas = 2 numa Lendária cheia de linha ruim: Limpeza T1 apaga tudo e rola Atributo até ter 2 linhas boas; custa mais que 1 linha', () => {
    const lend = { slot: 'legs', forja: F(4, 0, 300, ['capacidade', 40], ['resist_gelo', 0.3], ['max_mana', 10], ['resist_sagrado', 0.4]) };
    const boas = ['regen_mana', 'regen_vida', 'resist_terra', 'protecao_magica', 'resist_morte'];
    const precos = { atributo: 500000, limpeza: 200000, limpeza_maior: 5000000 };
    const s1 = M.forjaSimular(lend, { linhas: boas, minLinhas: 1, limparTudo: true }, { n: 400, seed: 5, precos });
    const s2 = M.forjaSimular(lend, { linhas: boas, minLinhas: 2, limparTudo: true }, { n: 400, seed: 5, precos });
    const s4 = M.forjaSimular(lend, { linhas: boas, minLinhas: 4, limparTudo: true }, { n: 400, seed: 5, precos });
    assert(s1.sucesso > 0.9 && s2.sucesso > 0.9 && s4.sucesso > 0.5, JSON.stringify([s1.sucesso, s2.sucesso, s4.sucesso]));
    assert(s2.gemas > s1.gemas && s4.gemas > s2.gemas, JSON.stringify([s1.gemas, s2.gemas, s4.gemas]));
    assert(s2.porGema.atributo >= 2 && s2.porGema.limpeza >= 1, JSON.stringify(s2.porGema));
    // sem limparTudo e com a última linha ruim: Limpeza T2 (5 M) — o custo em ouro dispara
    const s2b = M.forjaSimular(lend, { linhas: boas, minLinhas: 2 }, { n: 200, seed: 5, precos });
    assert(s2b.ouro > s2.ouro * 2, JSON.stringify([s2.ouro, s2b.ouro]));
});
t('fjEstrategias: Lendária do Cavaleiro com 4 linhas ruins ganha planos "2/3/4 linhas boas" (ganho e custo crescentes) e o Completo junta refino + o melhor deles por pt/milhão', () => {
    const lend = { iid: 'lg', nome: 'plate legs', slot: 'legs', attrs: { slot: 'legs', armor: 7, vocation: 'Knight;true' }, forja: F(4, 0, 300, ['capacidade', 40], ['resist_gelo', 0.3], ['max_mana', 10], ['resist_sagrado', 0.4]) };
    const es = M.fjEstrategias(lend, 'KNIGHT', CTX, custos(), { seed: 3, n: 200 });
    const multi = es.filter(e => e.id === 'encaixes').sort((a, b) => a.alvo.minLinhas - b.alvo.minLinhas);
    assert.deepStrictEqual(multi.map(e => e.alvo.minLinhas), [2, 3, 4], es.map(e => e.id + (e.alvo.minLinhas || '')).join(','));
    for (let i = 1; i < multi.length; i++) assert(multi[i].ganhoPt > multi[i - 1].ganhoPt && multi[i].custoMedio > multi[i - 1].custoMedio, 'crescentes');
    const um = es.find(e => e.id === 'encaixe');
    assert(um && multi[2].ganhoPt > um.ganhoPt * 2, 'quatro linhas valem bem mais que uma: ' + JSON.stringify([um.ganhoPt, multi[2].ganhoPt]));
    assert(multi.every(e => e.alvo.limparTudo === true), 'nada aqui vale guardar: Limpeza T1');
    const c = es.find(e => e.id === 'completo');
    assert(c && c.alvo.refino === 4 && c.alvo.minLinhas >= 1, JSON.stringify(c && c.alvo));
    // linha boa já na peça conta para o n (e entra no alvo) quando não se limpa tudo
    const lend2 = { iid: 'lg2', nome: 'plate legs', slot: 'legs', attrs: { slot: 'legs', armor: 7, vocation: 'Knight;true' }, forja: F(4, 0, 300, ['regen_mana', 2.2], ['regen_vida', 2.0]) };
    const m2 = M.fjEstrategias(lend2, 'KNIGHT', CTX, custos(), { seed: 3, n: 200 }).filter(e => e.id === 'encaixes');
    assert(m2.length && m2.every(e => !e.alvo.limparTudo && e.alvo.linhas.includes('regen_mana')), JSON.stringify(m2.map(e => e.alvo)));
    // linha boa + 3 ruins, Limpeza T2 cara: limpa tudo, mas a boa continua no alvo (volta a ser sorteável) e o custo fica em dezenas de gemas, não centenas
    const lend3 = { iid: 'lg3', nome: 'plate legs', slot: 'legs', attrs: { slot: 'legs', armor: 7, vocation: 'Knight;true' }, forja: F(4, 0, 300, ['max_mana', 32], ['regen_mana', 1.7], ['resist_sagrado', 1], ['roubo_vida_chance', 2]) };
    const m3 = M.fjEstrategias(lend3, 'KNIGHT', CTX, custos(), { seed: 3, n: 200 }).filter(e => e.id === 'encaixes');
    assert(m3.length, 'planos de n linhas');
    // (na fixture a Limpeza T2 custa 315 k, perto da T1: aí vale guardar a regen. de mana e apagar só a última; no jogo, a T2 a 5 M vira limparTudo)
    assert(m3.every(e => e.alvo.linhas.includes('regen_mana')), JSON.stringify(m3.map(e => e.alvo)));
    const q = m3.find(e => e.alvo.minLinhas === 4);
    assert(q && q.gemasMedio < 80, '4 linhas com p ≈ 50 % por gema: dezenas de gemas, não centenas: ' + (q && q.gemasMedio));
});
t('fjProximoPasso com minLinhas = 2 (Raro, 2 encaixes): [boa] + vazio → Atributo; [boa, ruim] → Limpeza T2 (ou T1 se limparTudo); [ruim, boa] cheia → Limpeza T1 (recomeça); [boa, boa] → fim', () => {
    const plano = { alvo: { linhas: ['regen_mana', 'regen_vida', 'resist_terra'], minLinhas: 2 } };
    const g = { atributo: 5, limpeza: 5, limpeza_maior: 5 };
    assert.strictEqual(M.fjProximoPasso(plano, F(2, 0, 300, ['regen_mana', 2]), E(g)).acao, 'atributo');
    assert.strictEqual(M.fjProximoPasso(plano, F(2, 0, 300, ['regen_mana', 2], ['capacidade', 40]), E(g)).acao, 'limpeza_maior');
    assert.strictEqual(M.fjProximoPasso({ alvo: Object.assign({}, plano.alvo, { limparTudo: true }) }, F(2, 0, 300, ['regen_mana', 2], ['capacidade', 40]), E(g)).acao, 'limpeza');
    assert.strictEqual(M.fjProximoPasso(plano, F(2, 0, 300, ['capacidade', 40], ['regen_mana', 2]), E(g)).acao, 'limpeza');
    assert.strictEqual(M.fjProximoPasso(plano, F(2, 0, 300, ['regen_mana', 2], ['regen_vida', 1.5]), E(g)).acao, 'fim');
});

/* ===== 2.43.0: a potência manda (TV de Souza "forja 2", New Be, Discord "Equipes e Refinos" — lidos em 02/11) ===== */
t('fjRanking 2.43.0: peça Comum sem linha com potência ≥ 400 (guardian halberd 403 do baú) é base de forja e "vale"; a mesma a 320 continua "item de entrada" (motivo cita 400)', () => {
    const halb = { iid: 'gh', nome: 'guardian halberd', slot: 'weapon', attrs: { slot: 'weapon', weaponType: 'axe', attack: 55, vocation: 'Knight;true' }, forja: F(0, 0, 403) };
    const fraca = Object.assign({}, halb, { iid: 'gh2', forja: F(0, 0, 320) });
    const est = M.fjEstoque({ 'refine gem t1': 30 }, []);
    const r = M.fjRanking({ KNIGHT: [{ peca: halb, origem: 'base', slot: 'weapon' }, { peca: fraca, origem: 'base', slot: 'weapon' }] }, CTX, M.fjCustoGemas(LASTRO, CAT, est), 1e7, est, { seed: 3, n: 150 });
    const h = r.find(x => x.peca.iid === 'gh'), w = r.find(x => x.peca.iid === 'gh2');
    assert.strictEqual(h.bis, true, 'potência 403: base pela régua da comunidade');
    assert.strictEqual(h.selo, 'vale', h.motivo);
    assert.deepStrictEqual([h.pot, h.potMin, h.potBaixa], [403, 350, false]);
    assert.strictEqual(w.bis, false); assert.strictEqual(w.selo, 'nao'); assert.match(w.motivo, /400/);
    assert.strictEqual(r[0].peca.iid, 'gh');
});
t('fjEstrategias 2.43.0: todo plano de linha refina antes até o mínimo da fase (350): bota 186 Incomum → Linha nova com refino 4 (386, não baixa); bota 100 → +4 só chega a 300 → baixa (fica na lista, não é o melhor); Snakebite 271 → faixa 421 não', () => {
    const bota = { iid: 'b', nome: 'fur boots', slot: 'boots', attrs: { slot: 'feet', armor: 2, vocation: 'Knight;true' }, forja: F(1, 0, 186) };
    const es = M.fjEstrategias(bota, 'KNIGHT', CTX, custos(), { seed: 3, n: 200 });
    const en = es.find(e => e.id === 'encaixe'), r4 = es.find(e => e.id === 'refino' && e.alvo.refino === 4);
    assert(en && en.alvo.refino === 4 && en.baixa === false && en.potFinal === 386, JSON.stringify(en && [en.alvo, en.baixa, en.potFinal]));
    assert(en.ganhoRef > 0 && Math.abs(en.ganhoPt - (en.ganhoLinha + en.ganhoRef)) < 0.05, 'ganho = linha + refino: ' + JSON.stringify([en.ganhoPt, en.ganhoLinha, en.ganhoRef]));
    assert(/^Refinar de \+0 até \+4 primeiro/.test(en.passos[0]), en.passos[0]);
    assert(r4 && r4.baixa === false && r4.potFinal === 386, 'refino nunca é baixa: ' + JSON.stringify(r4 && [r4.baixa, r4.potFinal]));
    assert(!es.some(e => e.id === 'completo'), 'a Linha nova já refina até +4: o Completo seria igual, não existe');
    const bota100 = Object.assign({}, bota, { iid: 'b100', forja: F(1, 0, 100) });
    const es2 = M.fjEstrategias(bota100, 'KNIGHT', CTX, custos(), { seed: 3, n: 200 });
    const en2 = es2.find(e => e.id === 'encaixe'), r42 = es2.find(e => e.id === 'refino' && e.alvo.refino === 4);
    assert(en2 && en2.baixa === true && en2.potFinal === 300 && en2.alvo.refino === 4, JSON.stringify(en2 && [en2.baixa, en2.potFinal, en2.alvo]));
    assert(r42 && r42.baixa === false);
    const fx = M.fjEstrategias(SNAKE, 'DRUID', CTX, custos(), { seed: 3, n: 200 }).find(e => e.id === 'faixa');
    assert(fx && fx.baixa === false && fx.potFinal === 421, JSON.stringify(fx && [fx.baixa, fx.potFinal]));
    // no ranking, a bota 100 vestida: a Linha nova (baixa) nunca é o "melhor"; sobra o refino
    const est = M.fjEstoque({ 'refine gem t1': 30, 'attribute gem t1': 10, 'cleansing gem t1': 5 }, []);
    const r = M.fjRanking({ KNIGHT: [{ peca: bota100, origem: 'bis', slot: 'boots' }] }, CTX, M.fjCustoGemas(LASTRO, CAT, est), 1e7, est, { seed: 3, n: 150 });
    assert(r[0].melhor && r[0].melhor.id === 'refino', JSON.stringify(r[0].melhor && [r[0].melhor.id, r[0].melhor.baixa]));
    assert.strictEqual(r[0].potBaixa, true);
});
t('fjRanking 2.43.0: elmo do Feiticeiro a 100 (o refino quase não rende pt para mago; +4 só chega a 300 → todo plano de linha é baixa) → "nao" com o motivo da potência; o mesmo a 186 → Linha nova com refino 4 (386) avaliada normalmente', () => {
    // com a régua de referência (sem party medida) a wand não tem linha que renda 0,5 pt; o elmo com regen. de mana tem
    const elmo = { iid: 'mm', nome: 'magma monocle', slot: 'head', attrs: { slot: 'head', armor: 1, vocation: 'Sorcerer;true, Druid;true' }, forja: F(1, 0, 100) };
    const est = M.fjEstoque({ 'refine gem t1': 30, 'attribute gem t1': 10, 'cleansing gem t1': 5, 'cleansing gem t2': 5, 'reroll gem t1': 5 }, []);
    const custosE = M.fjCustoGemas(LASTRO, CAT, est);
    const r = M.fjRanking({ SORCERER: [{ peca: elmo, origem: 'bis', slot: 'head' }] }, CTX, custosE, 1e7, est, { seed: 3, n: 150 });
    assert(r[0].estrategias.length && r[0].estrategias.filter(e => e.id !== 'refino').every(e => e.baixa && e.potFinal === 300), r[0].estrategias.map(e => e.id + ':' + e.baixa + ':' + e.potFinal).join(','));
    if (!r[0].estrategias.some(e => e.id === 'refino')) { assert.strictEqual(r[0].selo, 'nao', r[0].motivo); assert.match(r[0].motivo, /potência 100 abaixo de 350/); }
    else assert(r[0].melhor && r[0].melhor.id === 'refino', 'se o refino rende, é o único "melhor": ' + JSON.stringify(r[0].melhor && r[0].melhor.id));
    const r2 = M.fjRanking({ SORCERER: [{ peca: Object.assign({}, elmo, { iid: 'mm2', forja: F(1, 0, 186) }), origem: 'bis', slot: 'head' }] }, CTX, custosE, 1e7, est, { seed: 3, n: 150 });
    const en = r2[0].estrategias.find(e => e.id === 'encaixe');
    assert(en && en.alvo.refino === 4 && en.potFinal === 386 && !en.baixa, 'linha com o refino que sobe a potência: ' + JSON.stringify(en && [en.alvo, en.potFinal, en.baixa]));
    assert(en.ganhoRef < en.ganhoLinha, 'no mago o refino rende menos que a linha: ' + JSON.stringify([en.ganhoRef, en.ganhoLinha]));
    assert(/^Refinar de \+0 até \+4 primeiro/.test(en.passos[0]) && en.passosLinha.length === en.passos.length - 1, en.passos.join(' | '));
    assert.strictEqual(r2[0].potBaixa, true, '186 < 350: a peça leva o selo "pot. baixa" mesmo com plano');
    assert(r2[0].melhor && !r2[0].melhor.baixa, JSON.stringify(r2[0].melhor && [r2[0].melhor.id, r2[0].melhor.baixa]));
});

/* ===== 2.67.4: refino parado no meio e custo de reserva ===== */
const AXE = (r) => ({ iid: 'axe', nome: 'stonecutter axe', slot: 'weapon', attrs: { weaponType: 'axe', attack: 50, defense: 21, slotType: 'two-handed', vocation: 'Knight;true' }, forja: F(0, r, 129) });
const custosCot = () => M.fjCustoGemas(null, null, M.fjEstoque({}, []), { cotacao: 70650 });
t('2.67.4: stonecutter axe parado em +3 ainda tem "Refino +4" (terminar), mesmo rendendo < FJ_GANHO_MIN; em +0 o +4 é plano comum', () => {
    const r4 = (r) => M.fjEstrategias(AXE(r), 'KNIGHT', { nivel: 250 }, custosCot(), { seed: 3, n: 200 }).find(e => e.id === 'refino' && e.alvo.refino === 4);
    const t3 = r4(3);
    assert(t3, 'o plano +4 sumia da lista depois do +3 (dono, 28/11)');
    assert.strictEqual(t3.terminar, true); assert(t3.ganhoPt > 0 && t3.ganhoPt < M.FJ_GANHO_MIN, String(t3.ganhoPt));
    assert(t3.passos.some(x => /termina o refino começado \(parou em \+3\)/.test(x)), t3.passos.join(' | '));
    const t0 = r4(0);
    assert(t0 && !t0.terminar && t0.ganhoPt >= M.FJ_GANHO_MIN);
    const lr = M.fjRanking({ KNIGHT: [{ peca: AXE(3), slot: 'weapon', atual: AXE(3) }] }, { nivel: 250 }, custosCot(), 5e6, null, { n: 200, seed: 3 });
    assert(lr.length && lr[0].melhor && lr[0].melhor.terminar, 'no ranking o "terminar" vira o plano escolhido (FORJAR usa ele)');
    assert.notStrictEqual(lr[0].selo, 'vale', 'continua "não vale": só deixa terminar');
});
t('2.67.4: sem Mercado lido, o refine fragment t1 vale 25 (não 2 mil): gema de refino ≈ 363 mil + 2,5 mil; os outros seguem 2 mil', () => {
    const c = custosCot();
    assert.strictEqual(c.refino.precoFrag, 25); assert.strictEqual(c.refino.fragEstimado, true);
    assert.strictEqual(c.refino.custo, 10000 + 5 * 70650 + 2500);
    assert.strictEqual(c.raridade.precoFrag, 2000);
});

t('2.67.6 fjCustoBolso: gema pronta = 0; fragmento = só o ouro de criar; o resto compra; fragmentos soltos descontam', () => {
    const c = custosCot(), um = c.refino.custo, ouro = c.refino.ouroCriar; // 363.250 + 2.500
    const nada = M.fjCustoBolso({ refino: 6.35 }, M.fjEstoque({}, []), c);
    assert.strictEqual(nada.bolso, Math.round(6.35 * um)); assert.strictEqual(nada.cheio, nada.bolso); assert.strictEqual(nada.gemas + nada.fragmentos, 0);
    const dois = M.fjCustoBolso({ refino: 6.35 }, M.fjEstoque({ 'refine gem t1': 2 }, [{ itemName: 'refine fragment t1', count: 250 }]), c);
    // 2 prontas (0) + 2,5 gemas de fragmento (só criar) + 1,85 gema comprando tudo
    assert.strictEqual(dois.bolso, Math.round(4.35 * ouro + (435 - 250) * 25)); assert.strictEqual(dois.gemas, 2); assert.strictEqual(dois.fragmentos, 250);
    const sobra = M.fjCustoBolso({ refino: 3 }, M.fjEstoque({ 'refine gem t1': 9 }, []), c);
    assert.strictEqual(sobra.bolso, 0); assert.strictEqual(sobra.gemas, 3, 'usa só o que o plano precisa');
    const t2 = M.fjCustoBolso({ refino: 1, refino_maior: 2 }, M.fjEstoque({}, [{ itemName: 'refine fragment t2', count: 200 }]), c);
    assert.strictEqual(t2.bolso, Math.round(um + 2 * c.refino_maior.ouroCriar), 'T2 de fragmento: só o ouro de criar');
});

console.log(n + ' testes ok' + (process.exitCode ? ' (com falhas)' : ''));
