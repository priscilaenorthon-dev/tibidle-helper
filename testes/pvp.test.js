// Roda: node testes/pvp.test.js
// PvP Ranqueado (2.85.0, jogo 1.3.5): o trecho puro @@PVP-PURO — simulação da barra vez a vez, sugestão de ataques, checagem do
// preset e munição. As opções abaixo são as do Feiticeiro e do Paladino nível 328 lidas do pvp_presets em 22/12/2026 (resumidas).
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8');
const ini = src.indexOf('/* @@PVP-PURO-INICIO'), fim = src.indexOf('/* @@PVP-PURO-FIM */');
assert(ini > 0 && fim > ini, 'marcadores @@PVP-PURO não encontrados');
const M = new Function(src.slice(ini, fim) + ' return { PVP_VOCS, PVP_VEZES, pvpMedia, pvpEhAtaque, pvpPorLanc, pvpDanoBarra, pvpSugerirBarra, pvpChecar, pvpMelhorMunicao, pvpPortaTxt };')();
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };

const op = (nome, grupo, mana, recarga, tipo, min, max, alvo) => ({ nome, grupo, mana, recarga, numeros: { tipo, min, max, alvo }, gatilho: null });
const SORC = { vocacao: 'SORCERER', nivel: 328, opcoes: [
    op('Ultimate Healing', 'cura', 160, 0, 'cura', 900, 1200, 'proprio'),
    op('Energy Wave', 'ataque', 170, 3, 'dano', 362, 659, 'area'),
    op('Great Energy Beam', 'ataque', 110, 2, 'dano', 329, 527, 'area'),
    op('Great Fire Wave', 'ataque', 120, 1, 'dano', 266, 384, 'area'),
    op('Hell\'s Core', 'ataque', 1100, 19, 'dano', 725, 989, 'area'),
    op('Energy Strike', 'ataque', 20, 0, 'dano', 166, 223, 'unico'),
    op('sudden death rune', 'runa', null, 0, 'dano', 397, 599, 'unico'),
    op('Magic Shield', 'suporte', 50, 100, 'escudo', 0, 0, 'proprio'),
] };
const BARRA_SORC = [{ nome: 'Ultimate Healing', gatilho: 55 }, { nome: 'Energy Wave' }, { nome: 'Great Energy Beam' }, { nome: 'Great Fire Wave' }];
const FICHA = { mana: 9000, regenVez: 90 };

