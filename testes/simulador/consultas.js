'use strict';
/*
 * consultas.js — as perguntas do dono, respondidas rodando o simulador (cacada.js) em lote. O dono pergunta ao Claude; o Claude roda.
 *
 *   node testes/simulador/consultas.js cacadas --conta xunda [--lures todas|max] [--setups atual|discord|todos|gravados|tudo]
 *        [--horas 2] [--sementes 4] [--top 10] [--confirmar 20] [--confirmar-horas 144] [--risco 1] [--cacada 222,233] [--json]
 *        [--de ranking-salvo.json] (refaz só a confirmação sobre a triagem salva)
 *        (todas as consultas: --saida arquivo.json grava a resposta inteira; --paralelo N limita os processos)
 *      Todas as caçadas em que a conta entra (nível ≥ mínimo, ilha liberada) × lures × setups, ranqueadas por xp/h entre as que
 *      são SEGURAS (limite de 95 % ≤ --risco morte/24 h). Duas etapas: (1) triagem, --horas × --sementes por combinação, passa
 *      quem tem estimativa ≤ --risco; (2) as --confirmar melhores (e a melhor de cada uma das --confirmar melhores caçadas) são
 *      simuladas até --confirmar-horas no total (sementes novas) e só então podem ser aprovadas.
 *   node testes/simulador/consultas.js item --conta xunda --cacada 222 --lure 4 [--slot armor] [--vocacao KNIGHT] [--orcamento 3000000]
 *        [--setup atual|<id do setup>] [--horas 1] [--sementes 4] [--confirmar 12] [--confirmar-horas 144] [--json]
 *      Peças do Mercado ao vivo (.playwright-mcp/mercado-09-12.json) que a vocação veste (itens.vestir: vocação, nível; sem peça de
 *      carga), cada troca simulada; ranking por mortes/24 h, depois xp/h, depois preço; e a combinação das 2–3 melhores trocas.
 *   node testes/simulador/consultas.js drop --item "soul orb" [--conta xunda] [--horas 1] [--sementes 2] [--json]
 *      Caçadas onde o item cai (loot-por-cacada.json): chance por abate de cada criatura e, com --conta, abates/h simulados →
 *      drops/h e horas por drop (com o risco de morte de cada caçada).
 *
 * Biblioteca: const Q = require('./consultas.js'); await Q.rankingCacadas(conta, opcoes); await Q.melhorItem(conta, opcoes);
 *   await Q.ondeDropa(nome, opcoes); Q.setupsPara(conta, cacadaId, modo); Q.executar(conta, tarefas, opcoes) (pool de processos).
 *
 * Risco: o calibrado do motor (cacada.risco: contagem × FATOR_RISCO 2, limite de 95 % de Poisson, quase-mortes) — ver riscoDe().
 * O motor continua depois da morte (a party volta cheia), então mortes/h é taxa de verdade.
 * Lucro/h = loot esperado/h (catálogo de loot × abates simulados) − gasto/h (poções, runas, munição).
 * Setups da comunidade: SETUPS_DISCORD do bloco @@DISCORD do tibidle-helper.user.js, convertidos pelo próprio dcConfigDe do helper
 * (o que o post não diz fica como no preset atual; magia acima do nível → a irmã menor; poção pela vocação), com a formação do post.
 * Node puro; paraleliza com child_process.fork (um processo por núcleo − 1).
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { fork } = require('child_process');

const RAIZ = path.resolve(__dirname, '..', '..');
const PW = process.env.TIBIDLE_GRAV_DIR || path.join(RAIZ, '.playwright-mcp');
const VOCS = ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID'];
const VOC_PT = { KNIGHT: 'Knight', PALADIN: 'Paladin', SORCERER: 'Sorcerer', DRUID: 'Druid' };
const VOC_CURTA = { KNIGHT: 'K', PALADIN: 'P', SORCERER: 'S', DRUID: 'D' };

let C = null, K = null, I = null;
const motor = () => { if (!C) { C = require('./cacada.js'); contas().garantirJogo(); } return C; };
const contas = () => { if (!K) K = require('./contas.js'); return K; };
const itens = () => { if (!I) I = require('./itens.js'); return I; };

/* ===================================================================== dados */

let DC = null;
function dadosCacadas() { return JSON.parse(fs.readFileSync(path.join(__dirname, 'dados', 'cacadas.json'), 'utf8')).cacadas; }
let CACADAS = null;
const cacadas = () => (CACADAS || (CACADAS = dadosCacadas()));
let LOOT = null;
const loot = () => (LOOT || (LOOT = JSON.parse(fs.readFileSync(path.join(__dirname, 'loot-por-cacada.json'), 'utf8'))));

/* SETUPS_DISCORD + dcConfigDe do helper (o mesmo trecho que testes/discord.test.js lê) */
function discord() {
    if (DC) return DC;
    const src = fs.readFileSync(path.join(RAIZ, 'tibidle-helper.user.js'), 'utf8');
    const i = src.indexOf('/* @@DISCORD-INICIO'), f = src.indexOf('/* @@DISCORD-FIM */');
    if (!(i > 0 && f > i)) throw new Error('consultas: marcadores @@DISCORD ausentes no tibidle-helper.user.js');
    DC = new Function(src.slice(i, f) + '\nreturn { SETUPS_DISCORD, dcSetupsDaHunt, dcConfigDe, dcCompleto };')();
    return DC;
}
/* catálogo de magias no formato do /spells que o dcConfigDe espera; poções do GET /potions (fixture pública de 29/09) */
let CTX_DC = null;
function contextoDc(nivel) {
    if (!CTX_DC) {
        const ms = JSON.parse(fs.readFileSync(path.join(__dirname, 'dados', 'magias.json'), 'utf8')).magias;
        const magias = Object.values(ms).map((m) => ({ name: m.nome, vocations: m.vocacoes || [], level: m.nivel || 0, isRune: !!m.runa }));
        const pf = JSON.parse(fs.readFileSync(path.join(RAIZ, 'testes', 'fixtures', 'potions.json'), 'utf8')).pocoes;
        const pocoesCat = [].concat(pf.health || [], pf.mana || []);
        CTX_DC = { magias, pocoesCat, pocoes: pocoesCat.map((p) => p.name) };
    }
    return Object.assign({ nivel }, CTX_DC);
}

/* ===================================================================== setups */

/* um setup do Discord/mural como kits do motor (dcConfigDe por vocação, partindo do preset atual da conta) */
function kitsDoSetup(conta, setup) {
    const M = discord();
    const ctx = contextoDc(conta.nivel);
    const kits = {}, avisos = [];
    const base = (conta.preset && conta.preset.kits) || {};
    for (const voc of VOCS) {
        const r = M.dcConfigDe(setup, voc, base[voc] || null, ctx);
        kits[voc] = r.cfg || base[voc] || null;
        for (const a of r.avisos || []) avisos.push(VOC_CURTA[voc] + ': ' + a);
    }
    return { kits, formacao: setup.formacao || (conta.preset && conta.preset.formacao) || null, avisos };
}

/*
 * setupsPara(conta, cacadaId, modo) → [{id, nome, fonte, kits, formacao, avisos}]
 *   atual    = o preset atual da conta; discord = os setups da comunidade desta caçada; todos = atual + discord (padrão);
 *   gravados = os presets das gravações da conta; tudo = gravados + discord. Setups iguais (mesmos kits e formação) saem uma vez.
 */
function setupsPara(conta, cacadaId, modo) {
    const m = modo || 'todos';
    const out = [];
    const vistos = new Set();
    const por = (s) => { const k = JSON.stringify([s.kits, s.formacao]); if (vistos.has(k)) return; vistos.add(k); out.push(s); };
    if (m === 'atual' || m === 'todos') if (conta.preset) por(Object.assign({ fonte: 'preset' }, conta.preset, { avisos: [] }));
    if (m === 'gravados' || m === 'tudo') for (const p of conta.presetsGravados && conta.presetsGravados.length ? conta.presetsGravados : [conta.preset]) if (p) por(Object.assign({ fonte: 'preset' }, p, { avisos: [] }));
    if (m === 'discord' || m === 'todos' || m === 'tudo') {
        const M = discord();
        const cac = cacadas()[cacadaId];
        for (const s of M.dcSetupsDaHunt({ id: Number(cacadaId), title: cac && cac.nome }, M.SETUPS_DISCORD)) {
            const k = kitsDoSetup(conta, s);
            por({ id: s.id, nome: s.titulo || s.id, fonte: s.fonte || 'Discord', autor: s.autor, kits: k.kits, formacao: k.formacao, avisos: k.avisos });
        }
    }
    return out;
}

