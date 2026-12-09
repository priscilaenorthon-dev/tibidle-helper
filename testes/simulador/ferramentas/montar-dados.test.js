'use strict';
/*
 * Confere a base gerada por montar-dados.js (dados/*.json) e os leitores de Lua/HTML com trechos fixos.
 * Node puro: node testes/simulador/ferramentas/montar-dados.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const md = require('./montar-dados.js');

const DADOS = path.resolve(__dirname, '..', 'dados');
let ok = 0;
function teste(nome, fn) {
  try { fn(); ok++; console.log('ok -', nome); } catch (e) { console.error('FALHOU -', nome, '\n', e.message); process.exitCode = 1; }
}
const chave = (s) => String(s || '').trim().toLowerCase();
const ler = (f) => JSON.parse(fs.readFileSync(path.join(DADOS, f), 'utf8'));

// ---------------------------------------------------------------- leitores (sem depender do cache)

teste('lê ataques Lua do Canary (Demon)', () => {
  const src = `local mType = Game.createMonsterType("Demon")
monster.attacks = {
	{ name = "melee", interval = 2000, chance = 100, minDamage = 0, maxDamage = -500 },
	-- comentário { com chave }
	{ name = "combat", interval = 2000, chance = 20, type = COMBAT_FIREDAMAGE, minDamage = -150, maxDamage = -250, range = 7, radius = 7, shootEffect = CONST_ANI_FIRE, effect = CONST_ME_FIREAREA, target = true },
	{ name = "combat", interval = 2000, chance = 10, type = COMBAT_LIFEDRAIN, minDamage = -300, maxDamage = -480, length = 8, spread = 0, target = false },
	{ name = "melee", interval = 2000, chance = 100, minDamage = 0, maxDamage = -80, condition = { type = CONDITION_POISON, totalDamage = 55, interval = 4000 } },
}`;
  const m = md.lerMonstroCanary(src);
  assert.strictEqual(m.nome, 'Demon');
  assert.strictEqual(m.ataques.length, 4);
  const fogo = md.ataqueBruto(m.ataques[1]);
  assert.deepStrictEqual([fogo.tipo, fogo.min, fogo.max, fogo.range], ['fire', 150, 250, 7]);
  assert.deepStrictEqual(md.formaDe(fogo), { tipo: 'alvoComRaio', raio: 7 });
  assert.deepStrictEqual(md.formaDe(md.ataqueBruto(m.ataques[2])), { tipo: 'linha', comprimento: 8, abertura: 0 });
  assert.deepStrictEqual(md.ataqueBruto(m.ataques[3]).condicao, { tipo: 'poison', totalDano: 55, intervaloMs: 4000 });
});

teste('lê áreas AREA_* e magia de monstro com matriz local', () => {
  const areas = md.lerAreas('AREA_WAVE4 = {\n\t{ 1, 1, 1, 1, 1 },\n\t{ 0, 1, 1, 1, 0 },\n\t{ 0, 0, 3, 0, 0 },\n}\n');
  assert.deepStrictEqual(areas.AREA_WAVE4[2], [0, 0, 3, 0, 0]);
  const mg = md.lerMagiaCanary(`combat:setParameter(COMBAT_PARAM_TYPE, COMBAT_LIFEDRAINDAMAGE)
arr = {
	{ 0, 1, 0 },
	{ 0, 3, 0 },
}
local area = createCombatArea(arr)
spell:name("souleater wave")
spell:needDirection(true)`, areas);
  assert.strictEqual(mg.nome, 'souleater wave');
  assert.ok(mg.direcional);
  assert.deepStrictEqual(mg.matriz, [[0, 1, 0], [0, 3, 0]]);
});

teste('lê a tabela de caçadas da wiki (lure com sorteio)', () => {
  const html = '<h3 id="todas-as-cacadas">Todas</h3><h4>Zao</h4><table><tbody>' +
    '<tr><td>Lizard Chosen&#x27;s Dojo</td><td>80</td><td>200</td><td>A · B</td><td>2–3 · 4–5 · 6–7 · 8</td></tr></tbody></table><h3>fim</h3>';
  const [c] = md.lerWikiCacadas(html);
  assert.strictEqual(c.nome, "Lizard Chosen's Dojo");
  assert.strictEqual(c.ilha, 'Zao');
  assert.deepStrictEqual(c.lure, [{ min: 2, max: 3 }, { min: 4, max: 5 }, { min: 6, max: 7 }, { min: 8, max: 8 }]);
});

// ---------------------------------------------------------------- base gerada

if (!fs.existsSync(path.join(DADOS, 'monstros.json'))) {
  console.log('dados/ ainda não gerados — rode montar-dados.js; pulando os testes da base');
} else {
  const M = ler('monstros.json').monstros;
  const C = ler('cacadas.json').cacadas;
  const G = ler('magias.json').magias;
  const achar = (m, f) => m.ataques.filter(f);

  teste('Fury: fogo e morte em linha 8/3, morte raio 4, morte no alvo a 7', () => {
    const f = M.fury;
    assert.strictEqual(f.hp, 4100);
    assert.strictEqual(f.xp, 250);
    assert.strictEqual(f.elements.fire, 100);
    assert.strictEqual(f.elements.death, -10);
    const linhaFogo = achar(f, (a) => a.tipo === 'fire' && a.forma.tipo === 'linha');
    assert.strictEqual(linhaFogo.length, 1);
    assert.deepStrictEqual(linhaFogo[0].forma, { tipo: 'linha', comprimento: 8, abertura: 3 });
    assert.deepStrictEqual([linhaFogo[0].min, linhaFogo[0].max, linhaFogo[0].chance], [200, 300, 10]);
    const linhaMorte = achar(f, (a) => a.tipo === 'death' && a.forma.tipo === 'linha');
    assert.deepStrictEqual([linhaMorte[0].min, linhaMorte[0].max, linhaMorte[0].chance], [120, 500, 5]);
    const raio = achar(f, (a) => a.tipo === 'death' && a.forma.tipo === 'raio');
    assert.deepStrictEqual(raio[0].forma, { tipo: 'raio', raio: 4 });
    const alvo = achar(f, (a) => a.tipo === 'death' && a.forma.tipo === 'alvo');
    assert.strictEqual(alvo[0].alcance, 7);
    assert.deepStrictEqual([alvo[0].min, alvo[0].max], [125, 250]);
    const melee = achar(f, (a) => a.nome === 'melee')[0];
    assert.deepStrictEqual([melee.min, melee.max, melee.alcance, melee.forma.tipo], [140, 410, 1, 'melee']);
    assert.ok(f.ataques.every((a) => a.fonte === 'sv' && a.fonteDano === 'sv'));
  });

  teste('Demon: fogo em círculo 7 no alvo (alcance 7), gfbfisico do Tibidle em matriz', () => {
    const d = M.demon;
    assert.strictEqual(d.hp, 8200);
    const fogo = achar(d, (a) => a.tipo === 'fire' && a.max > 0)[0];
    assert.deepStrictEqual(fogo.forma, { tipo: 'alvoComRaio', raio: 7 });
    assert.strictEqual(fogo.alcance, 7);
    assert.deepStrictEqual([fogo.min, fogo.max, fogo.chance], [150, 350, 20]);
    const gfb = achar(d, (a) => a.nome === 'gfbfisico')[0];
    assert.strictEqual(gfb.forma.tipo, 'matriz');
    assert.strictEqual(gfb.forma.direcional, true);
    assert.deepStrictEqual([gfb.tipo, gfb.min, gfb.max, gfb.chance], ['physical', 240, 440, 100]);
    // o Tibidle tirou o feixe de lifedrain do Canary
    assert.strictEqual(achar(d, (a) => a.tipo === 'lifedrain').length, 0);
    assert.ok(d.ataques.every((a) => a.min <= a.max && a.min >= 0));
  });

  teste('Juggernaut: dano da wiki, forma do Canary e largeredring em matriz', () => {
    const j = M.juggernaut;
    assert.deepStrictEqual([j.hp, j.xp], [9000, 145]);
    assert.strictEqual(j.fontes.base, 'wiki');
    assert.ok(/juggernaut\.lua$/.test(j.fontes.canary));
    const melee = achar(j, (a) => a.nome === 'melee')[0];
    assert.deepStrictEqual([melee.min, melee.max, melee.fonteDano], [220, 770, 'wiki']);
    const pedra = achar(j, (a) => a.nome === 'combat' && a.tipo === 'physical')[0];
    assert.deepStrictEqual([pedra.forma.tipo, pedra.alcance, pedra.min, pedra.max], ['alvo', 7, 310, 780]);
    const anel = achar(j, (a) => a.nome === 'largeredring')[0];
    assert.strictEqual(anel.forma.tipo, 'matriz');
    assert.strictEqual(anel.forma.direcional, false);
  });

  teste('Shadow Nexus (222): 6 criaturas, lure 3/5/7/8, todas com ataques e forma', () => {
    const h = C[222];
    assert.strictEqual(h.nome, 'Shadow Nexus');
    assert.strictEqual(h.ilha, 'the_inquisition');
    assert.deepStrictEqual(h.lure.map((l) => [l.min, l.max]), [[3, 3], [5, 5], [7, 7], [8, 8]]);
    assert.strictEqual(h.lureConfere, true);
    const nomes = h.monstros.map((m) => m.nome).sort();
    assert.deepStrictEqual(nomes, ['Angry Demon', 'Demon', 'Fury', 'Hellhound', 'Juggernaut', 'Undead Dragon']);
    for (const m of h.monstros) {
      const mm = M[m.chave];
      assert.ok(mm, 'sem dados: ' + m.nome);
      assert.strictEqual(mm.hp, m.vida, m.nome + ' hp');
      assert.strictEqual(mm.xp, m.xp, m.nome + ' xp');
      assert.ok(m.peso > 0);
      assert.ok(mm.ataques.length >= 3, m.nome + ' ataques');
      assert.ok(mm.ataques.some((a) => a.nome === 'melee'), m.nome + ' melee');
      for (const a of mm.ataques) {
        assert.ok(a.forma, `${m.nome}/${a.nome} sem forma`);
        assert.ok(a.chance > 0 && a.intervaloMs > 0, `${m.nome}/${a.nome} ritmo`);
      }
      assert.ok(mm.cacadas.includes(222));
      // o card da caçada lista cada elemento que os ataques causam
      for (const d of m.dano) assert.ok(mm.ataques.some((a) => a.tipo === d.tipo && a.max === d.max), `${m.nome} ${d.tipo} ${d.max}`);
    }
    const ud = M['undead dragon'];
    assert.ok(ud.ataques.some((a) => a.tipo === 'lifedrain' && a.forma.tipo === 'raio' && a.forma.raio === 3));
    const hh = M.hellhound;
    assert.strictEqual(hh.ataques.filter((a) => a.forma.tipo === 'linha' && a.forma.comprimento === 8).length, 3);
    // a chave cai por tempo (chaveDrop), não por chance: vem no loot com chance 0
    assert.ok(h.loot.length > 0 && h.loot.every((l) => l.chance > 0 || chave(l.nome) === chave(h.chaveDrop.item)));
    assert.deepStrictEqual(h.loot.find((l) => l.nome === 'heavy mace').de, [{ monstro: 'Juggernaut', chanceWiki: 280, maxQtd: 1 }]);
  });

  teste('caçadas: todas com lure e monstros resolvidos; sorteio da wiki preservado', () => {
    const ids = Object.keys(C);
    assert.strictEqual(ids.length, 135);
    for (const id of ids) {
      const h = C[id];
      assert.ok(h.lure.length >= 1 && h.lure.length === h.maxLure || h.lureDinamica, h.nome + ' lure');
      for (const m of h.monstros) assert.ok(M[m.chave], `${h.nome}: ${m.nome}`);
    }
    assert.ok(ids.some((id) => C[id].lure.some((l) => l.max > l.min)), 'nenhuma caçada com sorteio');
  });

  teste('magias: fórmula, recarga e matriz da área', () => {
    const r = G['rage of the skies'];
    assert.ok(r && r.formula && r.formula.max);
    assert.strictEqual(r.mana, 600);
    assert.strictEqual(r.recargaMs, 40000);
    assert.strictEqual(r.area, 'AREA_CIRCLE6X6');
    assert.ok(Array.isArray(r.areaMatriz) && r.areaMatriz.length === 13);
    const b = G.berserk;
    assert.ok(b.precisaArma && b.bloqueiaArmadura);
  });

  teste('formato dos ataques: dano positivo e forma conhecida', () => {
    const formas = new Set(['melee', 'alvo', 'raio', 'alvoComRaio', 'linha', 'matriz', 'cadeia']);
    for (const m of Object.values(M)) {
      for (const a of m.ataques) {
        assert.ok(a.min >= 0 && a.max >= a.min, `${m.nome}/${a.nome} ${a.min}-${a.max}`);
        assert.ok(['sv', 'canary', 'wiki'].includes(a.fonte));
        assert.ok(a.forma === null || formas.has(a.forma.tipo), `${m.nome}/${a.nome} forma ${a.forma && a.forma.tipo}`);
        if (a.forma === null) assert.strictEqual(a.areaWiki, 'area');
      }
    }
  });
}

console.log(`${ok} testes ok`);