t('pvpEhAtaque/pvpPorLanc: ataque e runa de dano contam; cura e escudo não; área vale 2 alvos', () => {
    assert(M.pvpEhAtaque(SORC.opcoes[1]) && M.pvpEhAtaque(SORC.opcoes[6]));
    assert(!M.pvpEhAtaque(SORC.opcoes[0]) && !M.pvpEhAtaque(SORC.opcoes[7]));
    assert.strictEqual(M.pvpMedia(SORC.opcoes[1]), 510.5);
    assert.strictEqual(M.pvpPorLanc(SORC.opcoes[1]), 1021);
    assert.strictEqual(M.pvpPorLanc(SORC.opcoes[5]), 194.5);
});
t('pvpDanoBarra: recarga em vezes ("fica N vezes fora") — Energy Wave de recarga 3 sai 1 vez a cada 4', () => {
    const d = M.pvpDanoBarra([SORC.opcoes[1]], { mana: 1e6, regenVez: 0 }, { vezes: 12 });
    assert.strictEqual(d.usos['Energy Wave'], 3); assert.strictEqual(d.golpes, 9);
});
t('pvpDanoBarra: a 1ª tecla pronta e com mana; sem mana passa à seguinte; runa não gasta mana', () => {
    const d = M.pvpDanoBarra([SORC.opcoes[1], SORC.opcoes[6]], { mana: 170, regenVez: 0 }, { vezes: 4 });
    assert.deepStrictEqual(d.usos, { 'Energy Wave': 1, 'sudden death rune': 3 });
    const sem = M.pvpDanoBarra([SORC.opcoes[1]], { mana: 100, regenVez: 0 }, { vezes: 5 });
    assert.strictEqual(sem.total, 0); assert.strictEqual(sem.golpes, 5);
});
t('pvpDanoBarra: regeneração devolve a mana a cada vez, sem passar do máximo', () => {
    const d = M.pvpDanoBarra([SORC.opcoes[5]], { mana: 40, regenVez: 10 }, { vezes: 10 });
    // 40 → 20 (+10=30) → 10 (+10=20) → 0 (+10=10) → falta (+10=20) → 0 …
    assert(d.usos['Energy Strike'] >= 5 && d.usos['Energy Strike'] <= 6, JSON.stringify(d.usos));
});
t('pvpSugerirBarra: a cura do dono fica na mesma tecla com o gatilho; a runa tapa a vez em que as 3 ondas recarregam', () => {
    const s = M.pvpSugerirBarra(SORC, BARRA_SORC, FICHA);
    assert(!s.igual, 'devia sugerir');
    assert.deepStrictEqual(s.slots[0], { nome: 'Ultimate Healing', gatilho: 55 });
    const nomes = s.slots.map(x => x && x.nome);
    assert(nomes.includes('sudden death rune'), nomes.join(' | '));
    assert(s.ganhoPct >= 3 && s.total > s.totalAtual);
    assert.deepStrictEqual(nomes.slice(1, 3), ['Energy Wave', 'Great Energy Beam'], 'mais dano por lançamento primeiro');
});
t('pvpSugerirBarra: ganho abaixo de 3 % = fica a barra do dono; sem nenhum ataque = fica', () => {
    const s0 = M.pvpSugerirBarra(SORC, BARRA_SORC, FICHA);
    const s1 = M.pvpSugerirBarra(SORC, s0.slots, FICHA);
    assert(s1.igual, 'a barra sugerida não deve ser trocada de novo');
    const so = M.pvpSugerirBarra({ vocacao: 'SORCERER', opcoes: [SORC.opcoes[0]] }, [{ nome: 'Ultimate Healing', gatilho: 50 }, null, null, null], FICHA);
    assert(so.igual);
    assert(M.pvpSugerirBarra(null, null, FICHA).igual);
});
t('pvpSugerirBarra: suporte do dono (Magic Shield) também fica', () => {
    const s = M.pvpSugerirBarra(SORC, [{ nome: 'Ultimate Healing', gatilho: 55 }, { nome: 'Magic Shield' }, { nome: 'Energy Strike' }, null], FICHA);
    assert.strictEqual(s.slots[1].nome, 'Magic Shield');
    assert(!s.slots.slice(2).some(x => x && x.nome === 'Energy Strike'), 'o strike fraco sai');
});
t('pvpChecar: o preset padrão de 22/12 (sem itens e sem munição) acusa os 4 e o Paladino', () => {
    const pr = { id: 'padrao', padrao: true, itens: {}, municao: {}, slots: { KNIGHT: [null, null, null, null], PALADIN: [], SORCERER: BARRA_SORC, DRUID: [] } };
    const r = M.pvpChecar(pr, [SORC]);
    assert.strictEqual(r.filter(i => i.chave === 'itens').length, 4);
    assert(r.some(i => i.chave === 'municao' && i.nivel === 'erro'));
    assert(!r.some(i => i.voc === 'SORCERER' && i.chave === 'cura'), 'Feiticeiro tem cura');
    assert(r.some(i => i.voc === 'KNIGHT' && i.chave === 'teclas' && /4 teclas vazias/.test(i.txt)));
    const ok = M.pvpChecar(Object.assign({}, pr, { itens: { KNIGHT: { head: 'x', armor: 'x', legs: 'x', boots: 'x', weapon: 'x', ring: 'x' }, PALADIN: { head: 'x', armor: 'x', legs: 'x', boots: 'x', weapon: 'x', ring: 'x' }, SORCERER: { head: 'x', armor: 'x', legs: 'x', boots: 'x', weapon: 'x', ring: 'x' }, DRUID: { head: 'x', armor: 'x', legs: 'x', boots: 'x', weapon: 'x', ring: 'x' } }, municao: { arrow: 'crystalline arrow', bolt: 'spectral bolt' } }), [SORC]);
    assert(!ok.some(i => i.chave === 'itens' || i.chave === 'municao'));
    assert.strictEqual(M.pvpChecar(null, [])[0].chave, 'preset');
    assert(M.pvpChecar(Object.assign({}, pr, { slots: { SORCERER: [{ nome: 'Sumiu' }] } }), [SORC]).some(i => /Sumiu não está/.test(i.txt)));
});
t('pvpMelhorMunicao: a de mais ataque de alvo único e a de área, por tipo (lista real de 22/12)', () => {
    const m = M.pvpMelhorMunicao({
        arrow: [{ nome: 'arrow', ataque: 25, area: false }, { nome: 'burst arrow', ataque: 27, area: true }, { nome: 'crystalline arrow', ataque: 65, area: false }, { nome: 'diamond arrow', ataque: 37, area: true }],
        bolt: [{ nome: 'bolt', ataque: 30, area: false }, { nome: 'drill bolt', ataque: 56, area: false }, { nome: 'spectral bolt', ataque: 78, area: false }],
    });
    assert.strictEqual(m.arrow.nome, 'crystalline arrow'); assert.strictEqual(m.bolt.nome, 'spectral bolt');
    assert.strictEqual(m.arrowArea.nome, 'diamond arrow'); assert.strictEqual(m.boltArea, null);
    assert.strictEqual(M.pvpMelhorMunicao(null).arrow, null);
});
t('pvpPortaTxt: aberta, fechada (abre em… e horário 20:00–21:00) e sem temporada', () => {
    const h = () => '20:00';
    assert.strictEqual(M.pvpPortaTxt(null, 0), 'situação da Ranqueada ainda não lida');
    assert(/^ABERTA até 21:00/.test(M.pvpPortaTxt({ fase: 'aberta', fechaEm: 1 }, 0, () => '21:00')));
    const f = M.pvpPortaTxt({ fase: 'fechada', abreEm: 90 * 60000, horario: { dias: [], abre: 1200, fecha: 1260 }, temporada: { numero: 1, fimMs: 3 * 86400000 } }, 0, h);
    assert(/abre em 1h 30min \(20:00\)/.test(f), f); assert(/fila das 20:00 às 21:00/.test(f), f); assert(/temporada 1 \(acaba em 3d 0h 0min\)/.test(f), f);
    assert.strictEqual(M.pvpPortaTxt({ fase: 'sem_temporada' }, 0), 'sem temporada agora');
});