/* caçadas em que a conta entra (e as que não, com o motivo) */
function cacadasDaConta(conta, filtro) {
    const ok = [], fora = [];
    for (const cac of Object.values(cacadas())) {
        if (filtro && filtro.length && !filtro.includes(Number(cac.id))) continue;
        const p = contas().podeEntrar(conta, cac);
        (p.ok ? ok : fora).push(p.ok ? cac : { cac, motivo: p.motivo });
    }
    return { ok, fora };
}

/* ===================================================================== uma tarefa = um lote do motor */

/*
 * Risco (critério do dono: no máximo 1 morte a cada 24 h, jogando offline), pelo risco calibrado do motor (cacada.risco):
 *   riscoAjustado = contagem simulada × FATOR_RISCO (2 — o viés medido contra o Histórico real da XundaBr);
 *   mortes24h      = riscoAjustado.mortesH × 24 (estimativa);
 *   mortes24hSup95 = riscoAjustado.mortesHSup95 × 24 (limite superior de 95 % de Poisson);
 *   SEGURO         = mortes24hSup95 ≤ 1 (--risco). Com 0 mortes isso pede ≥ 144 h simuladas — por isso a triagem é curta e só as
 *                    melhores ganham horas até o total pedido (--confirmar-horas, padrão 144);
 *   quaseMortesH   = vezes por hora que alguém ficou com vida < 10 % (alerta, mesmo sem morte).
 * As contagens (mortes, quase-mortes, horas) viajam no resumo e o risco é recalculado a cada soma.
 */
function riscoDe(mortes, horas, quase) {
    const M = motor();
    if (typeof M.risco === 'function') {
        const a = M.risco(mortes, horas, quase || 0, M.FATOR_RISCO);
        return { mortes24h: a.mortesH * 24, mortes24hSup95: a.mortesHSup95 * 24, quaseMortesH: a.quaseMortesH, fator: a.fator, fonteRisco: 'riscoAjustado ×' + a.fator };
    }
    /* motor antigo (sem calibração): contagem pura */
    return { mortes24h: horas > 0 ? mortes / horas * 24 : 0, mortes24hSup95: horas > 0 ? Math.max(mortes, 3) / horas * 24 : Infinity, quaseMortesH: horas > 0 ? (quase || 0) / horas : 0, fator: 1, fonteRisco: 'contagem' };
}
const aplicarRisco = (r) => Object.assign(r, riscoDe(r.mortes, r.horas, r.quaseMortes));
const seguro = (r, limite) => r.mortes24hSup95 <= (limite == null ? 1 : limite) + 1e-12;

/* compatibilidade: risco de um objeto de estatísticas do lote (usa o riscoAjustado do motor quando há) */
function taxaDoRisco(est) {
    const ra = est && est.riscoAjustado;
    if (ra && typeof ra === 'object' && Number.isFinite(ra.mortesH)) return { m24: ra.mortesH * 24, sup24: Number.isFinite(ra.mortesHSup95) ? ra.mortesHSup95 * 24 : null, fonte: 'riscoAjustado' };
    if (typeof ra === 'number' && Number.isFinite(ra)) return { m24: ra * 24, sup24: null, fonte: 'riscoAjustado (mortes/h)' };
    return { m24: est.horasSimuladas > 0 ? est.mortesTotal / est.horasSimuladas * 24 : 0, sup24: null, fonte: 'contagem' };
}

/* resumo pequeno de um lote (vai pelo IPC; as rodadas inteiras ficam no processo filho) */
function resumirLote(est, rodadas) {
    const horas = est.horasSimuladas;
    const porVoc = {};
    est.membros.forEach((m, i) => {
        porVoc[m.voc] = {
            mortes: 0, quase: 0, danoTomadoH: m.danoTomadoH, danoCausadoH: m.danoCausadoH, vidaMinPct: m.vidaMinPct, pocoesMin: m.pocoesPorMin,
            vidaMinMediaPct: rodadas.reduce((a, r) => a + r.membros[i].vidaMinPct, 0) / rodadas.length,
        };
    });
    let quaseMortes = 0;
    /* quase-mortes (vida < 10 %): o resumo do motor traz a taxa e a contagem por membro */
    for (const r of rodadas) {
        quaseMortes += Math.round((r.quaseMortesH || 0) * r.horas);
        for (const [v, q] of Object.entries(r.quaseMortesPorMembro || {})) if (porVoc[v]) porVoc[v].quase += q;
    }
    const causas = {};
    for (const r of rodadas) for (const d of r.mortes) {
        if (porVoc[d.quem]) porVoc[d.quem].mortes++;
        /* "de quê": o ataque que mais tirou vida nos últimos golpes antes da morte */
        const soma = {};
        for (const g of d.ultimosGolpes || []) { const kk = `${g[1]} ${g[2]} (${g[3]})`; soma[kk] = (soma[kk] || 0) + (Number(g[4]) || 0); }
        const top = Object.entries(soma).sort((a, b) => b[1] - a[1])[0];
        const kk = VOC_CURTA[d.quem] + ': ' + (top ? top[0] : '?');
        causas[kk] = (causas[kk] || 0) + 1;
    }
    const abatesPorCriaturaH = {};
    for (const r of rodadas) for (const [n, q] of Object.entries(r.abatesPorCriatura || {})) abatesPorCriaturaH[n] = (abatesPorCriaturaH[n] || 0) + q / horas;
    const lootH = est.lootH == null ? 0 : est.lootH;
    return aplicarRisco({
        horas, mortes: est.mortesTotal, quaseMortes,
        xpH: est.xpH.media, xpRawH: est.xpRawH.media, abatesH: est.abatesH.media, lootH, gastoH: est.ouroH, lucroH: lootH - est.ouroH,
        limpezaS: est.limpezaMediaMs.media / 1000, porVoc, causas, abatesPorCriaturaH,
    });
}

/* soma dois resumos (triagem + confirmação, ou pedaços de um lote): contagens somadas, taxas pela média ponderada pelas horas */
function somarResumos(a, b) {
    if (!a || a.erro) return b;
    if (!b || b.erro) return a;
    const h = a.horas + b.horas;
    const pond = (x, y) => ((x || 0) * a.horas + (y || 0) * b.horas) / h;
    const r = { horas: h, mortes: a.mortes + b.mortes, quaseMortes: (a.quaseMortes || 0) + (b.quaseMortes || 0) };
    for (const kk of ['xpH', 'xpRawH', 'abatesH', 'lootH', 'gastoH', 'lucroH', 'limpezaS']) r[kk] = pond(a[kk], b[kk]);
    r.porVoc = {};
    for (const v of Object.keys(a.porVoc)) {
        const x = a.porVoc[v], y = b.porVoc[v];
        r.porVoc[v] = { mortes: x.mortes + y.mortes, quase: (x.quase || 0) + (y.quase || 0), danoTomadoH: pond(x.danoTomadoH, y.danoTomadoH), danoCausadoH: pond(x.danoCausadoH, y.danoCausadoH), vidaMinPct: Math.min(x.vidaMinPct, y.vidaMinPct), vidaMinMediaPct: pond(x.vidaMinMediaPct, y.vidaMinMediaPct), pocoesMin: pond(x.pocoesMin, y.pocoesMin) };
    }
    r.causas = Object.assign({}, a.causas);
    for (const [kk, n] of Object.entries(b.causas || {})) r.causas[kk] = (r.causas[kk] || 0) + n;
    r.abatesPorCriaturaH = {};
    for (const n of new Set([...Object.keys(a.abatesPorCriaturaH || {}), ...Object.keys(b.abatesPorCriaturaH || {})])) r.abatesPorCriaturaH[n] = pond((a.abatesPorCriaturaH || {})[n], (b.abatesPorCriaturaH || {})[n]);
    return aplicarRisco(r);
}

