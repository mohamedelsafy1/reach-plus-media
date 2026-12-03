/* بناء صفحات A4 (بالليتر-هيد) من الكتل، مع تقسيم الفقرات الطويلة بين الصفحات */
(function (global) {
  const BODY_H = 817; // 1123 - 168 - 138

  function makePage() {
    const page = document.createElement('div');
    page.className = 'page';
    const body = document.createElement('div');
    body.className = 'page-body';
    page.appendChild(body);
    return { page, body };
  }

  function renderParagraph(block, runs) {
    const p = document.createElement('p');
    p.className = 'b-' + block.type;
    p.dir = block.dir || 'rtl';
    if (block.type === 'title') p.style.textAlign = 'center';
    else p.style.textAlign = block.dir === 'ltr' ? 'left' : 'right';
    (runs || block.runs).forEach(r => {
      if (r.bold) {
        const b = document.createElement('b');
        b.textContent = r.text;
        p.appendChild(b);
      } else {
        p.appendChild(document.createTextNode(r.text));
      }
    });
    if (!(runs || block.runs).length) p.appendChild(document.createElement('br'));
    return p;
  }

  function fillCell(cell, runs) {
    runs.forEach(r => {
      if (r.bold) { const b = document.createElement('b'); b.textContent = r.text; cell.appendChild(b); }
      else cell.appendChild(document.createTextNode(r.text));
    });
    if (!runs.length) cell.appendChild(document.createElement('br'));
  }
  function makeRow(cells, header) {
    const tr = document.createElement('tr');
    cells.forEach(runs => {
      const c = document.createElement(header ? 'th' : 'td');
      fillCell(c, runs);
      tr.appendChild(c);
    });
    return tr;
  }
  function makeTable(block) {
    const t = document.createElement('table');
    t.className = 'b-table';
    t.dir = block.dir || 'rtl';
    const thead = document.createElement('thead');
    thead.appendChild(makeRow(block.rows[0], true));
    t.appendChild(thead);
    t.appendChild(document.createElement('tbody'));
    return t;
  }

  const overflows = body => body.scrollHeight > BODY_H + 0.5;

  // يقسّم runs إلى كلمات مع الحفاظ على الغامق
  function toWords(runs) {
    const out = [];
    runs.forEach(r => {
      r.text.split(/(\s+)/).forEach(tok => { if (tok !== '') out.push({ text: tok, bold: r.bold }); });
    });
    return out;
  }
  function fromWords(words) {
    const runs = [];
    words.forEach(w => {
      const last = runs[runs.length - 1];
      if (last && last.bold === w.bold) last.text += w.text;
      else runs.push({ text: w.text, bold: w.bold });
    });
    return runs;
  }

  function build(blocks, container) {
    container.innerHTML = '';
    const pages = [];
    let cur = null;

    function newPage() {
      cur = makePage();
      container.appendChild(cur.page);
      pages.push(cur);
    }
    newPage();

    // عنوان قسم (وأسطر فاضية بعده) لا يُترك لوحده آخر الصفحة: ينتقل مع المحتوى التالي
    function newPageKeep() {
      const prev = cur;
      newPage();
      const els = Array.from(prev.body.children);
      const tail = [];
      let k = els.length;
      while (k > 0 && tail.length < 3 && els[k - 1].classList.contains('b-blank')) tail.unshift(els[--k]);
      if (k > 0 && (els[k - 1].classList.contains('b-section') || els[k - 1].classList.contains('b-title')) && k - 1 > 0) {
        tail.unshift(els[k - 1]);
        tail.forEach(el => { prev.body.removeChild(el); cur.body.appendChild(el); });
      }
    }

    function addTable(block) {
      let table = makeTable(block);
      cur.body.appendChild(table);
      if (overflows(cur.body) && cur.body.children.length > 1) {
        cur.body.removeChild(table); newPageKeep();
        table = makeTable(block); cur.body.appendChild(table);
      }
      let count = 0;
      block.rows.slice(1).forEach(cells => {
        const tr = makeRow(cells, false);
        table.tBodies[0].appendChild(tr);
        if (overflows(cur.body)) {
          table.tBodies[0].removeChild(tr);
          if (count === 0 && cur.body.children.length > 1) {
            cur.body.removeChild(table); newPageKeep();
            table = makeTable(block); cur.body.appendChild(table);
          } else if (count > 0) {
            newPage();
            table = makeTable(block); cur.body.appendChild(table);
            count = 0;
          }
          table.tBodies[0].appendChild(tr);
        }
        count++;
      });
    }

    blocks.forEach(block => {
      if (block.type === 'pagebreak') { newPage(); return; }
      if (block.type === 'table') { addTable(block); return; }

      let pending = block;
      let words = null;
      let guard = 0;
      while (pending && guard++ < 500) {
        const el = renderParagraph(pending, pending.runs);
        cur.body.appendChild(el);
        if (!overflows(cur.body)) { pending = null; break; }

        // لا يتّسع: جرّب تقسيم الفقرة على الصفحة الحالية
        cur.body.removeChild(el);
        const w = words || toWords(pending.runs);
        const canSplit = pending.type !== 'blank' && w.length > 1;
        let fit = 0;
        if (canSplit) {
          let lo = 0, hi = w.length - 1;
          while (lo < hi) {
            const mid = Math.ceil((lo + hi) / 2);
            const probe = renderParagraph(pending, fromWords(w.slice(0, mid)));
            cur.body.appendChild(probe);
            const ok = !overflows(cur.body);
            cur.body.removeChild(probe);
            if (ok) lo = mid; else hi = mid - 1;
          }
          fit = lo;
          // لا نترك سطراً يتيماً: لو الجزء الصغير لا يستحق نبدأ صفحة جديدة
          if (fit > 0) {
            const probe = renderParagraph(pending, fromWords(w.slice(0, fit)));
            cur.body.appendChild(probe);
            if (probe.offsetHeight < 20 && cur.body.children.length > 1) { cur.body.removeChild(probe); fit = 0; }
            else cur.body.removeChild(probe);
          }
        }

        if (fit > 0) {
          cur.body.appendChild(renderParagraph(pending, fromWords(w.slice(0, fit))));
          words = w.slice(fit);
          // تخطّي المسافات في بداية الجزء التالي
          while (words.length && /^\s+$/.test(words[0].text)) words.shift();
          pending = Object.assign({}, pending, { runs: fromWords(words) });
          newPage();
        } else if (cur.body.children.length > 0) {
          // انقل الكتلة كلها لصفحة جديدة
          newPageKeep();
        } else {
          // صفحة فاضية ولسه مش داخل: ضعها كما هي لتجنب حلقة لانهائية
          cur.body.appendChild(el);
          pending = null;
        }
      }
    });

    return pages.map(p => p.page);
  }

  global.RPM = global.RPM || {};
  global.RPM.buildPages = build;
})(window);
