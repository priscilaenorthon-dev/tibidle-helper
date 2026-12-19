'use strict';
/* 18/12 — trocas do depósito sugeridas pelo Equip (relatório tibidle-equip-<conta>-*.json, personagens[voc][slot].troca) testadas no
 * motor nas caçadas escolhidas: cada vocação sozinha e todas juntas, com a forja de verdade da peça (raridade, refino, atributos).
 *   node testes/simulador/trocas.js <relatório p/ simulador.json> <relatório do Equip.json> <caçada:lure[:setup]> [...] [--horas 6 --sementes 4]
 * setup = id do setup (ex.: northon-215) ou índice de consultas.setupsPara(conta, caçada, 'tudo'). */
const path = require('path');
const fs = require('fs');
const K = require('./contas.js');
const Q = require('./consultas.js');
const C = require('./cacada.js');
const I = require('./itens.js');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const pos = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (pos.length < 3) { console.log('uso: node testes/simulador/trocas.js <rel-sim.json> <rel-equip.json> <caçada:lure[:setup]> ... [--horas 6 --sementes 4]'); process.exit(1); }
const conta = K.montarDeRelatorio(path.resolve(pos[0]));
const eq = JSON.parse(fs.readFileSync(path.resolve(pos[1]), 'utf8'));
const horas = +opt('horas', 6), sementes = +opt('sementes', 4);
/* trocas sugeridas, com a peça do depósito (forja) */
const trocas = [];
for (const [voc, slots] of Object.entries(eq.personagens || {})) {
    for (const [slot, x] of Object.entries(slots)) {
        if (!x.troca || !x.melhor) continue;
        const it = (eq.itens || []).find((y) => y.iid === x.melhor.iid) || {};
        if (it.origem && it.origem !== 'depósito' && it.origem !== 'mochila') continue; /* peça de outro personagem: nunca passar (regra do dono) */
        trocas.push({ voc, slot, nome: x.melhor.nome, de: x.veste && x.veste.nome, ganho: x.ganho, opcoes: { refino: it.refino || 0, atributos: it.atributos || [], raridade: it.raridade, potenciaBase: it.potenciaBase } });
    }
}
console.log(`${conta.nome} nível ${conta.nivel} · trocas do Equip (só depósito/mochila): ${trocas.map((t) => `${t.voc[0]} ${t.slot} ${t.de} → ${t.nome} (+${(+t.ganho).toFixed(1)} pt)`).join(' | ') || 'nenhuma'}`);
const grupos = [['sem troca', []]];
for (const v of ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID']) { const t = trocas.filter((x) => x.voc === v); if (t.length) grupos.push([v + ' (' + t.map((x) => x.slot).join(',') + ')', t]); }
if (grupos.length > 2) grupos.push(['todas', trocas]);
const fmt = (v) => (v == null || !Number.isFinite(v) ? '—' : Math.round(v).toLocaleString('pt-BR'));
for (const alvo of pos.slice(2)) {
    const [a, b, ...resto] = alvo.split(':'); const cid = +a, lure = +b, sid = resto.join(':');
    const setups = Q.setupsPara(conta, cid, 'tudo');
    const s = setups.find((x) => String(x.id) === sid) || setups[/^\d+$/.test(sid) ? +sid : 0];
    console.log(`\n== caçada ${cid} lure ${lure} · setup ${s.nome}`);
    for (const [rot, ts] of grupos) {
        let c = conta;
        try { if (ts.length) c = K.comPecas(conta, ts.map((t) => ({ voc: t.voc, nome: t.nome, opcoes: t.opcoes }))); } catch (e) { console.log(`  ${rot}: não veste (${e.message})`); continue; }
        const ent = K.entradaPara(c, { cacadaId: cid, lure, kits: s.kits, formacao: s.formacao });
        const { estatisticas: e } = C.lote(Object.assign({}, ent, { sementes, duracaoMs: horas * 3600e3, semente: 17 }));
        console.log(`  ${rot.padEnd(28)} xp/h ${fmt(e.xpH.media)} · lucro/h ${fmt(e.lootH - e.ouroH)} · mortes ${e.mortesTotal} em ${e.horasSimuladas} h (ajust. ${e.riscoAjustado.mortesH.toFixed(3)}/h, sup95 ${e.riscoAjustado.mortesHSup95.toFixed(3)}/h) · quase ${e.riscoBruto.quaseMortesH.toFixed(2)}/h · ${JSON.stringify(e.mortesPorMembro)}`);
    }
}
void I;
