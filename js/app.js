// Интерфейс страницы: ввод матрицы, пресеты, вывод результата и схемы маршрута.
// Использует функции parseMatrix, solveTSP и fmtNum из solver.js.

(function () {
  if (typeof document === 'undefined') return;

  const $ = id => document.getElementById(id);
  const ta = $('matrix'), out = $('out');

  // ---- готовые данные ----
  const PRESETS = {
    p42: [
      [null, 18, 20, 29, 23, 44],
      [4, null, 6, 10, 6, 10],
      [28, 18, null, 28, 35, 45],
      [18, 16, 26, null, 17, 42],
      [16, 18, 31, 24, null, 33],
      [16, 14, 22, 37, 28, null]
    ],
    p43: [
      [null, 12, 20, 16, 20, 20],
      [14, null, 22, 32, 22, 45],
      [10, 23, null, 23, 42, 37],
      [8, 16, 31, null, 27, 31],
      [14, 17, 44, 41, null, 39],
      [12, 33, 25, 18, 29, null]
    ],
    ex: [
      [null, 10, 25, 25, 10],
      [1, null, 10, 15, 2],
      [8, 9, null, 20, 10],
      [14, 10, 24, null, 15],
      [10, 8, 25, 27, null]
    ]
  };

  function toText(m) {
    const cells = m.map(r => r.map(v => v === null ? '-' : String(v)));
    const w = Math.max(...cells.flat().map(s => s.length));
    return cells.map(r => r.map(s => s.padStart(w)).join(' ')).join('\n');
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function showError(msg) {
    out.replaceChildren();
    const d = el('p', 'error', msg);
    d.setAttribute('role', 'alert');
    out.append(d);
  }

  // ---- схема маршрута ----
  function routeSvg(tour, c, factor) {
    const NS = 'http://www.w3.org/2000/svg';
    const n = tour.length, W = 520, H = 440, cx = W / 2, cy = H / 2;
    const R = Math.min(W, H) / 2 - 50, r = 18;
    const pos = i => { const a = -Math.PI / 2 + 2 * Math.PI * i / n; return [cx + R * Math.cos(a), cy + R * Math.sin(a)]; };
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Схема оптимального маршрута: ' + tour.map(x => x + 1).join(', ') + ', возврат в ' + (tour[0] + 1));
    const defs = document.createElementNS(NS, 'defs');
    const mk = document.createElementNS(NS, 'marker');
    mk.setAttribute('id', 'ah'); mk.setAttribute('markerWidth', '10'); mk.setAttribute('markerHeight', '10');
    mk.setAttribute('refX', '8'); mk.setAttribute('refY', '5'); mk.setAttribute('orient', 'auto');
    const tri = document.createElementNS(NS, 'path'); tri.setAttribute('d', 'M0,0 L10,5 L0,10 z'); tri.setAttribute('class', 'head');
    mk.append(tri); defs.append(mk); svg.append(defs);
    for (let k = 0; k < n; k++) {
      const a = tour[k], b = tour[(k + 1) % n];
      const [x1, y1] = pos(a), [x2, y2] = pos(b);
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
      const line = document.createElementNS(NS, 'line');
      line.setAttribute('x1', x1 + ux * r); line.setAttribute('y1', y1 + uy * r);
      line.setAttribute('x2', x2 - ux * (r + 3)); line.setAttribute('y2', y2 - uy * (r + 3));
      line.setAttribute('class', 'edge'); line.setAttribute('marker-end', 'url(#ah)');
      svg.append(line);
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('x', (x1 + x2) / 2 + uy * 13); t.setAttribute('y', (y1 + y2) / 2 - ux * 13);
      t.setAttribute('class', 'w'); t.textContent = fmtNum(c[a][b], factor);
      svg.append(t);
    }
    for (let i = 0; i < n; i++) {
      const [x, y] = pos(i);
      const ci = document.createElementNS(NS, 'circle');
      ci.setAttribute('cx', x); ci.setAttribute('cy', y); ci.setAttribute('r', r); ci.setAttribute('class', 'city');
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('x', x); t.setAttribute('y', y); t.setAttribute('class', 'city-n'); t.textContent = i + 1;
      svg.append(ci, t);
    }
    return svg;
  }

  function solve() {
    const parsed = parseMatrix(ta.value);
    if (parsed.error) { showError(parsed.error); return; }
    const { n, c, factor } = parsed;
    if (n > 14) {
      // большие матрицы могут считаться долго — предупреждаем, но решаем
      out.replaceChildren(el('p', 'res-info', 'Считаю… для ' + n + ' городов это может занять заметное время.'));
    }
    setTimeout(function () {
      let res;
      try {
        res = solveTSP(c, factor, { matrices: $('mats').checked });
      } catch (e) {
        showError('Не удалось решить задачу: ' + e.message);
        return;
      }
      render(res, c, factor);
    }, 20);
  }

  function render(res, c, factor) {
    out.replaceChildren();
    if (!res.tour) {
      out.append(el('p', 'error', res.aborted
        ? 'Поиск остановлен по лимиту времени, маршрут не найден. Попробуйте матрицу поменьше.'
        : 'Маршрута, который проходит через все города по одному разу и возвращается в начало, не существует: слишком много запрещённых дуг.'));
    } else {
      const t = res.tour, n = t.length;
      const parts = [];
      for (let i = 0; i < n; i++) parts.push(fmtNum(c[t[i]][t[(i + 1) % n]], factor));
      out.append(el('p', 'res-len', 'Длина маршрута L = ' + fmtNum(res.length, factor)));
      out.append(el('p', 'res-route', 'Маршрут: ' + t.map(x => x + 1).join(' → ') + ' → ' + (t[0] + 1)));
      out.append(el('p', 'res-sum', 'Состав длины: ' + parts.join(' + ') + ' = ' + fmtNum(res.length, factor)));
      const info = 'Нижняя оценка корня ξ₀ = ' + fmtNum(res.rootBound, factor) + '. Рассмотрено узлов дерева: ' + res.processed + '. Если оптимальных маршрутов несколько, показан один из них.';
      out.append(el('p', 'res-info', info));
      if (res.aborted) out.append(el('p', 'error', 'Поиск остановлен по лимиту, найденный маршрут может быть не лучшим.'));
      const fig = el('figure');
      fig.append(routeSvg(t, c, factor), el('figcaption', '', 'Числа у стрелок — длины дуг маршрута'));
      out.append(fig);
    }
    const det = document.createElement('details');
    det.append(el('summary', '', 'Ход решения' + (res.truncated ? ' (показана только первая часть)' : '')));
    det.append(el('pre', '', res.log.join('\n')));
    out.append(det);
  }

  function load(key) {
    ta.value = toText(PRESETS[key]);
    solve();
  }

  $('solve').addEventListener('click', solve);
  $('clear').addEventListener('click', function () { ta.value = ''; out.replaceChildren(); ta.focus(); });
  document.querySelectorAll('[data-preset]').forEach(function (b) {
    b.addEventListener('click', function () { load(b.dataset.preset); });
  });
  $('mats').addEventListener('change', function () { if (out.firstChild) solve(); });
  ta.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); solve(); } });

  // при открытии страницы сразу показываем задачу 15.42
  ta.value = toText(PRESETS.p42);
})();
