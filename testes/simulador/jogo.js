'use strict';
/*
 * jogo.js — as fórmulas de combate do PRÓPRIO jogo, carregadas do código do navegador.
 *
 * O chunk 8606 (módulo webpack 28606) é a biblioteca de regras do Tibidle (a Sobrevivência e a tela de Status usam essas
 * funções). Aqui ele é carregado no node e as funções internas que interessam ao simulador de caçadas são expostas com nomes
 * em português e assinaturas estáveis.
 *
 * Os nomes minificados (t4, tz, tH…) mudam a cada build. Por isso NENHUM nome minificado aparece fora da tabela GANCHOS:
 * cada gancho acha a sua função por um trecho de código que só ela tem (texto literal, nome de propriedade ou estrutura).
 * Se um build novo mudar o trecho, `carregar` falha dizendo qual gancho não achou — conserte só a tabela.
 *
 * Uso:
 *   const J = require('./jogo.js');
 *   J.carregar('.playwright-mcp/b8606-08-12.js');
 *   const best = J.bestiario(meta.huntBestiary, huntsSelect);              // o frame não traz o bestiário
 *   const ficha = J.fichaDe(frame.state.party[0], { bestiario: best, prey: meta.preyBuffs.KNIGHT });
 *   const m = J.monstro(criaturaDaWiki);
 *   J.danoMagia(ficha, magiaDoCatalogo, m, J.rng(123));
 *
 * Node puro, sem dependências.
 */
const fs = require('fs');

/* ===================================================================== ganchos (o único lugar com código minificado)
 * tipo 'funcao' — a função DECLARADA (function NOME(…)) mais interna que contém o trecho;
 * tipo 'anonima' — a função mais interna (com ou sem nome) que contém o trecho; o texto dela é reavaliado no escopo do módulo;
 * tipo 'nome'    — a regex captura (grupo 1) o nome de uma variável do módulo;
 * tipo 'literal' — o objeto literal ({…}) que começa no fim do trecho.
 */
