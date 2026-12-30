// Roda: node testes/boss-comunidade.test.js
// 2.68.0 — setup de boss da comunidade (SETUPS_BOSS, bloco @@BOSS-PADRAO) convertido pelo dcConfigDe do @@DISCORD: o
// Beelzebub do Guiguinhas ("BELZEBU ATÉ 20K", mural do jogo, 29/11) entra no lugar do padrão forte quando o dono escolhe.
const fs = require('fs'), path = require('path'), assert = require('assert');
/* 2.73.0 — os testes deste arquivo travam a lista de cada varredura antiga: rodam SEM o lote do mural de 01/12 (o lote novo é conferido em
 * testes/mural-2-73.test.js) */
const src = fs.readFileSync(path.join(__dirname, '..', 'tibidle-helper.user.js'), 'utf8')
    .replace(/,?\n {8}\/\* 2\.73\.0 — TODOS OS SETUPS DO MURAL[\s\S]*?(?=\n {4}\];)/, '').replace(/,?\n {8}\/\* 2\.73\.0 — elites do mural[\s\S]*?(?=\n {4}\];)/, '');
const trecho = (a, b) => { const i = src.indexOf(a), f = src.indexOf(b); assert(i > 0 && f > i, 'marcador ausente: ' + a); return src.slice(i, f); };
const D = new Function(trecho('/* @@DISCORD-INICIO', '/* @@DISCORD-FIM */') + '\nreturn { dcConfigDe, dcResumo, dcNomesUsados, SETUPS_DISCORD };')();
const B = new Function(trecho('/* @@BOSS-PADRAO-INICIO', '/* @@BOSS-PADRAO-FIM */') + '\nreturn { SETUPS_BOSS, bossSetupsDe, bossSetupEscolhido, bossSetupChave, bossFormacaoPassos };')();
let n = 0;
const t = (nome, fn) => { try { fn(); n++; console.log('ok  ', nome); } catch (e) { console.log('FAIL', nome, '\n   ', e.message); process.exitCode = 1; } };

