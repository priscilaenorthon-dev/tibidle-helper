#!/usr/bin/env node
'use strict';
/*
 * montar-dados.js — monta a base de dados do simulador de caçadas do Tibidle.
 *
 * Gera, em testes/simulador/dados/:
 *   monstros.json  — por nome em minúsculas: atributos, elementos, imunidades, curas e ataques com forma
 *   cacadas.json   — por id: nome, ilha, níveis, monstros (peso/vida/xp), lure → criaturas por turno, loot
 *   magias.json    — por nome em minúsculas: fórmula, mana, recargas, alcance, área (matriz) etc.
 *
 * Fontes (prioridade por ataque):
 *   1. sv   — catálogo da Sobrevivência (.playwright-mcp/sv-catalogos.json): dado exato do Tibidle, com forma
 *   2. wiki — https://play.tibidle.com/wiki/database: dano/chance oficiais, sem forma (só melee|area|target)
 *   3. canary — opentibiabr/canary (data-otservbr-global/monster/**): forma das áreas; o Tibidle troca o dano
 *   4. caçadas — https://play.tibidle.com/hunts/select + https://tibidle.com/wiki/cacadas (criaturas por turno)
 *   5. magias — https://play.tibidle.com/spells + wiki spells[] (areaMatrix)
 *
 * Uso:
 *   node montar-dados.js [--baixar] [--cache <dir>] [--sv <arquivo>]
 *     --baixar  baixa para o cache o que faltar (GETs públicos; a árvore do GitHub é 1 chamada só, guardada)
 *     --cache   diretório dos downloads brutos (padrão: env TIBIDLE_SIM_CACHE ou .playwright-mcp/sim-cache, fora do git)
 *     --sv      catálogo da Sobrevivência (padrão: <repo>/.playwright-mcp/sv-catalogos.json)
 *
 * Node puro, sem dependências.
 */
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..', '..');
const SAIDA = path.resolve(__dirname, '..', 'dados');
const CACHE_PADRAO = process.env.TIBIDLE_SIM_CACHE ||
  require('path').join(__dirname, '../../..', '.playwright-mcp', 'sim-cache');

const URL = {
  wiki: 'https://play.tibidle.com/wiki/database',
  hunts: 'https://play.tibidle.com/hunts/select',
  spells: 'https://play.tibidle.com/spells',
  wikiCacadas: 'https://tibidle.com/wiki/cacadas',
  arvore: 'https://api.github.com/repos/opentibiabr/canary/git/trees/main?recursive=1',
  raw: 'https://raw.githubusercontent.com/opentibiabr/canary/main/',
};
const PASTA_MONSTROS = /^data-otservbr-global\/monster\/.*\.lua$/;
const PASTA_MAGIAS_BICHO = /^data-otservbr-global\/scripts\/spells\/monster\/.*\.lua$/;
const ARQ_AREAS = 'data/scripts/lib/register_spells.lua';

// ---------------------------------------------------------------- utilidades

function args(argv) {
  const o = { baixar: false, cache: CACHE_PADRAO, sv: path.join(RAIZ, '.playwright-mcp', 'sv-catalogos.json') };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--baixar') o.baixar = true;
    else if (argv[i] === '--cache') o.cache = argv[++i];
    else if (argv[i] === '--sv') o.sv = argv[++i];
  }
  return o;
}
const lerJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const existe = (f) => { try { return fs.statSync(f).size > 0; } catch (e) { return false; } };
const chave = (s) => String(s || '').trim().toLowerCase();
const baseArquivo = (p) => p.split('/').pop().replace(/\.lua$/, '').replace(/_/g, ' ').toLowerCase();
const arqCanary = (cache, p) => path.join(cache, 'canary', p.replace(/\//g, '__'));

async function baixarUm(url, destino) {
  if (existe(destino)) return 'cache';
  const r = await fetch(url, { headers: { 'User-Agent': 'tibidle-sim-dados' } });
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, Buffer.from(await r.arrayBuffer()));
  return 'baixado';
}

async function emLotes(itens, n, fn) {
  const fila = itens.slice();
  const erros = [];
  await Promise.all(Array.from({ length: n }, async () => {
    while (fila.length) {
      const it = fila.shift();
      try { await fn(it); } catch (e) { erros.push(String(e.message || e)); }
    }
  }));
  return erros;
}

// ---------------------------------------------------------------- download

/** Nomes de criaturas que precisam do Canary (todas da wiki + sv) e nomes de magias de bicho. */
function nomesNecessarios(cache, svArq) {
  const sv = lerJson(svArq).catalogos;
  const wiki = lerJson(path.join(cache, 'wiki-database.json'));
  const criaturas = new Set(wiki.creatures.map((c) => chave(c.name)));
  for (const [k] of sv.monstersPorNome) criaturas.add(chave(k));
  const magias = new Set();
  const comuns = new Set(['melee', 'combat', 'condition', 'speed', 'outfit', 'invisible', 'drunk', 'strength']);
  for (const c of wiki.creatures) for (const a of c.attacks) if (!comuns.has(a.name)) magias.add(chave(a.name));
  for (const [, m] of sv.monstersPorNome) for (const a of m.attacks) if (!comuns.has(a.name)) magias.add(chave(a.name));
  return { criaturas, magias };
}

async function baixar(cache, svArq) {
  fs.mkdirSync(cache, { recursive: true });
  const fixos = [
    [URL.wiki, 'wiki-database.json'], [URL.hunts, 'hunts-select.json'], [URL.spells, 'spells.json'],
    [URL.wikiCacadas, 'wiki-cacadas.html'], [URL.arvore, 'canary-tree.json'],
  ];
  for (const [u, f] of fixos) console.log(f, await baixarUm(u, path.join(cache, f)));
  const arvore = lerJson(path.join(cache, 'canary-tree.json')).tree;
  const { criaturas, magias } = nomesNecessarios(cache, svArq);
  const alvos = [ARQ_AREAS];
  for (const e of arvore) {
    if (PASTA_MONSTROS.test(e.path) && criaturas.has(baseArquivo(e.path))) alvos.push(e.path);
    if (PASTA_MAGIAS_BICHO.test(e.path) && magias.has(baseArquivo(e.path))) alvos.push(e.path);
  }
  let n = 0;
  const erros = await emLotes(alvos, 8, async (p) => {
    if ((await baixarUm(URL.raw + p, arqCanary(cache, p))) === 'baixado') n++;
  });
  console.log(`canary: ${alvos.length} arquivos (${n} novos), ${erros.length} erros`);
  for (const e of erros) console.log('  ', e);
}


// ---------------------------------------------------------------- Lua (Canary)

/** Remove comentários Lua (-- linha e --[[ bloco ]]) sem mexer em strings simples. */
function semComentarios(src) {
  let out = '';
  for (let i = 0; i < src.length;) {
    const c = src[i];
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') j++; j++; }
      out += src.slice(i, j + 1); i = j + 1; continue;
    }
    if (c === '-' && src[i + 1] === '-') {
      if (src.startsWith('[[', i + 2)) { const f = src.indexOf(']]', i + 4); i = f < 0 ? src.length : f + 2; continue; }
      const f = src.indexOf('\n', i); i = f < 0 ? src.length : f; continue;
    }
    out += c; i++;
  }
  return out;
}

