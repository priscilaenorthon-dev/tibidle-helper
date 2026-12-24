// Validação do simulador da Invasão contra replays reais (fora do CI: precisa dos replays em .playwright-mcp/, dado local).
// Uso: node testes/simulador/invasao-validar.js [--script outra-versao.user.js] [--dados C:/…/.playwright-mcp]
//   1. LANÇAMENTOS — com a barra, a casa e a velocidade reais: nº e hora de cada magia; erro de dano com o dano médio real por golpe.
//      (a ordem da barra não vem no replay: vale a ordem que melhor explica os lançamentos)
//   2. PREVISÃO    — calibra a conta no boss de 23/12 e prevê o de 24/12 (outro boss, outra velocidade), como o helper na 1ª janela do dia.
//      A correção da ficha (aqui sem /spell-numbers das outras contas) sai de metade das contas; o erro é o da OUTRA metade.
//   3. SORTEIO     — quanto a mesma conta varia entre as 3 janelas do dia, e o desvio esperado só pelo sorteio do dano e do crítico.
const fs = require('fs'), path = require('path');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const raiz = path.join(__dirname, '..', '..');
const dados = [arg('dados'), path.join(raiz, '.playwright-mcp'), path.join(raiz, '..', '..', '..', '.playwright-mcp')].find(p => p && fs.existsSync(path.join(p, 'inv24-replays.json')));
if (!dados) { console.log('sem os replays (.playwright-mcp/inv24-replays.json): nada a validar'); process.exit(0); }
const lj = f => { const j = JSON.parse(fs.readFileSync(path.join(dados, f), 'utf8')); return typeof j === 'string' ? JSON.parse(j) : j; };
const src = fs.readFileSync(arg('script', path.join(raiz, 'tibidle-helper.user.js')), 'utf8');
const M = new Function(src.slice(src.indexOf('/* @@INVSIM-PURO-INICIO'), src.indexOf('/* @@INVSIM-PURO-FIM')) + '\nreturn { invsimJanela, invsimAlcance, invsimAreaDoJogo, golpe: typeof invsimGolpeGuardado === "function" ? invsimGolpeGuardado : null };')();
const ordens = (l, n) => n ? l.flatMap((x, i) => ordens(l.filter((_, j) => j !== i), n - 1).map(r => [x, ...r])) : [[]]; // todas as barras de n magias, em toda ordem
const VOCS = ['KNIGHT', 'PALADIN', 'SORCERER', 'DRUID'];
const SUP = /Blood Rage|Sharpshooter|Enchant Party|Heal Party|Protect Party|Train Party|Protector|Magic Shield|Swift Foot|Charge|Haste/;
const RESIST = { zushuka: { ENERGY: -10, EARTH: 50, FIRE: 50, ICE: 100, HOLY: 30, DEATH: -10 }, arachir: { PHYSICAL: 1, ENERGY: 5, EARTH: 100, FIRE: -1, ICE: 5, HOLY: -5, DEATH: 100 } };
const rz = (b, ct) => 1 - (RESIST[b][String(ct || 'COMBAT_PHYSICALDAMAGE').replace(/COMBAT_|DAMAGE/g, '')] || 0) / 100;
const media = a => a.reduce((x, y) => x + y, 0) / a.length, q = (a, p) => { const l = a.slice().sort((x, y) => x - y); return l.length ? l[Math.min(l.length - 1, Math.floor(l.length * p))] : NaN; };
const pc = x => (100 * x).toFixed(1) + ' %', erros = l => `mediano ${pc(q(l.map(Math.abs), 0.5))} · p90 ${pc(q(l.map(Math.abs), 0.9))} · médio ${pc(media(l.map(Math.abs)))} · viés ${pc(q(l, 0.5))}`;

