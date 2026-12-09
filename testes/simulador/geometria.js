'use strict';
/*
 * geometria.js — casas cobertas pelas áreas (magias da party e ataques das criaturas) no tabuleiro da caçada.
 *
 * Convenções (conferidas casa a casa contra o campo `cells` das gravações de 09/12 — ver cacada.test.js):
 *   - coordenadas absolutas [x, y]; o Knight fica em [0, 0]; x cresce para leste, y para o SUL;
 *   - direções do jogo (campo `dir` do evento cast): 0 = norte (y−1), 1 = leste (x+1), 2 = sul (y+1), 3 = oeste (x−1);
 *   - matriz direcional (ondas, varreduras, gfb): desenhada "para cima" (linha de cima = mais longe); a casa-âncora (valor 3 ou 2)
 *     é a 1ª casa À FRENTE de quem lança; casas 1 e 3 são atingidas, a 2 não (gfbfisico/gfb fogo: a casa da frente nunca é
 *     atingida — 111/111 na gravação);
 *   - matriz sem direção: âncora = quem lança (ou o alvo, se noAlvo / runa);
 *   - direção: para o alvo; se o alvo está na diagonal (|dx| = |dy|) vale o eixo X (feixes das criaturas 48/48, ondas dos magos);
 *   - "raio N" do OpenTibia: tabela de círculos do TFS (raio 1 = 1 casa, 3 = 3×3, 4 = 5×5 sem cantos, 7 = 73 casas);
 *   - "linha" (length L, spread S) do OpenTibia: L casas para a frente, começando na casa ao lado; a largura cresce a cada S casas
 *     (L8 S3: 1,1,3,3,3,5,5,5 — 26 casas, medido 48/48).
 */

/* círculo do TFS (AreaCombat::setupArea(radius)): casa entra se o valor ≤ raio */
const CIRCULO_TFS = [
    [0, 0, 0, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 8, 8, 7, 8, 8, 0, 0, 0, 0],
    [0, 0, 0, 8, 7, 6, 6, 6, 7, 8, 0, 0, 0],
    [0, 0, 8, 7, 6, 5, 5, 5, 6, 7, 8, 0, 0],
    [0, 8, 7, 6, 5, 4, 4, 4, 5, 6, 7, 8, 0],
    [0, 8, 6, 5, 4, 3, 2, 3, 4, 5, 6, 8, 0],
    [8, 7, 6, 5, 4, 2, 1, 2, 4, 5, 6, 7, 8],
    [0, 8, 6, 5, 4, 3, 2, 3, 4, 5, 6, 8, 0],
    [0, 8, 7, 6, 5, 4, 4, 4, 5, 6, 7, 8, 0],
    [0, 0, 8, 7, 6, 5, 5, 5, 6, 7, 8, 0, 0],
    [0, 0, 0, 8, 7, 6, 6, 6, 7, 8, 0, 0, 0],
    [0, 0, 0, 0, 8, 8, 7, 8, 8, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0],
];
const cacheRaio = new Map();
function offsetsRaio(r) {
    if (cacheRaio.has(r)) return cacheRaio.get(r);
    const out = [];
    for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) { const v = CIRCULO_TFS[i][j]; if (v > 0 && v <= r) out.push([j - 6, i - 6]); }
    cacheRaio.set(r, out);
    return out;
}

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; /* 0 norte, 1 leste, 2 sul, 3 oeste */

/* direção de `de` para `para`: eixo X na diagonal; null se for a mesma casa */
function direcao(de, para) {
    const dx = para[0] - de[0], dy = para[1] - de[1];
    if (!dx && !dy) return null;
    if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 1 : 3;
    return dy > 0 ? 2 : 0;
}

/* gira um deslocamento (frente f, lado l) para a direção d: frente = DIRS[d]; lado = frente girada 90° no sentido horário */
function girar(f, l, d) {
    const [fx, fy] = DIRS[d];
    const lx = -fy, ly = fx;
    return [f * fx + l * lx, f * fy + l * ly];
}