const GANCHOS = {
    /* dano de magia/runa de ataque: fórmula → sorteio normal → crítico → bônus da Forja → Legado → armadura (blockArmor) → elemento */
    danoMagia: { tipo: 'funcao', trecho: /\.combatType\|\|"COMBAT_PHYSICALDAMAGE",\w+=Math\.round\(\w+\.normal\(/ },
    /* {min,max} da fórmula de uma magia para um personagem (nível, ML com todos os bônus, skill, ataque) — interna do danoMagia */
    faixaDaFormula: { tipo: 'anonima', trecho: /"return \[".concat\(\w+\.formula\.min/ },
    /* ataque básico (arma de corpo a corpo, distância com munição, wand/rod) */
    danoBasico: { tipo: 'funcao', trecho: /"distance"===\w+\.attackType\|\|\w+\.weapon\.attack>0\?Math\.floor\(\w+\.level\/5\)/ },
    /* golpe corpo a corpo de criatura no personagem: acerto → sorteio → proteção física → bloqueio → armadura → mitigação */
    golpeCorpoACorpo: { tipo: 'anonima', trecho: /\.melee\.chance\)\)return\{damage:0/ },
    /* magia de criatura no personagem: sorteio → proteção do elemento + proteção mágica → mitigação (dreno de mana à parte) */
    golpeMagico: { tipo: 'anonima', trecho: /if\("COMBAT_MANADRAIN"===\w+\.type\)\{let \w+=\w+\(\w+,"COMBAT_MANADRAIN"\)/ },
    /* recarga das 2 cargas de bloqueio do escudo (1 por segundo) */
    recargaDoBloqueio: { tipo: 'anonima', trecho: /_blockTicks>=1e3;\)/ },
    mitigacao: { tipo: 'funcao', trecho: /\.primaryShield:1;return Math\.ceil/ },
    protecaoDoElemento: { tipo: 'funcao', trecho: /"absorbpercent"\.concat\(/ },
    vidaManaBase: { tipo: 'funcao', trecho: /return\{maxHp:\w+,maxMana:\w+,cap:\w+\}/ },
    novoPersonagem: { tipo: 'funcao', trecho: /fightMode:\w+="attack"/ },
    monstroDoCatalogo: { tipo: 'funcao', trecho: /raceHit:null!=/ },
    rngDoJogo: { tipo: 'funcao', trecho: /Math\.sqrt\(-2\*Math\.log\(\w+\(\)\|\|1e-12\)\)/ },
    refinoDaPeca: { tipo: 'funcao', trecho: /ataque:0,armadura:0/ },
    armaduraDosItens: { tipo: 'funcao', trecho: /\w+\(\w+,"armor"\)\)\}return \w+\}/ },
    atributoDaForja: { tipo: 'funcao', trecho: /for\(let \w+ of \w+\.atributos\)\w+\.id===\w+&&/ },
    regenDosItens: { tipo: 'funcao', trecho: /"healthgain","healthticks"/ },
    skillDosItens: { tipo: 'funcao', trecho: /\.filter\(\w+=>0!==\w+\);\w+\.length>0&&\(\w+\+=Math\.max\(\.\.\.\w+\)\)/ },
    mlDosItens: { tipo: 'funcao', trecho: /"magiclevelpoints"\);return \w+\+\w+\(\w+,"nivel_magico"\)/ },
    skillDosImbuements: { tipo: 'funcao', trecho: /"skill"===\w+\.type&&\w+\[String\(\w+\.value\)\]===\w+&&/ },
    skillDoBuff: { tipo: 'funcao', trecho: /\.skillPercent\)\?void 0:\w+\[\w+\];if\(null==\w+\|\|100===\w+\)return 0/ },
    legado: { tipo: 'funcao', trecho: /!0!==\w+\.legacyOn\|\|/ },
    porcento: { tipo: 'funcao', trecho: /return \w+>0\?Math\.round\(\w+\*\(1\+\w+\/100\)\):\w+\}/ },
    regenBase: { tipo: 'nome', trecho: /(\w+)=\{NONE:\{hp:\d+,hpMs:/ },
    /* bestiário: bônus de uma lista de criaturas/caçadas pelo nº de abates (maior marco atingido) e a soma dos dois */
    bestiarioPorAbates: { tipo: 'funcao', trecho: /0!==\w+&&\(\w+\[\w+\.bonus\]=/ },
    somaDeBestiarios: { tipo: 'funcao', trecho: /0!==\w+&&\(\w+\[\w+\]=\w+\)\}return \w+\}/ },
    bonusDoBestiario: { tipo: 'nome', trecho: /(\w+)=\(\w+,\w+\)=>\{var \w+,\w+;return null!=\(\w+=null==\(\w+=\w+\.bestiaryBonus\)/ },
    /* até 08/12: Object.fromEntries(Object.values({…})); desde 18/12: let X={…} — vale o literal que começa em {"support/ */
    buffsProprios: { tipo: 'literal', trecho: /(?:Object\.fromEntries\(Object\.values\(|=)(?=\{"support\/)/ },
};

/* ===================================================================== leitura do código (chaves, strings, regex) */

/* índice do fechamento do bloco que abre em `abre` ('{' ou '('), pulando strings e template literals */
function fechamento(src, abre) {
    const par = { '{': '}', '(': ')', '[': ']' };
    const pilha = [];
    for (let i = abre; i < src.length; i++) {
        const c = src[i];
        if (c === '"' || c === "'" || c === '`') {
            for (i++; i < src.length && src[i] !== c; i++) if (src[i] === '\\') i++;
            continue;
        }
        if (c === '/' && /[=(,:;!&|?{}[]$/.test(ultimoNaoBranco(src, i))) {
            /* literal de regex: pula até a barra de fechamento (fora de classe) */
            let classe = false;
            for (i++; i < src.length; i++) {
                if (src[i] === '\\') { i++; continue; }
                if (src[i] === '[') classe = true; else if (src[i] === ']') classe = false;
                else if (src[i] === '/' && !classe) break;
            }
            continue;
        }
        if (par[c]) pilha.push(par[c]);
        else if (c === '}' || c === ')' || c === ']') {
            if (pilha.pop() !== c) throw new Error('jogo.js: chaves desbalanceadas em ' + i);
            if (!pilha.length) return i;
        }
    }
    throw new Error('jogo.js: bloco sem fechamento a partir de ' + abre);
}
function ultimoNaoBranco(src, i) {
    for (let j = i - 1; j >= 0; j--) if (!/\s/.test(src[j])) return src[j];
    return '';
}

/* funções (início, fim, nome) que contêm a posição `pos`, da mais interna para a mais externa */
function funcoesEmVolta(src, pos) {
    const res = [];
    const re = /\bfunction\s*([\w$]*)\s*\(/g;
    let m;
    while ((m = re.exec(src)) && m.index < pos) {
        const abreParam = m.index + m[0].length - 1;
        const fechaParam = fechamento(src, abreParam);
        const abreCorpo = src.indexOf('{', fechaParam);
        const fim = fechamento(src, abreCorpo);
        if (fim > pos) res.push({ inicio: m.index, fim: fim + 1, nome: m[1] || null });
    }
    return res.sort((a, b) => b.inicio - a.inicio);
}

function acharGancho(src, nome, g) {
    /* nomes minificados podem ter '$' (t$, e$): \w das regex vira [\w$] */
    const re = new RegExp(g.trecho.source.replace(/\\w/g, '[\\w$]'));
    const m = re.exec(src);
    if (!m) throw new Error('jogo.js: gancho "' + nome + '" não achou o trecho ' + g.trecho + ' (build novo? ajuste GANCHOS)');
    if (g.tipo === 'nome') return { expr: m[1] };
    if (g.tipo === 'literal') {
        const abre = m.index + m[0].length;
        if (src[abre] !== '{') throw new Error('jogo.js: gancho "' + nome + '" esperava um objeto literal');
        return { expr: '(' + src.slice(abre, fechamento(src, abre) + 1) + ')' };
    }
    const volta = funcoesEmVolta(src, m.index);
    const f = g.tipo === 'funcao' ? volta.find((x) => x.nome) : volta[0];
    if (!f) throw new Error('jogo.js: gancho "' + nome + '" sem função em volta do trecho');
    return g.tipo === 'funcao' ? { expr: f.nome } : { expr: '(' + src.slice(f.inicio, f.fim) + ')' };
}

/* ===================================================================== carregar */

let I = null; /* funções internas do jogo, pelos nomes dos GANCHOS */

function carregar(caminhoDoChunk) {
    const src = fs.readFileSync(caminhoDoChunk, 'utf8');
    /* o id do módulo muda quando o build reagrupa os chunks (28606 no chunk 8606 até 08/12; 19547 no chunk 9547 em 18/12):
       vale o primeiro módulo do arquivo — o chunk da biblioteca de regras só tem ele */
    const mId = /\[\[\d+\],\{(\d+):\(/.exec(src);
    const MOD = mId ? mId[1] : '28606';
    const ini = src.indexOf(MOD + ':(');
    if (ini < 0) throw new Error('jogo.js: módulo ' + MOD + ' não está em ' + caminhoDoChunk);
    const abreCorpo = src.indexOf('{', src.indexOf('=>', ini));
    const fimCorpo = fechamento(src, abreCorpo);
    const corpo = src.slice(abreCorpo, fimCorpo);
    const partes = Object.keys(GANCHOS).map((n) => JSON.stringify(n) + ':' + acharGancho(corpo, n, GANCHOS[n]).expr);
    /* injeta, no fim do corpo do módulo, a entrega dos ganchos (mesmo escopo léxico das funções internas) */
    const novo = src.slice(0, fimCorpo) + ';__ganchos({' + partes.join(',') + '});' + src.slice(fimCorpo);
    const fila = [];
    let recebidos = null;
    new Function('self', '__ganchos', novo)({ webpackChunk_N_E: { push: (x) => fila.push(x) } }, (o) => { recebidos = o; });
    const fab = fila[0][1][MOD];
    const mod = { exports: {} };
    const req = function () { throw new Error('jogo.js: require inesperado no módulo ' + MOD); };
    req.d = (exp, defs) => { for (const k of Object.keys(defs)) Object.defineProperty(exp, k, { enumerable: true, get: defs[k] }); };
    req.r = () => {}; req.n = (m) => () => m; req.o = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
    fab(mod, mod.exports, req);
    if (!recebidos) throw new Error('jogo.js: o módulo não entregou os ganchos');
    for (const k of Object.keys(GANCHOS)) if (recebidos[k] == null) throw new Error('jogo.js: gancho "' + k + '" veio vazio');
    I = recebidos;
    I.exportados = mod.exports;
    return module.exports;
}
function exigir() {
    if (!I) throw new Error('jogo.js: chame carregar(caminhoDoChunk) antes');
    return I;
}

/* ===================================================================== RNG */

/* o RNG do jogo (mulberry32) com normal/int/chance — o mesmo objeto que as funções do jogo esperam */
function rng(semente) { return exigir().rngDoJogo(semente == null ? 0x9e3779b9 : semente >>> 0); }

/* RNG que sempre sorteia o extremo: 'max' = maior dano possível (sorteio no máximo, crítico sim, armadura/bloqueio no mínimo);
 * 'min' = menor dano possível (sorteio no mínimo, sem crítico, armadura/bloqueio no máximo). Para conferir faixas. */
function rngExtremo(lado) {
    const alto = lado === 'max';
    const r = () => (alto ? 0.999999 : 0);
    /* como o normal do jogo: min + round(n × (max − min)), n ∈ [0, 1] — o topo pode passar do max em até 0,5 */
    r.normal = (a, b) => { const lo = Math.min(a, b), hi = Math.max(a, b); return alto ? lo + Math.round(hi - lo) : lo; };
    r.int = (a, b) => (alto ? Math.min(a, b) : Math.max(a, b)); /* int só é usado para tirar (armadura, bloqueio) */
    r.chance = (p) => (alto ? p > 0 : p >= 1); /* o que é certo acontece (acerto de 100 %); o que é sorte (crítico) só no 'max' */
    r.weighted = (p) => p.length - 1;
    r.getState = () => 0; r.setState = () => {};
    return r;
}

/* ===================================================================== ficha do personagem */

const SKILLS = ['melee', 'distance', 'shielding', 'magic'];
const SLOTS_ARMADURA = ['shield', 'head', 'armor', 'legs', 'boots', 'ring', 'necklace'];
const ELEMENTOS_ARMA = ['fire', 'ice', 'death', 'earth', 'energy', 'holy'];
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);

/* buffs próprios ativos (Sharpshooter, Protector, Blood Rage…) → selfMods do jogo, pela tabela do próprio chunk.
 * A tabela é chaveada pelo arquivo da magia ("support/blood_rage.lua"); `id` nem sempre é o nome sem espaços (Blood Rage tem
 * id "rage") e só as curas têm `spell`. Por isso a busca compara o nome (sem espaços, minúsculo) com `spell`, `id` E o nome do
 * arquivo sem pasta/extensão/sublinhado — antes (até 09/12) o Blood Rage não era achado e o Knight saía sem o +15 % de dano
 * recebido (−15 % no dano tomado do Knight do Zao). */
const normBuff = (x) => String(x == null ? '' : x).replace(/[\s_]+/g, '').toLowerCase();
function buffProprio(tab, nome) {
    const n = normBuff(nome);
    for (const [arq, x] of Object.entries(tab)) {
        if (x.spell === nome || normBuff(x.spell) === n || normBuff(x.id) === n || normBuff(arq.replace(/^.*\//, '').replace(/\.lua$/, '')) === n || arq === nome) return x;
    }
    return null;
}
function selfModsDe(buffsAtivos) {
    const tab = exigir().buffsProprios;
    const s = {};
    for (const nome of buffsAtivos) {
        const b = buffProprio(tab, nome);
        if (!b) continue;
        if (b.skill && b.percent) (s.skillPercent = s.skillPercent || {})[b.skill] = b.percent;
        if (b.dmgDealtPct) s.dmgDealtPct = b.dmgDealtPct;
        if (b.dmgReceivedPct) s.dmgReceivedPct = b.dmgReceivedPct;
        if (b.disableDefense) s.defenseDisabled = true;
    }
    return Object.keys(s).length ? s : undefined;
}
function buffsAtivosDoFrame(m) {
    const sup = (m.cds && m.cds.supports) || [];
    return sup.filter((x) => x && x.cdLeft > 0).map((x) => x.name);
}

/*
 * fichaDe(membro, opcoes) — o objeto de personagem que as funções do jogo esperam, a partir de `state.party[i]` do frame.
 * Monta como a tela de Status do jogo (bpage, "d9"): personagem novo do jogo → equipamento (attrs, forja, imbuements) →
 * tipo de ataque e arma (ataque + refino, elemento, wand) → defesa do escudo → armadura dos itens + refino.
 * Skills: o frame manda `value` (treinada) e `bonus` (tudo somado: itens, Forja, imbuement, party, buff próprio, bestiário,
 * loyalty). As funções do jogo somam itens/Forja/imbuement/buff sozinhas; o RESTO do bônus (party, bestiário, loyalty — que o
 * frame não detalha) vai em `partyBonus`, que entra nos mesmos lugares da conta. Assim o Legado usa a skill treinada, como no jogo.
 * Vida/mana atuais e máximas: as do frame. Sem `bestiario`, o que sobra além de nível + Forja vira bestiaryBonus.maxHealth/maxMana.
 * Buffs próprios (Sharpshooter, Protector, Blood Rage) viram `selfModsDe`: o multiplicador de skill já está no bônus do frame,
 * mas "defesa desligada" e dano causado/recebido só existem aí.
 * opcoes: { municao: {attack, element?} | null, legado: bool (padrão true; confirmado na gravação de 09/12), buffs: [nomes] (padrão: suportes com recarga
 *           correndo), bestiario: {...} (bônus do bestiário da conta — ver bestiario(); sem ele, vida/mana máximas vêm
 *           deduzidas do frame e o resto entra como bônus de party, mas armadura, ataque e regen. do bestiário ficam de fora),
 *           prey: {type:'damage'|'defense'|'xp'|'loot', percent} ou o objeto do jogo (meta.preyBuffs[VOC]) }
 */
function fichaDe(m, opcoes) {
    const J = exigir();
    const o = opcoes || {};
    const voc = String(m.vocation || 'KNIGHT').toUpperCase();
    const nivel = m.level > 0 ? m.level : 1;
    const sk = m.skills || {};
    const treinada = {};
    for (const s of SKILLS) treinada[s] = num(sk[s] && typeof sk[s] === 'object' ? sk[s].value : sk[s]);
    const ch = J.novoPersonagem({ vocation: voc, level: nivel, skills: treinada, armor: 0, shieldDefense: 0, weapon: { attack: 6 } });

    /* equipamento, como a tela de Status: só o que as regras leem */
    const eq = {};
    for (const [slot, it] of Object.entries(m.equipment || {})) {
        if (!it) continue;
        eq[slot] = {
            name: it.name, attrs: it.attrs || {},
            imbuements: Array.isArray(it.imbuements) ? it.imbuements.filter(Boolean) : undefined,
            ...(it.forja ? { forja: it.forja } : {}),
            ...(it.recharge ? { recharge: { sec: it.recharge.sec, auto: it.recharge.auto } } : {}),
        };
    }
    ch.equipment = eq;
    const arma = (eq.weapon && eq.weapon.attrs) || {};
    const tipoArma = typeof arma.weaponType === 'string' ? arma.weaponType : '';
    ch.attackType = tipoArma === 'distance' ? 'distance' : 'melee';
    ch.weaponKind = tipoArma ? (tipoArma === 'wand' ? 'wand' : tipoArma === 'distance' ? 'distance' : 'melee') : 'none';
    const refinoAtaque = J.refinoDaPeca('weapon', eq.weapon).ataque;
    const ataqueBase = typeof arma.attack === 'number' ? arma.attack : (ch.attackType === 'distance' ? 0 : (tipoArma ? 0 : 6));
    ch.weapon = { attack: ataqueBase + refinoAtaque };
    for (const el of ELEMENTOS_ARMA) {
        const v = num(arma['element' + el]);
        if (v) { ch.weapon.element = { attack: v + refinoAtaque, type: 'COMBAT_' + el.toUpperCase() + 'DAMAGE' }; ch.weapon.attack = ataqueBase; break; }
    }
    if (tipoArma === 'wand') {
        const el = String(arma.wandType || arma.shootType || 'energy').toLowerCase().replace(/^small/, '');
        ch.weapon.wand = { min: num(arma.fromDamage), max: num(arma.toDamage), type: 'COMBAT_' + el.toUpperCase() + 'DAMAGE', mana: num(arma.mana) };
    }
    ch.shieldDefense = num(eq.shield && eq.shield.attrs && eq.shield.attrs.defense);
    let refinoArmadura = 0;
    for (const s of SLOTS_ARMADURA) refinoArmadura += J.refinoDaPeca(s, eq[s]).armadura;
    ch.armor = J.armaduraDosItens(ch) + refinoArmadura;

    /* buffs próprios ativos */
    const ativos = o.buffs || buffsAtivosDoFrame(m);
    const sm = selfModsDe(ativos);
    if (sm) ch.selfMods = sm;
    /* comida (build de 18/12): o jogo lê ch.comidaBonus {danoPct, reducaoPct, danoElementalPct{el}, reducaoElementalPct{el},
       protecaoMagicaPct, vidaMaxima, manaMaxima, regenVida, regenMana, skills{melee,distance,magic}} — opcoes.comida manda */
    const comida = o.comida !== undefined ? o.comida : (m.comidaBonus || null);
    if (comida) ch.comidaBonus = comida;
    ch.legacyOn = o.legado !== false; /* o Legado é permanente para todos (wiki /legado); legado:false desliga */
    if (o.municao) ch.municao = o.municao; /* não é campo do jogo: danoBasico passa como `ammo` */
    const prey = o.prey && (o.prey.bonus || o.prey);
    if (prey && prey.percent > 0) ch.prey = { tipo: prey.type, pct: prey.percent }; /* não é campo do jogo: ver comPrey */

    /* bestiário (vida/mana) pelo que o frame mostra além de nível + Forja */
    const base = J.vidaManaBase(voc, nivel);
    const best = Object.assign({}, o.bestiario || {});
    if (o.bestiario == null) {
        if (m.maxHp > 0) best.maxHealth = m.maxHp - base.maxHp - J.atributoDaForja(ch, 'max_hp');
        if (m.maxMana > 0) best.maxMana = m.maxMana - base.maxMana - J.atributoDaForja(ch, 'max_mana');
    }
    ch.bestiaryBonus = best;

    /* skills: resto do bônus do frame (party, bestiário, loyalty) → partyBonus */
    const pb = {};
    for (const s of SKILLS) {
        const bonusFrame = sk[s] && typeof sk[s] === 'object' && typeof sk[s].bonus === 'number' ? sk[s].bonus : null;
        if (bonusFrame == null) continue;
        const resto = bonusFrame - bonusConhecido(ch, s);
        if (resto) pb[s] = resto;
    }
    ch.partyBonus = pb;

    ch.maxHp = m.maxHp > 0 ? m.maxHp : base.maxHp + num(best.maxHealth) + J.atributoDaForja(ch, 'max_hp');
    ch.maxMana = m.maxMana > 0 ? m.maxMana : base.maxMana + num(best.maxMana) + J.atributoDaForja(ch, 'max_mana');
    ch.hp = typeof m.hp === 'number' ? m.hp : ch.maxHp;
    ch.mana = typeof m.mana === 'number' ? m.mana : ch.maxMana;
    return ch;
}

/* bônus de skill que as funções do jogo já somam sozinhas a partir da ficha (itens, Forja, imbuement, buff próprio, bestiário) */
function bonusConhecido(ch, s) {
    const J = exigir();
    const comida = num(ch.comidaBonus && ch.comidaBonus.skills && ch.comidaBonus.skills[s]); /* o jogo soma à parte (tW) */
    if (s === 'magic') return J.skillDosImbuements(ch, 'magic') + J.mlDosItens(ch) + J.skillDoBuff(ch, 'magic') + J.bonusDoBestiario(ch, 'magicLevel') + comida;
    return J.skillDosImbuements(ch, s) + J.skillDosItens(ch, s) + J.skillDoBuff(ch, s) + J.bonusDoBestiario(ch, s) + comida;
}

/*
 * bestiario(abatesPorCacada, cacadas, abatesPorElite?, elites?) → bônus do bestiário da conta, pelas funções do jogo
 * (as mesmas da tela de Status). abatesPorCacada = meta.huntBestiary {huntId: abates}; cacadas = /hunts/select
 * (cada uma com `bestiary {bonus, stages}`); abatesPorElite = meta.eliteBestiary {nome: abates}; elites = [{name, bestiary}].
 * Resultado: {maxHealth, maxMana, capacity, armor, attack, melee, distance, shielding, magicLevel, hpRegen, manaRegen}.
 * O frame não traz o bestiário: passe-o a fichaDe(m, {bestiario}) para armadura, ataque e regeneração saírem certos.
 */
function bestiario(abatesPorCacada, cacadas, abatesPorElite, elites) {
    const J = exigir();
    const porId = new Map((cacadas || []).map((h) => [Number(h.id), h.bestiary]));
    const porNome = new Map((elites || []).map((e) => [e.name, e.bestiary]));
    const a = J.bestiarioPorAbates((id) => porId.get(Number(id)), abatesPorCacada || {});
    const b = J.bestiarioPorAbates((n) => porNome.get(n), abatesPorElite || {});
    return J.somaDeBestiarios(a, b);
}

/* skill efetiva (treinada + todos os bônus) — a que entra nas fórmulas */
function skillEfetiva(ficha, s) {
    return num(ficha.skills[s]) + bonusConhecido(ficha, s) + num(ficha.partyBonus && ficha.partyBonus[s]);
}

/* ===================================================================== monstro */

/*
 * monstro(dados, lureBonusPct) — criatura no formato que as funções do jogo esperam (armor, defense, mitigation, melee,
 * data.elements…). Aceita a ficha do catálogo do jogo (attacks com minDamage/maxDamage negativos) ou a da wiki
 * (/wiki/database: hp, attacks {min,max,intervalMs,area}).
 */
function monstro(dados, lureBonusPct) {
    const J = exigir();
    let d = dados;
    if (d && d.health == null && d.hp != null) {
        d = {
            name: d.name, health: d.hp, experience: d.xp, armor: d.armor, defense: d.defense, mitigation: d.mitigation,
            speed: d.speed, race: d.race, elements: d.elements || [], immunities: d.immunities,
            attacks: (d.attacks || []).map((a) => ({
                name: a.name, type: a.type, chance: a.chance, interval: a.intervalMs, area: a.area,
                minDamage: -Math.abs(a.min || 0), maxDamage: -Math.abs(a.max || 0),
            })),
        };
    }
    return J.monstroDoCatalogo(d, lureBonusPct || 0);
}
function copiaMonstro(m) {
    return Object.assign({}, m, { hp: m.hp > 0 ? m.hp : 1e9 });
}

/* ===================================================================== dano e cura */

/* Prey de dano/defesa: roda no servidor (não está no chunk). Medido na gravação de 09/12: o bônus de dano entra por último,
 * `round(dano × pct/100)` somado ao golpe já resistido (no básico de wand ele vem como parte separada); a defesa tira
 * `round(dano × pct/100)` do golpe recebido depois da mitigação. */
function comPrey(ficha, dano, tipo) {
    const p = ficha.prey;
    if (!p || p.tipo !== tipo || !(dano > 0)) return dano;
    return tipo === 'damage' ? dano + Math.round(dano * p.pct / 100) : dano - Math.round(dano * p.pct / 100);
}

/* danoMagia(ficha, magia, monstro, rng, detalhe?) → dano final na criatura (número). `magia` = entrada do catálogo /spells.
 * O monstro não é alterado. Em `detalhe` (opcional) o jogo escreve crit/partes/semLegado. */
function danoMagia(ficha, magia, mon, r, detalhe) {
    return comPrey(ficha, exigir().danoMagia(magia, ficha, copiaMonstro(mon), r, detalhe || {}, undefined), 'damage');
}

/* danoBasico(ficha, monstro, rng, detalhe?) → dano final do ataque básico (número). Munição: ficha.municao.
 * As cargas de bloqueio da criatura (`_blockCount`) ficam no objeto do monstro, como no jogo. */
function danoBasico(ficha, mon, r, detalhe) {
    const J = exigir();
    const alvo = copiaMonstro(mon);
    const res = J.danoBasico(ficha, alvo, r, ficha.municao ? { ammo: ficha.municao } : {});
    mon._blockCount = alvo._blockCount; mon._blockTicks = alvo._blockTicks;
    const total = comPrey(ficha, res.total, 'damage');
    if (detalhe) Object.assign(detalhe, res, { prey: total - res.total });
    return total;
}

/* faixa {min,max} da fórmula de uma magia para a ficha (antes de sorteio, crítico e bônus) */
function faixaDaMagia(ficha, magia) { return exigir().faixaDaFormula(magia, ficha); }

/*
 * curaMagia(ficha, magia, rng, opcoes?) → cura sorteada (antes do teto da vida). O código do navegador não tem a cura completa
 * (ela roda no servidor): aqui = fórmula do jogo (faixaDaFormula, com o ML de cura dos itens) → sorteio normal do jogo →
 * Legado do Druida (o jogo marca "heal" como legado só do Druida) → "Cura própria" da Forja quando opcoes.propria (padrão true).
 */
function curaMagia(ficha, magia, r, opcoes) {
    const J = exigir();
    const o = opcoes || {};
    const { min, max } = J.faixaDaFormula(magia, ficha);
    let v = Math.round(r.normal(min, max));
    const leg = J.legado(ficha, 'heal');
    if (leg > 0) v = J.porcento(v, leg);
    if (o.propria !== false) v = J.porcento(v, J.atributoDaForja(ficha, 'cura_propria'));
    return v;
}

/*
 * danoRecebido(ficha, ataque, rng) → dano final no personagem.
 * ataque = { tipo: 'melee' | 'magia', min, max, type?, chance? } (min/max positivos, como na wiki).
 *   melee: acerto (chance, padrão 100 %) → sorteio → proteção física → bloqueio do escudo (2 cargas) → armadura → mitigação;
 *   magia: sorteio → proteção do elemento + proteção mágica (teto 100 %) → mitigação; dreno de mana só pela proteção a ele.
 * Gasta uma carga de bloqueio da ficha (`_blockCount`), como no jogo; a vida da ficha não muda.
 */
function danoRecebido(ficha, ataque, r) {
    const J = exigir();
    const hp = ficha.hp;
    let dano;
    if (ataque.tipo === 'melee') {
        const ch = ataque.chance == null ? 1 : (ataque.chance > 1 ? ataque.chance / 100 : ataque.chance);
        dano = J.golpeCorpoACorpo({ melee: { min: Math.abs(ataque.min), max: Math.abs(ataque.max), chance: ch } }, ficha, r).damage;
    } else {
        dano = J.golpeMagico({ minDamage: ataque.min, maxDamage: ataque.max, type: ataque.type }, ficha, r).damage;
    }
    ficha.hp = hp;
    return comPrey(ficha, dano, 'defense');
}

/* passa o tempo para as cargas de bloqueio do escudo (1 por segundo, máximo 2) */
function passarTempo(ficha, ms) { exigir().recargaDoBloqueio(ficha, ms); }

/* ===================================================================== status */

/* vidaMana(ficha) → { maxHp, maxMana, cap } pelo jogo: nível/vocação + bestiário + Forja (max_hp, max_mana, capacidade).
 * A mochila é da conta e cresce como a de um Knight (a tela de Status usa a do Knight para todos). */
function vidaMana(ficha) {
    const J = exigir();
    const b = J.vidaManaBase(ficha.vocation, ficha.level);
    const best = ficha.bestiaryBonus || {};
    return {
        maxHp: b.maxHp + num(best.maxHealth) + J.atributoDaForja(ficha, 'max_hp'),
        maxMana: b.maxMana + num(best.maxMana) + J.atributoDaForja(ficha, 'max_mana'),
        cap: J.vidaManaBase('KNIGHT', ficha.level).cap + num(best.capacity) + J.atributoDaForja(ficha, 'capacidade'),
    };
}

/* regen(ficha) → { vida, mana } por segundo: natural da vocação + Forja (regen_vida/regen_mana, arredondada como no jogo)
 * + bestiário (hpRegen/manaRegen) + regeneração de item (healthgain/healthticks, managain/manaticks). No jogo sai um tique por
 * segundo desse tamanho (conferido na gravação de 09/12). Heal Party (+20 a cada 2 s) é buff de party e fica de fora. */
function regen(ficha) {
    const J = exigir();
    const base = J.regenBase[ficha.vocation] || J.regenBase.NONE;
    const it = J.regenDosItens(ficha);
    const best = ficha.bestiaryBonus || {};
    const porSeg = (q, ms) => (q > 0 && ms > 0 ? (1000 * q) / ms : 0);
    return {
        vida: porSeg(base.hp, base.hpMs) + Math.round(J.atributoDaForja(ficha, 'regen_vida')) + num(best.hpRegen) + [].concat(it.hp || []).reduce((a, x) => a + porSeg(x.amount, x.ms), 0),
        mana: porSeg(base.mana, base.manaMs) + Math.round(J.atributoDaForja(ficha, 'regen_mana')) + num(best.manaRegen) + [].concat(it.mana || []).reduce((a, x) => a + porSeg(x.amount, x.ms), 0),
    };
}

/* mitigação (%) e proteção a um elemento (%) da ficha, pelas funções do jogo */
function mitigacao(ficha) { return exigir().mitigacao(ficha); }
function protecao(ficha, tipo) { return exigir().protecaoDoElemento(ficha, tipo); }

/* chunk de regras mais novo em .playwright-mcp (b<id>-DD-MM.js, pela data do arquivo); TIBIDLE_CHUNK manda */
function chunkPadrao(raiz) {
    if (process.env.TIBIDLE_CHUNK) return process.env.TIBIDLE_CHUNK;
    const dir = require('path').join(raiz, '.playwright-mcp');
    let melhor = null;
    try {
        for (const f of fs.readdirSync(dir)) {
            if (!/^b\d+-\d\d-\d\d\.js$/.test(f)) continue;
            const t = fs.statSync(require('path').join(dir, f)).mtimeMs;
            if (!melhor || t > melhor.t) melhor = { f, t };
        }
    } catch (e) { /* sem a pasta: cai no nome antigo */ }
    return require('path').join(dir, melhor ? melhor.f : 'b8606-08-12.js');
}

module.exports = {
    chunkPadrao,
    carregar, fichaDe, monstro, danoMagia, danoBasico, curaMagia, danoRecebido, vidaMana, regen,
    /* extras para o simulador e os testes */
    bestiario, rng, rngExtremo, faixaDaMagia, skillEfetiva, passarTempo, mitigacao, protecao, selfModsDe,
    interno: () => exigir(), GANCHOS,
};
