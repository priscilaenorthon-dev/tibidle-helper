'use strict';
/*
 * itens.js — catálogo de equipamento do simulador (dados/itens.json, gerado por ferramentas/montar-itens.js) e a troca de peças
 * na ficha, para perguntas do tipo "qual peça do Mercado deixa a XundaBr aguentar a caçada X sem morrer".
 *
 *   const J = require('./jogo.js'); J.carregar(chunk);
 *   const I = require('./itens.js');
 *   const knight2 = I.vestir(frame.state.party[0], 'zaoan legs', { refino: 2, atributos: [{ id: 'resist_fisica', valor: 1 }] });
 *   const ficha = J.fichaDe(knight2, {...});            // a ficha já sai com a peça nova
 *   I.candidatos('KNIGHT', 'legs', 204)                  // o que a vocação pode vestir naquele slot
 *   I.descrever('zaoan legs')                            // "zaoan legs (calça · Knight, Paladin · nível 0): armadura 8 …"
 *
 * vestir devolve uma CÓPIA do membro do frame (state.party[i]) com a peça no slot, no formato que o servidor manda
 * (id, name, attrs, imbue, imbuements, value, forja). Também corrige o que o frame traz já somado e que a peça muda:
 *   • skills[s].bonus (o frame manda o bônus total; jogo.fichaDe tira dele o que os itens dão — sem corrigir, a diferença
 *     viraria "bônus de party" e a skill não mudaria);
 *   • maxHp/maxMana (o frame manda o máximo; Max HP/Max Mana da Forja mudam com a peça) e hp/mana atuais.
 * Essas correções usam as funções do próprio jogo (jogo.js precisa estar carregado; sem ele, a peça entra mas o bônus não é
 * corrigido e o aviso diz isso).
 *
 * Regras de vestir (wiki /equipamentos + Equip do helper, conferidas ao vivo):
 *   • vocação: a da ficha da peça (attrs.vocation) ou, sem ela, arma corpo a corpo = Knight, arco/besta = Paladin, escudo = todos
 *     menos o Paladin, lança = ninguém;
 *   • nível: a wiki diz que não há requisito para vestir, mas wand/rod acima do nível NÃO atira (medido em 27/10) — por isso
 *     peça acima do nível é recusada; `ignorarNivel: true` veste assim mesmo (com aviso);
 *   • arma de duas mãos tira o escudo (e escudo tira arma de duas mãos), com aviso;
 *   • munição não vai no equipment (é do preset): use municao(nome) → opção `municao` de jogo.fichaDe.
 * Node puro, sem dependências.
 */
const path = require('path');
const fs = require('fs');

const ARQ = path.join(__dirname, 'dados', 'itens.json');
let DADOS = null;
function dados() {
    if (!DADOS) DADOS = JSON.parse(fs.readFileSync(ARQ, 'utf8'));
    return DADOS;
}

const SLOTS = ['weapon', 'shield', 'head', 'armor', 'legs', 'boots', 'ring', 'necklace'];
const SLOT_PT = { weapon: 'arma', shield: 'escudo', head: 'elmo', armor: 'armadura', legs: 'calça', boots: 'bota', ring: 'anel', necklace: 'colar', ammo: 'munição' };
const VOC_PT = { KNIGHT: 'Knight', PALADIN: 'Paladin', SORCERER: 'Sorcerer', DRUID: 'Druid' };
const SKILLS = ['melee', 'distance', 'shielding', 'magic'];

/* ===================================================================== catálogo */

/* item(nomeOuId) → entrada do catálogo ou null (nome sem diferença de maiúsculas; aceita a peça do frame {name}) */
function item(x) {
    if (x == null) return null;
    const it = dados().itens;
    if (typeof x === 'object') {
        if (x.slot && x.attrs && x.vocacoes) return x; /* já é entrada do catálogo */
        if (x.name) return it[String(x.name).toLowerCase()] || null;
        return null;
    }
    if (typeof x === 'number') return Object.values(it).find((e) => e.id === x) || null;
    return it[String(x).trim().toLowerCase()] || null;
}