/* tarefa: {cacadaId, lure, kits?, formacao?, trocas? [{voc, nome, opcoes}], horas, sementes, semente} */
function rodarTarefa(conta, t) {
    let c = conta;
    if (t.trocas && t.trocas.length) c = contas().comPecas(conta, t.trocas);
    const ent = contas().entradaPara(c, { cacadaId: t.cacadaId, lure: t.lure, kits: t.kits, formacao: t.formacao, horas: t.horas, sementes: t.sementes, semente: t.semente });
    const { estatisticas, rodadas } = motor().lote(ent);
    return resumirLote(estatisticas, rodadas);
}

/* ===================================================================== pool de processos */

/*
 * executar(conta, tarefas, opcoes) → Promise<[resumo | {erro}]> na ordem das tarefas. opcoes: {paralelo (padrão núcleos − 1),
 * progresso: (feitas, total) => {}}. Com 1 tarefa ou paralelo 1 roda no próprio processo.
 */
function executar(conta, tarefas, opcoes) {
    const o = opcoes || {};
    /* lote longo vira pedaços de até 2 sementes (as MESMAS sementes do lote inteiro: base + k × 7919), somados no fim — assim uma
     * confirmação de 96 h usa vários núcleos em vez de um */
    if (!o.semDividir && tarefas.some((t) => (t.sementes || 1) > 2)) {
        const pedacos = [], dono = [];
        tarefas.forEach((t, i) => {
            const q = t.sementes || 1;
            for (let j = 0; j < q; j += 2) { pedacos.push(Object.assign({}, t, { sementes: Math.min(2, q - j), semente: (t.semente || 1) + j * 7919 })); dono.push(i); }
        });
        return executar(conta, pedacos, Object.assign({}, o, { semDividir: true })).then((rs) => {
            const out = new Array(tarefas.length).fill(null);
            rs.forEach((r, j) => { const i = dono[j]; out[i] = out[i] && out[i].erro ? out[i] : (r && r.erro ? r : (out[i] ? somarResumos(out[i], r) : r)); });
            return out;
        });
    }
    const n =Math.max(1, Math.min(o.paralelo || Math.max(1, os.cpus().length - 1), tarefas.length));
    const prog = o.progresso || (() => {});
    if (!tarefas.length) return Promise.resolve([]);
    if (n <= 1) {
        const res = tarefas.map((t, i) => { let r; try { r = rodarTarefa(conta, t); } catch (e) { r = { erro: e.message }; } prog(i + 1, tarefas.length); return r; });
        return Promise.resolve(res);
    }
    return new Promise((resolve, reject) => {
        const res = new Array(tarefas.length);
        let prox = 0, feitas = 0, acabou = false;
        const ws = [];
        const fim = (err) => { if (acabou) return; acabou = true; for (const w of ws) { try { w.kill(); } catch (e) { /* já saiu */ } } err ? reject(err) : resolve(res); };
        /* tarefas mais longas primeiro: o pool termina junto */
        const ordem = tarefas.map((t, i) => i).sort((a, b) => (tarefas[b].horas * tarefas[b].sementes) - (tarefas[a].horas * tarefas[a].sementes));
        const devolvidas = []; /* tarefas de um processo que morreu: voltam para a fila */
        let reinicios = 0;
        const novo = () => {
            const w = fork(__filename, ['--trabalhador'], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
            ws.push(w);
            w.atual = null;
            const mandar = () => {
                const k = devolvidas.length ? devolvidas.shift() : (prox < ordem.length ? ordem[prox++] : null);
                if (k == null) return;
                w.atual = k; w.send({ tipo: 'tarefa', k, tarefa: tarefas[k] });
            };
            w.on('message', (m) => {
                w.atual = null;
                res[m.k] = m.r; feitas++; prog(feitas, tarefas.length);
                if (feitas === tarefas.length) fim(); else mandar();
            });
            w.on('error', (e) => { if (!acabou) process.stderr.write('consultas: erro no processo filho: ' + e.message + '\n'); });
            /* processo que morre no meio (já aconteceu no Windows: 0xC0000096 sob carga) é trocado por outro, até 5 vezes */
            w.on('exit', (code) => {
                if (acabou || !code) return;
                if (++reinicios > 5) return fim(new Error('consultas: processos filhos morrendo (código ' + code + ')'));
                process.stderr.write(`consultas: processo filho saiu com código ${code} — tarefa ${w.atual} volta para a fila\n`);
                if (w.atual != null) devolvidas.push(w.atual);
                novo();
            });
            w.send({ tipo: 'conta', conta });
            mandar();
        };
        for (let i = 0; i < n; i++) novo();
    });
}

if (process.argv.includes('--trabalhador')) {
    let conta = null;
    process.on('message', (m) => {
        if (m.tipo === 'conta') conta = m.conta;
        else if (m.tipo === 'tarefa') {
            let r;
            try { r = rodarTarefa(conta, m.tarefa); } catch (e) { r = { erro: e.message }; }
            process.send({ k: m.k, r });
        }
    });
    process.on('disconnect', () => process.exit(0));
}

/* progresso no stderr: na tela, uma linha que se reescreve; redirecionado, uma linha a cada 10 % (com o tempo) */
const CR = String.fromCharCode(13), LF = String.fromCharCode(10);
const barra = (rotulo) => {
    const t0 = Date.now();
    const tty = process.stderr.isTTY;
    let ultimo = -1;
    return (f, t) => {
        const pct = Math.floor(10 * f / t);
        if (tty) { if (f === t || f % Math.max(1, Math.floor(t / 50)) === 0) process.stderr.write(CR + rotulo + ': ' + f + '/' + t + '   ' + (f === t ? LF : '')); return; }
        if (pct !== ultimo) { ultimo = pct; process.stderr.write(rotulo + ': ' + f + '/' + t + ' (' + Math.round((Date.now() - t0) / 1000) + ' s)' + LF); }
    };
};



/* ===================================================================== consulta 1: ranking de caçadas */

/*
 * rankingCacadas(conta, opcoes) → {linhas (todas, ordenadas), aceitas (SEGURAS), recusadas, erros, fora, parametros}
 * opcoes: lures 'todas'|'max'; setups (modo de setupsPara); horas, sementes (triagem); risco (mortes/24 h aceitas, padrão 1);
 *         confirmar (padrão 20: as 20 melhores por xp/h + a melhor de cada uma das 20 melhores caçadas); confirmarHoras = TOTAL de
 *         horas simuladas das confirmadas (padrão 144: com 0 mortes, o limite de 95 % × 2 fica ≤ 1/24 h); cacadas [ids]; paralelo.
 * Triagem: passa quem tem estimativa (riscoAjustado) ≤ risco. Aceita (segura) = confirmada com mortes24hSup95 ≤ risco.
 */
async function rankingCacadas(conta, opcoes) {
    const o = Object.assign({ lures: 'todas', setups: 'todos', horas: 2, sementes: 4, risco: 1, confirmar: 20, confirmarHoras: 144 }, opcoes || {});
    const { ok, fora } = cacadasDaConta(conta, o.cacadas);
    const combos = [];
    for (const cac of ok) {
        const maxL = cac.lure.length;
        const lures = o.lures === 'max' ? [maxL] : Array.from({ length: maxL }, (_, i) => i + 1);
        let sets;
        try { sets = setupsPara(conta, cac.id, o.setups); } catch (e) { sets = []; }
        for (const s of sets) for (const lure of lures) combos.push({ cac, lure, setup: s });
    }
    const r1 = await executar(conta, combos.map((c) => tarefaDoCombo(c, o.horas, o.sementes, 1)), { paralelo: o.paralelo, progresso: barra('triagem') });
    combos.forEach((c, i) => { c.r = r1[i]; });
    await confirmarCombos(conta, combos, o);
    return montarRanking(conta, combos, fora, o);
}
const tarefaDoCombo = (c, horas, sementes, semente) => ({ cacadaId: c.cac.id, lure: c.lure, kits: c.setup.kits, formacao: c.setup.formacao, horas, sementes, semente });

/* confirmação: as --confirmar melhores no geral + a melhor de cada uma das --confirmar melhores caçadas (o top não fica só num mapa);
 * cada uma ganha as horas que faltam para o total --confirmar-horas, em lotes de 4 h com sementes novas (o.sementeConfirmacao) */
async function confirmarCombos(conta, combos, o) {
    const k = (r) => (o.por === 'lucro' ? r.lucroH : r.xpH); /* 18/12 — --por lucro: confirma e ordena pelo ouro/h */
    const passam = combos.filter((c) => c.r && !c.r.erro && c.r.mortes24h <= o.risco && c.r.horas < o.confirmarHoras - 1e-9).sort((a, b) => k(b.r) - k(a.r));
    const conf = passam.slice(0, o.confirmar);
    const vistas = new Set();
    for (const c of passam) {
        if (vistas.has(c.cac.id)) continue;
        vistas.add(c.cac.id);
        if (!conf.includes(c)) conf.push(c);
        if (vistas.size >= o.confirmar) break;
    }
    if (!conf.length || !(o.confirmarHoras > 0)) return;
    const r2 = await executar(conta, conf.map((c) => {
        const sem = Math.max(1, Math.ceil((o.confirmarHoras - c.r.horas) / 4));
        return tarefaDoCombo(c, 4, sem, o.sementeConfirmacao || 104729);
    }), { paralelo: o.paralelo, progresso: barra('confirmação') });
    conf.forEach((c, i) => { c.r = somarResumos(c.r, r2[i]); c.confirmada = true; });
}

function montarRanking(conta, combos, fora, o) {
    const validos = combos.filter((c) => c.r && !c.r.erro);
    const linhas = validos.map((c) => ({
        cacadaId: c.cac.id, cacada: c.cac.nome, ilha: c.cac.ilhaNome || c.cac.ilha, lure: c.lure, criaturas: c.cac.lure[c.lure - 1],
        setup: c.setup.id, setupNome: c.setup.nome, setupFonte: c.setup.fonte, avisosSetup: c.setup.avisos,
        confirmada: !!c.confirmada, aceita: !!c.confirmada && seguro(c.r, o.risco), ...c.r,
    }));
    linhas.sort((a, b) => (b.aceita - a.aceita) || (b.confirmada - a.confirmada) || (o.por === 'lucro' ? b.lucroH - a.lucroH : b.xpH - a.xpH));
    return {
        parametros: { conta: conta.nome, por: o.por || 'xp', lures: o.lures, setups: o.setups, horas: o.horas, sementes: o.sementes, risco: o.risco, confirmar: o.confirmar, confirmarHoras: o.confirmarHoras, combinacoes: combos.length, fonteRisco: (linhas[0] && linhas[0].fonteRisco) || null },
        linhas, aceitas: linhas.filter((l) => l.aceita), recusadas: linhas.filter((l) => !l.aceita && (l.confirmada || l.mortes24h > o.risco)),
        naoConfirmadas: linhas.filter((l) => !l.confirmada && l.mortes24h <= o.risco).length,
        erros: combos.filter((c) => !c.r || c.r.erro).map((c) => ({ cacadaId: c.cac.id, cacada: c.cac.nome, lure: c.lure, setup: c.setup.id, erro: c.r && c.r.erro })),
        fora: (fora || []).map((f) => (f.cac ? { cacadaId: f.cac.id, cacada: f.cac.nome, motivo: f.motivo } : f)),
    };
}

/*
 * reconfirmar(conta, R, opcoes) → ranking novo a partir de um ranking salvo (--saida): reaproveita as horas já simuladas (contagens)
 * e só completa a confirmação com a regra atual (sementes novas: 1299709). Os setups são remontados pelo id (setupsPara 'tudo').
 */
async function reconfirmar(conta, R, opcoes) {
    const o = Object.assign({}, R.parametros, { sementeConfirmacao: 1299709 }, opcoes || {});
    const setups = new Map();
    const combos = [];
    for (const l of R.linhas) {
        const cac = cacadas()[l.cacadaId];
        if (!setups.has(l.cacadaId)) setups.set(l.cacadaId, setupsPara(conta, l.cacadaId, 'tudo'));
        const setup = setups.get(l.cacadaId).find((s) => s.id === l.setup);
        if (!cac || !setup) continue;
        const r = aplicarRisco(Object.assign({ quaseMortes: 0 }, l)); /* ranking salvo antes da calibração: sem contagem de quase-mortes */
        combos.push({ cac, lure: l.lure, setup, r, confirmada: l.confirmada });
    }
    for (const e of R.erros || []) { const cac = cacadas()[e.cacadaId]; if (cac) combos.push({ cac, lure: e.lure, setup: { id: e.setup }, r: { erro: e.erro } }); }
    await confirmarCombos(conta, combos, o);
    return montarRanking(conta, combos, R.fora, o);
}

/* ===================================================================== consulta 2: melhor item do Mercado */

const CATEGORIA_SLOT = { armas: 'weapon', escudos: 'shield', elmos: 'head', armaduras: 'armor', pernas: 'legs', botas: 'boots', amuletos: 'necklace', aneis: 'ring' };
const SLOT_PT = { weapon: 'arma', shield: 'escudo', head: 'elmo', armor: 'armadura', legs: 'calça', boots: 'bota', ring: 'anel', necklace: 'colar' };
let MERCADO = null;
function mercado(arquivo) {
    if (!MERCADO) { let g = JSON.parse(fs.readFileSync(arquivo || path.join(PW, 'mercado-09-12.json'), 'utf8')); if (typeof g === 'string') g = JSON.parse(g); MERCADO = g; }
    return MERCADO;
}
const assinaturaForja = (f) => (f ? `${f.refino || 0}/${f.raridade || 0}/${(f.atributos || []).map((a) => a.id + ':' + a.valor).sort().join(',')}` : '-');
const descForja = (f) => {
    if (!f) return '';
    const p = [];
    if (f.refino) p.push('+' + f.refino);
    if (f.atributos && f.atributos.length) p.push(f.atributos.map((a) => a.id + ' ' + String(a.valor).replace('.', ',')).join(', '));
    return p.length ? ' (' + p.join(' · ') + ')' : '';
};

/* cópias do Mercado que a vocação veste no slot, sem repetir (mesmo nome + mesma forja útil = a mais barata; cópia dominada sai),
 * até o orçamento. Peça de carga e acima do nível ficam de fora (itens.candidatos). */
function candidatosDoMercado(conta, voc, slot, orcamento) {
    const M = mercado();
    const membro = conta.party.find((m) => m.vocation === voc);
    const permitidos = new Set(itens().candidatos(voc, slot, membro.level).map((e) => e.nome.toLowerCase()));
    const atual = membro.equipment && membro.equipment[slot];
    const melhor = new Map();
    for (const [cat, lista] of Object.entries(M.copias || {})) {
        if (CATEGORIA_SLOT[cat] !== slot) continue;
        for (const c of lista) {
            const nome = String(c.itemName || '').toLowerCase();
            if (!permitidos.has(nome)) continue;
            if (orcamento && c.unitPrice > orcamento) continue;
            const forja = c.instance && c.instance.forja;
            if (atual && atual.name.toLowerCase() === nome && assinaturaForja(forjaUtil(atual.forja)) === assinaturaForja(forjaUtil(forja))) continue;
            const k = nome + '|' + assinaturaForja(forjaUtil(forja));
            const ja = melhor.get(k);
            if (!ja || c.unitPrice < ja.preco) melhor.set(k, { voc, slot, nome: itens().item(nome).nome, preco: c.unitPrice, forja, vendedor: c.sellerName, orderId: c.orderId });
        }
    }
    /* cópia dominada sai: outra do mesmo item, mais barata ou igual, com refino ≥ e cada linha útil ≥ */
    const lista = [...melhor.values()].sort((a, b) => a.preco - b.preco);
    const fica = [];
    for (const c of lista) if (!fica.some((x) => x.nome === c.nome && domina(forjaUtil(x.forja), forjaUtil(c.forja)))) fica.push(c);
    return fica;
}
/* linhas da Forja que o simulador não lê (capacidade, chance de loot) não diferenciam cópias */
const ATRIB_SEM_EFEITO = new Set(['capacidade', 'chance_de_loot']);
function forjaUtil(f) {
    if (!f) return null;
    return Object.assign({}, f, { atributos: (f.atributos || []).filter((a) => !ATRIB_SEM_EFEITO.has(a.id)) });
}
function domina(a, b) {
    const ra = (a && a.refino) || 0, rb = (b && b.refino) || 0;
    if (ra < rb) return false;
    const va = new Map(((a && a.atributos) || []).map((x) => [x.id, x.valor]));
    return ((b && b.atributos) || []).every((x) => va.has(x.id) && va.get(x.id) >= x.valor);
}

/* perfil de combate de um membro (o que as fórmulas leem): vida/mana máximas, regen., armadura, mitigação, proteção por elemento,
 * skills efetivas, ataque da arma e as linhas ofensivas da Forja. Peça que não melhora NENHUM número do perfil não tem como ajudar. */
const TIPOS = ['PHYSICAL', 'FIRE', 'ICE', 'ENERGY', 'EARTH', 'DEATH', 'HOLY', 'LIFEDRAIN', 'MANADRAIN', 'UNDEFINED'].map((t) => 'COMBAT_' + t + 'DAMAGE');
const FORJA_OFENSIVA = ['critico_chance', 'critico_dano', 'dano_elem_fogo', 'dano_elem_gelo', 'dano_elem_energia', 'dano_elem_terra', 'dano_elem_morte', 'dano_elem_sagrado', 'dano_fisico', 'dano_magico', 'cura_propria', 'roubo_vida_chance', 'roubo_vida_quantia', 'escudo'];
function perfilDeCombate(m, bestiario) {
    motor();
    const J = require('./jogo.js');
    const X = J.interno();
    const f = J.fichaDe(m, { bestiario: bestiario || {}, buffs: [] });
    const v = [f.maxHp, f.maxMana, f.armor, f.shieldDefense || 0, J.mitigacao(f)];
    const rg = J.regen(f); v.push(rg.vida, rg.mana);
    for (const t of TIPOS) { let p = 0; try { p = J.protecao(f, t); } catch (e) { p = 0; } v.push(p || 0); }
    for (const s of ['melee', 'distance', 'shielding', 'magic']) v.push(J.skillEfetiva(f, s));
    const w = f.weapon || {};
    v.push(w.attack || 0, (w.element && w.element.attack) || 0, (w.wand && (w.wand.min + w.wand.max)) || 0);
    for (const id of FORJA_OFENSIVA) v.push(X.atributoDaForja(f, id) || 0);
    return v;
}
const melhoraAlgo = (novo, base) => novo.some((x, i) => x > base[i] + 1e-9);

/* setup padrão para a caçada: o preset gravado NESTA caçada (o da conta jogando ali), senão o atual; ou o id pedido */
const GRAV_CACADA = { 'grav-sn-l4-09-12': 222, 'grav-sn-09-12': 222, 'grav-draken-l4-09-12': 192, 'grav-zao-l4-09-12': 233 };
const cacadaNaOrigem = (p, id) => GRAV_CACADA[String(p.id).replace(/^grav:/, '')] === Number(id);
function setupPadrao(conta, cacadaId, id) {
    if (id && id !== 'atual') {
        const s = setupsPara(conta, cacadaId, 'tudo').find((x) => x.id === id);
        if (!s) throw new Error('consultas: setup "' + id + '" não achado para a caçada ' + cacadaId);
        return s;
    }
    if (!id) {
        const g = (conta.presetsGravados || []).find((p) => cacadaNaOrigem(p, cacadaId));
        if (g) return Object.assign({ fonte: 'preset' }, g, { avisos: [] });
    }
    return Object.assign({ fonte: 'preset' }, conta.preset, { avisos: [] });
}

/*
 * melhorItem(conta, opcoes) → {base, oferecidas, semGanho, candidatos, recusados, ranking (confirmados), combinacoes, triagem, parametros}
 * opcoes: cacadaId, lure, slot?, vocacao?, orcamento?, setup?, horas (triagem, padrão 1), sementes (4), confirmar (12),
 *         confirmarHoras (144: horas a mais para a base, as confirmadas e as combinações), risco (1), paralelo. Sem vocação: as
 *         que morrem na base (ou as 4, se ninguém morre). "seguro" = mortes24hSup95 ≤ risco (ver riscoDe).
 * Triagem com as MESMAS sementes da base (comparação pareada); nota = −Δmortes −3·Δdano tomado% + 2·Δvida mínima + 2·Δxp%
 * (na triagem as mortes pesam pouco: em poucas horas são raras e quase só sorte). No ranking, Δ marcado "≈" = dentro do ruído
 * (diferença de mortes menor que 2 desvios de Poisson).
 */
async function melhorItem(conta, opcoes) {
    const o = Object.assign({ horas: 1, sementes: 4, confirmar: 12, confirmarHoras: 144, risco: 1 }, opcoes || {});
    if (!o.cacadaId || !o.lure) throw new Error('consultas item: --cacada e --lure são obrigatórios');
    const setup = setupPadrao(conta, o.cacadaId, o.setup);
    const semConf = Math.max(1, Math.ceil(o.confirmarHoras / 4));
    const tarefa = (trocas, conf) => ({ cacadaId: o.cacadaId, lure: o.lure, kits: setup.kits, formacao: setup.formacao, trocas,
        horas: conf ? Math.min(4, o.confirmarHoras) : o.horas, sementes: conf ? semConf : o.sementes, semente: conf ? 104729 : 1 });
    const [baseT, baseC] = await executar(conta, [tarefa([], false), tarefa([], true)], { paralelo: o.paralelo });
    if (baseT.erro) throw new Error('consultas item: ' + baseT.erro);
    const base = somarResumos(baseT, baseC);
    let vocs = o.vocacao ? [String(o.vocacao).toUpperCase()] : VOCS.filter((v) => base.porVoc[v] && base.porVoc[v].mortes > 0);
    if (!vocs.length) vocs = VOCS.slice();
    const slots = o.slot ? [o.slot] : Object.values(CATEGORIA_SLOT);
    const cands = [];
    for (const v of vocs) for (const s of slots) cands.push(...candidatosDoMercado(conta, v, s, o.orcamento));
    /* vestir de verdade (vocação, nível, Forja válida); peça que não melhora nenhum número de combate de quem veste não é simulada */
    const best = conta.modificadores && conta.modificadores.bestiario;
    const perfis = {};
    for (const v of vocs) perfis[v] = perfilDeCombate(conta.party.find((m) => m.vocation === v), best);
    const recusados = [];
    let semGanho = 0;
    const trocaDe = (c) => ({ voc: c.voc, nome: c.nome, opcoes: { forja: c.forja || null } });
    const aceitos = cands.filter((c) => {
        let nova;
        try { nova = contas().comPecas(conta, [trocaDe(c)]); } catch (e) { recusados.push({ ...c, motivo: e.message }); return false; }
        if (!melhoraAlgo(perfilDeCombate(nova.party.find((m) => m.vocation === c.voc), best), perfis[c.voc])) { semGanho++; return false; }
        return true;
    });
    const r1 = await executar(conta, aceitos.map((c) => tarefa([trocaDe(c)], false)), { paralelo: o.paralelo, progresso: barra('triagem das peças') });
    aceitos.forEach((c, i) => { c.r = r1[i]; });
    const ok = aceitos.filter((c) => c.r && !c.r.erro);
    const dano = (r, v) => r.porVoc[v].danoTomadoH;
    for (const c of ok) {
        const r = c.r, v = c.voc;
        const dMortes = r.mortes - baseT.mortes;
        const dDano = (dano(r, v) - dano(baseT, v)) / Math.max(1, dano(baseT, v));
        const dVida = r.porVoc[v].vidaMinMediaPct - baseT.porVoc[v].vidaMinMediaPct;
        const dXp = (r.xpH - baseT.xpH) / Math.max(1, baseT.xpH);
        c.nota = -dMortes - 3 * dDano + 2 * dVida + 2 * dXp;
    }
    ok.sort((a, b) => b.nota - a.nota);
    /* confirmação: as melhores da triagem, no máximo 3 por (vocação, slot) para variar */
    const porPar = {};
    const conf = [];
    for (const c of ok) { const kk = c.voc + c.slot; if ((porPar[kk] = (porPar[kk] || 0) + 1) > 3) continue; conf.push(c); if (conf.length >= o.confirmar) break; }
    const r2 = await executar(conta, conf.map((c) => tarefa([trocaDe(c)], true)), { paralelo: o.paralelo, progresso: barra('confirmação') });
    conf.forEach((c, i) => { c.total = somarResumos(c.r, r2[i]); });
    const linha = (c, tot) => ({
        voc: c.voc, slot: c.slot, nome: c.nome, forja: c.forja, preco: c.preco, vendedor: c.vendedor,
        mortes24h: tot.mortes24h, mortes24hSup95: tot.mortes24hSup95, seguro: seguro(tot, o.risco), quaseMortesH: tot.quaseMortesH, dMortes24h: tot.mortes24h - base.mortes24h, xpH: tot.xpH, dXpH: tot.xpH - base.xpH, lucroH: tot.lucroH, dLucroH: tot.lucroH - base.lucroH,
        danoTomadoH: tot.porVoc[c.voc].danoTomadoH, dDanoTomadoPct: 100 * (tot.porVoc[c.voc].danoTomadoH - base.porVoc[c.voc].danoTomadoH) / Math.max(1, base.porVoc[c.voc].danoTomadoH),
        xpPor100k: (tot.xpH - base.xpH) / Math.max(1, c.preco) * 1e5, horas: tot.horas, mortes: tot.mortes, causas: tot.causas, zMortes: zMortes(tot, base),
    });
    const ranking = conf.filter((c) => c.total && !c.total.erro).map((c) => linha(c, c.total));
    ranking.sort((a, b) => (a.mortes24h - b.mortes24h) || (b.dXpH - a.dXpH) || (a.preco - b.preco));
    /* combinações das 2–3 melhores trocas (vocação/slot diferentes; troca que só piora fica de fora) */
    const top = [];
    for (const l of ranking) { if (top.some((x) => x.voc === l.voc && x.slot === l.slot)) continue; if (l.dMortes24h > 0 && l.dXpH <= 0) continue; top.push(l); if (top.length >= 3) break; }
    const combs = top.length >= 3 ? [[0, 1], [0, 2], [1, 2], [0, 1, 2]] : top.length === 2 ? [[0, 1]] : [];
    const rc = await executar(conta, combs.map((ix) => tarefa(ix.map((i) => trocaDe(top[i])), true)), { paralelo: o.paralelo });
    const combinacoes = combs.map((ix, kk) => {
        const r = rc[kk];
        if (!r || r.erro) return { pecas: ix.map((i) => top[i]), erro: r && r.erro };
        const preco = ix.reduce((a, i) => a + top[i].preco, 0);
        return { pecas: ix.map((i) => top[i]), preco, mortes24h: r.mortes24h, mortes24hSup95: r.mortes24hSup95, seguro: seguro(r, o.risco), quaseMortesH: r.quaseMortesH, dMortes24h: r.mortes24h - baseC.mortes24h, xpH: r.xpH, dXpH: r.xpH - baseC.xpH, lucroH: r.lucroH, horas: r.horas, mortes: r.mortes, causas: r.causas, zMortes: zMortes(r, baseC) };
    });
    return {
        parametros: { conta: conta.nome, cacadaId: o.cacadaId, cacada: cacadas()[o.cacadaId].nome, lure: o.lure, setup: setup.id, setupNome: setup.nome, vocacoes: vocs, slots, orcamento: o.orcamento || null, horas: o.horas, sementes: o.sementes, confirmarHoras: o.confirmarHoras },
        base, baseConfirmacao: baseC, oferecidas: cands.length, semGanho, candidatos: ok.length, recusados, ranking, combinacoes,
        triagem: ok.slice(0, 30).map((c) => ({ voc: c.voc, slot: c.slot, nome: c.nome, forja: c.forja, preco: c.preco, nota: c.nota, mortes: c.r.mortes, xpH: c.r.xpH })),
    };
}

/* diferença de taxa de mortes em desvios (Poisson): (taxa a − taxa b) / √(ma/ha² + mb/hb²), com pelo menos 1 morte de variância */
function zMortes(a, b) {
    const ra = a.mortes / a.horas, rb = b.mortes / b.horas;
    const v = Math.max(1, a.mortes) / (a.horas * a.horas) + Math.max(1, b.mortes) / (b.horas * b.horas);
    return (ra - rb) / Math.sqrt(v);
}
const ruido = (x) => (x.zMortes != null && Math.abs(x.zMortes) < 2 ? ' ≈' : '');

/* ===================================================================== consulta 3: onde o item cai */

/*
 * ondeDropa(nome, opcoes) → {item, cacadas: [{cacadaId, cacada, criaturas: [{nome, chancePct, max, pesoPct}], podeEntrar, motivo,
 *   lure, abatesH, dropsH, horasPorDrop, mortes24h, xpH}]} — opcoes: conta (objeto) para simular abates/h (lure máxima, setup
 *   padrão da caçada); horas, sementes. Chance por abate = chance/100.000 do loot-por-cacada.json; horas por drop = 1 / Σ abates/h × chance.
 */
async function ondeDropa(nome, opcoes) {
    const o = Object.assign({ horas: 1, sementes: 2 }, opcoes || {});
    const alvo = String(nome || '').trim().toLowerCase();
    if (!alvo) throw new Error('consultas drop: --item obrigatório');
    const L = loot();
    const achados = [];
    let canonico = null;
    for (const [id, porCriatura] of Object.entries(L.cacadas)) {
        const cac = cacadas()[id];
        if (!cac) continue;
        const cri = [];
        for (const [criatura, lista] of Object.entries(porCriatura)) for (const [itemId, item, chance, max] of lista) if (String(item).toLowerCase() === alvo) { canonico = item; cri.push({ nome: criatura, itemId, chancePct: chance / 1000, max }); }
        if (cri.length) achados.push({ cac, cri });
    }
    if (!achados.length) {
        const parecidos = new Set();
        for (const pc of Object.values(L.cacadas)) for (const lista of Object.values(pc)) for (const [, item] of lista) if (String(item).toLowerCase().includes(alvo)) parecidos.add(item);
        return { item: nome, cacadas: [], parecidos: [...parecidos].slice(0, 15) };
    }
    const conta = o.conta;
    const linhas = achados.map(({ cac, cri }) => {
        const pe = conta ? contas().podeEntrar(conta, cac) : { ok: null };
        const pesoTot = cac.monstros.reduce((a, m) => a + (m.peso || 1), 0);
        return {
            cacadaId: cac.id, cacada: cac.nome, ilha: cac.ilhaNome || cac.ilha, nivelMin: cac.nivelMin, lure: cac.lure.length, podeEntrar: pe.ok, motivo: pe.motivo,
            criaturas: cri.map((c) => Object.assign(c, { pesoPct: 100 * ((cac.monstros.find((m) => m.nome === c.nome) || {}).peso || 0) / pesoTot })),
        };
    });
    if (conta) {
        const sims = linhas.filter((l) => l.podeEntrar);
        const res = await executar(conta, sims.map((l) => { const s = setupPadrao(conta, l.cacadaId); return { cacadaId: l.cacadaId, lure: l.lure, kits: s.kits, formacao: s.formacao, horas: o.horas, sementes: o.sementes, semente: 1 }; }), { paralelo: o.paralelo, progresso: barra('caçadas do item') });
        sims.forEach((l, i) => {
            const r = res[i];
            if (!r || r.erro) { l.erro = r && r.erro; return; }
            l.abatesH = r.abatesH; l.xpH = r.xpH; l.mortes24h = r.mortes24h; l.lucroH = r.lucroH; l.horasSimuladas = r.horas; l.fonteRisco = r.fonteRisco;
            l.dropsH = l.criaturas.reduce((a, c) => a + (r.abatesPorCriaturaH[c.nome] || 0) * Math.min(1, c.chancePct / 100), 0);
            l.horasPorDrop = l.dropsH > 0 ? 1 / l.dropsH : null;
        });
    }
    const maxCh = (x) => Math.max(...x.criaturas.map((c) => c.chancePct));
    linhas.sort((a, b) => ((b.podeEntrar === true) - (a.podeEntrar === true)) || ((a.horasPorDrop == null) - (b.horasPorDrop == null)) || ((a.horasPorDrop || 0) - (b.horasPorDrop || 0)) || (maxCh(b) - maxCh(a)));
    return { item: canonico || nome, cacadas: linhas };
}

/* ===================================================================== texto */

const fmt = (v, d) => (v == null || !Number.isFinite(v) ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: d == null ? 0 : d, minimumFractionDigits: d == null ? 0 : Math.min(d, 1) }));
const k = (v) => (v == null || !Number.isFinite(v) ? '—' : (Math.abs(v) >= 1e6 ? fmt(v / 1e6, 2) + ' M' : Math.abs(v) >= 1e3 ? fmt(v / 1e3, 0) + 'k' : fmt(v)));
const sinal = (v, f) => (v == null || !Number.isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '±') + f(Math.abs(v)));
const NOME_LURE = ['', 'Normal', 'Médio', 'Difícil', 'Extremo'];
const causasTxt = (c, n) => Object.entries(c || {}).sort((a, b) => b[1] - a[1]).slice(0, n || 2).map(([x, q]) => x + (q > 1 ? ' ×' + q : '')).join('; ');
const quemTxt = (pv) => Object.entries(pv || {}).filter(([, x]) => x.mortes).map(([v, x]) => VOC_CURTA[v] + ' ' + x.mortes).join(', ');
const quaseTxt = (pv) => Object.entries(pv || {}).filter(([, x]) => x.quase).map(([v, x]) => VOC_CURTA[v] + ' ' + x.quase).join(', ');
/* mortes/24 h: estimativa (ajustada ×2) e o limite de 95 %; quase-mortes/h (vida < 10 %) como alerta */
const riscoTxt = (x) => `${fmt(x.mortes24h, 2)} (≤${fmt(x.mortes24hSup95, 2)})`;
const linhaRanking = (x, i) => `${String(i + 1).padStart(2)}  ${(x.cacada + ' (' + x.cacadaId + ') · ' + x.lure + ' ' + NOME_LURE[x.lure]).padEnd(36).slice(0, 36)}  ${String(x.setupNome).padEnd(34).slice(0, 34)}  ${k(x.xpH).padStart(6)}  ${sinal(x.lucroH, k).padStart(7)}  ${riscoTxt(x).padStart(12)}  ${fmt(x.quaseMortesH, 2).padStart(5)}  ${fmt(x.horas, 0).padStart(4)}${x.confirmada ? ' ' : '*'} ${x.mortes ? quemTxt(x.porVoc) + ' — ' + causasTxt(x.causas) : x.quaseMortes ? 'quase: ' + quaseTxt(x.porVoc) : '—'}`;

