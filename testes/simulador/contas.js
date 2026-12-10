'use strict';
/*
 * contas.js — monta a "conta" que o simulador (cacada.js) usa: a party de 4 com a ficha completa (formato state.party[i] do
 * frame), o preset (kits + formação), as ilhas liberadas e os modificadores (bestiário, prey com huntId, xpPct, Legado).
 *
 *   const K = require('./contas.js');
 *   const conta = K.carregar('xunda');                         // XundaBr de 09/12 (gravações + shell)
 *   K.podeEntrar(conta, dados.cacadas[222])                     // {ok, motivo}
 *   const ent = K.entradaPara(conta, { cacadaId: 222, lure: 4 }) // entrada de cacada.simular()/lote(), prey só na caçada dele
 *   K.comPeca(conta, 'KNIGHT', 'magic plate armor', {forja})   // cópia da conta com a peça vestida (itens.vestir)
 *   node testes/simulador/contas.js xunda                       (resumo da conta)
 *
 * De onde vem cada coisa (XundaBr, 09/12):
 *   • ficha (equipamento com Forja, skills com bônus, vida/mana máximas): o `roster` do shell (.playwright-mcp/shell-xunda-09-12.json,
 *     05:47 — o mais novo; o Sorcerer e o Druid trocaram o collar of green plasma da gravação do Zao pelos amuletos fixos);
 *   • o que só o frame tem (kit com mana/recarga de cada magia, cds, poções, bênçãos): o ÚLTIMO frame com party da gravação mais
 *     nova (.playwright-mcp/grav-*-09-12.json, campo `gravado`);
 *   • preset atual: o preset ativo da gravação mais nova (Zao, setup Vokimzinho); os das outras gravações ficam em presetsGravados;
 *   • bestiário: validar.BESTIARIO_XUNDA_09_12 (jogo.bestiario do meta.huntBestiary de 09/12); prey: validar.PREY_SN_DEPOIS, que é da
 *     caçada 222 (o jogo só aplica o prey na caçada dele); xpPct 10 (kill.xp das gravações: floor(xp × 1,10) sem prey); Legado ligado.
 * u2tag (27/11): o resume real de testes/fixtures/treinador-welcome-u2tag.json (party, presets, meta.huntBestiary, preyBuffs) — ficha
 *   APROXIMADA (12 dias antes); bestiário pelo /hunts/select de 19/09 (data/lib-hunts-select-v006.json, 67 caçadas: parcial).
 * ShamanBr: só há a foto sintética de testes/fixtures/treinador-shamanbr.json (sem frame) — não simula até haver gravação/ficha.
 * Para outra conta: grave 10 min (grav-*.json com presets) e baixe o shell (shell-<conta>-DD-MM.json) e acrescente em CONTAS.
 * Node puro.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const PW = process.env.TIBIDLE_GRAV_DIR || path.join(RAIZ, '.playwright-mcp');
const FIX = path.join(RAIZ, 'testes', 'fixtures');
const VOCS = ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID'];
const VOC_PT = { KNIGHT: 'Knight', PALADIN: 'Paladin', SORCERER: 'Sorcerer', DRUID: 'Druid' };
const ILHA_SEMPRE = 'tibidle_island';

/* carrega o código do jogo (chunk 8606) uma vez só: cacada.carregarJogo() relê o chunk a cada chamada (~170 ms) */
function garantirJogo() {
    const J = require('./jogo.js');
    try { J.interno(); } catch (e) { require('./cacada.js').carregarJogo(); }
    return J;
}

/* ===================================================================== leitura com cache */

const lerJson = (arq) => { let g = JSON.parse(fs.readFileSync(arq, 'utf8')); if (typeof g === 'string') g = JSON.parse(g); return g; };

/* resumo de uma gravação (80–110 MB): cabeçalho + 1º e último frame com party. Guardado em os.tmpdir() pela data/tamanho do
 * arquivo — a 2ª leitura leva milissegundos em vez de ~3 s. */
