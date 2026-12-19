'use strict';
/*
 * cacada.js — simulador das CAÇADAS do Tibidle (passo de 100 ms). Todo dano, cura, vida, mana e regeneração sai das fórmulas do
 * próprio jogo (jogo.js, chunk 8606); a geometria das áreas sai de geometria.js; criaturas, caçadas e magias de dados/*.
 *
 * Uso como biblioteca:
 *   const C = require('./cacada.js');
 *   const r = C.simular({ party, kits, formacao, cacadaId: 222, lure: 4, modificadores, duracaoMs: 3600e3, semente: 1 });
 *   const l = C.lote({ ...mesmaEntrada, sementes: 20 });            // média e dispersão de várias sementes
 * Linha de comando (party e preset tirados de uma gravação ou de um JSON de entrada):
 *   node testes/simulador/cacada.js --como sn-l4 --horas 1 --sementes 10          (XundaBr de 09/12: ficha, preset, bestiário e prey)
 *   node testes/simulador/cacada.js --como sn-l4 --cacada 233 --lure 4 --horas 2   (a mesma party em outra caçada)
 *   node testes/simulador/cacada.js --grav .playwright-mcp/grav-sn-l4-09-12.json   (só ficha + preset da gravação, sem bestiário/prey)
 *   node testes/simulador/cacada.js --entrada minha-entrada.json --cacada 222 --lure 4 --horas 2
 *
 * Entrada de simular():
 *   party: os 4 membros como o frame manda (`state.party[i]`: vocation, level, skills, equipment, maxHp, maxMana, cds, potions…);
 *   kits: { KNIGHT: {skills:[nomes], minCreatures:{nome:n}, heals:[{name,percent}], manaPotion:{name,percent}, supports:[nomes],
 *          ammo}, PALADIN: …} — o formato do preset do jogo (presets.list[i].kits). Sem kits: kitDoFrame() (gatilhos padrão);
 *   formacao: { PALADIN:[x,y], SORCERER:[x,y], DRUID:[x,y] } (Knight em [0,0]); sem ela, a `pos` do frame;
 *   cacadaId, lure (1–4);
 *   modificadores: {
 *     bestiario: {...}        bônus do bestiário da conta (jogo.bestiario); sem ele a regen. e a armadura do bestiário ficam de fora;
 *     prey: {KNIGHT:{type,percent}, …}   dano/defesa entram nas fórmulas (jogo.js); xp soma no xpPct; loot multiplica o loot;
 *     legado: true|false,     (padrão true)
 *     xpPct: n,               bônus de XP somado (boost, premium, eventos…: o jogo dá floor(xp × (1 + Σ/100)), medido 09/12);
 *     selo: [{buff|debuff, tier}]  Selo da Caçada, pelas tabelas do jogo (rB/rP do chunk 8606, ver SELO);
 *     municao: {nome: {attack, custo, area}}  (padrão: tabela MUNICAO)
 *   }
 *   faseCriatura: 'id' (padrão: a fase do relógio de cada criatura sai do id, como no jogo) | 'sorteio' (o modo de até 09/12);
 *   duracaoMs (padrão 1 h), semente, aposMorte: 'continuar' (padrão: a party volta cheia e segue, para medir mortes por hora)
 *                                                | 'parar' (a caçada acaba, como no jogo).
 * Saída: ver resumo() — xp/h, xp raw/h, abates/h, tempo por onda, dano causado/tomado por membro e elemento, curas, poções, gasto
 * em ouro, vida/mana mínimas, mortes (quem, quando, últimos golpes), mortes/h e loot esperado/h.
 *
 * Regras e de onde vêm (G = gravações de 09/12 em .playwright-mcp/, W = docs/regras-combate-wiki.md, J = código do jogo):
 *   - ondas: N do lure (sorteio min–máx); criaturas nas 8 casas vizinhas do Knight, uma por casa, paradas (G 119/119); ids em ordem
 *     de nascimento; composição = sorteio independente pelo peso (G Draken/Zao), exceto Shadow Nexus (COMPOSICAO_MEDIDA);
 *     próxima onda 9,9–10,1 s depois do último abate (G 21/21);
 *   - party: alvo = criatura viva de MENOR id (G 746/746); relógio de magia de 2 s que recomeça 0,4–0,6 s após o nascimento da onda
 *     (G 3 gravações) e relógio de ataque básico de 2 s contínuo (1º básico ≥ 0,6 s após nascer); os 4 agem em ordem K, P, S, D no
 *     mesmo tique (uma magia derruba a criatura e a do próximo já mira a seguinte — explica 100 % das runas, G);
 *   - magia: a 1ª do kit com recarga própria, de grupo (e secundária) livre, mana e criaturas na forma ≥ mínimo (G ~700/700);
 *     a poção de mana NÃO segura a runa (G: avalanche 0–1 s depois da poção, 677/h; a wiki dizia que dividiam 1 s);
 *   - cura: fila única (poção de vida + curas, na ordem do preset), uma por tique, gatilho vida ≤ % e não cheia; Heal Friend olha o
 *     Knight; Mass Healing sai se alguém no círculo do Druida está ≤ gatilho e cura todos no círculo; grupo de cura 1 s;
 *     poção de mana por último, mana < %; poções/runas dividem 1 s de descanso (W, G ≥ 0,88 s);
 *     Sharpshooter NÃO bloqueia cura (G Draken: 132 Intense Healing do Paladino com Sharpshooter renovado a cada 20 s; a wiki
 *     dizia o contrário; o /spells diz healBlocked:false);
 *   - suportes: relançados quando acabam (G: grupo a cada 120,0 s; Sharpshooter/Blood Rage 20 s; Magic Shield 200 s); magia de grupo
 *     custa mana × 35/12 com 4 na party (W 175/263/350); Heal Party = +20 de vida a cada 2 s em todos; Intense Recovery = +40 a
 *     cada 3 s por 60 s (G heal_tick 3,0 s);
 *   - regeneração: jogo.regen() por segundo (G confere o tique); Magic Shield: dano vai para a mana (G: dano 0 nos magos);
 *   - criaturas: uma fase por criatura, dada pelo id (corpo a corpo 0,5 s + 700·id mód 2 s após nascer, G 6 gravações) e o ataque
 *     k da lista 300·k ms depois (mód 2 s), cada um sorteado a cada intervalo com a chance da wiki (G: 11 espécies, offsets fixos; taxa real/wiki 1,02 ± 0,03 em 1.532
 *     lançamentos de chance < 100); os ataques extras do Canary (extrasCanary) NÃO existem no Tibidle (G: 0 lifedrain/manadrain
 *     do Angry Demon em 1.500 s de criatura viva; esperado ~150);
 *     corpo a corpo e alvo único no Knight; áreas pela forma (geometria.js, G casa a casa); dano pelo jogo.danoRecebido;
 *     ataque sem tipo ("reality reaver wave") = dano sem elemento (G: só o Blood Rage muda);
 *   - XP por abate = floor(xp × (1 + xpPct/100)) (G: 341 do Demon com 1,14 = 341,99999…).
 */
