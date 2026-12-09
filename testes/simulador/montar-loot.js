'use strict';
/*
 * montar-loot.js — gera loot-por-cacada.json: para cada caçada, o loot de cada criatura VÁLIDO NAQUELA caçada, a partir da base da
 * wiki (wiki-database.json, o mesmo cache que ferramentas/montar-dados.js usa).
 *
 * Por que existe: dados/cacadas.json achata as linhas de loot de todos os grupos da wiki (`base` + `hunt:<id>` de OUTRAS caçadas),
 * e no gold coin isso erra muito (Fury tem 3 linhas na base e 1 no `hunt:222` com `replaces: true`). Regra aplicada aqui:
 *   linhas do grupo `base` + linhas do grupo `hunt:<esta caçada>`; uma linha `replaces: true` do grupo da caçada substitui TODAS as
 *   linhas `base` do mesmo item (dedução da wiki, regras-combate-wiki.md §9.2).
 * Conferido nas gravações de 09/12 (10 min cada): Shadow Nexus gold coin esperado ≈ 14,9 mil × observado 16,4 mil (com as linhas
 * achatadas dava 76 mil); itens: Draken e Zao batem dentro do ruído com chance = `chance`/100.000 e quantidade média (1+máx)/2.
 *
 *   node testes/simulador/montar-loot.js [caminho/wiki-database.json]
 * Node puro.
 */
const fs = require('fs');
const path = require('path');

const CACHE = process.env.TIBIDLE_SIM_CACHE || require('path').join(__dirname, '../..', '.playwright-mcp', 'sim-cache');

function montar(wiki, cacadas) {
    const porNome = new Map(wiki.creatures.map((c) => [c.name.toLowerCase(), c]));
    const out = {};
    for (const h of Object.values(cacadas)) {
        const porCriatura = {};
        for (const m of h.monstros) {
            const c = porNome.get(m.nome.toLowerCase());
            if (!c) continue;
            const base = (c.loot || []).filter((g) => g.key === 'base').flatMap((g) => g.rows);
            const daCacada = (c.loot || []).filter((g) => g.key === 'hunt:' + h.id).flatMap((g) => g.rows);
            const trocados = new Set(daCacada.filter((r) => r.replaces).map((r) => r.itemId));
            const linhas = base.filter((r) => !trocados.has(r.itemId)).concat(daCacada);
            porCriatura[m.nome] = linhas.map((r) => [r.itemId, r.name, r.chance, r.maxCount || 1]);
        }
        out[h.id] = porCriatura;
    }
    return out;
}

if (require.main === module) {
    const arq = process.argv[2] || path.join(CACHE, 'wiki-database.json');
    const wiki = JSON.parse(fs.readFileSync(arq, 'utf8'));
    const cacadas = JSON.parse(fs.readFileSync(path.join(__dirname, 'dados', 'cacadas.json'), 'utf8')).cacadas;
    const valores = {};
    for (const h of Object.values(cacadas)) for (const l of h.loot || []) valores[l.id] = l.valor;
    const res = {
        _leia: 'Gerado por testes/simulador/montar-loot.js a partir de wiki-database.json (versão ' + (wiki.version || '?') + '). ' +
            'Por caçada → criatura → [itemId, nome, chance por 100.000, quantidade máxima]. Valor em ouro por item em _valores (de /hunts/select).',
        _valores: valores,
        cacadas: montar(wiki, cacadas),
    };
    fs.writeFileSync(path.join(__dirname, 'loot-por-cacada.json'), JSON.stringify(res));
    console.log('loot-por-cacada.json: ' + Object.keys(res.cacadas).length + ' caçadas');
}
module.exports = { montar };