const DIR_CACHE = path.join(os.tmpdir(), 'tibidle-simulador-cache');
function resumoDaGravacao(arq) {
    const st = fs.statSync(arq);
    const chave = path.basename(arq).replace(/\W+/g, '_') + '-' + st.size + '-' + Math.floor(st.mtimeMs) + '.json';
    const cache = path.join(DIR_CACHE, chave);
    try { return JSON.parse(fs.readFileSync(cache, 'utf8')); } catch (e) { /* sem cache */ }
    const g = lerJson(arq);
    let primeira = null, ultima = null, ultimaMs = null;
    for (const [ms, txt] of g.frames) {
        if (txt.indexOf('"party"') < 0) continue;
        const d = JSON.parse(txt).data;
        if (d.state && d.state.party && d.state.party.length) { if (!primeira) primeira = d.state.party; ultima = d.state.party; ultimaMs = ms; }
    }
    const r = { arquivo: path.basename(arq), gravado: g.gravado, conta: g.conta, huntId: g.huntId, lureTier: g.lureTier, nota: g.nota, presets: g.presets, primeira, ultima, ultimaMs };
    try { fs.mkdirSync(DIR_CACHE, { recursive: true }); fs.writeFileSync(cache, JSON.stringify(r)); } catch (e) { /* cache é só conveniência */ }
    return r;
}

/* ===================================================================== montagem da party */

/* membro do frame com a ficha do roster (equipamento, skills com bônus, vida/mana máximas) — o roster é mais novo que a gravação */
function membroComRoster(frame, roster) {
    const m = JSON.parse(JSON.stringify(frame));
    if (!roster) return m;
    m.equipment = JSON.parse(JSON.stringify(roster.equipment || {}));
    if (roster.skillsProgress) {
        const sk = JSON.parse(JSON.stringify(roster.skillsProgress));
        if (m.skills && m.skills.level) sk.level = m.skills.level;
        m.skills = sk;
    }
    for (const k of ['level', 'maxHp', 'maxMana']) if (roster[k] > 0) m[k] = roster[k];
    m.hp = m.maxHp; m.mana = m.maxMana;
    return m;
}

const assinaturaEquip = (m) => Object.entries(m.equipment || {}).filter(([, v]) => v).map(([s, v]) => s + '=' + v.name + (v.forja ? '+' + v.forja.refino + '/' + v.forja.raridade + '/' + (v.forja.atributos || []).map((a) => a.id + a.valor).join(',') : '')).sort().join(' ');

/* ===================================================================== contas conhecidas */

const ROTULO_GRAV = {
    'grav-sn-l2-noite-09-12.json': 'setup Pepsi Twist (mural, SN) — preset atual da conta',
    'grav-sn-l4-09-12.json': 'XundaBr no Shadow Nexus (preset próprio, 09/12)',
    'grav-sn-09-12.json': 'XundaBr no Shadow Nexus (kit antigo, 09/12)',
    'grav-draken-l4-09-12.json': 'setup Satsuyuki (mural, Draken Walls)',
    'grav-zao-l4-09-12.json': 'setup Vokimzinho (mural, Otherworld Zao)',
};

/* prey da XundaBr (só vale na caçada dele, a 222). SIM_PREY escolhe (o env passa para os processos do consultas):
 *   nenhum (padrão desde 09/12 noite: o dono não usa mais prey — "esquece prey") — sem bônus;
 *   hoje — 09/12 noite: Knight defesa 32 %, Druid dano 36 %, Paladin e Sorcerer sem bônus;
 *   manha — 09/12 manhã (validar.PREY_SN_DEPOIS: + Paladin xp 4 %, Sorcerer loot 1 %). */
function preyXunda() {
    const qual = String(process.env.SIM_PREY || 'nenhum').toLowerCase();
    const comCacada = (o) => Object.fromEntries(Object.entries(o).map(([v, p]) => [v, Object.assign({ huntId: 222 }, p)]));
    if (qual === 'nenhum') return { nome: 'nenhum', prey: {} };
    if (qual === 'manha') return { nome: 'manhã de 09/12', prey: comCacada(require('./validar.js').PREY_SN_DEPOIS) };
    return { nome: 'hoje (K defesa 32, D dano 36)', prey: comCacada({ KNIGHT: { type: 'defense', percent: 32 }, DRUID: { type: 'damage', percent: 36 } }) };
}