/* matriz → lista de {f, l, ancora, atinge} (f: casas para a frente a partir da âncora; l: para o lado) */
const cacheMatriz = new WeakMap();
function lerMatriz(m) {
    if (cacheMatriz.has(m)) return cacheMatriz.get(m);
    let ai = -1, aj = -1;
    for (let i = 0; i < m.length; i++) for (let j = 0; j < m[i].length; j++) if (m[i][j] === 3 || m[i][j] === 2) { ai = i; aj = j; }
    if (ai < 0) { ai = (m.length - 1) >> 1; aj = (m[0].length - 1) >> 1; }
    const out = [];
    for (let i = 0; i < m.length; i++) for (let j = 0; j < m[i].length; j++) {
        const v = m[i][j];
        if (v === 1 || v === 3) out.push({ f: ai - i, l: j - aj });
    }
    cacheMatriz.set(m, out);
    return out;
}

/* casas de uma matriz: direcional → âncora = origem + 1 passo na direção d; senão âncora = centro */
function casasMatriz(m, centro, d, direcional) {
    const cel = lerMatriz(m);
    if (!direcional) return cel.map((c) => [centro[0] + c.l, centro[1] - c.f]);
    const [ax, ay] = [centro[0] + DIRS[d][0], centro[1] + DIRS[d][1]];
    return cel.map((c) => { const [x, y] = girar(c.f, c.l, d); return [ax + x, ay + y]; });
}

/* linha do OpenTibia (length L, spread S): largura por distância (1 = casa ao lado) */
function casasLinha(L, S, origem, d) {
    const out = [];
    let cols = 1;
    if (S) cols = ((L - (L % S)) / S) * 2 + 1;
    let colSpread = cols;
    const larg = []; /* larg[y] para y = 1 (longe) … L (perto) */
    for (let y = 1; y <= L; y++) {
        larg[y] = colSpread; /* casas de mincol a maxcol = colSpread − (cols − colSpread) … ver TFS */
        if (S > 0 && y % S === 0) colSpread--;
    }
    for (let y = 1; y <= L; y++) {
        const dist = L - y + 1; /* y = L é a casa ao lado (a âncora, que conta) */
        const meia = larg[y] - ((cols + 1) >> 1); /* metade da largura: colSpread − centro */
        for (let l = -meia; l <= meia; l++) { const [x, yy] = girar(dist, l, d); out.push([origem[0] + x, origem[1] + yy]); }
    }
    return out;
}

/*
 * casasAtaqueCriatura(forma, posCriatura, posAlvo) → casas atingidas, ou null para alvo único (só o alvo).
 * forma: a de monstros.json ({tipo: melee|alvo|raio|alvoComRaio|linha|matriz|cadeia, …}).
 */
function casasAtaqueCriatura(forma, pc, alvo) {
    if (!forma) return null;
    switch (forma.tipo) {
        case 'raio': return offsetsRaio(forma.raio).map(([x, y]) => [pc[0] + x, pc[1] + y]);
        case 'alvoComRaio': return offsetsRaio(forma.raio).map(([x, y]) => [alvo[0] + x, alvo[1] + y]);
        case 'linha': { const d = direcao(pc, alvo); return d == null ? null : casasLinha(forma.comprimento, forma.abertura || 0, pc, d); }
        case 'matriz': {
            if (forma.noAlvo) return casasMatriz(forma.matriz, alvo, 0, false);
            if (forma.direcional) { const d = direcao(pc, alvo); return d == null ? null : casasMatriz(forma.matriz, pc, d, true); }
            return casasMatriz(forma.matriz, pc, 0, false);
        }
        default: return null; /* melee, alvo, cadeia: só o alvo */
    }
}

/*
 * casasMagia(magia, posQuemLanca, posAlvo) → casas da magia da party (null = alvo único).
 * magia: entrada de magias.json (areaMatriz, direcional, noAlvo/runa, emSi).
 */
function casasMagia(magia, pq, alvo) {
    const m = magia.areaMatriz;
    if (!m || !magia.area) return null;
    if (magia.direcional) { const d = direcao(pq, alvo); return d == null ? null : casasMatriz(m, pq, d, true); }
    const runa = magia.runa || /^rune\//.test(magia.arquivo || '');
    return casasMatriz(m, runa || magia.noAlvo ? alvo : pq, 0, false);
}

const chave = (p) => p[0] + ',' + p[1];
function conjunto(casas) { return new Set((casas || []).map(chave)); }

module.exports = { offsetsRaio, direcao, casasMatriz, casasLinha, casasAtaqueCriatura, casasMagia, conjunto, chave, DIRS };