/* candidatos(vocacao, slot, nivel, opcoes?) → peças que a vocação veste naquele slot até o nível dado, da de maior nível para a
 * de menor. opcoes: { incluirCarga: false (cargas/tempo/recarga ficam de fora: o dono não quer item de carga para aguentar),
 * negociaveis: false (true = só as que podem ir ao Mercado) }. slot 'ammo' lista as munições do Paladin. */
function candidatos(vocacao, slot, nivel, opcoes) {
    const o = opcoes || {};
    const voc = String(vocacao || '').toUpperCase();
    const n = nivel > 0 ? nivel : Infinity;
    return Object.values(dados().itens)
        .filter((e) => e.slot === slot && e.vocacoes.includes(voc) && e.nivel <= n)
        .filter((e) => o.incluirCarga || !e.carga)
        .filter((e) => !o.negociaveis || e.negociavel)
        .sort((a, b) => b.nivel - a.nivel || a.nome.localeCompare(b.nome));
}

/* municao(nome) → { attack, element? } para jogo.fichaDe(m, { municao }) */
function municao(nome) {
    const e = item(nome);
    if (!e || e.slot !== 'ammo') throw new Error('itens: "' + nome + '" não é munição do catálogo');
    const r = { attack: e.municao ? e.municao.ataque : Number(e.attrs.attack) || 0 };
    if (e.municao && e.municao.elemento) r.element = e.municao.elemento;
    return r;
}

/* ===================================================================== Forja */

/* faixa (1–6) da potência, pela tabela do cliente */
function faixaDaPotencia(potencia) {
    const f = (dados().forja && dados().forja.faixasDePotencia) || [];
    if (potencia >= 1000) return 6;
    const i = f.findIndex((x) => potencia <= x.max);
    return i < 0 ? 6 : i + 1;
}
/* valorDoAtributo(id, potencia, lado = 'meio' | 'min' | 'max') → valor do atributo naquela faixa de potência (sem tier) */
function valorDoAtributo(id, potencia, lado) {
    const a = dados().forja && dados().forja.atributos[id];
    if (!a) throw new Error('itens: atributo da Forja desconhecido "' + id + '"');
    const [lo, hi] = a.faixas[faixaDaPotencia(potencia || 0) - 1];
    const v = lado === 'min' ? lo : lado === 'max' ? hi : (lo + hi) / 2;
    return a.passo === 1 ? Math.round(v) : Math.round(v * 10) / 10;
}

/* monta e confere a forja da peça a partir das opções */
function forjaDe(slot, o) {
    if (o.forja === null) return null;
    const base = Object.assign({}, o.forja || {});
    for (const k of ['refino', 'raridade', 'atributos', 'potenciaBase', 'tier', 'fonte']) if (o[k] !== undefined) base[k] = o[k];
    const atributos = (base.atributos || []).map((x) => ({ id: x.id, valor: x.valor != null ? Number(x.valor) : valorDoAtributo(x.id, potenciaDe(base), x.lado) }));
    const refino = Number(base.refino) || 0;
    if (refino < 0 || refino > 10 || refino !== Math.floor(refino)) throw new Error('itens: refino ' + base.refino + ' fora de 0…10');
    const raridade = base.raridade != null ? Number(base.raridade) : atributos.length;
    if (atributos.length > 4) throw new Error('itens: no máximo 4 atributos (Lendário)');
    if (atributos.length > raridade) throw new Error('itens: raridade ' + raridade + ' tem no máximo ' + raridade + ' atributo(s); vieram ' + atributos.length);
    const F = dados().forja;
    if (F) {
        const grupo = F.grupoDoSlot[slot];
        for (const a of atributos) {
            const d = F.atributos[a.id];
            if (!d || !d.grupos.length) throw new Error('itens: atributo da Forja desconhecido "' + a.id + '"');
            if (grupo && !d.grupos.includes(grupo)) throw new Error('itens: "' + a.id + '" é ' + d.grupos.join('/') + ' e ' + SLOT_PT[slot] + ' só leva ' + grupo);
        }
    }
    const f = { refino, raridade, atributos, potenciaBase: Number(base.potenciaBase) || 0 };
    if (base.fonte) f.fonte = base.fonte;
    if (Number(base.tier) > 0) f.tier = Number(base.tier);
    return f;
}
function potenciaDe(f) {
    return Math.min(1000, (Number(f.potenciaBase) || 0) + 50 * (Number(f.refino) || 0) + 5 * (Number(f.tier) || 0));
}