const CONTAS = {
    xunda: {
        nome: 'XundaBr', apelidos: ['xundabr', 'xunda'],
        montar() {
            const V = require('./validar.js');
            const avisos = [];
            const gravs = ['grav-sn-l2-noite-09-12.json', 'grav-zao-l4-09-12.json', 'grav-sn-l4-09-12.json', 'grav-draken-l4-09-12.json']
                .map((f) => path.join(PW, f)).filter((f) => fs.existsSync(f)).map(resumoDaGravacao)
                .sort((a, b) => String(b.gravado).localeCompare(String(a.gravado)));
            if (!gravs.length) throw new Error('contas: nenhuma gravação da XundaBr em ' + PW);
            /* a ficha mais nova (09/12 22:32 UTC, nível 206); a de 05:47 (nível 204) fica de reserva */
            const arqShell = ['shell-xunda-09-12-noite.json', 'shell-xunda-09-12.json'].find((f) => fs.existsSync(path.join(PW, f)));
            const shell = lerJson(path.join(PW, arqShell));
            const sh = shell.shell;
            const nova = gravs[0];
            const party = VOCS.map((voc) => {
                const fr = nova.ultima.find((p) => p.vocation === voc);
                const ro = (sh.roster || []).find((p) => p.vocation === voc);
                const m = membroComRoster(fr, ro);
                if (ro && assinaturaEquip(fr) !== assinaturaEquip(m)) avisos.push(`${VOC_PT[voc]}: equipamento do shell (${shell.baixado}) difere da gravação ${nova.arquivo} — vale o do shell`);
                return m;
            });
            const presetDe = (g) => {
                const pr = g.presets && g.presets.list && g.presets.list[g.presets.active];
                return pr ? { id: 'grav:' + g.arquivo.replace(/\.json$/, ''), nome: ROTULO_GRAV[g.arquivo] || pr.name, kits: pr.kits, formacao: pr.formation, origem: g.arquivo + ' (' + g.gravado + ')' } : null;
            };
            const presetsGravados = gravs.map(presetDe).filter(Boolean);
            return {
                nome: 'XundaBr', chave: 'xunda', data: sh.character && shell.baixado,
                fontes: [nova.arquivo + ' (último frame, ' + nova.gravado + ')', arqShell + ' (' + shell.baixado + ')', 'prey: ' + preyXunda().nome],
                nivel: sh.character.level, premium: !!(sh.account && sh.account.premiumUntil && Date.parse(sh.account.premiumUntil) > Date.parse(shell.baixado)),
                ilhas: [ILHA_SEMPRE].concat(sh.unlockedIslands || []), ouro: sh.wallet && sh.wallet.gold, loyalty: sh.loyalty,
                party, preset: presetsGravados[0], presetsGravados,
                modificadores: {
                    bestiario: V.BESTIARIO_XUNDA_09_12,
                    prey: preyXunda().prey,
                    xpPct: 10, legado: true,
                },
                aproximada: false, avisos,
            };
        },
    },
    u2tag: {
        nome: 'u2tag', apelidos: ['u2tag', 'principal'],
        montar() {
            const avisos = ['ficha APROXIMADA: resume de 27/11 (testes/fixtures/treinador-welcome-u2tag.json) — 12 dias antes; regrave para usar de verdade'];
            const w = lerJson(path.join(FIX, 'treinador-welcome-u2tag.json')).data;
            const foto = lerJson(path.join(FIX, 'treinador-u2tag.json'));
            const party = VOCS.map((voc) => {
                const fr = w.state.party.find((p) => p.vocation === voc);
                const ro = (w.roster || []).find((p) => p.vocation === voc);
                const m = JSON.parse(JSON.stringify(fr));
                if (ro && ro.maxHp > 0) { m.maxHp = ro.maxHp; m.maxMana = ro.maxMana; }
                m.hp = m.maxHp; m.mana = m.maxMana;
                return m;
            });
            const pr = w.presets.list[w.presets.active];
            /* bestiário pelo catálogo de 19/09 (67 caçadas com marco) — parcial: caçadas novas ficam de fora */
            let bestiario;
            try {
                const J = garantirJogo();
                const sel = lerJson(path.join(RAIZ, 'data', 'lib-hunts-select-v006.json'));
                bestiario = J.bestiario(w.meta.huntBestiary, sel, w.meta.eliteBestiary, []);
                avisos.push('bestiário parcial (catálogo de 19/09, 67 caçadas)');
            } catch (e) { avisos.push('bestiário fora (' + e.message + '): regen./armadura do bestiário não entram'); }
            const prey = {};
            for (const [voc, p] of Object.entries(w.meta.preyBuffs || {})) {
                if (!p || !p.bonus) continue;
                if (p.huntId == null) { avisos.push(`prey do ${VOC_PT[voc]} (${p.bonus.type} ${p.bonus.percent} %) sem caçada — não aplicado`); continue; }
                prey[voc] = { type: p.bonus.type, percent: p.bonus.percent, huntId: p.huntId };
            }
            return {
                nome: 'u2tag', chave: 'u2tag', data: new Date(foto.t).toISOString(),
                fontes: ['testes/fixtures/treinador-welcome-u2tag.json (resume 27/11)', 'testes/fixtures/treinador-u2tag.json'],
                nivel: w.state.character.level, premium: !!(w.account && w.account.premiumUntil),
                ilhas: [ILHA_SEMPRE].concat(w.unlockedIslands || []), ouro: foto.ouro,
                party, preset: { id: 'grav:u2tag-27-11', nome: 'preset ativo de 27/11', kits: pr.kits, formacao: pr.formation, origem: 'resume 27/11' },
                presetsGravados: [], modificadores: { bestiario, prey, xpPct: 10, legado: true }, aproximada: true, avisos,
            };
        },
    },
    shamanbr: {
        nome: 'ShamanBr', apelidos: ['shamanbr', 'shaman'],
        montar() {
            throw new Error('contas: a ShamanBr só tem a foto sintética de testes/fixtures/treinador-shamanbr.json (sem frame: sem vida/mana máximas, ' +
                'kit nem Forja completa). Grave 10 min de caçada (grav-*.json) e baixe o shell dela para simular.');
        },
    },
};

