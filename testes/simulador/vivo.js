'use strict';
/* 18/12 — prova ao vivo, passo 2: o relatório baixado depois de caçar (fita de até 10 min) × o motor nas mesmas ondas. */
/* prova ao vivo: relatório p/ simulador (botão da Status) → real (fita gravada) × simulado (mesmas ondas, ficha/bestiário/xp da conta)
 *   node vivo.js <relatorio.json> [sementes]  */
const fs = require('fs');
if (!process.argv[2]) { console.log('uso: node testes/simulador/vivo.js <relatorio.json> [sementes]'); process.exit(1); }
const path = require('path');
const SIM = __dirname;
const V = require(path.join(SIM, 'validar.js'));
const K = require(path.join(SIM, 'contas.js'));
const arq = path.resolve(process.argv[2]);
const conta = K.montarDeRelatorio(arq);
const g = conta.gravacao;
if (!g || !g.frames || !g.frames.length) throw new Error('relatório sem caçada gravada');
const t0 = g.frames[0][0];
const tmp = 'grav-vivo-' + path.basename(arq);
const DIR = process.env.TIBIDLE_GRAV_DIR || path.join(SIM, '..', '..', '.playwright-mcp');
fs.writeFileSync(path.join(DIR, tmp), JSON.stringify(Object.assign({}, g, { frames: g.frames.map(([ms, t]) => [ms - t0, t]) })));
/* a lure mais usada na fita */
const lures = {};
for (const [, t] of g.frames) { const l = JSON.parse(t).data.state.lureTier; lures[l] = (lures[l] || 0) + 1; }
const lure = +Object.entries(lures).sort((a, b) => b[1] - a[1])[0][0];
V.GRAVACOES.vivo = { arquivo: tmp, lure, de: 0, ate: Infinity, prey: null, nota: `${conta.nome} ao vivo, caçada ${g.huntId}, lure ${lure}` };
try {
    const res = V.validar('vivo', { sementes: +(process.argv[3] || 16), horas: 1, extra: { modificadores: conta.modificadores } });
    V.imprimir(res);
    const cats = { ritmo: /^abates|^xp\/h|limpeza|ciclo/, gasto: /gasto/, dano: /dano tomado/, mana: /poções de mana/ };
    const notas = [];
    for (const [c, re] of Object.entries(cats)) {
        const e = res.linhas.filter(([n, a, b]) => re.test(n) && a && (c !== 'dano' || a >= 20000)).map(([, a, b]) => Math.abs(b / a - 1));
        if (e.length) notas.push(`${c} ${(100 - 100 * e.reduce((s, v) => s + v, 0) / e.length).toFixed(1)}%`);
    }
    console.log('   exatidão: ' + notas.join(' · '));
    if (conta.avisos.length) console.log('   avisos: ' + conta.avisos.join(' | '));
} finally { fs.unlinkSync(path.join(DIR, tmp)); }