/* ---- leitura ---- */
const D0 = lj('simdump-23-12.json'), MAG = {}, AREA = {};
for (const l of Object.values(D0.magias)) for (const m of l) MAG[m.name] = m;
for (const n in MAG) AREA[n] = M.invsimAreaDoJogo(MAG[n], D0.areas);
const reps = [];
function ler(r, id, nivel, skills, boss, extra) {
    const b = r && r.eventos && r.eventos.find(e => e.kind === 'boss' && e.fase === 'entrou'); if (!b) return;
    const t0 = b.t, vocs = {};
    for (const c of r.elenco) {
        const ev = r.eventos.filter(e => e.ator === c.vocation && e.t >= t0), casts = [];
        ev.forEach((e, i) => {
            if (e.kind !== 'cast' || SUP.test(e.skill)) return;
            const o = { t: e.t - t0, s: e.skill, h: [], el: null };
            for (let j = i + 1; j < ev.length && ev[j].t === e.t && ev[j].kind !== 'cast'; j++) if (ev[j].kind === 'dano' && ev[j].noBoss) { o.h.push([ev[j].valor, !!ev[j].crit]); o.el = ev[j].elemento; }
            casts.push(o);
        });
        const por = {};
        for (const o of casts) { const g = por[o.s] || (por[o.s] = { n: 0, d: 0, el: null, h: [] }); g.n++; g.d += o.h.reduce((s, h) => s + h[0], 0); g.el = g.el || o.el; g.h.push(...o.h); }
        vocs[c.vocation] = { pos: c.pos, skill: (skills || {})[c.vocation], casts, por, real: Object.values(por).reduce((s, g) => s + g.d, 0) };
    }
    reps.push(Object.assign({ id, nivel, boss, idx: r.idx, ms: b.msPorCelula, t0, path: r.path, vocs }, extra));
}
for (const [boss, s] of [['zushuka', 'inv24'], ['arachir', 'inv24h']]) {
    const P = lj(s + '-perfis.json'), R = lj(s + '-replays.json');
    for (const id of new Set([...P.rank.linhas, P.rank.minha].filter(Boolean).map(l => l.accountId))) {
        if (!R[id]) continue;
        const x = P.perfis[id] || {}, pf = x.profile || x.player || x;
        ler(R[id], id, pf.level, Object.fromEntries((pf.characters || []).map(c => [c.vocation, c.legacySkill])), boss, { jan: ((P.janelas[id] || {}).janelas || []).map(j => [j.idx, +j.bossDamage || 0]) });
    }
}
try { const V = lj('inv-19-12.json'); for (const r of V.rep2) ler(r.rep, r.name, null, null, 'vozerion', {}); } catch (e) { console.log('(sem os replays do Vozerion)'); }

/* ---- 1. lançamentos ---- */
const cand = (n, v, dano) => { const m = MAG[n]; return { nome: n, cd: m.cooldownMs || 2000, gcd: m.groupCooldownMs || 2000, g2: m.secondaryGroup || null, cd2: m.secondaryGroupCooldownMs || 0, alcance: AREA[n] ? AREA[n].alcance : M.invsimAlcance(m, v, 7), areaJogo: AREA[n], dano }; };
console.log('1. LANÇAMENTOS (barra, casa e velocidade reais)');
const G1 = {};
for (const r of reps) for (const v of VOCS) {
    const x = r.vocs[v]; if (!x) continue;
    const nomes = Object.keys(x.por).filter(s => s !== 'Ataque'); if (nomes.some(n => !MAG[n])) continue;
    const at = x.por.Ataque && x.por.Ataque.d > 0 ? { alcance: v === 'KNIGHT' ? 1 : 7, dano: x.por.Ataque.d / x.por.Ataque.n } : null;
    const cs = nomes.map(n => cand(n, v, x.por[n].d / x.por[n].n)), tam = Math.min(4, cs.length);
    let m = null;
    for (const kit of cs.length ? ordens(cs, tam) : [[]]) {
        const s = M.invsimJanela({ path: r.path, ms: r.ms, pos: x.pos, kit, ataque: at });
        const dif = nomes.reduce((a, n) => a + Math.abs((s.casts[n] || 0) - x.por[n].n), 0);
        if (!m || dif < m.dif) m = { dif, kit, s };
    }
    x.kit = m.kit;
    const g = G1[r.boss + ' ' + v] || (G1[r.boss + ' ' + v] = { n: 0, ex: 0, dif: 0, lanc: 0, e: [], h: 0, hn: 0, log: false });
    const reais = x.casts.filter(c => c.s !== 'Ataque'), lista = (M.invsimJanela({ path: r.path, ms: r.ms, pos: x.pos, kit: m.kit, log: true }).lista) || [];
    if (lista.length) g.log = true;
    g.n++; g.ex += m.dif === 0; g.dif += m.dif; g.lanc += reais.length; if (x.real > 0) g.e.push(m.s.dano / x.real - 1);
    reais.forEach((c, i) => { g.hn++; if (lista[i] && lista[i][1] === c.s && lista[i][0] === c.t) g.h++; });
}
for (const [k, g] of Object.entries(G1)) console.log(`  ${k.padEnd(18)} n ${String(g.n).padStart(3)} · iguais ${g.ex}/${g.n} · lançamentos errados ${pc(g.dif / g.lanc)} · hora exata ${g.log ? pc(g.h / g.hn) : 's/ registro'} · dano ${erros(g.e)}`);

