// Roda: node testes/arena.test.js
// 2.57.0 — Sobrevivência: decisões puras do robô (alvo, fuga do aviso, moer, boss, cartas com par de ultimate).
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8');
const i = src.indexOf('/* @@ARENA-PURO-INICIO'), f = src.indexOf('/* @@ARENA-PURO-FIM');
assert(i > 0 && f > i, 'trecho @@ARENA-PURO não encontrado');
const A = new Function(src.slice(i, f) + '\nreturn { SV_PAR, SV_CFG, svDecidir, svEscolherAlvo, svEscolherCarta, svNotaCarta, svPerigo, SV_BUFFS, svBuffsParaClicar, svParede, svQuerReroll, svBotaoUnico, svDesligarSozinho, svParedeVila, svMapaVila, svMissaoNatal, svChecarInicio, svCustoPartida };')();
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };

const estado = (o = {}) => Object.assign({ tempoMs: 60000, fase: 'mapa', knight: { x: 0, y: 0, hp: 1000, maxHp: 1000 }, bichos: [], itens: [], avisos: [], fogueiras: [], reaper: null,
    baralho: { magias: [], passivas: [], oferta: [] } }, o);
const bicho = (id, x, y, extra) => Object.assign({ id, x, y, hp: 100, maxHp: 100, ehBoss: false, ehConjurador: false }, extra || {});