const le = f => JSON.parse(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
const SPELLS = le('testes/fixtures/spells.json').magias, POTIONS = le('testes/fixtures/potions.json').pocoes;
const POCOES_CAT = POTIONS.health.concat(POTIONS.mana);
const NOMES_POCOES = POCOES_CAT.map(p => p.name);
const ctx = (nivel) => ({ nivel, magias: SPELLS, pocoes: NOMES_POCOES, pocoesCat: POCOES_CAT });
const VOCS = ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID'];
const BZ = B.SETUPS_BOSS.find(s => s.id === 'beelzebub-guiguinhas');

t('SETUPS_BOSS: ids únicos, campos, e todo nome existe no catálogo real e é da vocação em que está', () => {
    const ids = new Set();
    for (const s of B.SETUPS_BOSS) { assert(s.id && !ids.has(s.id), 'id: ' + s.id); ids.add(s.id); assert(s.boss && s.autor && s.titulo && s.chars && s.fonte, 'campos: ' + s.id); }
    const conhecidos = new Set(SPELLS.map(m => m.name).concat(NOMES_POCOES));
    assert.deepStrictEqual(D.dcNomesUsados(B.SETUPS_BOSS).filter(x => !conhecidos.has(x)), []);
    const CAT = { KNIGHT: 'knight', PALADIN: 'paladin', SORCERER: 'sorcerer', DRUID: 'druid' }, erros = [];
    for (const s of B.SETUPS_BOSS) for (const [voc, ch] of Object.entries(s.chars)) {
        for (const nome of [].concat((ch.ataque || []).map(a => a[0]), (ch.defesa || []).map(d => d[0]), ch.suporte || [])) {
            const m = SPELLS.find(x => x.name === nome); if (!m) continue;
            const vs = (m.vocations || []).map(v => String(v).toLowerCase());
            if (vs.length && !vs.some(v => v.includes(CAT[voc]))) erros.push(`${s.id} ${voc}: ${nome}`);
        }
    }
    assert.deepStrictEqual(erros, []);
});

t('Beelzebub do Guiguinhas monta a barra dos 4 sem aviso nos níveis das contas (245, 250, 258)', () => {
    assert(BZ, 'setup beelzebub-guiguinhas');
    for (const nivel of [245, 250, 258]) for (const voc of VOCS) {
        const r = D.dcConfigDe(BZ, voc, null, ctx(nivel));
        assert(r.cfg, voc); assert.deepStrictEqual(r.avisos, [], `${nivel} ${voc}: ${r.avisos.join('; ')}`);
        assert.strictEqual(r.cfg.skills.filter(Boolean).length, 4, voc + ' 4 ataques');
    }
});

t('o que faz gastar menos: mana desligada em 3, Druida Strong Mana ≤5, nenhum suporte (nem por cima da barra da caçada), flecha comum', () => {
    /* a barra que estava antes (a da caçada, com suportes e mana alta) não pode sobrar */
    const antes = { heals: [{ name: 'Ultimate Health Potion', percent: 45 }], manaPotion: { name: 'Great Mana Potion', percent: 40 }, skills: ['Fierce Berserk'], minCreatures: { 'Fierce Berserk': 4 }, supports: ['Protector', 'Magic Shield'], ammo: 'burst arrow' };
    const cfg = {}; for (const voc of VOCS) cfg[voc] = D.dcConfigDe(BZ, voc, antes, ctx(250)).cfg;
    for (const voc of ['KNIGHT', 'PALADIN', 'SORCERER']) assert.strictEqual(cfg[voc].manaPotion.percent, 0, voc + ' mana');
    assert.deepStrictEqual(cfg.DRUID.manaPotion, { name: 'Strong Mana Potion', percent: 5 });
    for (const voc of VOCS) assert.deepStrictEqual(cfg[voc].supports, [null, null], voc + ' suportes');
    assert.strictEqual(cfg.PALADIN.ammo, 'arrow');
    assert.strictEqual(cfg.KNIGHT.ammo, 'burst arrow', 'quem o post não fala da munição fica com a sua (o Cavaleiro nem usa)');
    assert.deepStrictEqual(cfg.KNIGHT.heals.map(h => h.name + '≤' + h.percent), ['Supreme Health Potion≤20', 'Wound Cleansing≤60', 'Intense Wound Cleansing≤30']);
    assert.deepStrictEqual(cfg.DRUID.heals.map(h => h.name), ['Health Potion', 'Ultimate Healing', 'Mass Healing', 'Heal Friend']);
    assert(!cfg.SORCERER.skills.includes('sudden death rune'), 'Beelzebub resiste 50 % a morte');
    assert(cfg.DRUID.skills.every(s => /Ice|avalanche/.test(s)), 'Druida todo de gelo: ' + cfg.DRUID.skills);
    assert.match(D.dcResumo(BZ, 'DRUID'), /Strong Mana Potion ≤5 %/);
});

t('escolha por boss: nome sem maiúsculas; id que sumiu = padrão forte; chave comum por boss', () => {
    assert.deepStrictEqual(B.bossSetupsDe('Beelzebub').map(s => s.id), ['beelzebub-guiguinhas']);
    assert.deepStrictEqual(B.bossSetupsDe('  beelzebub ').map(s => s.id), ['beelzebub-guiguinhas']);
    assert.deepStrictEqual(B.bossSetupsDe('Arquivo inexistente'), []);
    assert.deepStrictEqual(B.bossSetupsDe(null), []);
    assert.strictEqual(B.bossSetupEscolhido('beelzebub', 'apagado-da-lista'), null);
    assert.strictEqual(B.bossSetupEscolhido('Dracola', 'beelzebub-guiguinhas'), null, 'o id de outro boss não vale');
    assert.strictEqual(B.bossSetupEscolhido('beelzebub', 'beelzebub-guiguinhas').autor, 'Guiguinhas');
    assert.strictEqual(B.bossSetupChave('Beelzebub'), 'boss_setup_beelzebub');
});

t('2.68.1 o Guiguinhas é AUTOMÁTICO no Beelzebub (nada guardado); "padrao" guardado = o dono escolheu o padrão forte; os outros bosses do mural nunca entram sozinhos', () => {
    assert.strictEqual(B.bossSetupEscolhido('beelzebub', null).id, 'beelzebub-guiguinhas');
    assert.strictEqual(B.bossSetupEscolhido('Beelzebub', undefined).id, 'beelzebub-guiguinhas');
    assert.strictEqual(B.bossSetupEscolhido('beelzebub', 'padrao'), null);
    assert.deepStrictEqual(B.SETUPS_BOSS.filter(s => s.padrao).map(s => s.id), ['beelzebub-guiguinhas'], 'só o testado é automático');
    for (const nome of new Set(B.SETUPS_BOSS.map(s => s.boss))) if (nome !== 'beelzebub') assert.strictEqual(B.bossSetupEscolhido(nome, null), null, nome);
    assert(B.bossSetupsDe('Countess Sorrow').length && B.bossSetupsDe('The Inquisitor').length === 2 && B.bossSetupsDe('Jaul').length === 2, 'elites e bosses do mural na lista');
});

t('2.68.1 mural: todo setup de boss monta a barra no nível do post sem slot pulado; formação nas caixas; ⚠ quando o Druida fica a 4 casas', () => {
    const erros = [];
    for (const s of B.SETUPS_BOSS) {
        for (const voc of VOCS) { const r = D.dcConfigDe(s, voc, null, ctx(Math.max(s.nivel, 100))); if (r.cfg) r.avisos.filter(a => /pulado|não está no catálogo/.test(a)).forEach(a => erros.push(`${s.id} ${voc}: ${a}`)); }
        if (s.formacao) {
            for (const [v, p] of Object.entries(s.formacao)) if (!(Math.abs(p[0]) >= 2 && Math.abs(p[0]) <= 4 && Math.abs(p[1]) <= 1)) erros.push(`${s.id} ${v} fora das caixas ${p}`);
            const d = s.formacao.DRUID, longe = d && Math.max(Math.abs(d[0]), Math.abs(d[1])) > 3;
            if (longe !== /Druida fica a 4 casas/.test(s.obs || '')) erros.push(`${s.id}: aviso do Druida a 4 casas`);
        }
    }
    assert.deepStrictEqual(erros, []);
});

t('formação: da caçada (P −2,0 · D −3,0 · F −4,0) para a do Guiguinhas move só Paladino e Feiticeiro, sem casa ocupada', () => {
    const passos = B.bossFormacaoPassos({ PALADIN: '-2,0', DRUID: '-3,0', SORCERER: '-4,0' }, BZ.formacao);
    assert.deepStrictEqual(passos.map(p => p[0]).sort(), ['PALADIN', 'SORCERER']);
    /* e de volta */
    const volta = B.bossFormacaoPassos({ PALADIN: '-2,1', DRUID: '-3,0', SORCERER: '-3,-1' }, { PALADIN: [-2, 0], DRUID: [-3, 0], SORCERER: [-4, 0] });
    assert.deepStrictEqual(volta.map(p => p[0] + ' ' + p[1].join(',')).sort(), ['PALADIN -2,0', 'SORCERER -4,0']);
    assert.deepStrictEqual(B.bossFormacaoPassos({ PALADIN: '-2,1', DRUID: '-3,0', SORCERER: '-3,-1' }, BZ.formacao), [], 'já está = ninguém move');
});

t('formação: troca de casas (ciclo) passa por uma casa livre que não é destino; nunca manda para casa ocupada', () => {
    const atual = { DRUID: '-3,0', SORCERER: '-4,0', PALADIN: '-2,0' }, alvo = { DRUID: [-4, 0], SORCERER: [-3, 0], PALADIN: [-2, 0] };
    const passos = B.bossFormacaoPassos(atual, alvo);
    const pos = Object.assign({}, atual);
    for (const [v, p] of passos) {
        const k = p.join(',');
        assert(!Object.entries(pos).some(([w, s]) => w !== v && s === k), `${v} → ${k} ocupada`);
        pos[v] = k;
    }
    assert.deepStrictEqual(pos, { DRUID: '-4,0', SORCERER: '-3,0', PALADIN: '-2,0' });
    assert.strictEqual(passos.length, 3, 'um passa pela casa livre: ' + JSON.stringify(passos));
});

t('2.68.1 mural (caçadas): 23 posts em 16 mapas (+2 no Shadow Nexus na 2.69.1) acima do nível 50; o Helper fica ao lado (comPost); barra sem slot pulado no nível do post; aviso do Druida a 4 casas', () => {
    const mu = D.SETUPS_DISCORD.filter(s => /^mural-/.test(s.id));
    assert.strictEqual(mu.length, 91); // 2.99.9: + Vokim na Dream Talisman; 2.69.1: + GatteR e Padfoot no Shadow Nexus; 2.70.0: + 65 posts com sessão real (lote '2.70.0')
    assert.strictEqual(new Set(mu.map(s => s.huntId)).size, 46);
    const erros = [];
    for (const s of mu) {
        assert(s.hunt && s.huntId && s.autor && s.titulo && s.obs, s.id);
        assert(!/ContaB/i.test(s.autor), 'post da própria conta fica de fora');
        const no = D.SETUPS_DISCORD.find(x => x.id === 'helper-' + s.huntId);
        if (no && !no.comPost) erros.push(no.id + ' sem comPost');
        for (const voc of VOCS) { const r = D.dcConfigDe(s, voc, null, ctx(Math.max(Number(s.nivel) || 0, 100))); if (r.cfg) r.avisos.filter(a => /pulado|não está no catálogo/.test(a)).forEach(a => erros.push(s.id + ' ' + voc + ': ' + a)); }
        const d = s.formacao && s.formacao.DRUID, longe = !!d && Math.max(Math.abs(d[0]), Math.abs(d[1])) > 3;
        if (longe !== /Druida fica a 4 casas/.test(s.obs)) erros.push(s.id + ': aviso do Druida');
        for (const ch of Object.values(s.chars)) if (ch.municao) erros.push(s.id + ': munição do post entrou');
    }
    assert.deepStrictEqual(erros, []);
});

console.log(`\n${n} testes ok`);