/* ---- 2. previsão de um boss para o outro ---- */
const F = {}, ref = (n, v, nivel, sk) => { const m = MAG[n]; if (!m || !m.formula) return 0; const f = F[n] || (F[n] = Function('level', 'maglevel', 'skill', 'attack', 'factor', 'return ((' + m.formula.min + ')+(' + m.formula.max + '))/2')); return Math.abs(f(nivel, /SOR|DRU/.test(v) ? sk + 8 : 28, sk + 8, 55, 1)); };
const ontem = new Map(reps.filter(r => r.boss === 'zushuka').map(r => [r.id, r])), hoje = reps.filter(r => r.boss === 'arachir' && ontem.has(r.id));
const calib = (r, v, G) => { let a = 0, b = 0; const x = r.vocs[v]; for (const n in x.por) { if (n === 'Ataque' || !x.por[n].d) continue; const e = ref(n, v, r.nivel, x.skill) * (((G[v] || {})[n]) || 1) * rz(r.boss, MAG[n].combatType); if (e > 0) { a += x.por[n].d; b += e * x.por[n].n; } } return b > 0 ? a / b : 0; };
function corrigirFicha(rs) { // nas outras contas não há /spell-numbers: a razão mediana de cada magia, só com o conjunto de treino
    const G = {};
    for (let i = 0; i < 4; i++) {
        const L = {};
        for (const r of rs) for (const v of VOCS) { const x = r.vocs[v]; if (!x) continue; const k = calib(r, v, G); if (!k) continue; for (const n in x.por) { if (n === 'Ataque' || !x.por[n].d) continue; const e = ref(n, v, r.nivel, x.skill) * (((G[v] || {})[n]) || 1) * rz(r.boss, MAG[n].combatType); if (e > 0) (L[v + '|' + n] = L[v + '|' + n] || []).push(x.por[n].d / x.por[n].n / e / k); } }
        for (const [c, l] of Object.entries(L)) if (l.length >= 5) { const [v, n] = c.split('|'); G[v] = G[v] || {}; G[v][n] = (G[v][n] || 1) * q(l, 0.5); }
    }
    return G;
}
const lado = id => { let x = 7; for (const c of id) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x % 2; };
const E = { TOTAL: [] }; for (const v of VOCS) E[v] = [];
for (const L of [0, 1]) {
    const tr = hoje.filter(a => lado(a.id) === L), G = corrigirFicha(tr.concat(tr.map(a => ontem.get(a.id))));
    const varinha = {}; for (const v of ['SORCERER', 'DRUID']) varinha[v] = q(tr.map(a => { const g = a.vocs[v] && a.vocs[v].por.Ataque; return g && g.d ? g.d / g.n : 0; }), 0.5);
    for (const a of hoje.filter(x => lado(x.id) !== L)) {
        const z = ontem.get(a.id); let P = 0, R = 0, ok = true; const e = {};
        for (const v of VOCS) {
            const x = a.vocs[v], y = z.vocs[v], k = x && y && x.kit ? calib(z, v, G) : 0; if (!k) { ok = false; break; }
            const dano = n => ref(n, v, a.nivel, x.skill) * (((G[v] || {})[n]) || 1) * k * rz('arachir', MAG[n].combatType);
            const g = y.por.Ataque; let atq = v === 'KNIGHT' ? 1.65 * dano('Brutal Strike') : v === 'PALADIN' ? 0.9 * dano('Strong Ethereal Spear') : 0;
            if (M.golpe) { // o golpe guardado; sem ele, a varinha (aqui a mediana do treino: a arma das outras contas não aparece)
                const m = M.golpe(g && g.d > 0 ? { d: g.d / g.n / rz('zushuka', g.el), el: g.el, g: 0 } : null, null, 0);
                if (m) atq = m.d * rz('arachir', m.el); else if (varinha[v]) atq = varinha[v];
            }
            const p = M.invsimJanela({ path: a.path, ms: a.ms, pos: x.pos, kit: x.kit.map(c => Object.assign({}, c, { dano: dano(c.nome) })), ataque: atq > 0 ? { alcance: v === 'KNIGHT' ? 1 : 7, dano: atq } : null }).dano;
            P += p; R += x.real; e[v] = p / x.real - 1;
        }
        if (ok && R > 0) { E.TOTAL.push(P / R - 1); for (const v of VOCS) E[v].push(e[v]); }
    }
}
console.log(`\n2. PREVISÃO: calibrada no Zushuka (23/12), prevista no Arachir (24/12) — cada conta no lado de teste, n ${E.TOTAL.length}`);
for (const [k, l] of Object.entries(E)) console.log(`  ${k.padEnd(9)} ${erros(l)}`);

