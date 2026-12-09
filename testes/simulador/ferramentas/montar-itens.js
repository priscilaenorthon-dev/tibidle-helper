'use strict';
/*
 * montar-itens.js — gera testes/simulador/dados/itens.json (catálogo de equipamento para o simulador de caçadas).
 *
 * Fontes (GETs públicos, sem login):
 *   1. https://play.tibidle.com/wiki/database → `items`: a lista de itens que EXISTEM no jogo hoje (domínio "equip" e o que mais
 *      tiver slot de equipamento). Dela saem os ids, o preço de venda no NPC (`sell`), `tradeable` e a ficha da munição (`ammo`).
 *      A wiki NÃO traz armadura, ataque, proteções nem skills.
 *   2. https://play.tibidle.com/item/info?ids=… (até 100 por pedido) → `attrs` EXATAMENTE como o servidor manda em
 *      `state.party[i].equipment[slot].attrs` (conferido em itens.test.js) e `imbuements` (o `imbue` do frame).
 *   3. (opcional) o chunk 8606 do cliente (.playwright-mcp/b8606-08-12.js) → tabelas da Forja: atributos (faixas, passo, tier),
 *      grupo por slot (ofensivo/defensivo) e faixas de potência. Sem o chunk, a seção `forja` fica de fora.
 *
 * Uso:
 *   node testes/simulador/ferramentas/montar-itens.js [--wiki arquivo.json] [--chunk b8606.js] [--saida itens.json]
 *   (--wiki usa uma cópia local de /wiki/database em vez de baixar)
 * Node puro (fetch do node ≥ 18), sem dependências.
 */
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..', '..');
const BASE = 'https://play.tibidle.com';

function argumento(nome, padrao) {
    const i = process.argv.indexOf('--' + nome);
    return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : padrao;
}