function textoRanking(R, top) {
    const p = R.parametros;
    const l = [];
    l.push(`Caçadas para ${p.conta} — ${p.combinacoes} combinações (caçada × lure × setup); triagem ${p.sementes} × ${fmt(p.horas, 1)} h; as melhores confirmadas até ${p.confirmarHoras} h.`);
    l.push(`Seguro = limite de 95 % do risco ajustado (${p.fonteRisco || 'contagem'}) ≤ ${fmt(p.risco, 1)} morte/24 h. Colunas: m/24h = estimativa (≤ limite 95 %); quase/h = vida < 10 %.`);
    const cab = ' #  caçada (id) · lure                   setup                                 xp/h  lucro/h  m/24h (≤95%)  quase/h  h sim  quem morre / de quê';
    l.push('', `Top por ${p.por === 'lucro' ? 'lucro/h' : 'xp/h'} (seguras: ${R.aceitas.length}):`, cab);
    R.aceitas.slice(0, top).forEach((x, i) => l.push(linhaRanking(x, i)));
    /* a melhor combinação segura de cada caçada */
    const vistas = new Set(), porCac = [];
    for (const x of R.aceitas) { if (vistas.has(x.cacadaId)) continue; vistas.add(x.cacadaId); porCac.push(x); }
    if (porCac.length > 1) {
        l.push('', 'Melhor de cada caçada (seguras):', cab);
        porCac.slice(0, top).forEach((x, i) => l.push(linhaRanking(x, i)));
    }
    const conf = R.linhas.filter((x) => x.confirmada && !x.aceita).sort((a, b) => b.xpH - a.xpH).slice(0, 5);
    if (conf.length) {
        l.push('', 'Confirmadas que NÃO passaram (davam mais xp):');
        for (const x of conf) l.push(`  ${x.cacada} (${x.cacadaId}) lure ${x.lure}, ${x.setupNome}: ${k(x.xpH)} xp/h, ${riscoTxt(x)} mortes/24 h (${x.mortes} em ${fmt(x.horas, 0)} h), quase ${fmt(x.quaseMortesH, 2)}/h${x.mortes ? ' — ' + quemTxt(x.porVoc) + ' — ' + causasTxt(x.causas) : ''}`);
    }
    const rec = R.linhas.filter((x) => !x.confirmada && x.mortes24h > p.risco).sort((a, b) => b.xpH - a.xpH).slice(0, 5);
    if (rec.length) {
        l.push('', 'Recusadas já na triagem (davam mais xp):');
        for (const x of rec) l.push(`  ${x.cacada} (${x.cacadaId}) lure ${x.lure}, ${x.setupNome}: ${k(x.xpH)} xp/h, ${x.mortes} mortes em ${fmt(x.horas, 0)} h — ${quemTxt(x.porVoc)} — ${causasTxt(x.causas)}`);
    }
    if (R.naoConfirmadas) l.push('', `${R.naoConfirmadas} combinações passaram na triagem mas não foram confirmadas (abaixo do corte de --confirmar).`);
    if (R.erros.length) l.push('', `Não simuladas (${R.erros.length}): ` + R.erros.slice(0, 6).map((e) => `${e.cacada} l${e.lure} ${e.setup}: ${e.erro}`).join(' | '));
    if (R.fora.length) l.push('', `Fora do alcance (${R.fora.length}): ` + R.fora.slice(0, 12).map((f) => `${f.cacada} (${f.motivo})`).join(', ') + (R.fora.length > 12 ? '…' : ''));
    return l.join('\n');
}