/* ===================================================================== peça no formato do servidor */

/* peca(nome, opcoes?) → objeto como state.party[i].equipment[slot] (id, name, attrs, imbue, imbuements, value, forja).
 * opcoes: as da Forja de vestir, imbuements, carregada (recarga) e ativa (peça de tempo: padrão true = forma ativa) */
function peca(nome, opcoes) {
    const o = opcoes || {};
    const e = item(nome);
    if (!e) throw new Error('itens: "' + nome + '" não está no catálogo (' + dados().total + ' peças; ver candidatos())');
    if (e.slot === 'ammo') throw new Error('itens: "' + e.nome + '" é munição — vai no preset; use municao(nome) e a opção municao de jogo.fichaDe');
    /* peça de tempo (sword ring, life ring, plasma…): vestida, o jogo a troca pela forma ativa (outro id, com os bônus) */
    const ativa = e.ativo && o.ativa !== false ? e.ativo : null;
    const p = {
        id: ativa ? ativa.id : e.id, name: e.nome, attrs: JSON.parse(JSON.stringify(ativa ? ativa.attrs : e.attrs)),
        imbue: e.imbue ? JSON.parse(JSON.stringify(e.imbue)) : null,
        imbuements: Array.isArray(o.imbuements) ? JSON.parse(JSON.stringify(o.imbuements)) : [],
        value: e.precoNpc != null ? e.precoNpc : 0,
    };
    const f = forjaDe(e.slot, o);
    if (f) p.forja = f;
    if (e.carga === 'recarga' && o.carregada !== false) p.recharge = { sec: Number(e.attrs.rechargeduration) || 86400, auto: false };
    return p;
}

/* ===================================================================== vestir */

let JOGO = null;
function jogoCarregado() {
    try { if (!JOGO) JOGO = require('./jogo.js'); JOGO.interno(); return JOGO; } catch (e) { return null; }
}

/* bônus que os itens dão (skills e vida/mana máximas), pelas funções do jogo — a mesma conta de jogo.fichaDe */
function contribuicao(J, m) {
    const f = J.fichaDe(m, { bestiario: {}, buffs: [] });
    const r = {};
    for (const s of SKILLS) r[s] = J.skillEfetiva(f, s) - (Number(f.skills[s]) || 0) - (Number(f.partyBonus && f.partyBonus[s]) || 0);
    const vm = J.vidaMana(f);
    r.maxHp = vm.maxHp; r.maxMana = vm.maxMana;
    return r;
}
/* ajusta no `depois` o que o frame traz somado (bônus de skill, vida/mana máximas) pela diferença de peças em relação ao `antes` */
function corrigirSomados(antes, depois, avisos) {
    const J = jogoCarregado();
    if (!J) { avisos.push('jogo.js não carregado: skills e vida/mana máximas do frame NÃO foram corrigidas para a peça nova'); return; }
    const a = contribuicao(J, antes), d = contribuicao(J, depois);
    for (const s of SKILLS) {
        const delta = d[s] - a[s];
        const sk = depois.skills && depois.skills[s];
        if (!delta || !sk || typeof sk !== 'object' || typeof sk.bonus !== 'number') continue;
        sk.bonus += delta;
    }
    for (const [max, atual, k] of [['maxHp', 'hp', 'maxHp'], ['maxMana', 'mana', 'maxMana']]) {
        const delta = d[k] - a[k];
        if (!delta || !(antes[max] > 0)) continue;
        depois[max] = antes[max] + delta;
        if (typeof antes[atual] === 'number') depois[atual] = antes[atual] >= antes[max] ? depois[max] : Math.min(antes[atual], depois[max]);
    }
}

/*
 * vestir(membro, nome, opcoes?) → cópia do membro com a peça no slot dela. Erros (Error) para peça fora do catálogo, vocação
 * errada, nível acima (sem ignorarNivel) e Forja inválida. Os avisos (escudo tirado, peça de carga…) ficam em `copia._avisos`
 * (não enumerável). opcoes:
 *   refino 0–10, raridade 0–4, atributos [{id, valor} | {id, lado:'min'|'meio'|'max'} (valor pela faixa da potência)],
 *   potenciaBase, tier, fonte, forja {…} (objeto inteiro; as chaves soltas acima vencem), forja: null (peça sem forja),
 *   imbuements [...] (como o frame), carregada (peça de recarga: padrão true), ignorarNivel, ignorarVocacao.
 */