const cache = new Map();
function carregar(nome) {
    const k = String(nome || 'xunda').toLowerCase();
    const def = Object.entries(CONTAS).find(([chave, c]) => chave === k || c.apelidos.includes(k));
    if (!def) throw new Error('contas: conta "' + nome + '" desconhecida (' + Object.keys(CONTAS).join(', ') + ')');
    if (!cache.has(def[0])) cache.set(def[0], def[1].montar());
    return cache.get(def[0]);
}

/* ===================================================================== uso */

/* a conta pode entrar na caçada? (nível ≥ mínimo, ilha liberada; Premium quando a caçada pede) */
function podeEntrar(conta, cac) {
    if (!cac) return { ok: false, motivo: 'sem dados' };
    if ((cac.nivelMin || 0) > conta.nivel) return { ok: false, motivo: 'nível ' + cac.nivelMin };
    if (cac.ilha && !conta.ilhas.includes(cac.ilha)) return { ok: false, motivo: 'ilha ' + (cac.ilhaNome || cac.ilha) + ' fechada' };
    if (cac.premium && !conta.premium) return { ok: false, motivo: 'Premium' };
    return { ok: true };
}

/* modificadores para uma caçada: o prey só vale na caçada dele (huntId) */
function modificadoresPara(conta, cacadaId) {
    const m = conta.modificadores || {};
    const prey = {};
    for (const [voc, p] of Object.entries(m.prey || {})) if (p && (p.huntId == null || Number(p.huntId) === Number(cacadaId))) prey[voc] = { type: p.type, percent: p.percent };
    return { bestiario: m.bestiario, prey: Object.keys(prey).length ? prey : undefined, xpPct: m.xpPct || 0, legado: m.legado !== false };
}