function textoItem(R) {
    const p = R.parametros, b = R.base;
    const l = [];
    l.push(`Melhor peça do Mercado para ${p.conta} em ${p.cacada} (${p.cacadaId}) lure ${p.lure} — setup: ${p.setupNome}`);
    l.push(`Base (${fmt(b.horas, 0)} h simuladas): ${k(b.xpH)} xp/h · lucro ${sinal(b.lucroH, k)}/h · ${riscoTxt(b)} mortes/24 h (${b.mortes}) · quase ${fmt(b.quaseMortesH, 2)}/h — ${quemTxt(b.porVoc) || 'ninguém morre'}${b.mortes ? ' — ' + causasTxt(b.causas, 3) : ''}`);
    l.push(`Vocações: ${p.vocacoes.map((v) => VOC_PT[v]).join(', ')} · slots: ${p.slots.map((s) => SLOT_PT[s]).join(', ')} · ${R.oferecidas} cópias distintas no Mercado${p.orcamento ? ' até ' + k(p.orcamento) : ''}, ${R.semGanho} sem ganho em nenhum número de combate, ${R.candidatos} simuladas${R.recusados.length ? `, ${R.recusados.length} recusadas por itens.vestir` : ''}`);
    l.push('', ' #  quem  peça                                                preço   m/24h (≤95%) Δ          xp/h (Δ)       dano tom.  quase/h  lucro/h');
    R.ranking.slice(0, 12).forEach((x, i) => {
        l.push(`${String(i + 1).padStart(2)}  ${VOC_CURTA[x.voc]}     ${(SLOT_PT[x.slot] + ': ' + x.nome + descForja(x.forja)).padEnd(50).slice(0, 50)}  ${k(x.preco).padStart(7)}  ${riscoTxt(x).padStart(12)} ${(sinal(x.dMortes24h, (v) => fmt(v, 2)) + ruido(x)).padEnd(8)}${x.seguro ? ' ✓' : '  '}  ${k(x.xpH).padStart(6)} (${sinal(x.dXpH, k)})  ${sinal(x.dDanoTomadoPct, (v) => fmt(v, 1) + ' %').padStart(8)}  ${fmt(x.quaseMortesH, 2).padStart(6)}  ${sinal(x.lucroH, k)}`);
    });
    l.push('  (✓ = seguro: limite de 95 % ≤ 1 morte/24 h; ≈ = diferença dentro do ruído, < 2 desvios de Poisson)');
    if (R.combinacoes.length) {
        l.push('', 'Combinações das melhores trocas:');
        for (const c of R.combinacoes) {
            if (c.erro) { l.push('  ' + c.pecas.map((x) => x.nome).join(' + ') + ': erro ' + c.erro); continue; }
            l.push(`  ${c.pecas.map((x) => VOC_CURTA[x.voc] + ' ' + x.nome + descForja(x.forja)).join(' + ')} — ${k(c.preco)}: ${riscoTxt(c)} mortes/24 h (${sinal(c.dMortes24h, (v) => fmt(v, 2))}${ruido(c)})${c.seguro ? ' ✓' : ''}, quase ${fmt(c.quaseMortesH, 2)}/h, ${k(c.xpH)} xp/h (${sinal(c.dXpH, k)}), lucro ${sinal(c.lucroH, k)}/h${c.mortes ? ' — ' + causasTxt(c.causas) : ''}`);
        }
    }
    return l.join('\n');
}