const fs = require('fs');
const path = require('path');
const J = require('./jogo.js');
const G = require('./geometria.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const CHUNK = require('./jogo.js').chunkPadrao(RAIZ); /* o mais novo de .playwright-mcp (TIBIDLE_CHUNK manda) */
const PASSO = 100;
const VOCS = ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID'];

/* ===================================================================== tabelas */

/* poções (tabela r3 do chunk 8606: cura/mana mín–máx e ouro por gole) */
const POCOES = {
    'Small Health Potion': { vida: [3, 5], custo: 0 }, 'Health Potion': { vida: [125, 175], custo: 50 },
    'Strong Health Potion': { vida: [250, 350], custo: 115 }, 'Great Health Potion': { vida: [425, 575], custo: 225 },
    'Great Spirit Potion': { vida: [250, 350], mana: [100, 200], custo: 254 }, 'Ultimate Health Potion': { vida: [650, 850], custo: 379 },
    'Ultimate Spirit Potion': { vida: [420, 580], mana: [250, 350], custo: 488 }, 'Supreme Health Potion': { vida: [875, 1125], custo: 650 },
    'Mana Potion': { mana: [75, 125], custo: 56 }, 'Strong Mana Potion': { mana: [115, 185], custo: 108 },
    'Great Mana Potion': { mana: [150, 250], custo: 158 }, 'Ultimate Mana Potion': { mana: [425, 575], custo: 488 },
};
/* munição (W Anexo B): ataque, ouro por disparo, área no alvo (burst 3×3, diamond 5×5 sem cantos) */
const MUNICAO = {
    'arrow': { attack: 25, custo: 0 }, 'sniper arrow': { attack: 28, custo: 3 }, 'burst arrow': { attack: 27, custo: 9, area: 'q3' },
    'tarsal arrow': { attack: 33, custo: 6 }, 'onyx arrow': { attack: 38, custo: 7 }, 'crystalline arrow': { attack: 65, custo: 100 },
    'diamond arrow': { attack: 37, custo: 200, area: 'r4' }, 'bolt': { attack: 30, custo: 0 }, 'piercing bolt': { attack: 33, custo: 5 },
    'vortex bolt': { attack: 36, custo: 6 }, 'power bolt': { attack: 40, custo: 7 }, 'drill bolt': { attack: 56, custo: 12 },
    'prismatic bolt': { attack: 66, custo: 20 }, 'infernal bolt': { attack: 72, custo: 30 }, 'spectral bolt': { attack: 78, custo: 70 },
};
/* runas: ouro por uso (W §3.5: área 32/4 = 8; Sudden Death 162/3 = 54) */
const CUSTO_RUNA = { 'sudden death rune': 54 };
const CUSTO_RUNA_PADRAO = 8;
/* Selo da Caçada (chunk 8606: rB buffs × (10 + perigo)/10, rP debuffs; perigo = Σ rO[tier]; textos do chunk 8177) */
const SELO = {
    buffs: { abundante: [4, 7, 10, 14, 20], rico_t1: [10, 20, 30, 45, 60], guardiao_generoso: [9, 20, 33, 58, 100], cacador_bestiario: [25, 40, 60, 80, 100], dano_grupo: [5, 10, 15, 22, 30], reducao_dano: [5, 10, 15, 20, 25], rico_t2: [40, 70, 100, 150, 220] },
    debuffs: { ferozes: [10, 20, 30, 45, 60], resistentes: [10, 15, 20, 30, 40], resilientes: [10, 20, 30, 45, 60], sedentos: [50, 60, 70, 80, 100], saqueados: [20, 30, 40, 50, 60] },
    perigoPorTier: { 1: 1, 2: 1, 3: 2, 4: 2, 5: 3 },
};
/* composição medida (G): Shadow Nexus nunca repete Fury/Juggernaut/Hellhound/Demon/Undead Dragon numa onda; o resto é Angry Demon.
 * Lure 4 (8): 3 AD + 1 de cada (21/21 ondas); lure 3 (7): 2 AD + 1 de cada (3/3); lure 2 (5): nº de AD 0/1/2/3 em 7/15/26/21 de 69
 * ondas (gravações sn, sn-l2-pepsi, sn-l2-paulo e sn-l2-noite de 09/12, usado como distribuição empírica; até 09/12 à noite eram
 * 3/5/5/7 de 20 ondas); lure 1 (3): sem medida — 3 tirados da lista do lure 4 embaralhada. */
const COMPOSICAO_MEDIDA = {
    222: { unicas: ['Fury', 'Juggernaut', 'Hellhound', 'Demon', 'Undead Dragon'], resto: 'Angry Demon', restoPorN: { 8: [[3, 1]], 7: [[2, 1]], 5: [[0, 7], [1, 15], [2, 26], [3, 21]] } },
};

/* ===================================================================== dados */

let D = null;
function dados() {
    if (D) return D;
    if (!J.interno || !jogoCarregado) { J.carregar(CHUNK); jogoCarregado = true; }
    const ler = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
    let loot = null;
    try { loot = ler('loot-por-cacada.json'); } catch (e) { loot = null; }
    D = { monstros: ler('dados/monstros.json').monstros, cacadas: ler('dados/cacadas.json').cacadas, magias: ler('dados/magias.json').magias, loot };
    return D;
}
let jogoCarregado = false;
function carregarJogo(chunk) { J.carregar(chunk || CHUNK); jogoCarregado = true; }

const tipoCombate = (t) => {
    if (!t) return 'COMBAT_UNDEFINEDDAMAGE';
    const u = String(t).toUpperCase();
    if (u === 'LIFEDRAIN' || u === 'MANADRAIN') return 'COMBAT_' + u;
    if (u === 'POISON') return 'COMBAT_EARTHDAMAGE';
    if (u === 'BLEEDING') return 'COMBAT_PHYSICALDAMAGE';
    if (u === 'CURSED') return 'COMBAT_DEATHDAMAGE';
    return 'COMBAT_' + u + 'DAMAGE';
};

/* magia pelo nome (a runa de ataque, não a de conjurar) */
const cacheMagia = new Map();
function magiaPorNome(nome) {
    if (!nome) return null;
    const k = String(nome).toLowerCase();
    if (cacheMagia.has(k)) return cacheMagia.get(k);
    const ms = dados().magias;
    const c = Object.entries(ms).filter(([kk, v]) => v.nome.toLowerCase() === k || kk === k || kk.startsWith(k + ' ('));
    const e = (/rune/.test(k) && c.find(([, v]) => /^rune\//.test(v.arquivo))) || c.find(([, v]) => v.disponivel && v.grupo !== 'support' && v.categoria !== 'conjura_item') ||
        c.find(([, v]) => v.disponivel) || c[0];
    const m = e ? e[1] : null;
    let res = null;
    if (m) {
        res = Object.assign({}, m, {
            /* formato do catálogo /spells, que as funções do jogo esperam */
            jogo: { file: m.arquivo, name: m.nome, group: m.grupo, combatType: m.tipo && m.tipo !== 'healing' ? tipoCombate(m.tipo) : (m.grupo === 'healing' ? 'COMBAT_HEALING' : undefined), formulaType: m.formulaTipo, blockArmor: !!m.bloqueiaArmadura, isRune: !!m.runa, formula: m.formula },
            runa: !!m.runa || /^rune\//.test(m.arquivo || ''),
        });
    }
    cacheMagia.set(k, res);
    return res;
}

/* criatura → objeto do jogo (jogo.monstro) + ataques com forma */
const cacheMonstro = new Map();
function criatura(nome, vidaExtraPct) {
    const k = nome.toLowerCase() + '|' + (vidaExtraPct || 0);
    if (cacheMonstro.has(k)) return cacheMonstro.get(k);
    const m = dados().monstros[nome.toLowerCase()];
    if (!m) throw new Error('cacada.js: criatura sem dados: ' + nome);
    const base = J.monstro({
        name: m.nome, hp: m.hp, xp: m.xp, armor: m.armor, defense: m.defense, mitigation: m.mitigation, race: m.race,
        elements: Object.entries(m.elements || {}).map(([t, p]) => ({ type: tipoCombate(t), percent: p })), attacks: [],
    }, vidaExtraPct || 0);
    /* idx = posição na lista COMPLETA da criatura (com os ataques sem dano, como speed/firefield): o jogo rola o ataque k 300·k ms
     * depois do corpo a corpo (G, ver nascer()) */
    const ataques = (m.ataques || []).map((a, idx) => ({ a, idx })).filter(({ a }) => a.max > 0 || a.tipo === 'manadrain').map(({ a, idx }) => ({
        idx, nome: a.nome, tipo: a.tipo, type: tipoCombate(a.tipo), min: a.min, max: a.max, chance: a.chance, intervalo: a.intervaloMs || 2000,
        forma: a.forma, melee: a.forma && a.forma.tipo === 'melee' || a.nome === 'melee',
    }));
    const res = { dados: m, base, ataques, curas: (m.heals || []).map((h) => ({ min: h.min, max: h.max, chance: h.chance, intervalo: h.intervaloMs || 2000 })) };
    cacheMonstro.set(k, res);
    return res;
}

/* ms após nascer da 1ª rolagem de cada ataque da criatura `c` (de criatura()), com a fase do corpo a corpo fase0 ∈ [0, 2000):
 * 500 + (fase0 + 300·k) mód 2000 para o ataque k da lista (G; ver nascer()); intervalo ≠ 2 s: fase própria sorteada com r.
 * 500 ms (até 09/12 à noite, 450 = o menor visto): média de (corpo a corpo − nascimento − 700·id) mód 2 s em 4 gravações = 506–530 ms,
 * a mesma medida que dá 506–534 ms para a 1ª magia da party depois da onda (que o motor põe em 400–600, média 500) — os dois relógios
 * partem do mesmo instante. */
const ATRASO_1A_ROLAGEM = 500;
function primeirasRolagens(c, fase0, r) {
    return c.ataques.map((a) => ATRASO_1A_ROLAGEM + (a.intervalo === 2000 ? (fase0 + 300 * a.idx) % 2000 : Math.floor((r ? r() : 0) * a.intervalo)));
}

/* ===================================================================== buffs próprios */

/* selfMods (dano causado/recebido, defesa desligada, % de skill) dos buffs próprios pelo nome — jogo.selfModsDe, que desde 09/12
 * acha também o Blood Rage (id "rage" na tabela do jogo; antes cacada.js contornava buscando pelo arquivo da magia). Mantido com
 * este nome por compatibilidade. */
function selfModsPorNomes(nomes) { return J.selfModsDe(nomes); }

/* roubo de mana/vida dos imbuements vestidos, como o jogo soma (chunk 8606, a8): effect {type:'skill', value:'manaleech'|'lifeleech',
 * bonus} com remainingMs > 0; bonus 300/500/800 = 3/5/8 % (Void), 500/1000/2500 = 5/10/25 % (Vampirism). Devolve frações. */
function leechDaFicha(ficha) {
    let mana = 0, vida = 0;
    for (const it of Object.values((ficha && ficha.equipment) || {})) {
        for (const im of (it && it.imbuements) || []) {
            const e = im && im.effect;
            if (!e || !(im.remainingMs > 0) || e.type !== 'skill') continue;
            if (e.value === 'manaleech') mana += (Number(e.bonus) || 0) / 100;
            if (e.value === 'lifeleech') vida += (Number(e.bonus) || 0) / 100;
        }
    }
    return { mana: mana / 100, vida: vida / 100 };
}
const BUFFS_PROPRIOS = ['Sharpshooter', 'Blood Rage', 'Protector'];

/* ficha do jogo (jogo.fichaDe, que já lê os buffs próprios ativos no frame); o bônus de skill que sobra vai para partyBonus
 * de modo que a skill efetiva = a do frame (value + bonus) */
function fichaCorrigida(m, opcoes) {
    const f = J.fichaDe(m, opcoes);
    f.partyBonus = Object.assign({}, f.partyBonus);
    for (const s of ['melee', 'distance', 'shielding', 'magic']) {
        const sk = m.skills && m.skills[s];
        if (!sk || typeof sk !== 'object' || typeof sk.bonus !== 'number') continue;
        const dif = (sk.value + sk.bonus) - J.skillEfetiva(f, s);
        if (dif) f.partyBonus[s] = (f.partyBonus[s] || 0) + dif;
    }
    return f;
}

/* ===================================================================== kits */

/* kit a partir do frame (sem preset): magias do kit na ordem, curas da barra, gatilhos padrão do jogo (cura 60 %, mana 30 %) */
function kitDoFrame(m) {
    const heals = [];
    for (const h of (m.cds && m.cds.heals) || []) {
        if (h && h.name) heals.push({ name: h.name, percent: h.name === 'Intense Recovery' ? 100 : 60 });
        else if (h === null && m.potions && m.potions.heal) heals.push({ name: m.potions.heal.name, percent: 40 });
    }
    return {
        skills: (m.kit || []).map((k) => k.name), minCreatures: {}, heals,
        manaPotion: m.potions && m.potions.mana ? { name: m.potions.mana.name, percent: 30 } : null,
        supports: ((m.cds && m.cds.supports) || []).map((s) => s && s.name), ammo: null,
    };
}

/* ===================================================================== modificadores */

function resumoSelo(selo) {
    const lista = selo || [];
    const perigo = lista.reduce((a, s) => a + (SELO.perigoPorTier[s.tier] || 0), 0);
    const buff = (n) => lista.reduce((a, s) => (s.buff === n ? a + SELO.buffs[n][s.tier - 1] * (10 + perigo) / 10 : a), 0);
    const deb = (n) => lista.reduce((a, s) => (s.debuff === n ? a + SELO.debuffs[n][s.tier - 1] : a), 0);
    return {
        perigo, xpPct: buff('abundante'), danoPct: buff('dano_grupo'), reducaoPct: buff('reducao_dano'),
        ferozesPct: deb('ferozes'), resistentesPct: deb('resistentes'), resilientesPct: deb('resilientes'),
        sedentosPct: deb('sedentos'), saqueadosPct: deb('saqueados'),
    };
}

/* composição de uma onda de n criaturas (nomes, na ordem de nascimento = ordem dos ids) */
function composicaoDaOnda(cac, n, r) {
    const med = COMPOSICAO_MEDIDA[cac.id];
    const nomes = [];
    if (med) {
        let resto;
        const tab = med.restoPorN[n];
        if (tab) { let tot = tab.reduce((a, x) => a + x[1], 0), u = r() * tot; resto = tab[0][0]; for (const [k, w] of tab) { if ((u -= w) < 0) { resto = k; break; } } }
        if (resto == null || n - resto > med.unicas.length) {
            const lista = med.unicas.concat([med.resto, med.resto, med.resto]);
            for (let i = lista.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [lista[i], lista[j]] = [lista[j], lista[i]]; }
            return lista.slice(0, n);
        }
        const un = med.unicas.slice();
        for (let i = un.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [un[i], un[j]] = [un[j], un[i]]; }
        for (let i = 0; i < n - resto; i++) nomes.push(un[i]);
        for (let i = 0; i < resto; i++) nomes.push(med.resto);
        for (let i = nomes.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [nomes[i], nomes[j]] = [nomes[j], nomes[i]]; }
        return nomes;
    }
    const tot = cac.monstros.reduce((a, m) => a + (m.peso || 1), 0);
    for (let i = 0; i < n; i++) {
        let u = r() * tot, esc = cac.monstros[0];
        for (const m of cac.monstros) { if ((u -= (m.peso || 1)) < 0) { esc = m; break; } }
        nomes.push(esc.nome);
    }
    return nomes;
}

/* n ondas sorteadas (para conferir a regra de composição) */
function sortearOndas(cacadaId, lure, n, semente) {
    dados();
    const cac = dados().cacadas[cacadaId];
    const r = J.rng(semente || 1);
    const f = cac.lure[lure - 1];
    return Array.from({ length: n }, () => composicaoDaOnda(cac, f.min + Math.floor(r() * (f.max - f.min + 1)), r));
}

/* ===================================================================== simulação */

function simular(entrada) {
    dados();
    const e = entrada || {};
    const mod = e.modificadores || {};
    const selo = resumoSelo(mod.selo);
    const r = J.rng(e.semente == null ? 1 : e.semente);
    const uni = (a, b) => a + Math.floor(r() * (b - a + 1));
    const cac = dados().cacadas[e.cacadaId];
    if (!cac) throw new Error('cacada.js: caçada ' + e.cacadaId + ' sem dados');
    const lure = Math.max(1, Math.min(e.lure || cac.maxLure || 1, cac.lure.length));
    const faixaLure = cac.lure[lure - 1];
    const duracao = e.duracaoMs || 3600e3;
    const passo = e.passoMs || PASSO; /* passo do laço; os relógios (2 s, 1 s…) acumulam e disparam no 1º tique ≥ a hora marcada */
    const aposMorte = e.aposMorte || 'continuar';
    const xpPct = (mod.xpPct || 0) + selo.xpPct + Object.values(mod.prey || {}).reduce((a, p) => a + (p && (p.bonus || p).type === 'xp' ? (p.bonus || p).percent : 0), 0);
    const lootPreyPct = Math.max(0, ...Object.values(mod.prey || {}).map((p) => (p && (p.bonus || p).type === 'loot' ? (p.bonus || p).percent : 0)));
    const municoes = Object.assign({}, MUNICAO, mod.municao || {});
    const multDanoParty = (1 + selo.danoPct / 100) * (1 - selo.resistentesPct / 100);
    const multDanoCriatura = (1 + selo.ferozesPct / 100) * (1 - selo.reducaoPct / 100);

    /* ---------------------------------------------------------------- party */
    const membros = (e.party || []).slice().sort((a, b) => VOCS.indexOf(String(a.vocation).toUpperCase()) - VOCS.indexOf(String(b.vocation).toUpperCase()));
    const P = membros.map((m, i) => {
        const voc = String(m.vocation).toUpperCase();
        const kit = (e.kits && e.kits[voc]) || kitDoFrame(m);
        const arma = (m.equipment && m.equipment.weapon && m.equipment.weapon.attrs) || {};
        let municao = null;
        if (voc === 'PALADIN' && arma.weaponType === 'distance') {
            const nome = kit.ammo || (arma.ammotype === 'bolt' ? 'bolt' : 'arrow');
            municao = Object.assign({ nome }, municoes[nome] || municoes.arrow);
        }
        const prey = mod.prey && mod.prey[voc];
        const ficha = fichaCorrigida(m, { bestiario: mod.bestiario, prey, legado: mod.legado, municao: municao ? { attack: municao.attack } : null });
        const vm = { maxHp: ficha.maxHp, maxMana: ficha.maxMana };
        const pos = voc === 'KNIGHT' ? [0, 0] : ((e.formacao && e.formacao[voc]) || m.pos || [2, 0]).slice();
        const reg = J.regen(ficha);
        const kitFrame = new Map((m.kit || []).map((k) => [k.name, k]));
        const ataques = (kit.skills || []).map((nome) => {
            if (!nome) return null;
            const mg = magiaPorNome(nome);
            if (!mg) return null;
            const kf = kitFrame.get(nome);
            return {
                nome, mg, min: Math.max(1, (kit.minCreatures && kit.minCreatures[nome]) || 1),
                mana: kf && kf.mana != null ? kf.mana : (mg.mana || 0), cd: kf && kf.cooldownMs ? kf.cooldownMs : (mg.recargaMs || 2000),
                cdGrupo: mg.recargaGrupoMs || 2000, sec: mg.grupoSecundario, cdSec: mg.recargaGrupoSecundarioMs || 0,
            };
        }).filter(Boolean);
        const curas = (kit.heals || []).filter((h) => h && h.name).map((h) => {
            const pot = POCOES[h.name];
            if (pot) return { nome: h.name, pct: h.percent, pocao: pot };
            const mg = magiaPorNome(h.name);
            return mg ? { nome: h.name, pct: h.percent, mg, mana: mg.mana || 0, cd: mg.recargaMs || mg.buffMs || 1000 } : null;
        }).filter(Boolean);
        const suportes = (kit.supports || []).filter(Boolean).map((n) => {
            const mg = magiaPorNome(n);
            if (!mg) return null;
            const grupo = mg.categoria === 'party';
            const dur = n === 'Magic Shield' ? 200000 : (mg.buffMs || 20000);
            return { nome: n, mg, mana: grupo ? Math.round((mg.mana || 0) * 35 / 12) : (mg.mana || 0), dur, cd: mg.recargaMs || 2000, sec: mg.grupoSecundario, cdSec: mg.recargaGrupoSecundarioMs || 0 };
        }).filter(Boolean);
        const pm = kit.manaPotion && kit.manaPotion.name && kit.manaPotion.percent > 0 ? { nome: kit.manaPotion.name, pct: kit.manaPotion.percent, pocao: POCOES[kit.manaPotion.name] || POCOES['Mana Potion'] } : null;
        const baseSelf = ficha.selfMods ? Object.assign({}, ficha.selfMods) : undefined;
        const leech = leechDaFicha(ficha);
        return {
            i, voc, m, ficha, pos, kit, ataques, curas, suportes, pm, municao, reg, vm,
            leechMana: leech.mana, leechVida: leech.vida,
            legMagia: leech.mana || leech.vida ? J.interno().legado(ficha, 'spell') : 0,
            legBasico: leech.mana || leech.vida ? J.interno().legado(ficha, arma.weaponType === 'wand' ? 'wand' : 'basic') : 0,
            custoWand: arma.weaponType === 'wand' ? (arma.mana || 0) : 0,
            hp: vm.maxHp, mana: vm.maxMana, prontos: {}, grpAtk: 0, grpCura: 0, grpSup: 0, sec: {}, exausto: 0, buffs: {},
            proxRegen: uni(0, 9) * 100, hot: null, baseSelf,
        };
    });
    const K = P.find((p) => p.voc === 'KNIGHT') || P[0];

    /* buffs próprios ativos → selfMods da ficha (o resto do bônus do frame fica em partyBonus) */
    function atualizarSelf(p) {
        const ativos = Object.keys(p.buffs).filter((n) => p.buffs[n] > t && BUFFS_PROPRIOS.includes(n));
        p.ficha.selfMods = selfModsPorNomes(ativos);
        p.proxSelf = ativos.length ? Math.min(...ativos.map((n) => p.buffs[n])) : null;
    }
    /* começa sem os buffs do frame: os suportes do kit os relançam no 1º tique */
    for (const p of P) atualizarSelf(p);

    /* ---------------------------------------------------------------- estatísticas */
    const S = {
        abates: 0, abatesPorCriatura: {}, xp: 0, xpRaw: 0, ondas: 0, limpezas: [], ciclos: [],
        membros: P.map((p) => ({
            voc: p.voc, danoCausado: {}, danoTomado: {}, absorvidoMana: 0, curas: {}, curaTotal: 0, pocoes: {}, magias: {}, basicos: 0, rouboMana: 0, rouboVida: 0,
            vidaMin: p.vm.maxHp, vidaMinPct: 1, manaMin: p.vm.maxMana, manaMinPct: 1, ultimos: [], minJanela: 1, minJanelas: [],
        })),
        ouro: { pocoes: 0, runas: 0, municao: 0 }, mortes: [], quaseMortes: [], /* quase-morte: vida < 10 % (conta de novo só depois de voltar a > 50 %) */
        ataquesCriatura: {}, /* "criatura|ataque|tipo" → {n (lançamentos com alvo), dano: {VOC: [golpes, soma]}} */
        tempoVivo: {}, /* criatura → ms vivos somados (para lançamentos por segundo de criatura viva) */
        curasCriatura: {}, /* criatura → [curas, soma] */
    };
    const regMagia = (p, n) => { const s = S.membros[p.i]; s.magias[n] = (s.magias[n] || 0) + 1; };

    /* ---------------------------------------------------------------- ondas */
    let t = 0;
    let proxId = 1;
    let vivos = []; /* {id, nome, c (criatura), mon, hp, pos, prox:{ataque i: t}, proxCura} */
    let nascOnda = null, proxOnda = 0, proxMagia = Infinity, proxBasico = uni(0, 19) * 100;
    let ultimoAbate = null;

    const composicao = (n) => composicaoDaOnda(cac, n, r);
    const VIZINHAS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
    let ondaFixa = 0;
    function nascer() {
        let lista;
        if (e.ondasFixas && e.ondasFixas.length) {
            /* repetição: a sequência de ondas de uma gravação (composição, ordem dos ids e casas), em ciclo */
            lista = e.ondasFixas[ondaFixa++ % e.ondasFixas.length].map((c) => ({ nome: c.nome, pos: c.pos.slice(), idReal: c.id }));
        } else {
            const n = Math.min(8, uni(faixaLure.min, faixaLure.max));
            const casas = VIZINHAS.slice();
            for (let i = casas.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [casas[i], casas[j]] = [casas[j], casas[i]]; }
            lista = composicao(n).map((nome, k) => ({ nome, pos: casas[k] }));
        }
        vivos = lista.map(({ nome, pos, idReal }) => {
            const c = criatura(nome, selo.resilientesPct);
            const mon = Object.assign({}, c.base);
            J.passarTempo(mon, 0);
            /* relógios dos ataques (G, 4 gravações, 11 espécies, ~3.000 lançamentos): a criatura tem UMA fase (o corpo a corpo rola
             * 0,5–2,5 s após nascer) e o ataque k da lista dela rola SEMPRE 300·k ms depois do corpo a corpo
             * (mód 2 s), na ordem da wiki (os ataques sem dano, como speed/firefield, também ocupam posição; os do Canary que o
             * Tibidle tem vêm depois). Ex.: Juggernaut combat +300, largeredring +600, speed +900; Demon manadrain +300, fogo +600,
             * firefield +900, energia +1.200, gfbfisico +1.500; Undead Dragon lifedrain da linha +1.800, logo depois da terra da
             * linha (+1.500): os dois feixes saem juntos. Antes (até 09/12) cada ataque tinha fase própria independente — mesma taxa,
             * mas rajadas da mesma criatura mais raras. Com tudo no mesmo tique, 5 Reality Reavers matavam o Knight do Zao 6×/h
             * (real: 0). As curas: fase própria.
             * FASE PELO ID (medido 09/12 à noite): a fase NÃO é sorteada — o corpo a corpo da criatura de id N rola (700·N mód 2 s) depois
             * dos 500 ms. Em 6 gravações (sn-l4, sn-l2-pepsi, zao-l4, draken-l4, energy-l4, salt-morte; ~950 criaturas) a diferença
             * de fase entre ids consecutivos da mesma onda tem mediana 700 ms (p10–p90 651–765, o resto é o quadro de ~150 ms), com id
             * pulado vale 2×700 ≡ 1.400, 3×700 ≡ 100, 4×700 ≡ 800; e (fase − 700·id) mód 2 s fica em 300–700 ms em 100 % das criaturas
             * (uniforme seria 20 %). Consequência: dentro da onda as criaturas ficam em grade de 100 ms (|Δfase| só em ~0–200 e
             * 500–800 ms) e certas combinações caem sempre juntas (ex. sn-l4 150 s: gfbfisico do Demon 819, terra do Undead Dragon 822
             * e fogo do Angry Demon 821 no mesmo quadro, lifedrain do 822 +300 e largeredring do Juggernaut 824 +450 — o vale de 5 %
             * do Feiticeiro). Até aqui (09/12) a fase era sorteada por criatura; faseCriatura: 'sorteio' volta ao modo antigo. */
            const id = proxId++;
            /* na repetição de uma gravação usa o id do jogo (mesma fase da onda real, com os ids pulados); senão, o id do motor */
            const fase0 = e.faseCriatura === 'sorteio' ? Math.floor(r() * 2000) : (700 * (idReal != null ? idReal : id)) % 2000;
            const proxAt = primeirasRolagens(c, fase0, r).map((x) => t + x);
            const fase = (iv) => t + ATRASO_1A_ROLAGEM + Math.floor(r() * (iv || 2000));
            return { id, idReal, nome, c, mon, hp: c.base.maxHp, maxHp: c.base.maxHp, pos, prox: proxAt, proxCura: c.curas.map((h) => fase(h.intervalo)) };
        });
        nascOnda = t;
        S.ondas++;
        proxMagia = t + 400 + uni(0, 2) * 100;
    }
    const alvo = () => { let a = null; for (const c of vivos) if (c.hp > 0 && (!a || c.id < a.id)) a = c; return a; };
    function matar(c) {
        c.hp = 0;
        S.abates++;
        S.abatesPorCriatura[c.nome] = (S.abatesPorCriatura[c.nome] || 0) + 1;
        const xb = c.c.dados.xp || 0;
        S.xpRaw += xb;
        S.xp += Math.floor(xb * ((100 + xpPct) / 100)); /* (100+%)/100 como o jogo: 300 × 1,14 = 341,999… → 341 (G) */
        ultimoAbate = t;
        if (logAbate) logAbate.push([ondaFixa - 1, c.idReal != null ? c.idReal : c.id, c.nome, t - nascOnda]);
    }
    const logAbate = e.registrarAbates ? [] : null; /* [índice da onda fixa, id (do jogo na repetição), criatura, ms desde o nascimento] (análise) */
    const detalhe = {}; /* "V|magia" → [lançamentos, alvos, dano] (o dano conta inteiro, como o evento do jogo) */
    const regDet = (p, n, lanc, alvos, dano) => { const k = p.voc[0] + '|' + n; const x = detalhe[k] || (detalhe[k] = [0, 0, 0]); x[0] += lanc; x[1] += alvos; x[2] += dano; };
    let nomeAtual = null;
    function ferir(p, c, d, tipo) {
        if (!(d > 0) || c.hp <= 0) return;
        d = Math.round(d * multDanoParty);
        if (nomeAtual) regDet(p, nomeAtual, 0, 1, d);
        const real = Math.min(d, c.hp);
        c.hp -= d;
        const s = S.membros[p.i].danoCausado;
        s[tipo] = (s[tipo] || 0) + real;
        /* roubo de vida/mana (imbuement Vampirism/Void): % do dano causado, sem o Legado (wiki, regra 9 do dano), chance 100 %
         * nos 3 tiers (/assets/imbuements.json). Conta o dano que entrou (real), não o que passou da vida da criatura. */
        if ((p.leechMana || p.leechVida) && p.hp > 0) {
            const leg = nomeAtual === 'básico' ? p.legBasico : p.legMagia;
            const base = real / (1 + (leg || 0) / 100);
            const sm = S.membros[p.i];
            if (p.leechMana) {
                const g = Math.min(Math.floor(base * p.leechMana), p.vm.maxMana - p.mana);
                if (g > 0) { p.mana += g; sm.rouboMana += g; }
            }
            if (p.leechVida) {
                const g = Math.min(Math.floor(base * p.leechVida), p.vm.maxHp - p.hp);
                if (g > 0) { p.hp += g; sm.rouboVida += g; }
            }
        }
        if (c.hp <= 0) matar(c);
    }

    /* ---------------------------------------------------------------- party age */
    function cobertura(p, mg, a) {
        /* criaturas atingidas por uma magia lançada por p com alvo a */
        const casas = G.casasMagia(mg, p.pos, a.pos);
        if (!casas) return [a];
        const s = G.conjunto(casas);
        return vivos.filter((c) => c.hp > 0 && s.has(c.pos[0] + ',' + c.pos[1]));
    }
    function magiaDeAtaque(p) {
        const a = alvo();
        if (!a) return;
        if (p.grpAtk > t) return;
        for (const at of p.ataques) {
            if ((p.prontos[at.nome] || 0) > t) continue;
            if (at.sec && (p.sec[at.sec] || 0) > t) continue;
            /* runa: a poção NÃO a segura (G: o Druida bebe ~1 poção/s e lança a avalanche 0–1 s depois de beber em 677/h;
             * a wiki diz que dividem 1 s de descanso — não vale para a runa) */
            if (!at.mg.runa && p.mana < at.mana) continue;
            const alvos = cobertura(p, at.mg, a);
            if (alvos.length < at.min) continue;
            /* lança */
            if (!at.mg.runa) p.mana -= at.mana;
            else { const custo = CUSTO_RUNA[at.nome.toLowerCase()] || CUSTO_RUNA_PADRAO; S.ouro.runas += custo * (r() * 100 < selo.sedentosPct ? 2 : 1); }
            p.prontos[at.nome] = t + at.cd;
            p.grpAtk = t + at.cdGrupo;
            if (at.sec && at.cdSec) p.sec[at.sec] = t + at.cdSec;
            regMagia(p, at.nome);
            regDet(p, at.nome, 1, 0, 0);
            nomeAtual = at.nome;
            const tipo = at.mg.jogo.combatType;
            for (const c of alvos) {
                if (c.hp <= 0) continue;
                ferir(p, c, J.danoMagia(p.ficha, at.mg.jogo, Object.assign(c.mon, { hp: c.hp }), r), tipo);
            }
            return;
        }
    }
    function basico(p) {
        const a = alvo();
        if (!a) return;
        if (p.custoWand) { if (p.mana < p.custoWand) return; p.mana -= p.custoWand; }
        S.membros[p.i].basicos++;
        nomeAtual = 'básico';
        let alvos = [a];
        if (p.municao) {
            S.ouro.municao += p.municao.custo * (p.municao.custo && r() * 100 < selo.sedentosPct ? 2 : 1);
            if (p.municao.area) {
                const off = p.municao.area === 'q3' ? G.offsetsRaio(3) : G.offsetsRaio(4);
                const s = new Set(off.map(([x, y]) => (a.pos[0] + x) + ',' + (a.pos[1] + y)));
                alvos = vivos.filter((c) => c.hp > 0 && s.has(c.pos[0] + ',' + c.pos[1]));
            }
        }
        for (const c of alvos) {
            if (c.hp <= 0) continue;
            const det = {};
            c.mon.hp = c.hp;
            const d = J.danoBasico(p.ficha, c.mon, r, det);
            const tipo = det.elems && det.elems.length && !det.phys ? det.elems[0].type : 'COMBAT_PHYSICALDAMAGE';
            ferir(p, c, d, tipo);
        }
    }
    const logCura = e.registrarCuras ? [] : null; /* [ms, quem cura, alvo, nome, vida do alvo antes e depois (fração)] (análise das curas) */
    function curar(p, alvoP, v, nome, quem) {
        if (alvoP.hp <= 0) return 0;
        const real = Math.max(0, Math.min(v, alvoP.vm.maxHp - alvoP.hp));
        if (logCura) logCura.push([t, quem.i, alvoP.i, nome, alvoP.hp / alvoP.vm.maxHp, (alvoP.hp + real) / alvoP.vm.maxHp]);
        alvoP.hp += real;
        const s = S.membros[quem.i];
        s.curas[nome] = s.curas[nome] || { n: 0, total: 0 };
        s.curas[nome].total += real;
        s.curaTotal += real;
        return real;
    }
    const pct = (p) => p.hp / p.vm.maxHp * 100;
    const naoCheio = (p) => p.hp < p.vm.maxHp;
    function tentarCura(p) {
        for (const c of p.curas) {
            if (c.pocao) {
                if (p.exausto > t) continue;
                if (!(pct(p) <= c.pct && naoCheio(p))) continue;
                p.exausto = t + 1000;
                curar(p, p, uni(c.pocao.vida[0], c.pocao.vida[1]), c.nome, p);
                if (c.pocao.mana) p.mana = Math.min(p.vm.maxMana, p.mana + uni(c.pocao.mana[0], c.pocao.mana[1]));
                S.membros[p.i].curas[c.nome].n++;
                S.membros[p.i].pocoes[c.nome] = (S.membros[p.i].pocoes[c.nome] || 0) + 1;
                S.ouro.pocoes += c.pocao.custo * (r() * 100 < selo.sedentosPct ? 2 : 1);
                return true;
            }
            if (p.grpCura > t || (p.prontos[c.nome] || 0) > t || p.mana < c.mana) continue;
            const n = c.nome;
            if (n === 'Heal Friend') {
                if (K === p || K.hp <= 0 || !(pct(K) <= c.pct && naoCheio(K))) continue;
                p.mana -= c.mana; p.grpCura = t + 1000; p.prontos[n] = t + c.cd;
                curar(K, K, J.curaMagia(p.ficha, c.mg.jogo, r, { propria: false }), n, p);
                S.membros[p.i].curas[n].n++;
                return true;
            }
            if (n === 'Mass Healing') {
                const s = G.conjunto(G.casasMatriz(c.mg.areaMatriz, p.pos, 0, false));
                const dentro = P.filter((q) => q.hp > 0 && s.has(q.pos[0] + ',' + q.pos[1]));
                if (!dentro.some((q) => pct(q) <= c.pct && naoCheio(q))) continue;
                p.mana -= c.mana; p.grpCura = t + 1000; p.prontos[n] = t + c.cd;
                for (const q of dentro) curar(q, q, J.curaMagia(p.ficha, c.mg.jogo, r, { propria: q === p }), n, p);
                S.membros[p.i].curas[n].n++;
                return true;
            }
            if (!(pct(p) <= c.pct && naoCheio(p))) continue;
            if (n === 'Intense Recovery' || n === 'Recovery') {
                if (p.hot && p.hot.fim > t) continue;
                p.mana -= c.mana; p.grpCura = t + 1000; p.prontos[n] = t + 60000;
                p.hot = { nome: n, fim: t + 60000, prox: t + 3000, valor: n === 'Intense Recovery' ? 40 : 0, cada: 3000 };
                S.membros[p.i].curas[n] = S.membros[p.i].curas[n] || { n: 0, total: 0 };
                S.membros[p.i].curas[n].n++;
                return true;
            }
            p.mana -= c.mana; p.grpCura = t + 1000; p.prontos[n] = t + c.cd;
            curar(p, p, J.curaMagia(p.ficha, c.mg.jogo, r, { propria: true }), n, p);
            S.membros[p.i].curas[n].n++;
            return true;
        }
        return false;
    }
    function tentarSuporte(p) {
        if (p.grpSup > t) return;
        for (const s of p.suportes) {
            if ((p.buffs[s.nome] || 0) > t) continue;
            if ((p.prontos[s.nome] || 0) > t) continue;
            if (s.sec && (p.sec[s.sec] || 0) > t) continue;
            if (p.mana < s.mana) continue;
            p.mana -= s.mana;
            p.buffs[s.nome] = t + s.dur;
            p.prontos[s.nome] = t + s.cd;
            if (s.sec && s.cdSec) p.sec[s.sec] = t + s.cdSec;
            p.grpSup = t + 2000;
            if (s.nome === 'Heal Party') healParty = { fim: t + s.dur, prox: t + 2000 };
            atualizarSelf(p);
            regMagia(p, s.nome);
            return;
        }
    }
    function tentarMana(p) {
        if (!p.pm || p.exausto > t) return;
        if (!(p.mana < p.vm.maxMana * p.pm.pct / 100)) return;
        p.exausto = t + 1000;
        const pt = p.pm.pocao;
        p.mana = Math.min(p.vm.maxMana, p.mana + uni(pt.mana[0], pt.mana[1]));
        if (pt.vida) curar(p, p, uni(pt.vida[0], pt.vida[1]), p.pm.nome, p);
        S.membros[p.i].pocoes[p.pm.nome] = (S.membros[p.i].pocoes[p.pm.nome] || 0) + 1;
        S.ouro.pocoes += pt.custo * (r() * 100 < selo.sedentosPct ? 2 : 1);
    }
    let healParty = null;
    const disputa = e.registrarDisputa ? {} : null;
    const logDano = e.registrarDano ? P.map(() => []) : null; /* [ms, dano na vida, 'criatura|ataque/tipo', id, vida depois] por membro (análise de rajadas) */

    /* ---------------------------------------------------------------- criaturas agem */
    function contarAtaque(c, at, p, d) {
        const k = c.nome + '|' + at.nome + '|' + at.type;
        const a = S.ataquesCriatura[k] || (S.ataquesCriatura[k] = { n: 0, dano: {} });
        if (!p) { a.n++; return; }
        const x = a.dano[p.voc] || (a.dano[p.voc] = [0, 0]);
        x[0]++; x[1] += d;
    }
    function receber(p, c, at, d) {
        contarAtaque(c, at, p, d > 0 ? d : 0);
        if (!(d > 0) || p.hp <= 0) return;
        d = Math.round(d * multDanoCriatura);
        const s = S.membros[p.i];
        if (at.type === 'COMBAT_MANADRAIN') { p.mana = Math.max(0, p.mana - d); return; }
        let vida = d;
        if ((p.buffs['Magic Shield'] || 0) > t) { const abs = Math.min(p.mana, d); p.mana -= abs; vida = d - abs; s.absorvidoMana += abs; }
        if (logDano) logDano[p.i].push([t, vida, c.nome + '|' + at.nome + '/' + at.type.replace(/^COMBAT_|DAMAGE$/g, ''), c.id, Math.max(0, p.hp - vida)]);
        if (vida > 0) {
            p.hp -= vida;
            s.danoTomado[at.type] = (s.danoTomado[at.type] || 0) + vida;
        }
        s.ultimos.push([t, c.nome, at.nome, at.type.replace(/^COMBAT_|DAMAGE$/g, '').toLowerCase(), vida, Math.max(0, p.hp)]);
        if (s.ultimos.length > 8) s.ultimos.shift();
    }
    function agirCriatura(c) {
        for (let k = 0; k < c.c.ataques.length; k++) {
            if (c.prox[k] > t) continue;
            const at = c.c.ataques[k];
            c.prox[k] += at.intervalo;
            if (at.melee) {
                if (K.hp > 0) { contarAtaque(c, at, null, 0); receber(K, c, at, J.danoRecebido(K.ficha, { tipo: 'melee', min: at.min, max: at.max, chance: at.chance }, r)); }
                continue;
            }
            if (!(r() * 100 < at.chance)) continue;
            contarAtaque(c, at, null, 0);
            const casas = G.casasAtaqueCriatura(at.forma, c.pos, K.pos);
            const alvos = casas ? (() => { const s = G.conjunto(casas); return P.filter((q) => q.hp > 0 && s.has(q.pos[0] + ',' + q.pos[1])); })() : (K.hp > 0 ? [K] : []);
            for (const q of alvos) receber(q, c, at, J.danoRecebido(q.ficha, { tipo: 'magia', min: at.min, max: at.max, type: at.type }, r));
        }
        for (let k = 0; k < c.c.curas.length; k++) {
            if (c.proxCura[k] > t) continue;
            const h = c.c.curas[k];
            c.proxCura[k] += h.intervalo;
            if (r() * 100 < h.chance && c.hp < c.maxHp) {
                const v = Math.min(c.maxHp - c.hp, uni(h.min, h.max));
                c.hp += v;
                const x = S.curasCriatura[c.nome] || (S.curasCriatura[c.nome] = [0, 0]); x[0]++; x[1] += v;
            }
        }
    }

    function morreu(p) {
        S.mortes.push({ quem: p.voc, ms: t, onda: S.ondas, criaturas: vivos.filter((c) => c.hp > 0).map((c) => c.nome), ultimosGolpes: S.membros[p.i].ultimos.slice() });
    }
    function reiniciar() {
        for (const q of P) { q.quase = false; q.hp = q.vm.maxHp; q.mana = q.vm.maxMana; q.prontos = {}; q.sec = {}; q.buffs = {}; q.hot = null; q.grpAtk = q.grpCura = q.grpSup = q.exausto = 0; atualizarSelf(q); }
        healParty = null;
        vivos = []; nascOnda = null; proxOnda = t + 10000; proxMagia = Infinity;
    }

    /* ---------------------------------------------------------------- laço */
    const janelaMin = e.janelaMinMs || 0; /* vida mínima em janelas deste tamanho (para comparar com gravações curtas) */
    let proxJanela = janelaMin;
    proxOnda = 0;
    let fim = false;
    /* party: magia (relógio da onda), básico (relógio contínuo), suporte, cura, poção de mana; depois regeneração e curas no tempo */
    function partyAge() {
        const temAlvo = vivos.some((c) => c.hp > 0);
        if (temAlvo && t >= proxMagia) { for (const p of P) magiaDeAtaque(p); proxMagia += 2000; }
        if (t >= proxBasico) {
            if (temAlvo && nascOnda != null && t - nascOnda >= 600) for (const p of P) basico(p);
            proxBasico += 2000;
        }
        for (const p of P) {
            if (p.proxSelf != null && t >= p.proxSelf) atualizarSelf(p);
            /* disputa: poção pronta, vida ≤ gatilho da poção de vida e mana < gatilho da de mana — qual sai (G: teste da Supreme) */
            const pv = disputa && p.pm && p.exausto <= t && p.mana < p.vm.maxMana * p.pm.pct / 100 ? p.curas.find((c) => c.pocao && pct(p) <= c.pct && naoCheio(p)) : null;
            const nAntes = pv ? (S.membros[p.i].pocoes[pv.nome] || 0) : 0, mAntes = pv ? (S.membros[p.i].pocoes[p.pm.nome] || 0) : 0;
            tentarSuporte(p); tentarCura(p); tentarMana(p);
            if (pv) {
                const d = disputa[p.voc] || (disputa[p.voc] = { vida: 0, mana: 0, nenhuma: 0 });
                if ((S.membros[p.i].pocoes[pv.nome] || 0) > nAntes) d.vida++; else if ((S.membros[p.i].pocoes[p.pm.nome] || 0) > mAntes) d.mana++; else d.nenhuma++;
            }
        }
        for (const p of P) {
            if (t >= p.proxRegen) { p.hp = Math.min(p.vm.maxHp, p.hp + p.reg.vida); p.mana = Math.min(p.vm.maxMana, p.mana + p.reg.mana); p.proxRegen += 1000; }
            if (p.hot && t >= p.hot.prox && p.hot.prox <= p.hot.fim) { curar(p, p, p.hot.valor, p.hot.nome, p); p.hot.prox += p.hot.cada; }
        }
        if (healParty && t >= healParty.prox && healParty.prox <= healParty.fim) {
            const druida = P.find((q) => q.voc === 'DRUID') || P[0];
            for (const q of P) curar(q, q, 20, 'Heal Party', druida);
            healParty.prox += 2000;
        }
    }
    /* reação da party: o jogo cura no tique SEGUINTE ao golpe (G sn-l4/draken: das curas logo após um golpe, 1/3 sai no mesmo frame
     * de ~150 ms e 2/3 no frame seguinte = ~100 ms de atraso). Por isso, em cada tique, a party age ANTES das criaturas: o golpe
     * deste tique só é visto no próximo. reacaoMesmoTique: true volta ao modo antigo (até 09/12: cura no mesmo tique do golpe). */
    const reacaoMesmoTique = !!e.reacaoMesmoTique;
    for (t = 0; t < duracao && !fim; t += passo) {
        /* onda */
        if (!vivos.length && nascOnda == null && t >= proxOnda) nascer();
        for (const c of vivos) J.passarTempo(c.mon, passo);
        for (const p of P) J.passarTempo(p.ficha, passo);

        if (!reacaoMesmoTique) partyAge();

        /* criaturas */
        for (const c of vivos) if (c.hp > 0) { agirCriatura(c); S.tempoVivo[c.nome] = (S.tempoVivo[c.nome] || 0) + passo; }

        /* vida/mana mínimas logo depois do dano (o frame do jogo mostra esse vale, antes da cura: G) — até 09/12 eram medidas
         * depois da cura do mesmo tique e saíam rasas demais */
        if (janelaMin && t >= proxJanela) { for (const p of P) { const s = S.membros[p.i]; s.minJanelas.push(s.minJanela); s.minJanela = 1; } proxJanela += janelaMin; }
        for (const p of P) {
            const s = S.membros[p.i];
            const h = Math.max(0, p.hp);
            if (janelaMin) s.minJanela = Math.min(s.minJanela, h / p.vm.maxHp);
            if (h < s.vidaMin) { s.vidaMin = h; s.vidaMinPct = h / p.vm.maxHp; }
            if (p.mana < s.manaMin) { s.manaMin = p.mana; s.manaMinPct = p.mana / p.vm.maxMana; }
            if (h / p.vm.maxHp < 0.1 && !p.quase) { p.quase = true; S.quaseMortes.push({ quem: p.voc, ms: t }); }
            else if (h / p.vm.maxHp > 0.5) p.quase = false;
        }
        const morto = P.find((p) => p.hp <= 0);
        if (morto) { morreu(morto); if (aposMorte === 'parar') { fim = true; break; } reiniciar(); continue; }

        if (reacaoMesmoTique) partyAge();

        /* fim da onda */
        if (nascOnda != null && !vivos.some((c) => c.hp > 0)) {
            S.limpezas.push((ultimoAbate == null ? t : ultimoAbate) - nascOnda);
            vivos = [];
            proxOnda = t + 9900 + uni(0, 2) * 100;
            if (S.ondas > 1 && S._nascAnterior != null) S.ciclos.push(nascOnda - S._nascAnterior);
            S._nascAnterior = nascOnda;
            nascOnda = null; proxMagia = Infinity;
        }
    }
    const res = resumo(S, t, { cac, lure, xpPct, lootPreyPct, selo, P, fatorRisco: e.fatorRisco == null ? FATOR_RISCO : e.fatorRisco });
    res.partyDetalhe = detalhe;
    if (logDano) res.logDano = logDano;
    if (logAbate) res.logAbate = logAbate;
    if (logCura) res.logCura = logCura;
    if (disputa) res.disputaPocao = disputa;
    return res;
}

/* ===================================================================== risco
 *
 * riscoBruto = o que o motor dá (mortes por hora com a party voltando cheia depois de cada morte). riscoAjustado = riscoBruto ×
 * FATOR_RISCO: o viés que SOBROU depois das correções de 09/12, medido no Histórico real da XundaBr (validar.historico(): 23,8 h
 * de Shadow Nexus, nível 203–205, 07–09/12, 11 sessões refeitas com o equipamento, a barra e o prey de cada uma):
 *   - sessões de lure sem ambiguidade (terminaram na lure 2, ou na 3 com abates/h de lure 3): 8 mortes reais × 4,16 esperadas = 1,92;
 *     lure 2 sozinha (14,6 h): 3 × 0,56 (5,4; IC 95 % 1,1–16) · lure 3 (5,6 h): 5 × 3,60 (1,4);
 *   - todas, repartindo o tempo entre a lure final e a anterior pelos abates/h: 9 × 5,39 = 1,67 (tudo na lure final: 0,50).
 * FATOR_RISCO = 2 (o 1,67–1,92 arredondado para cima). Onde o risco é baixo (perto do filtro de 1/24 h) o Histórico sugere viés
 * MAIOR (5×, só 3 mortes): para o filtro use riscoAjustado.mortesHSup95 (limite superior de 95 % de Poisson — com 0 mortes ele
 * só fica ≤ 1/24 h depois de 72 h × fator simuladas) e olhe quaseMortesH. Diário: docs/plans/2026-12-09-simulador-progresso.md.
 * Remedido em 09/12 à noite com 3× mais horas simuladas (lure 2: 240 h por config.; lures 3–4: 72 h), depois da fase pelo id e da
 * composição nova da lure 2: 9 mortes reais × 4,11 esperadas = 2,19 (motor antigo, mesmas horas: 9 × 4,71 = 1,91; a rodada curta de
 * 80 h dava 1,67 — a diferença é sorte do motor: as configs. da lure 2 têm 5–23 mortes em 240 h). Por lure: lure 2 3 × 0,33 (9×,
 * IC 95 % ~2–27×), lures 3–4 6 × 3,78 (1,6×). Nenhuma causa mecânica achada (regras de cura, chance, dano, rajadas e geometria
 * conferem; em aberto: a fila de trás apanha ~6 % a mais no real — ver o diário), então o fator fica em 2: a razão nova (2,19,
 * IC 95 % ~1,0–4,2 com 9 mortes) não se distingue dele. A Supreme ausente nas mortes do Knight foi explicada ao vivo em 09/12 (grav.
 * sn-l3-supreme): com a poção atrás da Wound Cleansing na fila, a WC e a Mana Potion travam no mesmo tique e a recarga da poção vai
 * sempre para a mana — é a regra que tentarCura/tentarMana já seguem (registrarDisputa mede). */
/* 18/12 — conferido numa 2.ª conta: Histórico da ShamanBr (.playwright-mcp/hist-shamanbr-18-12.json), Shadow Nexus lure 4, nível 287–313,
 * com o equipamento de hoje: 149 h reais e 0 mortes; o motor (ficha do relatório de 18/12, barra de cada sessão, 280 h por config.)
 * espera 0,90 morte bruta (barra atual: 0 em 280 h; a anterior: 3 em 280 h, todas do Knight) → 1,8 com o fator (P(0) = 16 %).
 * Juntando com a XundaBr: 9 × (4,41 + 0,90) = 1,7 — o fator fica em 2. */
const FATOR_RISCO = 2;
/* limite superior de 95 % (unilateral) de uma taxa de Poisson com k eventos em h horas (Wilson–Hilferty; k = 0 → 3,0/h) */
function poissonSup95(k, h) {
    if (!(h > 0)) return null;
    if (k === 0) return 2.996 / h;
    const n = k + 1;
    return n * Math.pow(1 - 1 / (9 * n) + 1.645 / (3 * Math.sqrt(n)), 3) / h;
}
function risco(mortes, horas, quaseMortes, fator) {
    const f = fator == null ? 1 : fator;
    const mH = (mortes / horas) * f;
    return {
        fator: f, mortesH: mH, mortesHSup95: poissonSup95(mortes, horas) * f, horasPorMorte: mH > 0 ? 1 / mH : null,
        pMorteEm1h: 1 - Math.exp(-mH), pMorteEm24h: 1 - Math.exp(-24 * mH), quaseMortesH: quaseMortes / horas,
        mortes, horasSimuladas: horas,
    };
}

/* ===================================================================== resumo */

function lootEsperado(cac, abatesPorCriatura, horas, mult) {
    const D0 = dados();
    if (!D0.loot || !D0.loot.cacadas[cac.id]) return null;
    const tab = D0.loot.cacadas[cac.id];
    const itens = {};
    let valor = 0;
    for (const [nome, n] of Object.entries(abatesPorCriatura)) {
        for (const [id, item, chance, max] of tab[nome] || []) {
            const q = n * Math.min(1, chance / 100000 * mult) * (1 + max) / 2;
            const v = D0.loot._valores[id] != null ? D0.loot._valores[id] : (item === 'gold coin' ? 1 : item === 'platinum coin' ? 100 : 0);
            itens[item] = itens[item] || { qtd: 0, valor: 0 };
            itens[item].qtd += q / horas;
            itens[item].valor += q * v / horas;
            valor += q * v;
        }
    }
    return { valorH: valor / horas, itens };
}

function resumo(S, t, x) {
    const horas = t / 3600e3;
    const med = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
    const lootMult = (1 + x.lootPreyPct / 100) * (1 - x.selo.saqueadosPct / 100);
    const gasto = S.ouro.pocoes + S.ouro.runas + S.ouro.municao;
    const mortesH = S.mortes.length / horas;
    return {
        cacada: x.cac.nome, cacadaId: x.cac.id, lure: x.lure, horas, xpPct: x.xpPct,
        xpH: S.xp / horas, xpRawH: S.xpRaw / horas, abatesH: S.abates / horas, abates: S.abates, abatesPorCriatura: S.abatesPorCriatura,
        ondas: S.ondas, limpezaMediaMs: med(S.limpezas), cicloMedioMs: med(S.ciclos),
        membros: S.membros.map((s, i) => {
            const p = x.P[i];
            const soma = (o) => Object.values(o).reduce((a, v) => a + v, 0);
            const curasN = {};
            for (const [n, c] of Object.entries(s.curas)) curasN[n] = { porMin: c.n / horas / 60, total: c.total };
            return {
                voc: s.voc, maxHp: p.vm.maxHp, maxMana: p.vm.maxMana,
                danoCausadoH: soma(s.danoCausado) / horas, danoCausadoPorElemento: s.danoCausado,
                danoTomadoH: soma(s.danoTomado) / horas, danoTomadoPorElemento: s.danoTomado, absorvidoManaH: s.absorvidoMana / horas,
                curaTotalH: s.curaTotal / horas, curas: curasN,
                pocoesPorMin: Object.fromEntries(Object.entries(s.pocoes).map(([n, v]) => [n, v / horas / 60])),
                magiasPorMin: Object.fromEntries(Object.entries(s.magias).map(([n, v]) => [n, v / horas / 60])),
                basicosPorMin: s.basicos / horas / 60,
                rouboManaH: s.rouboMana / horas, rouboVidaH: s.rouboVida / horas,
                vidaMin: s.vidaMin, vidaMinPct: s.vidaMinPct, manaMin: s.manaMin, manaMinPct: s.manaMinPct,
                vidaMinPorJanela: s.minJanelas,
            };
        }),
        ouro: { pocoes: S.ouro.pocoes / horas, runas: S.ouro.runas / horas, municao: S.ouro.municao / horas, totalH: gasto / horas },
        ataquesCriatura: S.ataquesCriatura, tempoVivoCriatura: S.tempoVivo, curasCriatura: S.curasCriatura,
        riscoBruto: risco(S.mortes.length, horas, S.quaseMortes.length, 1), riscoAjustado: risco(S.mortes.length, horas, S.quaseMortes.length, x.fatorRisco),
        quaseMortesH: S.quaseMortes.length / horas, quaseMortesPorMembro: S.quaseMortes.reduce((o, q) => { o[q.quem] = (o[q.quem] || 0) + 1; return o; }, {}),
        mortes: S.mortes, mortesH, pMorteEm1h: 1 - Math.exp(-mortesH), horasPorMorte: S.mortes.length ? horas / S.mortes.length : null,
        loot: lootEsperado(x.cac, S.abatesPorCriatura, horas, lootMult),
    };
}

/* lote: várias sementes, médias e desvio */
function lote(entrada) {
    const n = entrada.sementes || 10;
    const base = entrada.semente || 1;
    const rs = [];
    for (let k = 0; k < n; k++) rs.push(simular(Object.assign({}, entrada, { semente: base + k * 7919 })));
    const campos = ['xpH', 'xpRawH', 'abatesH', 'limpezaMediaMs', 'cicloMedioMs', 'mortesH'];
    const est = {};
    for (const c of campos) {
        const v = rs.map((x) => x[c]).filter((y) => y != null);
        const m = v.reduce((a, b) => a + b, 0) / v.length;
        const dp = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, v.length - 1));
        est[c] = { media: m, dp };
    }
    const horas = rs.reduce((a, x) => a + x.horas, 0);
    const mortes = rs.reduce((a, x) => a + x.mortes.length, 0);
    est.mortesH = { media: mortes / horas, dp: est.mortesH.dp };
    est.pMorteEm1h = 1 - Math.exp(-mortes / horas);
    const quase = rs.reduce((a, x) => a + x.quaseMortesH * x.horas, 0);
    est.riscoBruto = risco(mortes, horas, quase, 1);
    est.riscoAjustado = risco(mortes, horas, quase, entrada.fatorRisco == null ? FATOR_RISCO : entrada.fatorRisco);
    est.mortesPorMembro = rs.reduce((o, x) => { for (const d of x.mortes) o[d.quem] = (o[d.quem] || 0) + 1; return o; }, {});
    est.horasSimuladas = horas;
    est.mortesTotal = mortes;
    est.ouroH = rs.reduce((a, x) => a + x.ouro.totalH, 0) / rs.length;
    est.lootH = rs[0].loot ? rs.reduce((a, x) => a + x.loot.valorH, 0) / rs.length : null;
    est.membros = rs[0].membros.map((m0, i) => {
        const avg = (f) => rs.reduce((a, x) => a + f(x.membros[i]), 0) / rs.length;
        return {
            voc: m0.voc, danoTomadoH: avg((m) => m.danoTomadoH), danoCausadoH: avg((m) => m.danoCausadoH), curaTotalH: avg((m) => m.curaTotalH),
            vidaMinPct: Math.min(...rs.map((x) => x.membros[i].vidaMinPct)),
            pocoesPorMin: avg((m) => Object.values(m.pocoesPorMin).reduce((a, b) => a + b, 0)),
            rouboManaH: avg((m) => m.rouboManaH || 0), rouboVidaH: avg((m) => m.rouboVidaH || 0),
        };
    });
    return { estatisticas: est, rodadas: rs };
}

/* ===================================================================== entrada a partir de uma gravação */

/* lê uma gravação (.playwright-mcp/grav-*.json) e devolve a entrada de simular(): party do 1º frame, preset ativo, caçada, lure */
function entradaDaGravacao(arquivo, extra) {
    let g = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
    if (typeof g === 'string') g = JSON.parse(g);
    let party = null, lure = g.lureTier;
    for (const [, txt] of g.frames) {
        const d = JSON.parse(txt).data;
        if (d.state && d.state.party && d.state.party.length) { party = d.state.party; break; }
    }
    const pr = g.presets && g.presets.list && g.presets.list[g.presets.active];
    return Object.assign({ party, kits: pr ? pr.kits : null, formacao: pr ? pr.formation : null, cacadaId: g.huntId, lure }, extra || {});
}

/* ===================================================================== linha de comando */

function arg(nome, padrao) {
    const i = process.argv.indexOf('--' + nome);
    return i > 0 ? process.argv[i + 1] : padrao;
}
if (require.main === module) {
    const fmt = (v, d) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: d == null ? 0 : d }));
    let ent;
    if (arg('como')) {
        /* a mesma situação de uma gravação de validação (ficha, kit, formação, bestiário e prey da conta naquele dia), sem repetir as ondas */
        const Vd = require('./validar.js');
        ent = Vd.entradaSim(arg('como'), Vd.medirReal(arg('como')));
    } else if (arg('conta')) {
        /* a conta montada por contas.js (relatório do helper "RELATÓRIO P/ SIMULADOR", ou as fontes antigas) — precisa de --cacada */
        const K = require('./contas.js');
        const conta = K.carregar(arg('conta'));
        console.log(K.descrever(conta).split('\n').slice(0, 2).join('\n'));
        for (const a of conta.avisos || []) console.log('  aviso: ' + a);
        if (!arg('cacada')) { console.log('--conta pede --cacada <id> (e --lure n)'); process.exit(1); }
        ent = K.entradaPara(conta, { cacadaId: +arg('cacada'), lure: +arg('lure', '1') });
    } else if (arg('grav')) ent = entradaDaGravacao(path.resolve(arg('grav')));
    else if (arg('entrada')) ent = JSON.parse(fs.readFileSync(path.resolve(arg('entrada')), 'utf8'));
    else { console.log('uso: node testes/simulador/cacada.js --como sn|sn-l4|draken-l4|zao-l4 | --conta <nome|relatório.json> | --grav <gravação.json> | --entrada <entrada.json> [--cacada id] [--lure n] [--horas h] [--sementes n] [--xp pct] [--json]'); process.exit(1); }
    if (arg('cacada')) ent.cacadaId = +arg('cacada');
    if (arg('lure')) ent.lure = +arg('lure');
    ent.duracaoMs = +(arg('horas', '1')) * 3600e3;
    ent.sementes = +arg('sementes', '1');
    ent.modificadores = Object.assign({}, ent.modificadores || {});
    if (arg('xp')) ent.modificadores.xpPct = +arg('xp');
    const { estatisticas: e, rodadas } = lote(ent);
    if (process.argv.includes('--json')) { console.log(JSON.stringify({ estatisticas: e, rodada1: rodadas[0] }, null, 1)); process.exit(0); }
    const r0 = rodadas[0];
    console.log(`${r0.cacada} (${r0.cacadaId}) lure ${r0.lure} — ${ent.sementes} × ${fmt(ent.duracaoMs / 3600e3, 2)} h simuladas`);
    console.log(`xp/h ${fmt(e.xpH.media)} ± ${fmt(e.xpH.dp)} · xp raw/h ${fmt(e.xpRawH.media)} · abates/h ${fmt(e.abatesH.media, 1)} · limpeza ${fmt(e.limpezaMediaMs.media / 1000, 1)} s · ciclo ${fmt(e.cicloMedioMs.media / 1000, 1)} s`);
    console.log(`mortes: ${e.mortesTotal} em ${fmt(e.horasSimuladas, 1)} h → bruto ${fmt(e.riscoBruto.mortesH, 3)}/h (até ${fmt(e.riscoBruto.mortesHSup95, 3)}/h com 95 %) · ajustado ×${fmt(e.riscoAjustado.fator, 2)} = ${fmt(e.riscoAjustado.mortesH, 3)}/h (P(≥1 em 24 h) = ${fmt(100 * e.riscoAjustado.pMorteEm24h, 1)} %) · quase-mortes (vida < 10 %) ${fmt(e.riscoBruto.quaseMortesH, 2)}/h · ${JSON.stringify(e.mortesPorMembro)}`);
    console.log(`gasto ${fmt(e.ouroH)} ouro/h · loot ${fmt(e.lootH)} ouro/h`);
    for (const m of e.membros) console.log(`  ${m.voc.padEnd(8)} dano tomado ${fmt(m.danoTomadoH)}/h · causado ${fmt(m.danoCausadoH)}/h · cura ${fmt(m.curaTotalH)}/h · poções ${fmt(m.pocoesPorMin, 2)}/min · vida mín ${fmt(100 * m.vidaMinPct, 1)} %`);
    const mortes = rodadas.flatMap((x) => x.mortes);
    for (const d of mortes.slice(0, 3)) console.log(`  morte: ${d.quem} aos ${fmt(d.ms / 1000)} s — ` + d.ultimosGolpes.map((g) => `${g[1]} ${g[2]}/${g[3]} ${g[4]}`).join(', '));
}

module.exports = { leechDaFicha, simular, lote, sortearOndas, primeirasRolagens, risco, poissonSup95, FATOR_RISCO, composicaoDaOnda, fichaCorrigida, selfModsPorNomes, resumo, entradaDaGravacao, kitDoFrame, magiaPorNome, criatura, resumoSelo, carregarJogo, POCOES, MUNICAO, SELO, COMPOSICAO_MEDIDA, PASSO };
