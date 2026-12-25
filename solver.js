// Решатель задачи коммивояжёра: алгоритм Литтла (метод ветвей и границ).
// Без зависимостей от страницы: можно запускать и в браузере, и в Node.js.

const INF = Infinity;

function fmtNum(x, factor) {
  if (x === INF) return '∞';
  if (factor === 1) return String(x);
  const d = String(factor).length - 1;
  return String(Number((x / factor).toFixed(d)));
}

// Разбор текста матрицы. Возвращает {n, c, factor} или {error}.
function parseMatrix(text) {
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(s => s.length);
  if (!lines.length) return { error: 'Матрица пуста. Введите расстояния между городами или выберите готовый пример.' };
  const rows = [];
  let maxDec = 0;
  for (let r = 0; r < lines.length; r++) {
    const toks = lines[r].split(/[\s;]+/).filter(Boolean);
    const row = [];
    for (let k = 0; k < toks.length; k++) {
      const t = toks[k];
      if (/^(-|—|–|−|∞|inf|infinity|m|x|\*)$/i.test(t)) { row.push(INF); continue; }
      if (!/^[-−]?\d+([.,]\d+)?$/.test(t))
        return { error: 'Строка ' + (r + 1) + ', число ' + (k + 1) + ': «' + t + '» не число. Для запрещённой дуги напишите «-».' };
      const norm = t.replace('−', '-').replace(',', '.');
      maxDec = Math.max(maxDec, (norm.split('.')[1] || '').length);
      row.push(parseFloat(norm));
    }
    rows.push(row);
  }
  const n = rows.length;
  if (n < 2) return { error: 'Нужно минимум два города, то есть минимум две строки.' };
  if (n > 30) return { error: 'Слишком большая матрица: поддерживается не больше 30 городов.' };
  for (let r = 0; r < n; r++)
    if (rows[r].length !== n)
      return { error: 'Матрица должна быть квадратной: в строке ' + (r + 1) + ' чисел ' + rows[r].length + ', а строк ' + n + '.' };
  if (maxDec > 4) return { error: 'Допускается не больше 4 знаков после запятой.' };
  const factor = Math.pow(10, maxDec);
  const c = rows.map((row, i) => row.map((v, j) => (i === j || v === INF) ? INF : Math.round(v * factor)));
  return { n, c, factor };
}

// Приведение матрицы: вычитаем минимумы строк и столбцов, возвращаем сумму констант (INF — если узел недопустим)
function reduceNode(nd) {
  const n = nd.w.length;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    if (!nd.rowA[i]) continue;
    let mn = INF;
    for (let j = 0; j < n; j++) if (nd.colA[j] && nd.w[i][j] < mn) mn = nd.w[i][j];
    if (mn === INF) return INF;
    if (mn !== 0) { sum += mn; for (let j = 0; j < n; j++) if (nd.colA[j] && nd.w[i][j] < INF) nd.w[i][j] -= mn; }
  }
  for (let j = 0; j < n; j++) {
    if (!nd.colA[j]) continue;
    let mn = INF;
    for (let i = 0; i < n; i++) if (nd.rowA[i] && nd.w[i][j] < mn) mn = nd.w[i][j];
    if (mn === INF) return INF;
    if (mn !== 0) { sum += mn; for (let i = 0; i < n; i++) if (nd.rowA[i] && nd.w[i][j] < INF) nd.w[i][j] -= mn; }
  }
  return sum;
}

class Heap {
  constructor() { this.a = []; }
  less(x, y) { return x.bound < y.bound || (x.bound === y.bound && x.depth > y.depth); }
  get size() { return this.a.length; }
  push(v) {
    const a = this.a; a.push(v);
    let i = a.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (this.less(a[i], a[p])) { [a[i], a[p]] = [a[p], a[i]]; i = p; } else break; }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last; let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < a.length && this.less(a[l], a[m])) m = l;
        if (r < a.length && this.less(a[r], a[m])) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]]; i = m;
      }
    }
    return top;
  }
}