const tempoPorDrop = (h) => (!h ? 'nunca' : h < 1 ? fmt(h * 60, 1) + ' min por drop' : fmt(h, 1) + ' h por drop');
function textoDrop(R) {
    const l = [];
    if (!R.cacadas.length) return `"${R.item}" não cai em nenhuma caçada do catálogo de loot.` + (R.parecidos && R.parecidos.length ? ' Parecidos: ' + R.parecidos.join(', ') : '');
    l.push(`Onde cai "${R.item}" (${R.cacadas.length} caçada${R.cacadas.length > 1 ? 's' : ''}):`);
    for (const x of R.cacadas) {
        const cri = x.criaturas.map((c) => `${c.nome} ${fmt(c.chancePct, 3)} %/abate${c.max > 1 ? ' (até ' + c.max + ')' : ''}`).join(', ');
        const sim = x.dropsH != null ? ` — ${fmt(x.abatesH, 0)} abates/h → ${fmt(x.dropsH, 2)} drops/h = ${tempoPorDrop(x.horasPorDrop)} · ${k(x.xpH)} xp/h · ${fmt(x.mortes24h, 1)} mortes/24 h em ${fmt(x.horasSimuladas, 0)} h${x.mortes24h > 1 ? ' [passa do risco]' : ''}` : '';
        l.push(`  ${x.cacada} (${x.cacadaId}, ${x.ilha}, lure ${x.lure})${x.podeEntrar === false ? ' [não entra: ' + x.motivo + ']' : ''}: ${cri}${sim}${x.erro ? ' — erro: ' + x.erro : ''}`);
    }
    l.push('  (risco do drop: só a estimativa de poucas horas; para ir de vez, rode "cacadas --cacada ID" e confira o limite de 95 %)');
    return l.join('\n');
}