/* ---- 3. sorteio ---- */
function cvTeorico(r) { // desvio esperado: espalhamento dos golpes sem crítico + crítico (taxa da vocação, encolhida para 10 %; × 1,55)
    let tot = 0, va = 0;
    for (const x of Object.values(r.vocs)) {
        const h = Object.values(x.por).flatMap(g => g.h), p = (h.filter(y => y[1]).length + 4) / (h.length + 40);
        for (const g of Object.values(x.por)) { const nc = g.h.filter(y => !y[1]).map(y => y[0]); if (!nc.length) { tot += g.d; continue; } const m = media(nc), s2 = nc.length > 2 ? nc.reduce((a, y) => a + (y - m) ** 2, 0) / (nc.length - 1) : 0; tot += g.d; va += g.h.length * (s2 + m * m * 0.55 * 0.55 * p * (1 - p)); }
    }
    return tot > 0 ? Math.sqrt(va) / tot : 0;
}
console.log('\n3. SORTEIO (o que nenhum simulador acerta)');
const tres = reps.filter(r => r.boss === 'zushuka' && r.jan.length === 3 && r.jan.every(j => j[1] > 0));
const cvR = tres.map(r => { const l = r.jan.map(j => j[1]), m = media(l); return Math.sqrt(l.reduce((s, x) => s + (x - m) ** 2, 0) / 2) / m; });
console.log(`  desvio real entre as 3 janelas da mesma conta (Zushuka, n ${tres.length}): mediano ${pc(q(cvR, 0.5))}`);
for (const b of ['zushuka', 'arachir', 'vozerion']) { const l = reps.filter(r => r.boss === b).map(cvTeorico); if (!l.length) continue; const s = q(l, 0.5); console.log(`  ${b.padEnd(9)} desvio esperado ${pc(s)} → erro mínimo: mediano ${pc(0.6745 * s)} · p90 ${pc(1.645 * s)}`); }