t('2.99.10: a barra sugerida leva no máximo UMA magia grande (o jogo recusa a segunda)', () => {
    const o = (nome, min, max) => ({ nome, grupo: 'ataque', mana: 100, recarga: nome.length > 11 ? 19 : 1, numeros: { tipo: 'dano', min, max, alvo: 'area' } });
    const S = { opcoes: [o("Hell's Core", 725, 989), o('Rage of the Skies', 700, 950), o('Energy Wave', 362, 659), o('Fire Wave', 266, 384), o('Strike', 166, 223)] };
    const b = M.pvpSugerirBarra(S, [null, null, null, null], { mana: 9000, regenVez: 90 }).slots.map(x => x && x.nome);
    assert.strictEqual(b.filter(x => /Core|Rage/.test(x)).length, 1); assert(!b.includes(null), b.join());
});
t('2.99.10: preset com poucas peças ou com um só tipo de munição vira aviso', () => {
    const c = ['a', 'a', 'a', 'a'].map(nome => ({ nome })), um = { ring: 'x' };
    const k = M.pvpChecar({ itens: { KNIGHT: um, PALADIN: um, SORCERER: um, DRUID: um }, municao: { bolt: 'x' }, slots: { KNIGHT: c, PALADIN: c, SORCERER: c, DRUID: c } }, []);
    assert.strictEqual(k.filter(i => i.chave === 'itens').length, 4); assert(k.some(i => i.chave === 'municao'));
});
t('2.99.10: a Sobrevivência não recomeça durante a Guild War (preparação ou tela aberta) e volta depois', () => {
    const a = src.indexOf('    const emGuerra = ()'), f = src.slice(a, src.indexOf('\n    const SV_COR', a)), J = 'sobrevivencia-fim-jogar-de-novo';
    assert(a > 0, 'emGuerra não encontrado');
    const roda = (guerra, cam) => { let q = null; require('vm').runInNewContext(f + ';svRecomecar()', { ARENA: { ligado: true, guerra }, Date, ler: () => [], setTimeout() {}, document: { hidden: false, querySelectorAll: () => [], querySelector: x => { const id = /"(.*?)"/.exec(x)[1]; return cam.includes(id) ? { click() { q = id; } } : null; } } }); return q; };
    const n = Date.now();
    assert.strictEqual(roda({ preparacaoEm: n - 1, fimEm: n + 9e5 }, [J]), null);
    assert.strictEqual(roda(null, [J, 'guerra-camada']), null);
    assert.strictEqual(roda({ preparacaoEm: n + 9e5, fimEm: n + 9e6 }, [J]), J);
});

console.log(`${n} testes ok` + (process.exitCode ? ' · FALHARAM' : ''));