/* ===================================================================== linha de comando */

function arg(nome, padrao) { const i = process.argv.indexOf('--' + nome); return i > 0 && process.argv[i + 1] != null && !String(process.argv[i + 1]).startsWith('--') ? process.argv[i + 1] : padrao; }
const num = (v) => (v == null ? undefined : Number(String(v).replace(/[._](?=\d{3})/g, '').replace(',', '.')));

async function principal() {
    const cmd = process.argv[2];
    const json = process.argv.includes('--json');
    const t0 = Date.now();
    const conta = (cmd !== 'drop' || arg('conta')) ? contas().carregar(arg('conta', 'xunda')) : null;
    let R, txt;
    if (cmd === 'cacadas') {
        const op = {
            lures: arg('lures', 'todas'), setups: arg('setups', 'todos'), horas: num(arg('horas', '2')), sementes: num(arg('sementes', '4')), risco: num(arg('risco', '1')),
            confirmar: num(arg('confirmar', '20')), confirmarHoras: num(arg('confirmar-horas', '144')), paralelo: num(arg('paralelo')),
            cacadas: arg('cacada') ? String(arg('cacada')).split(',').map(Number) : null, por: arg('por', 'xp'),
        };
        if (arg('de')) {
            /* reaproveita a triagem de um ranking salvo (--saida) e refaz só a confirmação */
            const salvo = JSON.parse(fs.readFileSync(path.resolve(arg('de')), 'utf8'));
            R = await reconfirmar(conta, salvo, { confirmar: op.confirmar, confirmarHoras: op.confirmarHoras, risco: op.risco, paralelo: op.paralelo, por: op.por });
        } else R = await rankingCacadas(conta, op);
        txt = textoRanking(R, num(arg('top', '10')));
    } else if (cmd === 'item') {
        R = await melhorItem(conta, {
            cacadaId: num(arg('cacada')), lure: num(arg('lure')), slot: arg('slot'), vocacao: arg('vocacao'), orcamento: num(arg('orcamento')), setup: arg('setup'),
            horas: num(arg('horas', '1')), sementes: num(arg('sementes', '4')), confirmar: num(arg('confirmar', '12')), confirmarHoras: num(arg('confirmar-horas', '144')), paralelo: num(arg('paralelo')),
        });
        txt = textoItem(R);
    } else if (cmd === 'drop') {
        R = await ondeDropa(arg('item'), { conta, horas: num(arg('horas', '1')), sementes: num(arg('sementes', '2')), paralelo: num(arg('paralelo')) });
        txt = textoDrop(R);
    } else {
        console.log('uso: node testes/simulador/consultas.js cacadas|item|drop [opções] — ver o cabeçalho do arquivo');
        process.exit(1);
    }
    if (arg('saida')) fs.writeFileSync(path.resolve(arg('saida')), JSON.stringify(R, null, 1));
    if (json) { console.log(JSON.stringify(R, null, 1)); return; }
    if (conta) console.log(`Conta: ${conta.nome} (nível ${conta.nivel}; ${conta.fontes.join(' + ')})${conta.aproximada ? ' — FICHA APROXIMADA' : ''}`);
    console.log(txt);
    const fonte = (R.linhas && R.linhas[0] && R.linhas[0].fonteRisco) || (R.base && R.base.fonteRisco) || (R.cacadas && R.cacadas[0] && R.cacadas[0].fonteRisco) || 'contagem';
    console.log(`\n(${fmt((Date.now() - t0) / 1000, 0)} s; risco: ${fonte})`);
}

if (require.main === module && !process.argv.includes('--trabalhador')) {
    principal().catch((e) => { console.error(e.stack || e.message); process.exit(1); });
}

module.exports = {
    rankingCacadas, reconfirmar, melhorItem, riscoDe, seguro, ondeDropa, setupsPara, kitsDoSetup, cacadasDaConta, candidatosDoMercado, perfilDeCombate,
    executar, rodarTarefa, resumirLote, somarResumos, taxaDoRisco, discord, textoRanking, textoItem, textoDrop, setupPadrao,
};
