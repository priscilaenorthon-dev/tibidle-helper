'use strict';
/*
 * validar.js — compara o simulador (cacada.js) com as gravações reais de 09/12 (.playwright-mcp/grav-*.json).
 *
 * Para cada gravação monta a mesma situação — ficha dos 4 do 1º frame, kit/formação em uso (frame + preset), caçada, lure,
 * bestiário e prey da conta naquele dia — simula várias sementes e compara com o real, na janela em que a lure era a do teste:
 * abates/h, tempo por onda (limpeza e ciclo), xp/h, dano tomado por membro, poções de mana por minuto, curas por minuto, vida mínima.
 *
 *   node testes/simulador/validar.js                 (as 4 gravações; SEMENTES=8 HORAS=1 por padrão)
 *   node testes/simulador/validar.js sn-l4 zao-l4    (só algumas)
 *   VERBOSO=1 …                                       (detalhe por membro)
 * Uso como biblioteca: require('./validar.js').validar(nome, {sementes, horas}) → {real, sim, linhas}.
 * Node puro.
 */
const fs = require('fs');
const path = require('path');
const C = require('./cacada.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const DIR = process.env.TIBIDLE_GRAV_DIR || path.join(RAIZ, '.playwright-mcp');
const V = ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID'];

/* bestiário da XundaBr em 09/12 (jogo.bestiario(meta.huntBestiary da gravação 1, /hunts/select) — o mesmo de jogo.test.js) */
const BESTIARIO_XUNDA_09_12 = { maxHealth: 26, maxMana: 74, capacity: 338, armor: 3, attack: 1, distance: 1, magicLevel: 1, hpRegen: 7, manaRegen: 9 };
/* prey da XundaBr em 09/12 (meta.preyBuffs da gravação 1, 517–533 s): vale só na caçada 222 (huntId do prey).
 * Até 526 s o Knight tinha dano 28 %; depois, defesa 32 % (travado). Paladino xp 4 %, Sorcerer loot 1 %, Druida dano 36 %. */
const PREY_SN_ANTES = { KNIGHT: { type: 'damage', percent: 28 }, PALADIN: { type: 'xp', percent: 4 }, SORCERER: { type: 'loot', percent: 1 }, DRUID: { type: 'damage', percent: 36 } };
const PREY_SN_DEPOIS = Object.assign({}, PREY_SN_ANTES, { KNIGHT: { type: 'defense', percent: 32 } });
/* prey da noite de 09/12 (gravação sn-l2-paulo, 23:19 UTC): K defesa 32 % e D dano 36 %, os dois da caçada 222; P e S sem prey (o xp 4 %
 * do Paladino já tinha acabado) */
const PREY_SN_NOITE = { KNIGHT: { type: 'defense', percent: 32 }, DRUID: { type: 'damage', percent: 36 } };
const PREY_TROCA_UTC = '2026-12-09T04:15:20Z'; /* início da gravação sn (04:06:35 UTC) + 526 s */
/* XP: floor(xp × 1,10) em Draken/Zao (sem prey) e × 1,14 no Shadow Nexus (+4 % do prey de xp do Paladino) — kill.xp das gravações */
const XP_BASE_PCT = 10;

/* kit antigo da gravação 1 (o mesmo state.party[].kit do frame; o preset do cabeçalho só chegou aos 603 s). Gatilhos e mínimos
 * EXATOS: a barra da sessão do Histórico de 09/12 01:06 (Shadow Nexus, mesmo equipamento — .playwright-mcp/hist-xunda-09-12.json),
 * que bate com os medidos em medidas-sn-09-12.md §5 (Mass Healing 90, Heal Friend 80, Intense Healing do S 70, mana 30). */
const KIT_SN_ANTIGO = {
    KNIGHT: { skills: ['Fierce Berserk', 'Berserk', 'Groundshaker', 'Lesser Front Sweep'], minCreatures: { 'Fierce Berserk': 2, Berserk: 2, Groundshaker: 2, 'Lesser Front Sweep': 1 },
        heals: [{ name: 'Intense Wound Cleansing', percent: 35 }, { name: 'Ultimate Health Potion', percent: 30 }, { name: 'Great Health Potion', percent: 40 }], manaPotion: { name: 'Mana Potion', percent: 30 }, supports: ['Train Party', null] },
    PALADIN: { skills: ['Divine Caldera', 'avalanche rune', 'Strong Ethereal Spear', 'Divine Missile'], minCreatures: { 'Divine Caldera': 2, 'avalanche rune': 2, 'Strong Ethereal Spear': 1, 'Divine Missile': 1 },
        heals: [{ name: 'Salvation', percent: 40 }, { name: 'Divine Healing', percent: 60 }, { name: 'Ultimate Spirit Potion', percent: 30 }, { name: 'Great Spirit Potion', percent: 40 }], manaPotion: { name: 'Mana Potion', percent: 30 }, supports: ['Sharpshooter', 'Protect Party'], ammo: 'burst arrow' },
    SORCERER: { skills: ['Energy Wave', 'Rage of the Skies', 'thunderstorm rune', 'Strong Energy Strike'], minCreatures: { 'Energy Wave': 1, 'Rage of the Skies': 5, 'thunderstorm rune': 2, 'Strong Energy Strike': 1 },
        heals: [{ name: 'Ultimate Healing', percent: 50 }, { name: 'Intense Healing', percent: 70 }, { name: 'Health Potion', percent: 0 }], manaPotion: { name: 'Mana Potion', percent: 30 }, supports: ['Enchant Party', null] },
    DRUID: { skills: ['Strong Ice Wave', 'Eternal Winter', 'avalanche rune', 'Strong Ice Strike'], minCreatures: { 'Strong Ice Wave': 1, 'Eternal Winter': 6, 'avalanche rune': 2, 'Strong Ice Strike': 1 },
        heals: [{ name: 'Mass Healing', percent: 90 }, { name: 'Ultimate Healing', percent: 50 }, { name: 'Heal Friend', percent: 80 }, { name: 'Health Potion', percent: 50 }], manaPotion: { name: 'Mana Potion', percent: 30 }, supports: ['Heal Party', null] },
};

/* as 4 gravações: janela (ms da gravação) em que a lure era a do teste */
const GRAVACOES = {
    'sn': { arquivo: 'grav-sn-09-12.json', lure: 2, de: 0, ate: 517000, kits: KIT_SN_ANTIGO, prey: PREY_SN_ANTES, nota: 'lure 2 (0–517 s), kit antigo, prey do Knight = dano 28 %' },
    'sn-l4': { arquivo: 'grav-sn-l4-09-12.json', lure: 4, de: 8000, ate: Infinity, prey: PREY_SN_DEPOIS, nota: 'Extremo, preset do cabeçalho = kit do frame' },
    'draken-l4': { arquivo: 'grav-draken-l4-09-12.json', lure: 4, de: 1300, ate: Infinity, prey: null, nota: 'Extremo, setup Satsuyuki; prey é da caçada 222 (não vale aqui)' },
    'zao-l4': { arquivo: 'grav-zao-l4-09-12.json', lure: 4, de: 0, ate: Infinity, prey: null, nota: 'Extremo, setup Vokimzinho' },
    'zao-l4b': { arquivo: 'grav-zao-l4b-09-12.json', lure: 4, de: 0, ate: Infinity, prey: null, nota: 'Extremo, setup Vokimzinho, 2º bloco (~40 min depois do zao-l4); sem morte' },
    'energy-l4': { arquivo: 'grav-energy-l4-09-12.json', lure: 4, de: 0, ate: Infinity, prey: null, nota: 'Energy Portal (225) Extremo, setup do Cesanasz (SN) em uso; 7 gear wheels em 360 abates (esperado 8,0)' },
    /* de 200 s: o Magic Shield do setup anterior (Energy Portal) seguiu ativo no Druida até ~170 s (30 golpes no escudo, nenhum depois) */
    'sn-l2-pepsi': { arquivo: 'grav-sn-l2-pepsi-09-12.json', lure: 2, de: 200000, ate: Infinity, prey: PREY_SN_DEPOIS, nota: 'Médio (lure 2), setup Pepsi Twist 239 — 1º do ranking seguro do simulador; 200 s–12 min, sem morte' },
    /* setup Paulo pitzer trocado às 23:19:22 UTC; a gravação começa 23:19:54 e a 1ª onda vem aos 17,6 s — de 40 s para tirar o efeito da troca */
    'sn-l2-paulo': { arquivo: 'grav-sn-l2-paulo-09-12.json', lure: 2, de: 40000, ate: Infinity, prey: PREY_SN_NOITE, nota: 'Médio (lure 2), setup Paulo pitzer (mural), noite de 09/12; 40 s–11 min, sem morte' },
    /* só risco: 174 s até a MORTE do Druida (Bashmu, largeicering de energia ~1.200) — curta demais para xp/h e dano/h */
    'salt-morte': { arquivo: 'grav-salt-morte-09-12.json', lure: 1, de: 0, ate: Infinity, prey: null, soRisco: true, nota: 'Salt Caves (250), setup Northon do helper; morte do Druida aos 174 s' },
    /* teste da Supreme (09/12, 22:36 BRT): Paulo pitzer com a barra do Knight trocada ao vivo (envios: update_battle_config aos 3 s)
     * por IR100/IWC40/WC55/SHP40, lure 2→3 aos 4 s; prey de todos já vencido (dano no Knight = motor sem prey); Knight morreu aos 96 s
     * sem nenhuma Supreme — a WC e a Mana Potion travadas no mesmo tique (ver o diário) */
    'sn-l3-supreme': { arquivo: 'grav-sn-l3-supreme-09-12.json', lure: 3, de: 4000, ate: Infinity, prey: null, soRisco: true, nota: 'Shadow Nexus lure 3, barra do teste da Supreme; morte do Knight aos 96 s' },
};

/* ===================================================================== leitura da gravação (real) */

const cacheGrav = new Map();
function lerGravacao(nome) {
    if (cacheGrav.has(nome)) return cacheGrav.get(nome);
    const cfg = GRAVACOES[nome];
    let g = JSON.parse(fs.readFileSync(path.join(DIR, cfg.arquivo), 'utf8'));
    if (typeof g === 'string') g = JSON.parse(g);
    const frames = g.frames.map(([ms, txt]) => { const d = JSON.parse(txt).data; return { ms, ev: d.events || [], st: d.state || {}, an: d.analyzer ? { sg: d.analyzer.suppliesGold, lg: d.analyzer.lootGold, el: d.analyzer.elapsedMs } : null }; });
    const res = { meta: g, frames };
    cacheGrav.clear(); /* uma gravação por vez na memória (são 80–110 MB cada) */
    cacheGrav.set(nome, res);
    return res;
}

function medirReal(nome) {
    const cfg = GRAVACOES[nome];
    const { meta, frames } = lerGravacao(nome);
    const dados = JSON.parse(fs.readFileSync(path.join(__dirname, 'dados', 'cacadas.json'), 'utf8')).cacadas[meta.huntId];
    const xpBase = Object.fromEntries(dados.monstros.map((m) => [m.nome, m.xp]));
    const nomes = {};
    const ondas = []; let cur = null;
    const m = V.map(() => ({ danoVida: 0, escudo: 0, pocoesMana: 0, curas: 0, vidaMinPct: 1, heals: {} }));
    let party0 = null, an0 = null, an1 = null;
    const sgParty = []; /* [ms, Σ suppliesGold dos 4] — gasto real na MESMA janela das ondas (18/12) */
    /* fim da janela de medida = nascimento da ÚLTIMA onda da janela: as horas (T abaixo) só contam ciclos completos, então o dano,
     * as poções, as curas e a vida mínima também param ali. Até 09/12 a última onda (incompleta, 6–17 s depois do nascimento)
     * entrava no dano mas não nas horas — o real saía 2–6 % acima (era quase todo o "−5 % de dano tomado" do simulador). */
    let fimJanela = -Infinity;
    for (const f of frames) if (f.ms >= cfg.de && f.ms <= cfg.ate && f.st.lureTier === cfg.lure && f.ev.some((e) => e.kind === 'wave')) fimJanela = f.ms;
    for (const f of frames) {
        if (f.an && f.ms >= cfg.de && f.ms <= cfg.ate && f.st.lureTier === cfg.lure) { if (!an0) an0 = f.an; an1 = f.an; }
        for (const a of f.st.active || []) nomes[a.id] = a.name;
        if (!party0 && f.st.party && f.st.party.length) party0 = f.st.party;
        if (f.st.party && f.st.party.length && f.st.party.every((p) => typeof p.suppliesGold === 'number')) sgParty.push([f.ms, f.st.party.reduce((a, p) => a + p.suppliesGold, 0)]);
        const dentro = f.ms >= cfg.de && f.ms <= cfg.ate;
        const medir = f.ms < fimJanela; /* eventos do frame da última onda já são dela */
        for (const e of f.ev) {
            if (e.kind === 'spawn') nomes[e.id] = e.name;
            if (e.kind === 'wave') { cur = dentro && f.st.lureTier === cfg.lure ? { ms: f.ms, kills: [], xp: 0, xpRaw: 0, criaturas: null } : null; if (cur) ondas.push(cur); }
            if (e.kind === 'kill' && cur) { cur.kills.push(f.ms); cur.xp += e.xp; cur.xpRaw += xpBase[nomes[e.id]] || 0; }
            if (!cur || !medir) continue;
            /* vida logo depois de cada golpe (o evento traz o hp do alvo): o frame (~150 ms) às vezes já vem com a cura do tique
             * seguinte e esconde o vale — a vida mínima usa os dois */
            const vale = (w, hp) => { if (typeof hp === 'number' && party0) m[w].vidaMinPct = Math.min(m[w].vidaMinPct, Math.max(0, hp) / party0[w].maxHp); };
            if (e.kind === 'mhit') { m[0].danoVida += e.amount; vale(0, e.hp); }
            if (e.kind === 'mcast') {
                /* golpe no Magic Shield: amount 0 e a mana absorvida em hits[].manaShield (18/12) */
                if (e.hits) for (const h of e.hits) { m[h.who].danoVida += h.amount; m[h.who].escudo += h.manaShield || 0; vale(h.who, h.hp); }
                else if (e.type !== 'COMBAT_MANADRAIN') { m[0].danoVida += e.amount || 0; if (e.amount > 0) vale(0, e.hp); }
            }
            if (e.kind === 'manapotion') m[e.who].pocoesMana++;
            if (e.kind === 'heal' && e.spell) { const q = e.by != null ? e.by : e.who; m[q].curas++; m[q].heals[e.spell] = (m[q].heals[e.spell] || 0) + 1; }
            /* Intense Recovery chega como `cast` sem alvo (e depois heal_tick): conta como cura lançada, como no simulador */
            if (e.kind === 'cast' && (e.name === 'Intense Recovery' || e.name === 'Recovery')) { m[e.who].curas++; m[e.who].heals[e.name] = (m[e.who].heals[e.name] || 0) + 1; }
        }
        if (cur && !cur.criaturas && f.st.active && f.st.active.length) cur.criaturas = f.st.active.slice().sort((a, b) => a.id - b.id).map((a) => ({ nome: a.name, pos: a.pos, id: a.id })); /* id: fase do relógio (cacada.js) */
        if (cur && medir && f.st.party) f.st.party.forEach((p, i) => { m[i].vidaMinPct = Math.min(m[i].vidaMinPct, p.hp / p.maxHp); });
    }
    /* ciclos completos: da 1ª onda da janela até o nascimento da última (cuja onda ainda pode estar incompleta) */
    const completas = ondas.slice(0, -1).filter((o) => o.kills.length);
    const T = ondas[ondas.length - 1].ms - ondas[0].ms;
    const kills = completas.reduce((a, o) => a + o.kills.length, 0);
    const xp = completas.reduce((a, o) => a + o.xp, 0), xpRaw = completas.reduce((a, o) => a + o.xpRaw, 0);
    const limp = completas.map((o) => o.kills[o.kills.length - 1] - o.ms);
    const ciclos = ondas.slice(1).map((o, i) => o.ms - ondas[i].ms);
    const h = T / 3600e3;
    return {
        ondas: completas.length, horas: h, abatesH: kills / h, xpH: xp / h, xpRawH: xpRaw / h, xpPorRaw: xp / xpRaw,
        limpezaMediaMs: limp.reduce((a, b) => a + b, 0) / limp.length, cicloMedioMs: ciclos.reduce((a, b) => a + b, 0) / ciclos.length,
        membros: m.map((x, i) => ({ voc: V[i], danoTomadoH: x.danoVida / h, escudoMin: x.escudo / h / 60, pocoesManaMin: x.pocoesMana / h / 60, curasMin: x.curas / h / 60, vidaMinPct: x.vidaMinPct, heals: x.heals })),
        /* 18/12: o analyzer.suppliesGold começava antes da 1ª onda medida e saía 3–7 % acima nas janelas de 2–10 min (em sessões de
         * 20 h do Histórico o motor bate com ±0,2 %); agora Σ suppliesGold da party entre a 1ª e a última onda (o mesmo T das horas) */
        ouroH: (() => {
            const em = (ms) => { let v = null; for (const [t, g] of sgParty) { if (t > ms) break; v = g; } return v; };
            const a = em(ondas[0].ms), b = em(ondas[ondas.length - 1].ms);
            if (a != null && b != null && b >= a && T > 0) return (b - a) / h;
            return an0 && an1 && an1.el > an0.el ? (an1.sg - an0.sg) / ((an1.el - an0.el) / 3600e3) : null;
        })(),
        lootH: an0 && an1 && an1.el > an0.el ? (an1.lg - an0.lg) / ((an1.el - an0.el) / 3600e3) : null,
        party0, meta, ondasFixas: ondas.map((o) => o.criaturas).filter(Boolean),
    };
}

/* ===================================================================== simulação equivalente */

/* barra trocada ao vivo durante a gravação (envios: [[ms, {type:'update_battle_config', data:{who, heals, …}}]]): vale a última
 * troca de cada membro até o início da janela */
function kitsComEnvios(kits, envios, de) {
    if (!kits || !Array.isArray(envios) || !envios.length) return kits;
    const k = JSON.parse(JSON.stringify(kits));
    for (const [ms, m] of envios) {
        if (!m || m.type !== 'update_battle_config' || ms > (de || 0) || !m.data || m.data.who == null) continue;
        const voc = V[m.data.who], d = Object.assign({}, m.data); delete d.who;
        k[voc] = Object.assign({}, k[voc], d);
    }
    return k;
}

function entradaSim(nome, real) {
    const cfg = GRAVACOES[nome];
    const meta = real.meta;
    const pr = meta.presets && meta.presets.list && meta.presets.list[meta.presets.active];
    const party = real.party0;
    const formacao = {};
    for (const p of party) if (p.vocation !== 'KNIGHT') formacao[p.vocation] = p.pos; /* posição em uso, do frame */
    const prey = cfg.prey;
    const xpPct = XP_BASE_PCT; /* o prey de xp (Paladino 4 %) soma dentro de simular() */
    return {
        party, kits: kitsComEnvios(cfg.kits || (pr && pr.kits), meta.envios, cfg.de), formacao, cacadaId: meta.huntId, lure: cfg.lure,
        modificadores: { bestiario: BESTIARIO_XUNDA_09_12, prey: prey || undefined, xpPct },
    };
}

function validar(nome, opcoes) {
    const o = opcoes || {};
    const real = medirReal(nome);
    const ent = entradaSim(nome, real);
    /* repete as ondas da gravação (composição, ordem e casas): a sorte das posições sai da comparação (o Demon ao norte/sul do
     * Knight acerta o gfbfisico nos 3 de trás; na gravação SN l4 ele nasceu lá em 9 de 21 ondas, contra 25 % esperado) */
    if (o.repetirOndas !== false) ent.ondasFixas = real.ondasFixas;
    Object.assign(ent, o.extra || {}); /* regras do motor em teste A/B (ex.: {faseCriatura: 'sorteio'}) */
    ent.janelaMinMs = real.horas * 3600e3;
    const { estatisticas: e, rodadas } = C.lote(Object.assign({}, ent, { sementes: o.sementes || 8, duracaoMs: (o.horas || 1) * 3600e3, semente: o.semente || 1 }));
    const avgM = (i, f) => rodadas.reduce((a, r) => a + f(r.membros[i]), 0) / rodadas.length;
    const sim = {
        abatesH: e.abatesH.media, xpH: e.xpH.media, xpRawH: e.xpRawH.media, limpezaMediaMs: e.limpezaMediaMs.media, cicloMedioMs: e.cicloMedioMs.media,
        mortesH: e.mortesH.media, horas: e.horasSimuladas, ouroH: e.ouroH, lootH: e.lootH,
        membros: V.map((v, i) => ({
            voc: v, danoTomadoH: avgM(i, (m) => m.danoTomadoH), escudoMin: avgM(i, (m) => m.absorvidoManaH / 60),
            pocoesManaMin: avgM(i, (m) => Object.entries(m.pocoesPorMin).filter(([n]) => /Mana Potion/.test(n)).reduce((a, [, x]) => a + x, 0)),
            curasMin: avgM(i, (m) => Object.entries(m.curas).filter(([n]) => !C.POCOES[n] && n !== 'Heal Party').reduce((a, [, c]) => a + c.porMin, 0)),
            vidaMinPct: (() => { const v = rodadas.flatMap((r) => r.membros[i].vidaMinPorJanela); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : avgM(i, (m) => m.vidaMinPct); })(),
            /* percentil da vida mínima REAL entre as janelas simuladas do mesmo tamanho (0 = o real foi mais fundo que todas; calibrado
             * ≈ 0,5 em média) */
            percentilVidaMin: (() => { const v = rodadas.flatMap((r) => r.membros[i].vidaMinPorJanela); const x = real.membros[i].vidaMinPct; return v.length ? (v.filter((y) => y < x).length + 0.5 * v.filter((y) => y === x).length) / v.length : null; })(),
            heals: Object.fromEntries(Object.keys(rodadas[0].membros[i].curas).map((n) => [n, avgM(i, (m) => (m.curas[n] ? m.curas[n].porMin : 0))])),
        })),
    };
    const linhas = [
        ['abates/h', real.abatesH, sim.abatesH], ['xp/h', real.xpH, sim.xpH], ['xp raw/h', real.xpRawH, sim.xpRawH],
        ['limpeza da onda (s)', real.limpezaMediaMs / 1000, sim.limpezaMediaMs / 1000], ['ciclo (s)', real.cicloMedioMs / 1000, sim.cicloMedioMs / 1000],
        ['gasto em ouro/h', real.ouroH, sim.ouroH], ['loot ouro/h (sorte)', real.lootH, sim.lootH],
    ];
    for (let i = 0; i < 4; i++) {
        const a = real.membros[i], b = sim.membros[i], v = V[i][0];
        linhas.push([v + ' dano tomado/h', a.danoTomadoH, b.danoTomadoH]);
        if (a.escudoMin || b.escudoMin > 1) linhas.push([v + ' mana no escudo/min', a.escudoMin, b.escudoMin]);
        linhas.push([v + ' poções de mana/min', a.pocoesManaMin, b.pocoesManaMin],
            [v + ' curas/min', a.curasMin, b.curasMin], [v + ' vida mínima % (janela)', 100 * a.vidaMinPct, 100 * b.vidaMinPct],
            [v + ' percentil da vida mín.', null, b.percentilVidaMin == null ? null : 100 * b.percentilVidaMin]);
    }
    return { nome, nota: GRAVACOES[nome].nota, real, sim, linhas, mortes: rodadas.flatMap((r) => r.mortes) };
}

/* ===================================================================== Histórico real × simulado (mortes por hora)
 *
 * historico({horas, sementes}) — cada sessão de Shadow Nexus da XundaBr no nível 203–205 (07–09/12, .playwright-mcp/
 * hist-xunda-09-12.json, as que têm detalhe: ≥ 30 min ou morte) refeita no simulador: ficha da gravação sn-l4 (nível 204) com o
 * equipamento do preset da sessão (itens.vestir), a barra da sessão, a formação da gravação, a lure do detalhe (= a do FIM da
 * sessão: a das mortes é a lure em que morreu; nas de "stop" pode ter havido troca no meio), bestiário e prey de 09/12.
 * Devolve {sessoes:[...], horas, mortesReais, mortesEsperadas, razao} — mortes esperadas = Σ (mortes/h simuladas × horas da sessão).
 * Fica de fora: sessões sem detalhe (< 30 min sem morte: 19 min no total), as de nível 185–190 (outra ficha) e o Zao (5 sessões,
 * nível 187–188). */
function historico(opcoes) {
    const o = opcoes || {};
    const I = require('./itens.js');
    let h = JSON.parse(fs.readFileSync(path.join(DIR, 'hist-xunda-09-12.json'), 'utf8'));
    if (typeof h === 'string') h = JSON.parse(h);
    const real = medirReal('sn-l4');
    const base = real.party0;
    const formacao = {}; for (const p of base) if (p.vocation !== 'KNIGHT') formacao[p.vocation] = p.pos;
    const cache = {};
    const sessoes = [];
    for (const s of h.lista) {
        if (s.name !== 'Shadow Nexus' || s.levelStart < 203) continue;
        const d = h.detalhes[s.id] && h.detalhes[s.id].sessao;
        if (!d) continue;
        const party = base.map((p) => {
            const m = d.membros.find((x) => x.vocation === p.vocation);
            let q = p;
            for (const [, it] of Object.entries((m.preset && m.preset.equipamento) || {})) {
                const f = it.forja || {};
                const cur = q.equipment[I.item(it.name) ? I.item(it.name).slot : ''];
                if (cur && cur.name === it.name && JSON.stringify((cur.forja && cur.forja.atributos) || []) === JSON.stringify(f.atributos || []) && ((cur.forja && cur.forja.refino) || 0) === (f.refino || 0)) continue;
                q = I.vestir(q, it.name, { refino: f.refino || 0, atributos: f.atributos || [], raridade: f.raridade, potenciaBase: f.potenciaBase, fonte: f.fonte, tier: f.tier });
            }
            return q;
        });
        const kits = {}; for (const m of d.membros) kits[m.vocation] = m.preset.barra;
        /* prey do Knight: dano 28 % até 09/12 04:15 UTC (a gravação sn começou 04:06:35 e o prey virou defesa 32 % aos 526 s, travado);
         * as sessões anteriores usam PREY_SN_ANTES (o de antes de 09/12 não foi visto, é a melhor estimativa) */
        const prey = s.startedAt < PREY_TROCA_UTC ? PREY_SN_ANTES : PREY_SN_DEPOIS;
        /* a lure do detalhe é a do FIM: simula a lure final L e a anterior L−1 e reparte o tempo pelos abates (abaixo) */
        const lures = d.lure >= 3 ? [d.lure - 1, d.lure] : [d.lure];
        const sims = lures.map((lu) => {
            const chave = JSON.stringify([party.map((p) => p.equipment), kits, lu, prey]);
            if (!cache[chave]) {
                const ent = Object.assign({ party, kits, formacao, cacadaId: 222, lure: lu, modificadores: { bestiario: BESTIARIO_XUNDA_09_12, prey: prey, xpPct: XP_BASE_PCT } }, o.extra || {});
                const hs = o.horas && typeof o.horas === 'object' ? (o.horas[lu] || 8) : (o.horas || 8); /* {lure: horas}: risco baixo pede mais horas */
                const { estatisticas: e } = C.lote(Object.assign(ent, { sementes: o.sementes || 2, duracaoMs: hs * 3600e3, semente: 3 }));
                cache[chave] = { lure: lu, mortesH: e.mortesH.media, abatesH: e.abatesH.media, mortes: e.mortesTotal, horasSim: e.horasSimuladas, quem: e.mortesPorMembro };
            }
            return cache[chave];
        });
        const horas = s.elapsedMs / 3600e3;
        sessoes.push({ inicio: s.startedAt, lure: d.lure, horas, abatesH: s.kills / horas, morreu: s.reason === 'death', quem: (d.mortos || []).map((x) => x.vocation), sims });
    }
    /* parada (cidade, venda, troca de preset): abates reais/simulados nas sessões que terminaram na lure 2 (sem troca possível
     * para cima); depois, nas que terminaram na lure L ≥ 3, a fração f do tempo na lure L sai dos abates/h corrigidos pela parada */
    const so2 = sessoes.filter((x) => x.lure === 2);
    const parada = so2.reduce((a, x) => a + x.abatesH * x.horas, 0) / so2.reduce((a, x) => a + x.sims[0].abatesH * x.horas, 0);
    for (const x of sessoes) {
        const [a, b] = x.sims.length === 2 ? x.sims : [x.sims[0], x.sims[0]];
        const k = x.abatesH / parada;
        x.fracaoLureFinal = b.abatesH > a.abatesH ? Math.max(0, Math.min(1, (k - a.abatesH) / (b.abatesH - a.abatesH))) : 1;
        x.simMortesH = (1 - x.fracaoLureFinal) * a.mortesH + x.fracaoLureFinal * b.mortesH;
        x.esperadas = x.simMortesH * x.horas;
        x.esperadasTudoNaFinal = b.mortesH * x.horas;
        x.simQuem = b.quem;
    }
    const horas = sessoes.reduce((a, x) => a + x.horas, 0);
    const mortesReais = sessoes.filter((x) => x.morreu).length;
    const mortesEsperadas = sessoes.reduce((a, x) => a + x.esperadas, 0);
    const tudoNaFinal = sessoes.reduce((a, x) => a + x.esperadasTudoNaFinal, 0);
    return { sessoes, horas, parada, mortesReais, mortesEsperadas, razao: mortesReais / mortesEsperadas, mortesEsperadasTudoNaFinal: tudoNaFinal, razaoTudoNaFinal: mortesReais / tudoNaFinal };
}

function imprimir(res) {
    const fmt = (v, d) => (v == null || !Number.isFinite(v) ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: d }));
    console.log(`\n== ${res.nome}: ${res.nota} — real ${res.real.ondas} ondas (${fmt(res.real.horas * 60, 1)} min) × simulado ${fmt(res.sim.horas, 1)} h`);
    console.log('   ' + 'métrica'.padEnd(26) + 'real'.padStart(12) + 'simulado'.padStart(12) + 'erro'.padStart(9));
    for (const [n, a, b] of res.linhas) {
        const err = a ? (b - a) / a : null;
        const d = a == null ? 0 : Math.abs(a) >= 1000 ? 0 : Math.abs(a) >= 10 ? 1 : 2;
        console.log('   ' + n.padEnd(26) + fmt(a, d).padStart(12) + fmt(b, d).padStart(12) + (err == null ? '' : ((err >= 0 ? '+' : '') + (100 * err).toFixed(1) + '%')).padStart(9));
    }
    console.log(`   mortes simuladas: ${res.mortes.length} (${fmt(res.sim.mortesH, 3)}/h); real: 0`);
    if (process.env.VERBOSO === '1') for (let i = 0; i < 4; i++) console.log('   ' + V[i] + ' curas real ' + JSON.stringify(res.real.membros[i].heals) + ' × sim/min ' + JSON.stringify(Object.fromEntries(Object.entries(res.sim.membros[i].heals).map(([k, v]) => [k, +v.toFixed(2)]))));
}

if (require.main === module) {
    const nomes = process.argv.slice(2).filter((x) => GRAVACOES[x]);
    for (const n of nomes.length ? nomes : Object.keys(GRAVACOES).filter((k) => !GRAVACOES[k].soRisco)) {
        if (!fs.existsSync(path.join(DIR, GRAVACOES[n].arquivo))) { console.log(n + ': gravação ausente — pulada'); continue; }
        imprimir(validar(n, { sementes: +(process.env.SEMENTES || 8), horas: +(process.env.HORAS || 1), repetirOndas: process.env.SORTEAR !== '1', extra: process.env.EXTRA ? JSON.parse(process.env.EXTRA) : null }));
    }
}

module.exports = { validar, historico, medirReal, lerGravacao, entradaSim, imprimir, GRAVACOES, BESTIARIO_XUNDA_09_12, PREY_SN_ANTES, PREY_SN_DEPOIS, PREY_SN_NOITE, KIT_SN_ANTIGO };