// Алгоритм Литтла. c — матрица с Infinity на запрещённых местах, factor — множитель для десятичных дробей.
function solveTSP(c, factor, opts) {
  opts = opts || {};
  const n = c.length;
  const f = x => fmtNum(x, factor);
  const log = [];
  let truncated = false;
  const P = s => { if (log.length > 6000) { truncated = true; return; } log.push(s); };
  const matText = nd => {
    const cs = []; for (let j = 0; j < n; j++) if (nd.colA[j]) cs.push(j);
    const cell = (i, j) => nd.w[i][j] === INF ? '-' : f(nd.w[i][j]);
    let wd = 2;
    for (let i = 0; i < n; i++) if (nd.rowA[i]) for (const j of cs) wd = Math.max(wd, cell(i, j).length);
    for (const j of cs) wd = Math.max(wd, String(j + 1).length);
    let s = '      ' + cs.map(j => String(j + 1).padStart(wd + 1)).join('') + '\n';
    for (let i = 0; i < n; i++) if (nd.rowA[i]) s += String(i + 1).padStart(4) + '  ' + cs.map(j => cell(i, j).padStart(wd + 1)).join('') + '\n';
    return s;
  };
  const tourStr = t => t.map(x => x + 1).join(' → ') + ' → ' + (t[0] + 1);
  const lenOf = t => { let s = 0; for (let i = 0; i < t.length; i++) s += c[t[i]][t[(i + 1) % t.length]]; return s; };
  const base = { n, factor };

  if (n === 2) {
    if (c[0][1] === INF || c[1][0] === INF) return Object.assign(base, { noTour: true, log: ['Нужные дуги запрещены: маршрута не существует.'] });
    const t = [0, 1];
    P('Два города: единственный маршрут 1 → 2 → 1.');
    return Object.assign(base, { tour: t, length: lenOf(t), rootBound: lenOf(t), nodes: 1, processed: 1, log, truncated });
  }

  const root = { w: c.map(r => r.slice()), rowA: Array(n).fill(true), colA: Array(n).fill(true), arcs: [], bound: 0, id: 0, how: 'корень', depth: 0 };
  P('Исходная матрица (− означает запрет):');
  P(matText(root));
  const rb = reduceNode(root);
  if (rb === INF) {
    P('В какой-то строке или столбце нет ни одной разрешённой дуги: маршрута не существует.');
    return Object.assign(base, { noTour: true, log, truncated });
  }
  root.bound = rb;
  P('Приведение матрицы: нижняя оценка корня ξ₀ = ' + f(rb) + '. Приведённая матрица:');
  P(matText(root));

  let UB = INF, bestTour = null, nextId = 1, processed = 0, aborted = false;
  const heap = new Heap(); heap.push(root);
  const started = Date.now();

  const tourFrom = arcs => {
    const nx = Array(n).fill(-1);
    for (const [a, b] of arcs) nx[a] = b;
    const t = []; let cur = 0;
    for (let k = 0; k < n; k++) { t.push(cur); cur = nx[cur]; if (cur < 0) return null; }
    return (cur === 0 && new Set(t).size === n) ? t : null;
  };

  while (heap.size) {
    if (processed > 400000 || Date.now() - started > 15000) { aborted = true; break; }
    const nd = heap.pop();
    if (nd.bound >= UB) { P('Узел ' + nd.id + ' (ξ = ' + f(nd.bound) + ') отсекается: ξ ≥ рекорда ' + f(UB) + '.'); continue; }
    processed++;
    const k = nd.rowA.filter(Boolean).length;
    P('Узел ' + nd.id + ' (' + nd.how + '): ξ = ' + f(nd.bound) + ', порядок матрицы ' + k + '.');
    if (opts.matrices && processed <= 80 && nd.id !== 0) P(matText(nd));
    if (k === 2) {
      const rs = [], cs = [];
      for (let i = 0; i < n; i++) { if (nd.rowA[i]) rs.push(i); if (nd.colA[i]) cs.push(i); }
      for (let perm = 0; perm < 2; perm++) {
        const arcs = nd.arcs.concat([[rs[0], cs[perm]], [rs[1], cs[1 - perm]]]);
        if (nd.w[rs[0]][cs[perm]] === INF || nd.w[rs[1]][cs[1 - perm]] === INF) continue;
        const t = tourFrom(arcs);
        if (!t) continue;
        const len = lenOf(t);
        P('  Достраиваем маршрут: ' + tourStr(t) + ', длина ' + f(len) + (len < UB ? ' — новый рекорд.' : '.'));
        if (len < UB) { UB = len; bestTour = t; }
      }
      continue;
    }
    // нуль с максимальной оценкой (сумма наименьших элементов строки и столбца без самого нуля)
    let bestTheta = -1, bi = -1, bj = -1;
    for (let i = 0; i < n; i++) {
      if (!nd.rowA[i]) continue;
      for (let j = 0; j < n; j++) {
        if (!nd.colA[j] || nd.w[i][j] !== 0) continue;
        let rm = INF, cm = INF;
        for (let jj = 0; jj < n; jj++) if (nd.colA[jj] && jj !== j && nd.w[i][jj] < rm) rm = nd.w[i][jj];
        for (let ii = 0; ii < n; ii++) if (nd.rowA[ii] && ii !== i && nd.w[ii][j] < cm) cm = nd.w[ii][j];
        const th = rm + cm;
        if (th > bestTheta) { bestTheta = th; bi = i; bj = j; }
      }
    }
    P('  Нуль с максимальной оценкой: дуга (' + (bi + 1) + '→' + (bj + 1) + '), θ = ' + (bestTheta === INF ? '∞' : f(bestTheta)) + '.');
    const cp = o => ({ w: o.w.map(r => r.slice()), rowA: o.rowA.slice(), colA: o.colA.slice(), arcs: o.arcs.slice(), bound: o.bound, depth: o.depth });
    // ветвь «включить дугу»
    const inc = cp(nd);
    inc.id = nextId++; inc.how = 'дуга ' + (bi + 1) + '→' + (bj + 1) + ' включена'; inc.depth = nd.depth + 1;
    inc.arcs.push([bi, bj]); inc.rowA[bi] = false; inc.colA[bj] = false;
    {
      const nx = Array(n).fill(-1), pv = Array(n).fill(-1);
      for (const [a, b] of inc.arcs) { nx[a] = b; pv[b] = a; }
      let e = bj; while (nx[e] !== -1) e = nx[e];
      let s = bi; while (pv[s] !== -1) s = pv[s];
      if (inc.rowA[e] && inc.colA[s]) inc.w[e][s] = INF;   // запрет замыкания подцикла
    }
    const a1 = reduceNode(inc); inc.bound = a1 === INF ? INF : nd.bound + a1;
    // ветвь «исключить дугу»
    const exc = cp(nd);
    exc.id = nextId++; exc.how = 'дуга ' + (bi + 1) + '→' + (bj + 1) + ' исключена'; exc.depth = nd.depth;
    exc.w[bi][bj] = INF;
    const a2 = reduceNode(exc); exc.bound = a2 === INF ? INF : nd.bound + a2;
    P('  Узел ' + inc.id + ': дуга включена, ξ = ' + (inc.bound === INF ? '∞' : f(inc.bound)) +
      ';  узел ' + exc.id + ': дуга исключена, ξ = ' + (exc.bound === INF ? '∞' : f(exc.bound)) + '.');
    if (inc.bound < INF) heap.push(inc);
    if (exc.bound < INF) heap.push(exc);
  }
  if (aborted) P('Поиск остановлен по лимиту времени или числа узлов — результат может быть не оптимальным.');
  if (!bestTour) {
    P('Допустимого маршрута не найдено.');
    return Object.assign(base, { noTour: !aborted, aborted, log, truncated, rootBound: rb, nodes: nextId, processed });
  }
  P('');
  P('Оптимальный маршрут: ' + tourStr(bestTour));
  P('Длина маршрута L = ' + f(UB));
  return Object.assign(base, { tour: bestTour, length: UB, rootBound: rb, nodes: nextId, processed, aborted, log, truncated });
}

if (typeof module !== 'undefined') module.exports = { INF, fmtNum, parseMatrix, solveTSP };