/* entrada de cacada.simular()/lote(): opcoes {cacadaId, lure, kits?, formacao?, party?, horas?, sementes?, semente?} */
function entradaPara(conta, o) {
    const kits = o.kits || (conta.preset && conta.preset.kits) || null;
    const formacao = o.formacao || (conta.preset && conta.preset.formacao) || null;
    return {
        party: o.party || conta.party, kits, formacao, cacadaId: o.cacadaId, lure: o.lure,
        modificadores: Object.assign(modificadoresPara(conta, o.cacadaId), o.modificadores || {}),
        duracaoMs: (o.horas || 1) * 3600e3, sementes: o.sementes || 1, semente: o.semente || 1,
    };
}

/* cópia da conta com uma (ou várias) peça(s) vestida(s): trocas = [{voc, nome, opcoes}] (opcoes de itens.vestir: forja, refino…) */
function comPecas(conta, trocas) {
    const I = require('./itens.js');
    garantirJogo();
    const party = conta.party.map((m) => m);
    const avisos = [];
    for (const t of trocas) {
        const i = party.findIndex((m) => m.vocation === String(t.voc).toUpperCase());
        if (i < 0) throw new Error('contas: a party não tem ' + t.voc);
        party[i] = I.vestir(party[i], t.nome, t.opcoes || {});
        avisos.push(...(party[i]._avisos || []));
    }
    return Object.assign({}, conta, { party, avisos: (conta.avisos || []).concat(avisos) });
}
const comPeca = (conta, voc, nome, opcoes) => comPecas(conta, [{ voc, nome, opcoes }]);

function descrever(conta) {
    const l = [];
    l.push(`${conta.nome} — nível ${conta.nivel}${conta.premium ? ', Premium' : ''}${conta.aproximada ? ' (ficha APROXIMADA)' : ''}`);
    l.push('  fontes: ' + conta.fontes.join(' + '));
    l.push('  ilhas: ' + conta.ilhas.join(', '));
    for (const m of conta.party) {
        const sk = (s) => { const x = m.skills && m.skills[s]; return x && typeof x === 'object' ? x.value + '+' + x.bonus : x; };
        l.push(`  ${VOC_PT[m.vocation].padEnd(8)} vida ${m.maxHp} · mana ${m.maxMana} · melee ${sk('melee')} · dist ${sk('distance')} · escudo ${sk('shielding')} · ML ${sk('magic')}`);
        l.push('           ' + Object.entries(m.equipment || {}).filter(([, v]) => v).map(([s, v]) => s + ': ' + v.name + (v.forja && (v.forja.refino || v.forja.raridade) ? ` (+${v.forja.refino}, ${v.forja.raridade} linha${v.forja.raridade === 1 ? '' : 's'})` : '')).join(' · '));
    }
    l.push('  preset atual: ' + (conta.preset ? conta.preset.nome + ' — formação ' + JSON.stringify(conta.preset.formacao) : '—'));
    const md = conta.modificadores || {};
    l.push('  modificadores: xp +' + (md.xpPct || 0) + ' %, Legado ' + (md.legado !== false ? 'ligado' : 'desligado') + ', bestiário ' + JSON.stringify(md.bestiario || {}) +
        ', prey ' + Object.entries(md.prey || {}).map(([v, p]) => `${VOC_PT[v]} ${p.type} ${p.percent} %${p.huntId ? ' (caçada ' + p.huntId + ')' : ''}`).join(', '));
    for (const a of conta.avisos || []) l.push('  aviso: ' + a);
    return l.join('\n');
}

if (require.main === module) {
    const c = carregar(process.argv[2] || 'xunda');
    if (process.argv.includes('--json')) console.log(JSON.stringify(c, null, 1));
    else console.log(descrever(c));
}

module.exports = { garantirJogo, carregar, podeEntrar, modificadoresPara, entradaPara, comPeca, comPecas, descrever, resumoDaGravacao, membroComRoster, CONTAS, VOCS, VOC_PT };