function vestir(membro, nome, opcoes) {
    const o = opcoes || {};
    const e = item(nome);
    if (!e) throw new Error('itens: "' + nome + '" não está no catálogo');
    const voc = String(membro.vocation || '').toUpperCase();
    const avisos = [];
    if (!o.ignorarVocacao && !e.vocacoes.includes(voc)) {
        throw new Error('itens: ' + VOC_PT[voc] + ' não veste "' + e.nome + '" (' + (e.vocacoes.map((v) => VOC_PT[v]).join(', ') || 'ninguém') + ')');
    }
    if (e.nivel > (membro.level || 0)) {
        if (!o.ignorarNivel) throw new Error('itens: "' + e.nome + '" é de nível ' + e.nivel + ' e o personagem é ' + membro.level + ' (ignorarNivel: true veste assim mesmo)');
        avisos.push('"' + e.nome + '" acima do nível (' + e.nivel + ' > ' + membro.level + '): wand/rod acima do nível não atira (medido em 27/10)');
    }
    const p = peca(e, o);
    if (e.carga === 'recarga') avisos.push('"' + e.nome + '" é peça de recarga' + (p.recharge ? ' (considerada carregada)' : ' descarregada: o jogo zera os atributos'));
    else if (e.carga === 'tempo') avisos.push('"' + e.nome + '" é peça de tempo' + (e.ativo && o.ativa !== false ? ' (forma ativa, dura ' + Math.round((e.ativo.duracaoS || 0) / 60) + ' min de caçada)' : ' (forma apagada, sem bônus)'));
    else if (e.carga) avisos.push('"' + e.nome + '" é peça de cargas (' + e.attrs.charges + '): acaba na caçada');

    const novo = JSON.parse(JSON.stringify(membro));
    novo.equipment = novo.equipment || {};
    const arma = novo.equipment.weapon;
    if (e.slot === 'weapon' && e.duasMaos && novo.equipment.shield) {
        avisos.push('arma de duas mãos: saiu o escudo "' + novo.equipment.shield.name + '"');
        delete novo.equipment.shield;
    }
    if (e.slot === 'shield' && arma && arma.attrs && arma.attrs.slotType === 'two-handed') {
        avisos.push('escudo: saiu a arma de duas mãos "' + arma.name + '"');
        delete novo.equipment.weapon;
    }
    novo.equipment[e.slot] = p;
    corrigirSomados(membro, novo, avisos);
    Object.defineProperty(novo, '_avisos', { value: avisos, enumerable: false });
    return novo;
}

/* tirar(membro, slot) → cópia sem a peça daquele slot (com as mesmas correções de skill e vida/mana) */
function tirar(membro, slot) {
    const novo = JSON.parse(JSON.stringify(membro));
    const avisos = [];
    if (novo.equipment) delete novo.equipment[slot];
    corrigirSomados(membro, novo, avisos);
    Object.defineProperty(novo, '_avisos', { value: avisos, enumerable: false });
    return novo;
}

/* ===================================================================== descrever */