t('dentro do aviso: sai pela casa segura mais perto, mesmo com cristal do outro lado', () => {
    const tiles = []; for (let x = -1; x <= 3; x++) for (let y = -2; y <= 2; y++) tiles.push({ x, y });
    const st = estado({ avisos: [{ id: 1, tiles }], itens: [{ id: 9, tipo: 'orbe', x: 6, y: 0 }] });
    const d = A.svDecidir(st, {}, A.SV_CFG);
    assert.strictEqual(d[0], -1, 'sai pela esquerda (1 casa) e não pela direita (4 casas)');
});
t('nunca entra numa casa avisada', () => {
    const st = estado({ avisos: [{ id: 1, tiles: [{ x: 1, y: 0 }, { x: 1, y: 1 }, { x: 1, y: -1 }] }], itens: [{ id: 9, tipo: 'bau', x: 5, y: 0 }] });
    const d = A.svDecidir(st, {}, A.SV_CFG);
    assert.notStrictEqual(d[0], 1, 'a coluna x=1 está avisada');
});
t('alvo: baú e orbe na frente de cristal; comida só vale com vida baixa', () => {
    const st = estado({ itens: [{ id: 1, tipo: 'cristal', x: 2, y: 0, xp: 50 }, { id: 2, tipo: 'bau', x: 6, y: 0 }] });
    assert.strictEqual(A.svEscolherAlvo(st, A.SV_CFG).tipo, 'bau');
    const cheio = estado({ itens: [{ id: 1, tipo: 'comida', x: 3, y: 0 }, { id: 2, tipo: 'cristal', x: 3, y: 3, xp: 200 }] });
    assert.strictEqual(A.svEscolherAlvo(cheio, A.SV_CFG).tipo, 'cristal');
    const ferido = estado({ knight: { x: 0, y: 0, hp: 300, maxHp: 1000 }, itens: [{ id: 1, tipo: 'comida', x: 3, y: 0 }, { id: 2, tipo: 'cristal', x: 3, y: 3, xp: 200 }] });
    assert.strictEqual(A.svEscolherAlvo(ferido, A.SV_CFG).tipo, 'comida');
});
t('2.66.0 botão único: desligado e sem partida = JOGAR COM O ROBÔ; partida aberta = assume; ligado = desligar', () => {
    assert.deepStrictEqual(A.svBotaoUnico({ ligado: false, partidaAberta: false }).acao, 'jogar');
    assert.ok(/JOGAR COM O ROBÔ/.test(A.svBotaoUnico({ ligado: false, partidaAberta: false }).rotulo));
    assert.strictEqual(A.svBotaoUnico({ ligado: false, partidaAberta: true }).acao, 'assumir', 'partida já aberta: só liga, não começa outra');
    const lig = A.svBotaoUnico({ ligado: true, partidaAberta: true });
    assert.strictEqual(lig.acao, 'desligar'); assert.ok(lig.pri); assert.ok(/DESLIGAR/.test(lig.rotulo));
    assert.strictEqual(A.svBotaoUnico({ ligado: true, partidaAberta: false }).acao, 'desligar');
});
t('2.66.0 robô desliga sozinho: fim da partida sem "recomeçar" e 90 s ligado sem partida', () => {
    const b = { ligado: true, recomecar: false, partidaAberta: true, fimDaPartida: false, semPartidaMs: 0 };
    assert.strictEqual(A.svDesligarSozinho(b), false, 'partida rolando');
    assert.strictEqual(A.svDesligarSozinho(Object.assign({}, b, { fimDaPartida: true })), true, 'acabou e não recomeça');
    assert.strictEqual(A.svDesligarSozinho(Object.assign({}, b, { fimDaPartida: true, recomecar: true })), false, 'recomeçar ligado: segue');
    assert.strictEqual(A.svDesligarSozinho(Object.assign({}, b, { partidaAberta: false, semPartidaMs: 30000 })), false, 'ainda abrindo a partida');
    assert.strictEqual(A.svDesligarSozinho(Object.assign({}, b, { partidaAberta: false, semPartidaMs: 90000 })), true, 'F5 sem partida: não fica esperando');
    assert.strictEqual(A.svDesligarSozinho(Object.assign({}, b, { partidaAberta: false, semPartidaMs: 999999, recomecar: true })), false);
    assert.strictEqual(A.svDesligarSozinho(Object.assign({}, b, { ligado: false, fimDaPartida: true })), false);
});
t('boss: vai no de menos vida primeiro (dono, 26/11: do mais fácil ao mais difícil)', () => {
    const st = estado({ bichos: [bicho(1, 10, 0, { ehBoss: true, hp: 9000 }), bicho(2, -10, 0, { ehBoss: true, hp: 3000 })] });
    const a = A.svEscolherAlvo(st, A.SV_CFG);
    assert.strictEqual(a.tipo, 'boss'); assert.strictEqual(a.id, 2);
    const ferido = estado({ knight: { x: 0, y: 0, hp: 200, maxHp: 1000 }, bichos: st.bichos });
    assert.notStrictEqual((A.svEscolherAlvo(ferido, A.SV_CFG) || {}).tipo, 'boss', 'com vida baixa não caça');
});
t('moer: com vida boa vai para o lado com mais bicho comum; com vida baixa foge', () => {
    const bs = []; let id = 1; for (let x = 3; x <= 5; x++) for (let y = -1; y <= 1; y++) bs.push(bicho(id++, x, y));
    const cheio = estado({ bichos: bs });
    assert.strictEqual(A.svDecidir(cheio, {}, A.SV_CFG)[0], 1);
    const ferido = estado({ bichos: bs, knight: { x: 0, y: 0, hp: 150, maxHp: 1000 } });
    assert.strictEqual(A.svDecidir(ferido, {}, A.SV_CFG)[0], -1);
});
t('cartas: passiva de par da magia que tenho vem antes de passiva solta', () => {
    const st = estado({ baralho: { magias: [{ nome: 'Brutal Strike', nivel: 3 }], passivas: [], oferta: [
        { especie: 'passiva-nova', passiva: 'Vida máxima' }, { especie: 'passiva-nova', passiva: 'Recarga' }, { especie: 'nivel-de-passiva', passiva: 'Protector' }] } });
    assert.strictEqual(A.svEscolherCarta(st, A.SV_CFG), 1);
});
t('cartas: sem vaga sobrando, passiva que não é par fica de fora', () => {
    const st = estado({ baralho: { magias: [{ nome: 'Berserk', nivel: 2 }, { nome: 'Groundshaker', nivel: 2 }, { nome: 'Inflict Wound', nivel: 2 }, { nome: 'Annihilation', nivel: 2 }],
        passivas: [{ nome: 'Blood Rage', nivel: 1 }, { nome: 'Área', nivel: 1 }], oferta: [{ especie: 'passiva-nova', passiva: 'Sabedoria' }, { especie: 'nivel-de-magia', magia: 'Berserk' }] } });
    assert.strictEqual(A.svEscolherCarta(st, A.SV_CFG), 1);
    assert(A.svNotaCarta(st, st.baralho.oferta[0], A.SV_CFG) < 0);
});
t('cartas: os nomes do motor (magia-nova / passiva-nova) — erro de 26/11, quando nova-* nunca casava', () => {
    const st = estado({ baralho: { magias: [], passivas: [], oferta: [{ especie: 'magia-nova', magia: 'Berserk' }] } });
    assert(A.svNotaCarta(st, st.baralho.oferta[0], Object.assign({}, A.SV_CFG, { magiasPreferidas: [] })) >= 90);
});
t('2.58.1: build preferida (a do 115) ganha de magia de fora, e a de fora ainda entra se não vier outra', () => {
    const st = estado({ baralho: { magias: [], passivas: [], oferta: [{ especie: 'magia-nova', magia: 'Berserk' }, { especie: 'magia-nova', magia: 'Front Sweep' }] } });
    assert.strictEqual(A.svEscolherCarta(st, A.SV_CFG), 1);
    const so = estado({ baralho: { magias: [], passivas: [], oferta: [{ especie: 'magia-nova', magia: 'Berserk' }, { especie: 'nivel-de-passiva', passiva: 'Protector' }] } });
    assert.strictEqual(A.svEscolherCarta(so, A.SV_CFG), 0);
});
t('Reaper: foge dele mesmo com baú perto', () => {
    const st = estado({ reaper: { x: 3, y: 0 }, itens: [{ id: 1, tipo: 'bau', x: 4, y: 0 }] });
    assert.strictEqual(A.svDecidir(st, {}, A.SV_CFG)[0], -1);
});
t('2.57.1: o minimapa e a caixinha "minimapa" da aba não dividem o id (o quadro nunca nascia)', () => {
    const ids = [...src.matchAll(/id="(tb-sv-[\w-]+)"/g)].map(m => m[1]);
    assert(!ids.includes('tb-sv-minimapa'), 'a tela não pode usar o id do quadro');
    assert(/cv\.id = 'tb-sv-minimapa'/.test(src) && /getElementById\('tb-sv-minimapa'\)/.test(src));
});
t('2.58.0: buffs — clica só o que difere da escolha (marca os pedidos, desmarca os que sobram, nada se já igual)', () => {
    const tela = { roubo_de_vida: false, protecao_elemental: true, velocidade: false, dano: false, critico: true };
    assert.deepStrictEqual(A.svBuffsParaClicar(tela, ['velocidade', 'critico']).sort(), ['protecao_elemental', 'velocidade']);
    assert.deepStrictEqual(A.svBuffsParaClicar(tela, ['protecao_elemental', 'critico']), []);
    assert.deepStrictEqual(A.svBuffsParaClicar(tela, []).sort(), ['critico', 'protecao_elemental'], 'sem escolha = nenhum buff (sem gasto)');
    assert.deepStrictEqual(A.SV_BUFFS.map(b => b.id).sort(), Object.keys(tela).sort(), 'os 5 ids da loja do jogo');
});
t('2.59.0: carta de cura do motor é "pocao" — entra com vida baixa, e depois dos 9:00 já abaixo de 80 %', () => {
    const of = [{ especie: 'limite', magia: 'Front Sweep' }, { especie: 'limite', magia: 'Annihilation' }, { especie: 'pocao' }];
    const cedo = estado({ tempoMs: 300000, knight: { x: 0, y: 0, hp: 700, maxHp: 1000 }, baralho: { magias: [], passivas: [], oferta: of } });
    assert.notStrictEqual(A.svEscolherCarta(cedo, A.SV_CFG), 2, 'aos 5:00 com 70 % fica com o limite');
    const tarde = estado({ tempoMs: 600000, knight: { x: 0, y: 0, hp: 700, maxHp: 1000 }, baralho: { magias: [], passivas: [], oferta: of } });
    assert.strictEqual(A.svEscolherCarta(tarde, A.SV_CFG), 2, 'aos 10:00 com 70 % pega a cura');
    const ferido = estado({ tempoMs: 300000, knight: { x: 0, y: 0, hp: 400, maxHp: 1000 }, baralho: { magias: [], passivas: [], oferta: of } });
    assert.strictEqual(A.svEscolherCarta(ferido, A.SV_CFG), 2);
});
t('2.59.0: limite vai para a magia que já virou U', () => {
    const st = estado({ baralho: { magias: [{ nome: 'Front Sweep', nivel: 8 }, { nome: 'Annihilation', nivel: 8, evoluiu: true }], passivas: [],
        oferta: [{ especie: 'limite', magia: 'Front Sweep' }, { especie: 'limite', magia: 'Annihilation' }] } });
    assert.strictEqual(A.svEscolherCarta(st, A.SV_CFG), 1);
});
t('2.59.0: passiva de par de magia fora da build não toma a vaga (Sorte no lugar do Haste, 26/11)', () => {
    const st = estado({ baralho: { magias: [{ nome: 'Whirlwind Throw', nivel: 5 }, { nome: 'Annihilation', nivel: 5 }, { nome: 'Inflict Wound', nivel: 5 }],
        passivas: [{ nome: 'Ímã', nivel: 1 }, { nome: 'Crítico', nivel: 1 }, { nome: 'Recovery', nivel: 1 }], oferta: [{ especie: 'passiva-nova', passiva: 'Sorte' }] } });
    assert(A.svNotaCarta(st, st.baralho.oferta[0], A.SV_CFG) < 0, 'a última vaga é do Haste (Front Sweep)');
});
t('2.59.0: não anda para dentro de árvore/pedra do chão', () => {
    let px = null, py = null;
    for (let x = 2; x < 60 && px === null; x++) for (let y = -30; y < 30; y++) if (A.svParede(x, y) && !A.svParede(x - 1, y)) { px = x; py = y; break; }
    assert(px !== null, 'achou uma parede');
    assert(!A.svParede(0, 0) && !A.svParede(1, 1), 'o centro é livre');
    const st = estado({ knight: { x: px - 1, y: py, hp: 1000, maxHp: 1000 }, itens: [{ id: 1, tipo: 'bau', x: px + 3, y: py }] });
    const d = A.svDecidir(st, {}, A.SV_CFG);
    assert(!A.svParede(px - 1 + d[0], py + d[1]), 'o passo não cai na parede');
});
t('2.60.0: Haste entra assim que aparece e sobe antes de nível de magia sem par (dono, 26/11: "para correr")', () => {
    const of = [{ especie: 'nivel-de-magia', magia: 'Annihilation' }, { especie: 'passiva-nova', passiva: 'Haste' }];
    const st = estado({ baralho: { magias: [{ nome: 'Whirlwind Throw', nivel: 3 }, { nome: 'Annihilation', nivel: 2 }], passivas: [{ nome: 'Ímã', nivel: 1 }], oferta: of } });
    assert.strictEqual(A.svEscolherCarta(st, A.SV_CFG), 1, 'Haste novo vence nível de magia');
    const of2 = [{ especie: 'nivel-de-passiva', passiva: 'Ímã' }, { especie: 'nivel-de-passiva', passiva: 'Haste' }, { especie: 'nivel-de-magia', magia: 'Inflict Wound' }];
    const st2 = estado({ baralho: { magias: [{ nome: 'Whirlwind Throw', nivel: 3 }, { nome: 'Inflict Wound', nivel: 2 }], passivas: [{ nome: 'Ímã', nivel: 1 }, { nome: 'Haste', nivel: 1 }], oferta: of2 } });
    assert.strictEqual(A.svEscolherCarta(st2, A.SV_CFG), 1, 'nível de Haste vence nível de magia sem par');
});
t('2.60.1: oferta só com passivas sem par — vida/defesa antes de Sabedoria (26/11 ao vivo)', () => {
    const st = estado({ baralho: { magias: [{ nome: 'Front Sweep', nivel: 3 }, { nome: 'Inflict Wound', nivel: 3 }, { nome: 'Whirlwind Throw', nivel: 2 }, { nome: 'Berserk', nivel: 2 }],
        passivas: [{ nome: 'Ímã', nivel: 1 }], oferta: [{ especie: 'passiva-nova', passiva: 'Sabedoria' }, { especie: 'passiva-nova', passiva: 'Área' }, { especie: 'passiva-nova', passiva: 'Vida máxima' }] } });
    assert.strictEqual(A.svEscolherCarta(st, A.SV_CFG), 2);
});
t('2.61.0: baú longe, no meio da multidão e com boss vivo — o alvo é o baú (dono, 26/11: "nem que ande e volte")', () => {
    const bichos = [bicho(1, 5, 5, { ehBoss: true, hp: 10 })]; for (let k = 0; k < 20; k++) bichos.push(bicho(10 + k, 28 + (k % 5), -2 + Math.floor(k / 5)));
    const st = estado({ bichos, itens: [{ id: 2, tipo: 'bau', x: 30, y: 0 }, { id: 3, tipo: 'cristal', x: 2, y: 0, xp: 5000 }] });
    const a = A.svEscolherAlvo(st, A.SV_CFG);
    assert.strictEqual(a.tipo, 'bau'); assert.strictEqual(a.x, 30);
    const d = A.svDecidir(st, {}, A.SV_CFG);
    assert.strictEqual(d[0], 1, 'anda em direção ao baú');
});
t('2.61.0 (desligada na 2.75.0): com cacarSemUlt false e as 4 magias em U, não caça boss e se afasta dele', () => {
    const V = Object.assign({}, A.SV_CFG, { cacarSemUlt: false, bossPrimeiro: false });
    const mags = ['Front Sweep', 'Inflict Wound', 'Brutal Strike', 'Whirlwind Throw'].map(nome => ({ nome, nivel: 8, evoluiu: true }));
    const pass = ['Haste', 'Recovery', 'Recarga', 'Ímã'].map(nome => ({ nome, nivel: 3 }));
    const st = estado({ bichos: [bicho(1, 2, 0, { ehBoss: true })], baralho: { magias: mags, passivas: pass, oferta: [] } });
    const a = A.svEscolherAlvo(st, V);
    assert.ok(!a || a.tipo !== 'boss', 'sem ultimate a ganhar, boss não é alvo');
    const d = A.svDecidir(st, {}, V);
    assert.ok(d[0] <= 0, 'não anda para o lado do boss');
    const falta = estado({ bichos: [bicho(1, 2, 0, { ehBoss: true })], baralho: { magias: mags.map((m, i) => i ? m : Object.assign({}, m, { evoluiu: false })), passivas: pass, oferta: [] } });
    assert.strictEqual(A.svEscolherAlvo(falta, V).tipo, 'boss', 'ainda falta U: caça');
});
t('2.75.0 (dono, 08/12): prioridade é matar todo boss — build cheia, orbe perto e multidão do outro lado não desviam; baú e vida baixa sim', () => {
    const mags = ['Front Sweep', 'Inflict Wound', 'Brutal Strike', 'Whirlwind Throw'].map(nome => ({ nome, nivel: 8, evoluiu: true }));
    const baralho = { magias: mags, passivas: ['Haste', 'Recovery', 'Recarga', 'Ímã'].map(nome => ({ nome, nivel: 5 })), oferta: [] };
    const bichos = [bicho(1, 10, 0, { ehBoss: true, hp: 9000 })]; for (let k = 0; k < 8; k++) bichos.push(bicho(10 + k, -3 - (k % 3), -2 + (k % 5)));
    const monta = (o) => estado(Object.assign({ baralho, bichos, itens: [{ id: 2, tipo: 'orbe', x: -4, y: 3 }] }, o));
    assert.strictEqual(A.svEscolherAlvo(monta(), A.SV_CFG).tipo, 'boss', 'o boss passa na frente do orbe');
    for (const T of [60000, 400000]) assert.strictEqual(A.svDecidir(monta({ tempoMs: T }), {}, A.SV_CFG)[0], 1, 'anda para o boss aos ' + T / 1000 + ' s, sem a moagem puxar de volta');
    assert.strictEqual(A.svEscolherAlvo(monta({ itens: [{ id: 3, tipo: 'bau', x: -9, y: 0 }] }), A.SV_CFG).tipo, 'bau', 'o baú continua na frente');
    const fraco = monta({ knight: { x: 0, y: 0, hp: 350, maxHp: 1000 } });
    const a = A.svEscolherAlvo(fraco, A.SV_CFG); assert.ok(!a || a.tipo !== 'boss', 'com 35 % de vida não vai ao boss');
    const colado = monta({ knight: { x: 0, y: 0, hp: 350, maxHp: 1000 }, bichos: [bicho(1, 2, 0, { ehBoss: true })], itens: [] });
    assert.ok(A.svDecidir(colado, {}, A.SV_CFG)[0] <= 0, 'com 35 % de vida e o boss perto, recua');
});
t('2.62.0: troca de cartas só quando a melhor da oferta é passiva morta, e no máximo N por partida', () => {
    const mags = ['Front Sweep', 'Inflict Wound', 'Whirlwind Throw', 'Berserk'].map(nome => ({ nome, nivel: 3 }));
    const morta = estado({ baralho: { magias: mags, passivas: ['Haste', 'Recovery', 'Ímã'].map(nome => ({ nome, nivel: 1 })),
        oferta: [{ especie: 'passiva-nova', passiva: 'Sabedoria' }, { especie: 'passiva-nova', passiva: 'Área' }, { especie: 'passiva-nova', passiva: 'Sorte' }] } });
    morta.telasDevidas = ['nivel']; morta.rerolls = 0;
    assert.strictEqual(A.svQuerReroll(morta, A.SV_CFG, 3), true, 'só passiva sem par → troca');
    assert.strictEqual(A.svQuerReroll(morta, A.SV_CFG, 0), false, 'desligado (nunca) → não troca');
    assert.strictEqual(A.svQuerReroll(Object.assign({}, morta, { rerolls: 3 }), A.SV_CFG, 3), false, 'já trocou 3 → não troca');
    assert.strictEqual(A.svQuerReroll(Object.assign({}, morta, { telasDevidas: ['bau'] }), A.SV_CFG, 3), false, 'tela de baú não troca');
    const boa = Object.assign({}, morta, { baralho: Object.assign({}, morta.baralho, { oferta: [{ especie: 'passiva-nova', passiva: 'Blood Rage' }, { especie: 'passiva-nova', passiva: 'Área' }] }) });
    assert.strictEqual(A.svQuerReroll(boa, A.SV_CFG, 3), false, 'par do Berserk na oferta → escolhe, não troca');
});
t('2.62.0: fugindo do aviso, o baú continua sendo o alvo', () => {
    const st = estado({ itens: [{ id: 2, tipo: 'bau', x: 20, y: 0 }] });
    st.avisos = [{ id: 9, tiles: [{ x: 0, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }], bateEm: st.tempoMs + 900 }];
    const B = { alvo: { x: 20, y: 0, tipo: 'bau', v: 999 } };
    A.svDecidir(st, B, A.SV_CFG);
    assert.ok(B.alvo && B.alvo.tipo === 'bau');
});
t('2.63.0: abertura estrita — magia fora da build troca a oferta enquanto sobra troca; sem troca, regra antiga', () => {
    const st = estado({ baralho: { magias: [{ nome: 'Inflict Wound', nivel: 3 }], passivas: [{ nome: 'Recovery', nivel: 1 }],
        oferta: [{ especie: 'magia-nova', magia: 'Berserk' }, { especie: 'magia-nova', magia: 'Annihilation' }, { especie: 'passiva-nova', passiva: 'Sabedoria' }] } });
    st.telasDevidas = ['nivel']; st.rerolls = 0;
    const C3 = Object.assign({}, A.SV_CFG, { trocas: 3 });
    assert.strictEqual(A.svQuerReroll(st, C3, 3), true, 'só magia fora da build + passiva sem par → troca');
    assert.ok(A.svNotaCarta(st, st.baralho.oferta[0], C3) < 0);
    const semTroca = Object.assign({}, st, { rerolls: 3 });
    assert.ok(A.svNotaCarta(semTroca, st.baralho.oferta[0], C3) > 0, 'trocas acabaram → magia fora da build volta a valer (vaga vazia é pior)');
    assert.ok(A.svNotaCarta(st, st.baralho.oferta[0], A.SV_CFG) > 0, 'trocas "nunca" → regra antiga');
    const haste = { especie: 'passiva-nova', passiva: 'Haste' };
    assert.strictEqual(A.svNotaCarta(st, haste, C3), 200, 'par de magia da build que ainda não veio reserva a vaga');
});
t('2.76.0: build preferida = Front Sweep, Groundshaker, Brutal Strike e Inflict Wound; Whirlwind Throw virou magia de fora', () => {
    assert.deepStrictEqual(A.SV_CFG.magiasPreferidas, ['Front Sweep', 'Groundshaker', 'Brutal Strike', 'Inflict Wound']);
    const st = estado({ baralho: { magias: [{ nome: 'Front Sweep', nivel: 3 }], passivas: [], oferta: [] } }); st.rerolls = 0;
    const C3 = Object.assign({}, A.SV_CFG, { trocas: 3 }), nota = (o, C) => A.svNotaCarta(st, o, C);
    assert.ok(nota({ especie: 'magia-nova', magia: 'Groundshaker' }, A.SV_CFG) > nota({ especie: 'magia-nova', magia: 'Whirlwind Throw' }, A.SV_CFG));
    assert.ok(nota({ especie: 'magia-nova', magia: 'Whirlwind Throw' }, C3) < 0, 'com troca sobrando, Whirlwind Throw troca a oferta');
    assert.strictEqual(nota({ especie: 'passiva-nova', passiva: 'Área' }, C3), 200, 'o par do Groundshaker reserva a vaga');
});
t('2.65.0 — começo (até 4:00) mói com peso 3: fica perto do bicho em vez de ir à fogueira; depois vai', () => {
    const st = (T) => estado({ tempoMs: T, bichos: [bicho(1, -3, -1)], fogueiras: [{ id: 5, x: 5, y: 0 }] });
    assert.strictEqual(A.SV_CFG.pesoMoerCedo, 3); assert.strictEqual(A.SV_CFG.moerCedoMs, 240000);
    assert.deepStrictEqual(A.svDecidir(st(60000), {}, A.SV_CFG), [0, 0], 'aos 1:00 segura a moagem');
    assert.deepStrictEqual(A.svDecidir(st(300000), {}, A.SV_CFG), [1, 0], 'aos 5:00 vai à fogueira');
});

