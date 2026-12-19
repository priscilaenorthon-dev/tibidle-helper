'use strict';
/* 18/12 — prova ao vivo, passo 1: previsão antes de entrar no mapa (setups: o preset do relatório + Discord/mural da caçada). */
/* previsão da prova ao vivo: node prever.js <relatorio.json> <cacadaId|nome> [lure] [setup: atual|<id ou trecho do nome>|lista]
 * médias = 8 × 1 h (regime); faixa de 3 min = 40 janelas de 3 min tiradas do meio de 40 rodadas de 4 min */
const path = require('path');
const SIM = __dirname;
const K = require(path.join(SIM, 'contas.js'));
const Q = require(path.join(SIM, 'consultas.js'));
const C = require(path.join(SIM, 'cacada.js'));
const fs = require('fs');
if (!process.argv[2]) { console.log('uso: node testes/simulador/prever.js <relatorio.json> <caçada id|nome> [lure] [lista|atual|<nº|id|nome do setup>]'); process.exit(1); }
const [arq, cacArg, lureArg, setupArg] = process.argv.slice(2);
const conta = K.montarDeRelatorio(path.resolve(arq));
const cacs = JSON.parse(fs.readFileSync(path.join(SIM, 'dados', 'cacadas.json'), 'utf8')).cacadas;
let cac = cacs[cacArg] || Object.values(cacs).find((c) => c.nome.toLowerCase() === String(cacArg).toLowerCase()) || Object.values(cacs).find((c) => c.nome.toLowerCase().includes(String(cacArg).toLowerCase()));
if (!cac) throw new Error('caçada não achada: ' + cacArg);
const lure = +(lureArg || 1);
const setups = Q.setupsPara(conta, cac.id, 'todos');
if (!setupArg || setupArg === 'lista') { console.log(`${cac.nome} (${cac.id}) — setups:`); setups.forEach((s, i) => console.log(`  [${i}] ${s.id} · ${s.nome} (${s.fonte}${s.autor ? ', ' + s.autor : ''})`)); process.exit(0); }
const s = setupArg === 'atual' ? setups[0] : (setups[+setupArg] && /^\d+$/.test(setupArg) ? setups[+setupArg] : setups.find((x) => String(x.id) === setupArg || String(x.nome).toLowerCase().includes(setupArg.toLowerCase())));
if (!s) throw new Error('setup não achado: ' + setupArg);
const base = K.entradaPara(conta, { cacadaId: cac.id, lure, kits: s.kits, formacao: s.formacao });
const fmt = (v, d) => (v == null || !Number.isFinite(v) ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }));
const { estatisticas: e } = C.lote(Object.assign({}, base, { sementes: 8, duracaoMs: 3600e3, semente: 11 }));
/* faixa em 4 min: rodadas curtas (começam com mana cheia — poções/gasto ficam fora da faixa) */
const { rodadas } = C.lote(Object.assign({}, base, { sementes: 40, duracaoMs: 4 * 60e3, semente: 101 }));
const q = (v, p) => { const a = v.slice().sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(p * a.length))]; };
const faixa = (f) => { const v = rodadas.map(f); return `${fmt(q(v, 0.1))}–${fmt(q(v, 0.9))}`; };
console.log(`PREVISÃO ${conta.nome} · ${cac.nome} (${cac.id}) lure ${lure} · setup ${s.nome} (${s.fonte})`);
console.log(`  xp/h ${fmt(e.xpH.media)}  (4 min: 80 % entre ${faixa((r) => r.xpH)})`);
console.log(`  abates/h ${fmt(e.abatesH.media)}  (4 min: ${faixa((r) => r.abatesH)}) · limpeza ${fmt(e.limpezaMediaMs.media / 1000, 1)} s · ciclo ${fmt(e.cicloMedioMs.media / 1000, 1)} s`);
console.log(`  gasto ${fmt(e.ouroH)} ouro/h · loot esperado ${fmt(e.lootH)} ouro/h · saldo ${fmt(e.lootH - e.ouroH)}/h`);
console.log(`  mortes ${fmt(e.riscoBruto.mortesH, 2)}/h (ajustado ${fmt(e.riscoAjustado.mortesH, 2)}/h) · chance de morrer em 4 min ≈ ${fmt(100 * (1 - Math.exp(-e.riscoAjustado.mortesH * 4 / 60)), 1)} % · quase-mortes ${fmt(e.riscoBruto.quaseMortesH, 1)}/h`);
e.membros.forEach((m, i) => console.log(`  ${m.voc.padEnd(8)} dano tomado ${fmt(m.danoTomadoH)}/h (4 min: ${faixa((r) => r.membros[i].danoTomadoH)}) · causado ${fmt(m.danoCausadoH)}/h · poções ${fmt(m.pocoesPorMin, 1)}/min · vida mín ${fmt(100 * m.vidaMinPct, 0)} %`));
for (const a of (conta.avisos || []).concat(s.avisos || [])) console.log('  aviso: ' + a);