const ELEM_PT = { physical: 'física', fire: 'fogo', ice: 'gelo', energy: 'energia', earth: 'terra', poison: 'terra', death: 'morte', holy: 'sagrado', lifedrain: 'dreno de vida', manadrain: 'dreno de mana', drown: 'afogamento' };
const fmt = (n) => (Number.isInteger(n) ? n.toLocaleString('pt-BR') : String(n).replace('.', ','));
/* o que a peça dá no combate, em português (só os attrs que as regras do jogo leem) */
function linhasDosAttrs(a) {
    const l = [];
    if (a.attack != null && a.weaponType !== 'wand') l.push('ataque ' + a.attack);
    for (const el of ['fire', 'ice', 'earth', 'energy', 'death', 'holy']) if (a['element' + el]) l.push('+' + a['element' + el] + ' ' + ELEM_PT[el]);
    if (a.weaponType === 'wand') l.push('tiro ' + a.fromDamage + '–' + a.toDamage + ' ' + (ELEM_PT[String(a.wandType || a.shootType || '').replace(/^small/, '')] || a.wandType) + ', ' + (a.mana || 0) + ' mana');
    if (a.defense) l.push('defesa ' + a.defense);
    if (a.extradef) l.push('defesa extra ' + a.extradef);
    if (a.armor) l.push('armadura ' + a.armor);
    for (const [k, v] of Object.entries(a)) {
        const m = /^absorbpercent(\w+)$/.exec(k);
        if (m && v) l.push('proteção ' + (ELEM_PT[m[1]] || m[1]) + ' ' + (v > 0 ? '+' : '') + v + ' %');
    }
    const sk = { skillsword: 'sword', skillaxe: 'axe', skillclub: 'club', skillfist: 'fist', skilldist: 'distance', skillshield: 'shielding', magiclevelpoints: 'ML' };
    for (const [k, n] of Object.entries(sk)) if (a[k]) l.push(n + ' +' + a[k]);
    if (a.managain && a.manaticks) l.push('regen. mana ' + fmt(Math.round((a.managain * 1000 / a.manaticks) * 100) / 100) + '/s');
    if (a.healthgain && a.healthticks) l.push('regen. vida ' + fmt(Math.round((a.healthgain * 1000 / a.healthticks) * 100) / 100) + '/s');
    if (a.criticalhitchance) l.push('crítico ' + a.criticalhitchance + ' % (+' + (a.criticalhitdamage || 0) + ' %)');
    if (a.hitchance) l.push('acerto +' + a.hitchance + ' %');
    if (a.charges) l.push(a.charges + ' cargas');
    return l;
}
/* descrever(x) → texto curto. x = nome, entrada do catálogo ou peça do frame (com forja: refino, raridade e atributos) */
function descrever(x) {
    const e = item(x);
    const peca = x && typeof x === 'object' && x.attrs && !x.vocacoes ? x : null;
    if (!e && !peca) return String(x) + ': fora do catálogo';
    const a = peca ? peca.attrs : (e.ativo ? e.ativo.attrs : e.attrs);
    const nome = (peca && peca.name) || e.nome;
    const cab = [];
    if (e) cab.push(SLOT_PT[e.slot] + (e.duasMaos ? ' de duas mãos' : ''), e.vocacoes.length ? e.vocacoes.map((v) => VOC_PT[v]).join(', ') : 'ninguém', 'nível ' + e.nivel);
    let txt = nome + (cab.length ? ' (' + cab.join(' · ') + ')' : '') + ': ' + (linhasDosAttrs(a).join(', ') || 'sem atributo de combate');
    const f = peca && peca.forja;
    if (f) {
        const rar = ['Comum', 'Incomum', 'Raro', 'Épico', 'Lendário', 'Mítico'][f.raridade] || ('raridade ' + f.raridade);
        const F = dados().forja;
        const at = (f.atributos || []).map((y) => ((F && F.atributos[y.id] && F.atributos[y.id].nome) || y.id) + ' ' + fmt(y.valor));
        txt += ' · Forja: ' + rar + (f.refino ? ' +' + f.refino : '') + (f.tier ? ' tier ' + f.tier : '') + ', potência ' + potenciaDe(f) + (at.length ? ' — ' + at.join(', ') : '');
    }
    if (e && e.municao) txt += ' · munição ' + e.municao.tipo + ' ataque ' + e.municao.ataque + (e.municao.custo ? ', ' + e.municao.custo + ' ouro/tiro' : '');
    if (e && e.aceitaMunicao) txt += ' · usa ' + e.aceitaMunicao;
    if (e && e.carga) txt += ' · peça de ' + e.carga + (e.ativo ? ' (bônus da forma ativa, ' + Math.round((e.ativo.duracaoS || 0) / 60) + ' min)' : '');
    if (e) txt += ' · NPC paga ' + (e.precoNpc != null ? fmt(e.precoNpc) : '?') + (e.compraNpc ? ', vende por ' + fmt(e.compraNpc) : '') + (e.negociavel ? '' : ' · não vai ao Mercado');
    return txt;
}

module.exports = {
    vestir, tirar, candidatos, descrever, item, peca, municao, valorDoAtributo, faixaDaPotencia, potenciaDe,
    SLOTS, dados,
};