/* 2.77.0 — evento de Natal: vila com paredes, Papai Noel Renegado (`natalino`) e baú dentro da casa (`daCasa`) */
const natal = { evento: { natal: { gelo: true, vila: true } } };
const baulCasa = { id: 0, tipo: 'bau', x: 221, y: -6, daCasa: true };
const noel = (x, y) => bicho(7, x, y, { ehBoss: true, natalino: { acordado: false, ronda: 1 } });
t('2.77.0 vila: paredes iguais às do jogo, caminho para o baú passa pela porta (223, −3)', () => {
    assert.ok(A.svParedeVila(219, -7) && A.svParedeVila(224, -7) && !A.svParedeVila(223, -3) && !A.svParedeVila(221, -6) && !A.svParedeVila(210, 1));
    const m = A.svMapaVila(221, -6);
    assert.strictEqual(m(221, -6), 0); assert.ok(m(223, -2) < 8, 'do lado de fora da porta é perto');
    assert.ok(m(218, -6) > 8, 'atrás da parede (3 casas em linha reta) é longe: ' + m(218, -6));
    assert.strictEqual(A.svMapaVila(0, 0), null, 'alvo fora da vila: linha reta, como antes');
});
t('2.77.0 com a missão: vai ao Papai Noel, não ao baú trancado; morto ele, pega o baú só se estiver perto', () => {
    const C = A.SV_CFG;
    const ini = estado(Object.assign({ bichos: [noel(214, 0)], itens: [baulCasa] }, natal));
    assert.strictEqual(A.svEscolherAlvo(ini, C).id, 7);
    const morto = (x) => estado(Object.assign({ knight: { x, y: 0, hp: 1000, maxHp: 1000 }, itens: [baulCasa] }, natal));
    assert.strictEqual(A.svEscolherAlvo(morto(214), C).tipo, 'bau');
    assert.strictEqual(A.svEscolherAlvo(morto(20), C), null, 'de longe o baú da casa não prende o robô');
});
t('2.77.0 contorna a casa: do lado de fora da parede, anda até entrar e chega ao baú', () => {
    const st = estado(Object.assign({ knight: { x: 218, y: -6, hp: 1000, maxHp: 1000 }, itens: [baulCasa] }, natal)), B = {};
    let passos = 0;
    while ((st.knight.x !== 221 || st.knight.y !== -6) && passos++ < 60) {
        const d = A.svDecidir(st, B, A.SV_CFG), x = st.knight.x + d[0], y = st.knight.y + d[1];
        if (!A.svParedeVila(x, y)) { st.knight.x = x; st.knight.y = y; }
        st.tempoMs += 300;
    }
    assert.ok(passos < 40, 'não chegou: ' + JSON.stringify(st.knight));
});
t('2.77.0 sai da casa: com o alvo longe, a oeste, contorna pela porta em vez de empurrar a parede', () => {
    const st = estado(Object.assign({ knight: { x: 221, y: -6, hp: 1000, maxHp: 1000 }, fogueiras: [{ x: 180, y: -6 }] }, natal)), B = {};
    let passos = 0;
    while (st.knight.x > 215 && passos++ < 80) {
        const d = A.svDecidir(st, B, A.SV_CFG), x = st.knight.x + d[0], y = st.knight.y + d[1];
        if (!A.svParedeVila(x, y)) { st.knight.x = x; st.knight.y = y; }
        st.tempoMs += 300;
    }
    assert.ok(passos < 45, 'ficou preso: ' + JSON.stringify(st.knight));
});
t('2.77.0 missão na aba: aceitar, receber ou só informar', () => {
    assert.strictEqual(A.svMissaoNatal(null), null);
    assert.strictEqual(A.svMissaoNatal({ situacao: 'disponivel' }).acao, 'aceitar'); assert.strictEqual(A.svMissaoNatal({ situacao: 'cumprida' }).acao, 'receber');
    assert.strictEqual(A.svMissaoNatal({ situacao: 'aceita' }).acao, null); assert.strictEqual(A.svMissaoNatal({ situacao: 'feita' }).acao, null);
});
t('2.79.0 começo da partida: caçando com Blood Rage e Train Party = pronto; o que falta aparece', () => {
    assert.strictEqual(A.svChecarInicio({ cacando: true, supports: ['Blood Rage', 'Train Party'] }).pronto, true);
    assert.deepStrictEqual(A.svChecarInicio({ cacando: true, supports: ['Train Party', null] }).falta, ['Blood Rage']);
    assert.deepStrictEqual(A.svChecarInicio({ cacando: false, supports: [] }).falta, ['caca', 'Blood Rage', 'Train Party']);
});
t('2.79.0 suportes ainda não lidos: não acusa magia faltando nem diz que está pronto', () => {
    const r = A.svChecarInicio({ cacando: true, supports: null });
    assert.strictEqual(r.lido, false); assert.strictEqual(r.pronto, false); assert.deepStrictEqual(r.falta, []);
});
t('2.79.0 custo máximo da partida: 5 buffs + 3 trocas = 700 mil; nada marcado = 0', () => {
    assert.strictEqual(A.svCustoPartida(A.SV_BUFFS.map(b => b.id), 3), 700000);
    assert.strictEqual(A.svCustoPartida([], 0), 0); assert.strictEqual(A.svCustoPartida(null, 1), 100000);
});

console.log(`\n${n} testes ok`);