/** Tokens de uma tabela Lua literal. */
function tokens(src) {
  const t = [];
  const re = /\s*(?:(\{|\}|=|,|;)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(-?\d+(?:\.\d+)?)|([A-Za-z_][\w.:]*)|(\S))/gy;
  let m;
  while ((m = re.exec(src)) && m[0].length) {
    if (m[1]) t.push({ k: m[1] });
    else if (m[2]) t.push({ k: 'v', v: m[2].slice(1, -1) });
    else if (m[3]) t.push({ k: 'v', v: Number(m[3]) });
    else if (m[4]) t.push({ k: 'v', v: m[4] === 'true' ? true : m[4] === 'false' ? false : m[4] === 'nil' ? null : m[4], id: true });
    else t.push({ k: 'outro', v: m[5] });
  }
  return t;
}

/** Interpreta uma tabela Lua literal a partir de t[i] === '{'. Devolve [valor, próximo índice]. */
function tabela(t, i) {
  if (!t[i] || t[i].k !== '{') throw new Error('esperava {');
  i++;
  const arr = []; const obj = {}; let temObj = false;
  while (t[i] && t[i].k !== '}') {
    if (t[i].k === ',' || t[i].k === ';') { i++; continue; }
    let k = null;
    if (t[i].k === 'v' && t[i].id && t[i + 1] && t[i + 1].k === '=') { k = t[i].v; i += 2; }
    let v;
    if (t[i] && t[i].k === '{') [v, i] = tabela(t, i);
    else {
      // valor simples; expressões (ex.: 2 * 1000) viram texto — quem lê só aceita número
      const partes = [];
      let prof = 0;
      while (t[i] && (prof > 0 || (t[i].k !== ',' && t[i].k !== ';' && t[i].k !== '}'))) {
        if (t[i].k === 'outro' && t[i].v === '(') prof++;
        if (t[i].k === 'outro' && t[i].v === ')') prof--;
        partes.push(t[i++]);
      }
      if (!partes.length) throw new Error('valor vazio');
      v = partes.length === 1 ? partes[0].v : partes.map((p) => p.v).join(' ');
    }
    if (k) { obj[k] = v; temObj = true; } else arr.push(v);
  }
  if (temObj) { if (arr.length) obj._lista = arr; return [obj, i + 1]; }
  return [arr, i + 1];
}

/** Acha o `{` que termina o casamento de prefixoRe e devolve a tabela interpretada (ou null). */
function tabelaDepois(src, prefixoRe) {
  const m = prefixoRe.exec(src);
  if (!m) return null;
  const ini = src.indexOf('{', m.index + m[0].length - 1);
  let prof = 0; let fim = -1;
  for (let j = ini; j < src.length; j++) {
    const c = src[j];
    if (c === '"' || c === "'") { j++; while (j < src.length && src[j] !== c) { if (src[j] === '\\') j++; j++; } continue; }
    if (c === '{') prof++;
    else if (c === '}') { prof--; if (!prof) { fim = j; break; } }
  }
  if (fim < 0) return null;
  return tabela(tokens(src.slice(ini, fim + 1)), 0)[0];
}