async function baixarJSON(url) {
    const r = await fetch(url, { headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error(url + ' → HTTP ' + r.status);
    return r.json();
}

/* ===================================================================== slot, vocação, arma */

/* slot do servidor (attrs.slot) → chave de `equipment` no frame */
const SLOT_DO_JOGO = { head: 'head', armor: 'armor', legs: 'legs', feet: 'boots', ring: 'ring', necklace: 'necklace', shield: 'shield', hand: 'weapon' };
const ARMAS = new Set(['sword', 'axe', 'club', 'fist', 'distance', 'wand']);

function slotDe(a) {
    const w = a.weaponType;
    if (w === 'ammunition' || a.primarytype === 'ammunition') return 'ammo';
    if (w === 'shield' || w === 'spellbook') return 'shield';
    if (ARMAS.has(w)) return 'weapon';
    return SLOT_DO_JOGO[a.slot] || null;
}

/* Vocações que vestem a peça. Com `vocation` ("Knight;true, Paladin;true, Elite Knight…") vale a lista; sem ela, as regras do
 * Equip do helper (vocacaoPode, tibidle-helper.user.js), conferidas ao vivo: arma corpo a corpo = Knight; arco/besta = Paladin;
 * lança (distância sem ammotype) = ninguém; escudo = todos menos o Paladin (arco de 2 mãos); o resto = todas. */
const VOCS = ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID'];
function vocacoesDe(a, slot) {
    if (slot === 'ammo') return ['PALADIN'];
    const w = a.weaponType;
    if (w === 'distance' && !a.ammotype) return [];
    if (a.vocation) {
        const v = String(a.vocation).toLowerCase();
        return VOCS.filter((x) => v.includes(x.toLowerCase()));
    }
    if (w === 'sword' || w === 'axe' || w === 'club' || w === 'fist') return ['KNIGHT'];
    if (w === 'distance') return ['PALADIN'];
    if (w === 'shield') return ['KNIGHT', 'SORCERER', 'DRUID'];
    return VOCS.slice();
}

/* peça que acaba ou depende de recarga — o dono não quer item de carga para aguentar caçada (07/12):
 *   'cargas'  — charges (might ring 20, stone skin amulet, magma amulet 200…): cada golpe reduzido gasta 1;
 *   'tempo'   — showduration/stopduration/transformequipto (sword ring, life ring, rings of plasma…): os attrs aqui são os da
 *               forma APAGADA; a forma ativa é outro item (transformequipto) — o catálogo não a traz;
 *   'recarga' — rechargeable (Royal Signet, Theurgic Talisman…): o jogo zera todos os attrs se a peça não tiver recharge.sec > 0
 *               (recarga paga em coins, rechargeduration s). Munição não entra (spectral bolt tem duration, mas é munição). */
function tipoDeCarga(a, slot) {
    if (slot === 'ammo') return null;
    if (a.rechargeable === 1 || a.rechargeable === '1') return 'recarga';
    if (Number(a.charges) > 0) return 'cargas';
    if (a.showduration || a.stopduration || Number(a.duration) > 0 || a.transformequipto || a.transformdeequipto) return 'tempo';
    return null;
}

/* ===================================================================== tabelas da Forja no chunk */

function fimDoLiteral(src, abre) {
    const par = { '{': '}', '[': ']', '(': ')' };
    const pilha = [];
    for (let i = abre; i < src.length; i++) {
        const c = src[i];
        if (c === '"' || c === "'" || c === '`') { for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++; continue; }
        if (par[c]) pilha.push(par[c]);
        else if (c === '}' || c === ']' || c === ')') { if (pilha.pop() !== c) throw new Error('literal desbalanceado em ' + i); if (!pilha.length) return i + 1; }
    }
    throw new Error('literal sem fim');
}
function literal(corpo, re) {
    const m = re.exec(corpo);
    if (!m) throw new Error('trecho não achado: ' + re);
    const abre = m.index + m[1].length + 1; /* o literal abre logo depois de "nome=" */
    return { nome: m[1], ini: m.index, abre, fim: fimDoLiteral(corpo, abre) };
}
function forjaDoChunk(arquivo) {
    const src = fs.readFileSync(arquivo, 'utf8');
    const i0 = src.indexOf('28606:(');
    if (i0 < 0) throw new Error('módulo 28606 não está no chunk');
    const corpo = src.slice(i0);
    /* atributos: o objeto {critico_chance:{id:…}} usa faixas declaradas no mesmo `let` (av, ax, aM, ab…) */
    const at = literal(corpo, /([\w$]+)=(\{)critico_chance:\{id:"critico_chance"/);
    const letIni = corpo.lastIndexOf('let ', at.ini);
    const atributos = new Function(corpo.slice(letIni, at.fim) + ';return ' + at.nome + ';')();
    const ev = (l) => new Function('return (' + corpo.slice(l.abre, l.fim) + ');')();
    const grupos = ev(literal(corpo, /([\w$]+)=(\{)ofensivo:\[\{id:/));
    const grupoDoSlot = ev(literal(corpo, /([\w$]+)=(\{)weapon:"ofensivo"/));
    const faixas = ev(literal(corpo, /([\w$]+)=(\[)\{id:1,algarismo:"I"/));
    const limpos = {};
    for (const [id, a] of Object.entries(atributos)) limpos[id] = { nome: a.nome, unidade: a.unidade, passo: a.passo, noTier: a.noTier, faixas: a.ranges };
    const grupoDe = {};
    for (const [g, lista] of Object.entries(grupos)) for (const x of lista) (grupoDe[x.id] = grupoDe[x.id] || []).push(g);
    for (const id of Object.keys(limpos)) limpos[id].grupos = grupoDe[id] || [];
    return {
        nota: 'tabelas do cliente (chunk 8606): valor do atributo com tier → "degrau" v+floor(tier/5), "arredonda" ceil(v×(100+4×tier)/100), '
            + '"porcentagem" v×(1+0,04×tier); refino soma +1 ataque (arma) ou +1 armadura (resto) e tier soma +1 também; potência = base + 50×refino + 5×tier',
        atributos: limpos,
        grupoDoSlot,
        faixasDePotencia: faixas.map((f) => ({ faixa: f.algarismo, nome: f.nome, min: f.min, max: f.max })),
    };
}

/* ===================================================================== montagem */

async function main() {
    const arqWiki = argumento('wiki', null);
    const arqChunk = argumento('chunk', path.join(RAIZ, '.playwright-mcp', 'b8606-08-12.js'));
    const saida = argumento('saida', path.join(__dirname, '..', 'dados', 'itens.json'));

    const wiki = arqWiki ? JSON.parse(fs.readFileSync(arqWiki, 'utf8')) : await baixarJSON(BASE + '/wiki/database');
    const escolhidos = wiki.items.filter((x) => {
        const a = x.attrs || {};
        if (x.domain === 'equip') return true;
        return !!slotDe(a); /* hunting spear, sphinx tiara… (domínio "items", mas com slot) */
    });
    console.log('wiki ' + wiki.version + ': ' + escolhidos.length + ' itens com slot de equipamento');

    const info = new Map();
    const ids = [...new Set(escolhidos.map((x) => x.id))];
    for (let i = 0; i < ids.length; i += 100) {
        const lote = ids.slice(i, i + 100);
        const lista = await baixarJSON(BASE + '/item/info?ids=' + lote.join(','));
        for (const it of lista) info.set(it.id, it);
    }
    /* forma ATIVA das peças de tempo (sword ring, life ring, collars/rings of plasma…): ao vestir, o jogo troca a peça pelo item
     * transformequipto — é ele que vem no frame (conferido: collar of green plasma 23543 → 23527 na gravação de Zao) */
    const ativos = [...new Set([...info.values()].map((x) => Number(x.attrs && x.attrs.transformequipto)).filter((id) => id > 0 && !info.has(id)))];
    for (let i = 0; i < ativos.length; i += 100) {
        for (const it of await baixarJSON(BASE + '/item/info?ids=' + ativos.slice(i, i + 100).join(','))) info.set(it.id, it);
    }
    console.log('/item/info: ' + info.size + ' fichas (' + ativos.length + ' formas ativas)');

    const itens = {};
    const repetidos = [];
    for (const w of escolhidos.sort((a, b) => a.id - b.id)) {
        const inf = info.get(w.id);
        const attrs = (inf && inf.attrs) || w.attrs || {};
        const slot = slotDe(attrs);
        if (!slot) continue;
        const chave = String(w.name).toLowerCase();
        if (itens[chave]) { repetidos.push(w.name + ' (' + w.id + ')'); continue; }
        const e = {
            id: w.id,
            nome: (inf && inf.name) || w.name,
            slot,
            vocacoes: vocacoesDe(attrs, slot),
            nivel: Number(attrs.level) > 0 ? Number(attrs.level) : 0,
            attrs,
            imbue: (inf && inf.imbuements) || null,
            tipoArma: attrs.weaponType || null,
            duasMaos: attrs.slotType === 'two-handed',
            precoNpc: inf && inf.sell != null ? Number(inf.sell) : (w.sell != null ? Number(w.sell) : null),
            negociavel: !!w.tradeable,
        };
        if (inf && Number(inf.buy) > 0) e.compraNpc = Number(inf.buy);
        if (attrs.ammotype && slot === 'weapon') e.aceitaMunicao = attrs.ammotype;
        if (slot === 'ammo' && w.ammo) e.municao = { tipo: w.ammo.type, ataque: w.ammo.attack, elemento: w.ammo.element || null, custo: w.ammo.cost, nivel: w.ammo.level, area: !!w.ammo.area };
        const carga = tipoDeCarga(attrs, slot);
        if (carga) e.carga = carga;
        const idAtivo = Number(attrs.transformequipto) || 0;
        if (idAtivo && info.has(idAtivo)) {
            const at = info.get(idAtivo).attrs || {};
            e.ativo = { id: idAtivo, attrs: at, duracaoS: Number(at.duration) || (inf.equipPreview && inf.equipPreview.durationS) || null };
        }
        if (!inf) e.semFicha = true; /* /item/info não devolveu: attrs da wiki (sem armadura/ataque) */
        itens[chave] = e;
    }
    if (repetidos.length) console.log('nomes repetidos (ficou o de menor id): ' + repetidos.join(', '));

    let forja = null;
    try { forja = forjaDoChunk(arqChunk); console.log('forja: ' + Object.keys(forja.atributos).length + ' atributos do chunk'); }
    catch (e) { console.log('forja: chunk indisponível (' + e.message + ') — seção de fora'); }

    const porSlot = {};
    for (const x of Object.values(itens)) porSlot[x.slot] = (porSlot[x.slot] || 0) + 1;
    const doc = {
        geradoEm: new Date().toISOString(),
        fontes: { wiki: BASE + '/wiki/database (versão ' + wiki.version + ')', fichas: BASE + '/item/info?ids=…', forja: forja ? path.basename(arqChunk) : null },
        nota: 'chave = nome em minúsculas; attrs = formato de state.party[i].equipment[slot].attrs; precoNpc = venda ao NPC (sell); '
            + 'slot = chave de equipment (weapon, shield, head, armor, legs, boots, ring, necklace) ou "ammo" (munição: vai no preset, não no equipment)',
        total: Object.keys(itens).length,
        porSlot,
        itens,
        ...(forja ? { forja } : {}),
    };
    fs.writeFileSync(saida, JSON.stringify(doc, null, 1) + '\n');
    console.log('gravado ' + saida + ': ' + doc.total + ' itens ' + JSON.stringify(porSlot));
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { slotDe, vocacoesDe, tipoDeCarga, forjaDoChunk };