/** Lê um arquivo de monstro do Canary: nome e lista de ataques. */
function lerMonstroCanary(src) {
  src = semComentarios(src);
  const nome = (/createMonsterType\(\s*"([^"]+)"/.exec(src) || [])[1] || null;
  let ataques = [];
  let erro = null;
  try {
    const t = tabelaDepois(src, /monster\.attacks\s*=\s*\{/);
    if (Array.isArray(t)) ataques = t;
    else if (t && t._lista) ataques = t._lista;
  } catch (e) { erro = e.message; }
  return { nome, erro, ataques: ataques.filter((a) => a && typeof a === 'object' && !Array.isArray(a)) };
}

/** Constantes AREA_* do register_spells.lua → matrizes. */
function lerAreas(src) {
  src = semComentarios(src);
  const areas = {};
  const re = /^(AREA[A-Z0-9_]*)\s*=\s*\{/gm;
  let m;
  while ((m = re.exec(src))) {
    try {
      const v = tabelaDepois(src.slice(m.index), /^AREA[A-Z0-9_]*\s*=\s*\{/);
      if (Array.isArray(v) && v.length && v.every(Array.isArray)) areas[m[1]] = v;
    } catch (e) { /* constante com expressão: ignora */ }
  }
  return areas;
}

/** Lê um script de magia de monstro do Canary (scripts/spells/monster). */
function lerMagiaCanary(src, areas) {
  src = semComentarios(src);
  const nome = (/spell:name\(\s*"([^"]+)"/.exec(src) || [])[1] || null;
  const tipo = (/COMBAT_PARAM_TYPE\s*,\s*(COMBAT_\w+)/.exec(src) || [])[1] || null;
  const condicao = (/Condition\(\s*(CONDITION_\w+)/.exec(src) || [])[1] || null;
  const direcional = /spell:needDirection\(\s*true/.test(src);
  const noAlvo = /spell:needTarget\(\s*true/.test(src);
  const alcance = Number((/spell:range\(\s*(\d+)/.exec(src) || [])[1]) || null;
  let matriz = null;
  const ca = /createCombatArea\(\s*([A-Za-z_]\w*)/.exec(src);
  if (ca) {
    if (areas[ca[1]]) matriz = areas[ca[1]];
    else {
      try {
        const v = tabelaDepois(src, new RegExp('(?:^|[\\s;])(?:local\\s+)?' + ca[1] + '\\s*=\\s*\\{', 'm'));
        if (Array.isArray(v) && v.length && v.every(Array.isArray)) matriz = v;
      } catch (e) { /* sem matriz */ }
    }
  }
  let cadeia = null;
  const ch = /function\s+\w*[Cc]hain\w*\([^)]*\)[\s\S]*?return\s+(\d+)\s*,\s*(\d+)/.exec(src);
  if (ch && /CHAINVALUE/.test(src)) cadeia = { alvos: Number(ch[1]), distancia: Number(ch[2]) };
  return { nome, tipo, condicao, direcional, noAlvo, alcance, matriz, cadeia };
}

// ---------------------------------------------------------------- normalização

const ELEM = {
  COMBAT_PHYSICALDAMAGE: 'physical', COMBAT_ENERGYDAMAGE: 'energy', COMBAT_EARTHDAMAGE: 'earth',
  COMBAT_FIREDAMAGE: 'fire', COMBAT_LIFEDRAIN: 'lifedrain', COMBAT_LIFEDRAINDAMAGE: 'lifedrain',
  COMBAT_MANADRAIN: 'manadrain', COMBAT_DROWNDAMAGE: 'drown', COMBAT_ICEDAMAGE: 'ice',
  COMBAT_HOLYDAMAGE: 'holy', COMBAT_DEATHDAMAGE: 'death', COMBAT_HEALING: 'healing', COMBAT_AGONYDAMAGE: 'agony',
  CONDITION_POISON: 'earth', CONDITION_FIRE: 'fire', CONDITION_ENERGY: 'energy', CONDITION_BLEEDING: 'physical',
  CONDITION_CURSED: 'death', CONDITION_FREEZING: 'ice', CONDITION_DAZZLED: 'holy', CONDITION_DROWN: 'drown',
};
const COND = {
  CONDITION_POISON: 'poison', CONDITION_FIRE: 'burning', CONDITION_ENERGY: 'electrified', CONDITION_BLEEDING: 'bleeding',
  CONDITION_CURSED: 'cursed', CONDITION_FREEZING: 'freezing', CONDITION_DAZZLED: 'dazzled', CONDITION_DROWN: 'drowning',
};
const elem = (t) => {
  if (t == null || typeof t !== 'string') return null;
  return ELEM[t] || (/^(COMBAT|CONDITION)_/.test(t) ? t.replace(/^(COMBAT|CONDITION)_|DAMAGE$/g, '').toLowerCase() : null);
};
const NAO_MAGIA = new Set(['melee', 'combat', 'condition', 'speed']);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function elementos(lista) {
  const o = {};
  for (const e of lista || []) o[elem(e.type)] = e.percent;
  return o;
}

/** Ataque do sv ou do Canary → forma intermediária comum (dano positivo, min ≤ max). */
function ataqueBruto(a) {
  const nome = String(a.name || '');
  let mi = num(a.minDamage); let ma = num(a.maxDamage);
  // como no Canary: o lado que falta vale 0 (Azerus "minDamage=-500" = 0–500, igual à wiki)
  let min = mi == null ? 0 : Math.abs(mi); let max = ma == null ? 0 : Math.abs(ma);
  if (min > max) [min, max] = [max, min];
  const o = {
    nome, tipo: elem(a.type) || (nome === 'melee' ? 'physical' : null), min, max,
    chance: num(a.chance), intervaloMs: num(a.interval),
    range: num(a.range), radius: num(a.radius), length: num(a.length), spread: num(a.spread),
    target: a.target === true ? true : a.target === false ? false : null,
  };
  if (COND[a.type]) o.condicao = { tipo: COND[a.type] };
  if (a.condition && typeof a.condition === 'object') {
    o.condicao = { tipo: COND[a.condition.type] || a.condition.type, totalDano: num(a.condition.totalDamage), intervaloMs: num(a.condition.interval) };
  }
  if (num(a.speedChange) != null) o.efeito = { velocidade: a.speedChange, duracaoMs: num(a.duration) };
  return o;
}

/**
 * Forma do ataque (semântica do OpenTibia/Canary):
 *   melee → corpo a corpo; magia nomeada com matriz → matriz; length → linha (onda/feixe rumo ao alvo);
 *   radius + target → círculo no alvo; radius → círculo no próprio monstro; senão → alvo único.
 */
function formaDe(a, magia) {
  if (a.nome === 'melee') return { tipo: 'melee' };
  if (magia && magia.matriz) return { tipo: 'matriz', matriz: magia.matriz, direcional: !!magia.direcional, noAlvo: !!(a.target || magia.noAlvo) };
  if (magia && magia.cadeia) return { tipo: 'cadeia', alvos: magia.cadeia.alvos, distancia: magia.cadeia.distancia };
  if (a.length > 0) return { tipo: 'linha', comprimento: a.length, abertura: a.spread == null ? 0 : a.spread };
  if (a.radius > 0) return a.target ? { tipo: 'alvoComRaio', raio: a.radius } : { tipo: 'raio', raio: a.radius };
  return { tipo: 'alvo' };
}
/** Classe da forma no vocabulário da wiki (melee|area|target). */
const classeWiki = (f) => (!f ? null : f.tipo === 'melee' ? 'melee' : f.tipo === 'alvo' ? 'target' : 'area');

/** Pareia listas de ataques (gulosa, na ordem de `as`). Devolve, para cada a, o índice em bs ou -1. */
function parear(as, bs, pontos) {
  const usados = new Set();
  return as.map((a) => {
    let melhor = -1; let mp = 0;
    bs.forEach((b, j) => {
      if (usados.has(j)) return;
      const p = pontos(a, b);
      if (p > mp) { mp = p; melhor = j; }
    });
    if (melhor >= 0) usados.add(melhor);
    return melhor;
  });
}
function pontosPar(a, b) {
  if (chave(a.nome) !== chave(b.nome)) return 0;
  let p = 1;
  if (a.tipo && b.tipo) { if (a.tipo !== b.tipo) return 0; p += 4; }
  if (a.chance === b.chance) p += 2;
  if (a.intervaloMs === b.intervaloMs) p += 1;
  if (a.min === b.min && a.max === b.max) p += 2;
  const ca = a.area || classeWiki(a.forma); const cb = b.area || classeWiki(b.forma);
  if (ca && cb && ca === cb) p += 2;
  if (a.forma && b.forma && JSON.stringify(a.forma) === JSON.stringify(b.forma)) p += 3;
  return p;
}

// ---------------------------------------------------------------- caçadas (wiki)

const entidades = (s) => s.replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&quot;/g, '"')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const textoHtml = (s) => entidades(s.replace(/<[^>]+>/g, '')).trim();

/** Tabela "Todas as caçadas" da wiki: [{ilha, nome, min, rec, criaturas[], lure[{min,max}], limite}] */
function lerWikiCacadas(html) {
  const a = html.indexOf('id="todas-as-cacadas"');
  if (a < 0) return [];
  const b = html.indexOf('<h3', a + 10);
  const seg = html.slice(a, b < 0 ? undefined : b);
  const out = [];
  let ilha = null;
  const re = /<h4[^>]*>(.*?)<\/h4>|<tr>(<td>.*?)<\/tr>/g;
  let m;
  while ((m = re.exec(seg))) {
    if (m[1] != null) { ilha = textoHtml(m[1]); continue; }
    const tds = [...m[2].matchAll(/<td>(.*?)<\/td>/g)].map((x) => textoHtml(x[1]));
    if (tds.length < 5) continue;
    const limite = /¹/.test(tds[0]) || /¹/.test(tds[4]);
    const nome = tds[0].replace(/¹/g, '').trim();
    const lure = tds[4].replace(/¹/g, '').split('·').map((x) => x.trim()).filter(Boolean).map((x) => {
      const [p, q] = x.split(/[–-]/).map((n) => Number(n.trim()));
      return { min: p, max: q == null || Number.isNaN(q) ? p : q };
    });
    out.push({
      ilha, nome, min: Number(tds[1]) || null, rec: Number(tds[2]) || null,
      criaturas: tds[3].split('·').map((x) => x.trim()).filter(Boolean), lure, limite,
    });
  }
  return out;
}

// ---------------------------------------------------------------- montagem

function montarAtaque(a, forma, fonte, fonteDano) {
  const o = {
    nome: a.nome, tipo: a.tipo, min: a.min, max: a.max, chance: a.chance, intervaloMs: a.intervaloMs,
    forma: forma || null,
    alcance: a.range != null ? a.range : forma && forma.tipo === 'melee' ? 1 : null,
    fonte, fonteDano,
  };
  if (a.area) o.areaWiki = a.area;
  if (a.condicao) o.condicao = a.condicao;
  if (a.efeito) o.efeito = a.efeito;
  if (a.formaCanary) o.formaCanary = a.formaCanary;
  return o;
}

/**
 * A classe da wiki (melee|area|target) sai do mesmo dado do servidor do Tibidle: bate 100 % com o sv,
 * exceto nas magias nomeadas que o Tibidle não tem como área (sem matriz no sv) — lá a wiki diz "target".
 * Então: forma do Canary que contradiz a wiki cede; a do Canary fica em formaCanary, como referência.
 */
function conciliar(forma, fonte, areaWiki) {
  if (!areaWiki || !forma || fonte !== 'canary' || classeWiki(forma) === areaWiki) return { forma, fonte };
  if (areaWiki === 'target') return { forma: { tipo: 'alvo' }, fonte: 'wiki', formaCanary: forma };
  if (areaWiki === 'melee') return { forma: { tipo: 'melee' }, fonte: 'wiki', formaCanary: forma };
  return { forma: null, fonte: 'wiki', formaCanary: forma };
}

function montar(cache, svArq) {
  const sv = lerJson(svArq).catalogos;
  const wiki = lerJson(path.join(cache, 'wiki-database.json'));
  const hunts = lerJson(path.join(cache, 'hunts-select.json'));
  const spellsApi = lerJson(path.join(cache, 'spells.json'));
  const arvore = lerJson(path.join(cache, 'canary-tree.json')).tree;
  const wikiCac = lerWikiCacadas(fs.readFileSync(path.join(cache, 'wiki-cacadas.html'), 'utf8'));
  const lerCanary = (p) => { const f = arqCanary(cache, p); return existe(f) ? fs.readFileSync(f, 'utf8') : null; };

  const areas = lerAreas(lerCanary(ARQ_AREAS) || '');
  const contradicoes = [];
  const anotar = (tipo, onde, detalhe) => contradicoes.push({ tipo, onde, detalhe });

  // --- magias de bicho: sv (matriz exata do Tibidle) > script do Canary > magia de jogador (/spells + AREA_*)
  const magiasBicho = new Map();
  for (const [k, v] of Object.entries(sv.magiasDeBicho)) {
    magiasBicho.set(chave(k), { matriz: v.matrix, direcional: !!v.needDirection, tipo: elem(v.type), fonte: 'sv' });
  }
  let magiasCanaryLidas = 0;
  for (const e of arvore) {
    if (!PASTA_MAGIAS_BICHO.test(e.path)) continue;
    const src = lerCanary(e.path);
    if (!src) continue;
    const mc = { ...lerMagiaCanary(src, areas), fonte: 'canary', arquivo: e.path };
    if (!mc.nome) continue;
    magiasCanaryLidas++;
    const k = chave(mc.nome);
    const ms = magiasBicho.get(k);
    if (!ms) { if (mc.matriz || mc.cadeia) magiasBicho.set(k, mc); continue; }
    if (mc.matriz && JSON.stringify(mc.matriz) !== JSON.stringify(ms.matriz)) anotar('matriz-sv-x-canary', k, 'a matriz do Tibidle difere da do Canary (vale a do Tibidle)');
  }
  const spellsPorNome = new Map();
  for (const s of spellsApi) if (!spellsPorNome.has(chave(s.name))) spellsPorNome.set(chave(s.name), s);
  const magiaDoAtaque = (nome) => {
    const k = chave(nome);
    if (NAO_MAGIA.has(k)) return null;
    if (magiasBicho.has(k)) return magiasBicho.get(k);
    const sp = spellsPorNome.get(k) || spellsPorNome.get(k.replace(/ rune$/, '')) || spellsPorNome.get(k + ' rune');
    if (sp && typeof sp.area === 'string' && areas[sp.area]) {
      return { matriz: areas[sp.area], direcional: !!sp.needDirection, noAlvo: !!sp.anchorOnTarget || !!sp.isRune, fonte: 'canary', area: sp.area };
    }
    return null;
  };

  // --- Canary: arquivo por nome
  const canaryPorNome = new Map();
  for (const e of arvore) if (PASTA_MONSTROS.test(e.path)) canaryPorNome.set(baseArquivo(e.path), e.path);

  // --- criaturas: união wiki + sv
  const svPorNome = new Map(sv.monstersPorNome.map(([k, v]) => [chave(k), v]));
  const wikiPorNome = new Map(wiki.creatures.map((c) => [chave(c.name), c]));
  const nomes = new Set([...wikiPorNome.keys(), ...svPorNome.keys()]);
  const cacadasDe = new Map();
  for (const h of hunts) for (const m of h.monsters) {
    const k = chave(m.name);
    if (!cacadasDe.has(k)) cacadasDe.set(k, []);
    if (!cacadasDe.get(k).includes(h.id)) cacadasDe.get(k).push(h.id);
  }

  const cob = {
    monstros: 0, monstrosSv: 0, monstrosComCanary: 0, monstrosSemCanary: [], canaryNomeDifere: [], canaryErroLeitura: [],
    ataques: 0, porFonte: { sv: 0, canary: 0, wiki: 0 }, porForma: {}, semForma: 0, semFormaLista: [],
    fonteDano: { sv: 0, wiki: 0 }, svComFormaCanary: 0, extrasCanary: 0, magiasCanaryLidas, formaCanaryRejeitada: 0,
    // sv × Canary nos ataques não-melee pareados: forma igual / mesma classe com forma diferente / classe diferente
    svCanaryForma: { igual: 0, mesmaClasseDiferente: 0, classeDiferente: 0 },
    svCanaryChance: { igual: 0, diferente: 0 },
  };
  const contar = (at) => {
    cob.ataques++; cob.porFonte[at.fonte]++; cob.fonteDano[at.fonteDano]++;
    const f = at.forma ? at.forma.tipo : 'sem forma';
    cob.porForma[f] = (cob.porForma[f] || 0) + 1;
  };
  const monstros = {};

  for (const k of [...nomes].sort()) {
    const s = svPorNome.get(k); const w = wikiPorNome.get(k);
    const mon = {
      nome: (w && w.name) || s.name,
      tipo: w ? w.kind : null,
      hp: s ? s.health : w.hp, xp: s ? s.experience : w.xp, speed: s ? s.speed : w.speed,
      armor: s ? s.armor : w.armor, defense: s ? s.defense : w.defense,
      mitigation: s && s.mitigation != null ? s.mitigation : w ? w.mitigation : null,
      race: (s && s.race) || (w && w.race) || null,
      classe: w ? w.class : s.bestiary ? s.bestiary.class : null,
      elements: elementos((s && s.elements) || (w && w.elements)),
      immunities: (s && s.immunities) || (w && w.immunities) || [],
      heals: w ? w.heals.map((h) => ({ min: h.min, max: h.max, chance: h.chance, intervaloMs: h.intervalMs })) : [],
      ataques: [],
      defesas: s ? (s.defenseSpells || []).map(ataqueBruto).map((d) => ({ nome: d.nome, tipo: d.tipo, min: d.min, max: d.max, chance: d.chance, intervaloMs: d.intervaloMs, ...(d.efeito ? { efeito: d.efeito } : {}) })) : null,
      cacadas: cacadasDe.get(k) || [],
      fontes: { base: s ? 'sv' : 'wiki', wiki: !!w, canary: null },
    };
    cob.monstros++;
    if (s) cob.monstrosSv++;

    // atributos sv × wiki
    if (s && w) {
      for (const [a, b, rot] of [[s.health, w.hp, 'hp'], [s.experience, w.xp, 'xp'], [s.speed, w.speed, 'speed'], [s.armor, w.armor, 'armor'], [s.defense, w.defense, 'defense']]) {
        if (a !== b) anotar('atributo-sv-x-wiki', mon.nome, `${rot}: sv ${a} × wiki ${b}`);
      }
      if (JSON.stringify(elementos(s.elements)) !== JSON.stringify(elementos(w.elements))) anotar('elementos-sv-x-wiki', mon.nome, 'resistências diferentes');
    }

    // Canary
    const pc = canaryPorNome.get(k);
    let can = null;
    if (pc) {
      const src = lerCanary(pc);
      if (src) {
        can = lerMonstroCanary(src);
        mon.fontes.canary = pc;
        cob.monstrosComCanary++;
        if (can.nome && chave(can.nome) !== k) cob.canaryNomeDifere.push(`${k} → ${can.nome}`);
        if (can.erro) cob.canaryErroLeitura.push(`${k}: ${can.erro}`);
      }
    }
    if (!can) cob.monstrosSemCanary.push(mon.nome);
    const canAt = can ? can.ataques.map(ataqueBruto).map((a) => ({ ...a, forma: formaDe(a, magiaDoAtaque(a.nome)) })) : [];

    const wAt = w ? w.attacks.map((a) => ({
      nome: a.name, tipo: elem(a.type) || (a.name === 'melee' ? 'physical' : null),
      min: Math.min(Math.abs(a.min), Math.abs(a.max)), max: Math.max(Math.abs(a.min), Math.abs(a.max)),
      chance: a.chance, intervaloMs: a.intervalMs, area: a.area,
    })) : [];

    if (s) {
      // 1) sv: dado exato do Tibidle, com forma; nomeada sem matriz no sv → matriz do Canary
      const sAt = s.attacks.map(ataqueBruto).map((a) => {
        const mg = magiaDoAtaque(a.nome);
        return { ...a, forma: formaDe(a, mg), fonteForma: mg && (mg.matriz || mg.cadeia) && mg.fonte === 'canary' ? 'canary' : 'sv' };
      });
      const parW = parear(sAt, wAt, pontosPar);
      const parC = parear(sAt, canAt, pontosPar);
      sAt.forEach((a, i) => {
        const ww = parW[i] >= 0 ? wAt[parW[i]] : null;
        const cj = conciliar(a.forma, a.fonteForma, ww ? ww.area : null);
        if (cj.formaCanary) cob.formaCanaryRejeitada++;
        else if (cj.fonte === 'canary') cob.svComFormaCanary++;
        const at = montarAtaque({ ...a, area: ww ? ww.area : undefined, formaCanary: cj.formaCanary }, cj.forma, cj.fonte, 'sv');
        if (ww) {
          if (ww.min !== a.min || ww.max !== a.max) anotar('dano-sv-x-wiki', mon.nome, `${a.nome}/${a.tipo}: sv ${a.min}–${a.max} × wiki ${ww.min}–${ww.max}`);
          if (ww.chance !== a.chance || ww.intervaloMs !== a.intervaloMs) anotar('chance-sv-x-wiki', mon.nome, `${a.nome}/${a.tipo}: sv ${a.chance}%/${a.intervaloMs}ms × wiki ${ww.chance}%/${ww.intervaloMs}ms`);
          if (ww.area !== classeWiki(a.forma) && a.fonteForma === 'sv') anotar('forma-sv-x-wiki', mon.nome, `${a.nome}/${a.tipo}: sv ${a.forma.tipo} × wiki ${ww.area}`);
        } else if (a.max > 0) anotar('ataque-so-no-sv', mon.nome, `${a.nome}/${a.tipo} ${a.min}–${a.max}`);
        const cc = parC[i] >= 0 ? canAt[parC[i]] : null;
        if (cc && a.nome !== 'melee') {
          const igual = JSON.stringify(cc.forma) === JSON.stringify(at.forma);
          if (igual) cob.svCanaryForma.igual++;
          else if (classeWiki(cc.forma) === classeWiki(at.forma)) cob.svCanaryForma.mesmaClasseDiferente++;
          else cob.svCanaryForma.classeDiferente++;
          if (cc.chance === a.chance && cc.intervaloMs === a.intervaloMs) cob.svCanaryChance.igual++; else cob.svCanaryChance.diferente++;
          if (!igual) anotar('forma-sv-x-canary', mon.nome, `${a.nome}/${a.tipo}: sv ${JSON.stringify(at.forma)} × canary ${JSON.stringify(cc.forma)}`);
          if (cc.chance !== a.chance || cc.intervaloMs !== a.intervaloMs) anotar('chance-sv-x-canary', mon.nome, `${a.nome}/${a.tipo}: sv ${a.chance}%/${a.intervaloMs}ms × canary ${cc.chance}%/${cc.intervaloMs}ms`);
        }
        mon.ataques.push(at); contar(at);
      });
      wAt.forEach((ww, j) => { if (!parW.includes(j)) anotar('ataque-so-na-wiki', mon.nome, `${ww.nome}/${ww.tipo} ${ww.min}–${ww.max} (${ww.area}) — fora do sv`); });
    } else {
      // 2) wiki (dano/chance oficiais) + 3) forma do Canary
      const par = parear(wAt, canAt, pontosPar);
      wAt.forEach((ww, i) => {
        const cc = par[i] >= 0 ? canAt[par[i]] : null;
        let forma = null; let fonte = 'wiki'; const extra = {};
        const mg = magiaDoAtaque(ww.nome);
        if (cc) {
          forma = cc.forma; fonte = mg && mg.matriz && mg.fonte === 'sv' ? 'sv' : 'canary';
          extra.range = cc.range;
          if (cc.condicao) extra.condicao = cc.condicao;
          if (cc.efeito) extra.efeito = cc.efeito;
          if (classeWiki(forma) !== ww.area) anotar('forma-wiki-x-canary', mon.nome, `${ww.nome}/${ww.tipo}: wiki ${ww.area} × canary ${forma.tipo}${forma.raio ? ' ' + forma.raio : ''}`);
          if (cc.chance !== ww.chance || cc.intervaloMs !== ww.intervaloMs) anotar('chance-wiki-x-canary', mon.nome, `${ww.nome}/${ww.tipo}: wiki ${ww.chance}%/${ww.intervaloMs}ms × canary ${cc.chance}%/${cc.intervaloMs}ms`);
        } else if (mg && (mg.matriz || mg.cadeia)) {
          forma = formaDe({ nome: ww.nome, target: ww.area === 'target' }, mg); fonte = mg.fonte;
        } else if (ww.area === 'melee') forma = { tipo: 'melee' };
        else if (ww.area === 'target') forma = { tipo: 'alvo' };
        if (!cc && can && !(mg && mg.matriz)) anotar('ataque-wiki-sem-par-canary', mon.nome, `${ww.nome}/${ww.tipo} ${ww.min}–${ww.max} (${ww.area})`);
        const cj = conciliar(forma, fonte, ww.area);
        if (cj.formaCanary) cob.formaCanaryRejeitada++;
        if (!cj.forma) { cob.semForma++; cob.semFormaLista.push(`${mon.nome}: ${ww.nome}/${ww.tipo}`); }
        const at = montarAtaque({ ...ww, ...extra, formaCanary: cj.formaCanary }, cj.forma, cj.fonte, 'wiki');
        mon.ataques.push(at); contar(at);
      });
      // ataques só do Canary (velocidade, campos, …) ficam à parte: o Tibidle pode não tê-los
      const extras = canAt.filter((_, j) => !par.includes(j)).map((cc) => montarAtaque(cc, cc.forma, 'canary', 'canary'));
      if (extras.length) { mon.extrasCanary = extras; cob.extrasCanary += extras.length; }
    }
    monstros[k] = mon;
  }

  // --- caçadas
  const wikiCacPorNome = new Map(wikiCac.map((c) => [chave(c.nome), c]));
  const lootWiki = new Map(wiki.creatures.map((c) => [chave(c.name), (c.loot || []).flatMap((g) => g.rows || [])]));
  const cacadas = {};
  const cacadasSemWiki = [];
  for (const h of hunts) {
    const wc = wikiCacPorNome.get(chave(h.title));
    if (!wc) cacadasSemWiki.push(h.title);
    const lureApi = (h.lureTiers || []).map((t) => ({ min: t.min, max: t.max }));
    if (wc && JSON.stringify(wc.lure) !== JSON.stringify(lureApi)) anotar('lure-wiki-x-api', h.title, `wiki ${wc.lure.map((x) => x.min === x.max ? x.min : x.min + '–' + x.max).join(' · ')} × api ${lureApi.map((x) => x.min === x.max ? x.min : x.min + '–' + x.max).join(' · ')}`);
    if (wc && wc.min !== h.levelMin) anotar('nivel-wiki-x-api', h.title, `mín wiki ${wc.min} × api ${h.levelMin}`);
    if (wc) {
      const a = wc.criaturas.map(chave).sort().join('|'); const b = h.monsters.map((m) => chave(m.name)).sort().join('|');
      if (a !== b) anotar('criaturas-wiki-x-api', h.title, `wiki ${wc.criaturas.join(', ')} × api ${h.monsters.map((m) => m.name).join(', ')}`);
    }
    for (const m of h.monsters) {
      const mm = monstros[chave(m.name)];
      if (!mm) { anotar('monstro-sem-dados', h.title, m.name); continue; }
      if (mm.hp !== m.health || mm.xp !== m.experience) anotar('cacada-x-monstro', h.title, `${m.name}: caçada hp ${m.health}/xp ${m.experience} × base hp ${mm.hp}/xp ${mm.xp}`);
      const porTipo = {};
      for (const a of mm.ataques) {
        if (!a.tipo || a.max <= 0) continue;
        const p = porTipo[a.tipo] || (porTipo[a.tipo] = { min: Infinity, max: 0 });
        p.min = Math.min(p.min, a.min); p.max = Math.max(p.max, a.max);
      }
      for (const d of m.damage || []) {
        const p = porTipo[elem(d.type)];
        if (!p) anotar('dano-cacada-sem-ataque', h.title, `${m.name}: ${elem(d.type)} ${d.min}–${d.max}`);
        else if (p.max !== d.max || p.min !== d.min) anotar('dano-cacada-x-ataques', h.title, `${m.name}/${elem(d.type)}: caçada ${d.min}–${d.max} × ataques ${p.min}–${p.max}`);
      }
    }
    cacadas[h.id] = {
      id: h.id, nome: h.title, ilha: h.island, ilhaNome: wc ? wc.ilha : null, faixa: h.band, premium: !!h.premium,
      nivelMin: h.levelMin, nivelMax: h.levelMax || null, nivelRecomendado: h.recommendedLevel,
      maxLure: h.maxLure, lureDinamica: !!h.dynamicLure,
      lure: lureApi.map((t, i) => ({ lure: i + 1, min: t.min, max: t.max })),
      lureWiki: wc ? wc.lure : null,
      lureConfere: wc ? JSON.stringify(wc.lure) === JSON.stringify(lureApi) : null,
      limitePorCriatura: wc ? wc.limite : null,
      monstros: h.monsters.map((m) => ({
        nome: m.name, chave: chave(m.name), peso: m.weight, vida: m.health, xp: m.experience,
        elements: elementos(m.elements),
        dano: (m.damage || []).map((d) => ({ tipo: elem(d.type), min: d.min, max: d.max })),
      })),
      // de = quem dropa, com a chance da wiki (já × lootMult)
      loot: (h.loot || []).map((l) => ({
        id: l.id, nome: l.name, chance: l.chance, valor: l.value, slot: l.slot,
        de: h.monsters.flatMap((m) => (lootWiki.get(chave(m.name)) || []).filter((r) => r.itemId === l.id).map((r) => ({ monstro: m.name, chanceWiki: r.chance, maxQtd: r.maxCount }))),
      })),
      chaveDrop: h.keyDrop || null,
      bestiario: h.bestiary || null,
    };
  }
  const wikiSemApi = wikiCac.filter((c) => !hunts.some((h) => chave(h.title) === chave(c.nome))).map((c) => c.nome);

  // --- magias de jogador
  const wikiSpells = new Map(wiki.spells.map((s) => [chave(s.name), s]));
  const magias = {};
  for (const s of spellsApi) {
    const ws = wikiSpells.get(chave(s.name));
    const doCanary = typeof s.area === 'string' ? areas[s.area] || null : null;
    const matriz = (ws && ws.areaMatrix) || doCanary;
    if (ws && ws.areaMatrix && doCanary && JSON.stringify(ws.areaMatrix) !== JSON.stringify(doCanary)) anotar('area-magia-wiki-x-canary', s.name, s.area);
    let k = chave(s.name);
    if (magias[k]) k = `${k} (${s.file})`;
    magias[k] = {
      nome: s.name, arquivo: s.file, palavras: s.words, runa: !!s.isRune, disponivel: s.available !== false,
      categoria: s.category, grupo: s.group, grupoSecundario: s.secondaryGroup || null,
      nivel: s.level ?? null, nivelMagico: s.magicLevel ?? null, mana: s.mana ?? null, soul: s.soul ?? null,
      vocacoes: s.vocations, premium: !!s.premium,
      recargaMs: s.cooldownMs ?? null, recargaGrupoMs: s.groupCooldownMs ?? null, recargaGrupoSecundarioMs: s.secondaryGroupCooldownMs ?? null,
      alcance: s.range ?? null, tipo: elem(s.combatType), formulaTipo: s.formulaType, formula: s.formula, formulaLua: s.formulaRaw,
      bloqueiaArmadura: !!s.blockArmor, precisaArma: !!s.needWeapon, direcional: !!s.needDirection,
      noAlvo: !!s.anchorOnTarget, emSi: !!s.selfTarget, buffMs: s.buffMs ?? null, cargas: s.charges ?? null,
      area: typeof s.area === 'string' ? s.area : null, areaCelulas: s.areaCells ?? null, areaMatriz: matriz || null,
      areaFonte: ws && ws.areaMatrix ? 'wiki' : doCanary ? 'canary' : null,
      baseWiki: ws ? ws.base || null : null,
    };
  }
  for (const [k, ws] of wikiSpells) if (!spellsPorNome.has(k)) anotar('magia-so-na-wiki', ws.name, '');

  return { monstros, cacadas, magias, contradicoes, cob, cacadasSemWiki, wikiSemApi, lootMult: wiki.lootMult, versaoWiki: wiki.version };
}

// ---------------------------------------------------------------- saída

function salvar(res, saida = SAIDA) {
  fs.mkdirSync(saida, { recursive: true });
  const leia = { _leia: 'Gerado por testes/simulador/ferramentas/montar-dados.js — não editar à mão.' };
  const mon = {
    ...leia,
    _formato: 'chave = nome em minúsculas. Dano positivo (min ≤ max). tipo/elements: physical, fire, energy, earth, ice, holy, death, ' +
      'lifedrain, manadrain, drown (elements: % de resistência; negativo = fraqueza). forma.tipo: melee | alvo (projétil num alvo) | ' +
      'raio (círculo no próprio monstro, raio N) | alvoComRaio (círculo centrado no alvo, raio N) | linha (onda/feixe rumo ao alvo: comprimento, abertura) | ' +
      'matriz (área do OT: 3 ou 2 = centro; direcional = gira para o alvo; noAlvo = centrada no alvo) | cadeia (salta entre alvos); ' +
      'null = sem forma (areaWiki diz melee|area|target). fonte = de onde veio a forma: sv (catálogo da Sobrevivência, exato do Tibidle) | ' +
      'canary (OpenTibia Canary) | wiki (só a classe da wiki). fonteDano: sv | wiki. alcance = range do ataque (melee = 1). ' +
      'extrasCanary: ataques do Canary sem par na wiki (velocidade, campos…) — o Tibidle pode não tê-los.',
    _versaoWiki: res.versaoWiki,
    monstros: res.monstros,
  };
  const cac = {
    ...leia,
    _formato: 'chave = id da caçada. lure[i] = criaturas por turno no lure i+1 (sorteio entre min e max), da API; lureWiki confere. ' +
      'monstros[].chave aponta para monstros.json; peso = sorteio ponderado; dano = faixa por elemento do card. loot.chance por 100000, ' +
      'ANTES do _lootMult (a wiki mostra chance × _lootMult — ver loot[].de[].chanceWiki); valor em ouro.',
    _lootMult: res.lootMult,
    cacadas: res.cacadas,
  };
  const mag = { ...leia, _formato: 'chave = nome em minúsculas. Fórmulas e recargas de /spells; areaMatriz da wiki ou da constante AREA_* do Canary (3 = centro).', magias: res.magias };
  fs.writeFileSync(path.join(saida, 'monstros.json'), JSON.stringify(mon, null, 1));
  fs.writeFileSync(path.join(saida, 'cacadas.json'), JSON.stringify(cac, null, 1));
  fs.writeFileSync(path.join(saida, 'magias.json'), JSON.stringify(mag, null, 1));
  fs.writeFileSync(path.join(saida, 'contradicoes.json'), JSON.stringify({
    ...leia, cobertura: res.cob, cacadasSemWiki: res.cacadasSemWiki, wikiSemApi: res.wikiSemApi, contradicoes: res.contradicoes,
  }, null, 1));
}

function resumo(res) {
  const c = res.cob;
  const porTipo = {};
  for (const x of res.contradicoes) porTipo[x.tipo] = (porTipo[x.tipo] || 0) + 1;
  console.log(`monstros: ${c.monstros} (sv ${c.monstrosSv}; com Canary ${c.monstrosComCanary}, sem ${c.monstrosSemCanary.length})`);
  console.log(`ataques: ${c.ataques} — forma por fonte ${JSON.stringify(c.porFonte)}; dano ${JSON.stringify(c.fonteDano)}; sem forma ${c.semForma}; extras só do Canary ${c.extrasCanary}`);
  console.log(`formas: ${JSON.stringify(c.porForma)}`);
  console.log(`caçadas: ${Object.keys(res.cacadas).length} (sem linha na wiki: ${res.cacadasSemWiki.length}; wiki sem API: ${res.wikiSemApi.length})`);
  console.log(`magias: ${Object.keys(res.magias).length}`);
  console.log('contradições:', porTipo);
}

module.exports = { baixar, montar, salvar, lerMonstroCanary, lerMagiaCanary, lerAreas, lerWikiCacadas, formaDe, ataqueBruto, tabela, tokens };

if (require.main === module) {
  const o = args(process.argv.slice(2));
  (async () => {
    if (o.baixar) await baixar(o.cache, o.sv);
    const res = montar(o.cache, o.sv);
    salvar(res);
    resumo(res);
  })().catch((e) => { console.error(e); process.exit(1); });
}
