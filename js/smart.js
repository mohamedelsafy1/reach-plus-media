/* أدوات ذكية اختيارية:
 *  - autoFormat(text): تحويل العناوين تلقائياً لعلامات # و ##
 *  - htmlToMarkup(html): تحويل HTML الملصوق من Word / Google Docs لعلامات الموقع
 */
(function (global) {
  /* ---------- تنسيق تلقائي ---------- */
  const END_PUNCT = /[:：.،,؛;!?؟»”"')\]…]$/;
  const LIST_START = /^(\d+|[٠-٩]+|[-•*–—])[.)\-\s–—]/;
  const MAX_LEN = 55;

  function looksLikeHeading(t) {
    return t.length > 0 && t.length <= MAX_LEN &&
      !END_PUNCT.test(t) && !LIST_START.test(t) &&
      !/^#{1,2}\s/.test(t) && !/^={3,}$/.test(t) && !t.includes('**') && !t.includes('|');
  }

  function autoFormat(text) {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    const hasTitle = lines.some(l => /^\s*#\s+\S/.test(l));
    let changed = 0;
    let firstIdx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].trim() !== '' && !/^={3,}$/.test(lines[i].trim())) { firstIdx = i; break; }
    }

    const out = lines.slice();
    if (!hasTitle && firstIdx >= 0 && !/^\s*#{1,2}\s/.test(lines[firstIdx])) {
      out[firstIdx] = '# ' + lines[firstIdx].trim().replace(/^\*\*(.*)\*\*$/, '$1');
      changed++;
    }

    for (let i = 0; i < lines.length; i++) {
      if (i === firstIdx) continue;
      const t = lines[i].trim();

      // عنوان مرقّم لوحده بين سطرين فاضيين: "1. مقارنة الأداء"
      if (/^\d+[.)]\s+\S/.test(t) && t.length <= MAX_LEN && !END_PUNCT.test(t) && !t.includes('|') &&
          (i === 0 || lines[i - 1].trim() === '') && (i + 1 >= lines.length || lines[i + 1].trim() === '')) {
        out[i] = '## ' + t; changed++;
        continue;
      }
      if (!looksLikeHeading(t)) continue;

      const prev = i === 0 ? '' : lines[i - 1].trim();
      const prevOk = prev === '' || /^={3,}$/.test(prev) || /^#\s/.test(prev) || i - 1 === firstIdx;
      if (!prevOk) continue;

      const next = i + 1 < lines.length ? lines[i + 1].trim() : '';
      if (next === '' || /^={3,}$/.test(next)) {
        // عنوان يتبعه سطر فاضي ثم جدول (زي اسم المنصة فوق جدولها)
        let k = i + 1;
        while (k < lines.length && lines[k].trim() === '') k++;
        if (!(k < lines.length && lines[k].includes('|') && lines[k].split('|').length >= 2 && next === '')) continue;
        out[i] = '## ' + t; changed++;
        continue;
      }
      if (looksLikeHeading(next) && next.length <= t.length + 8) continue; // سطرين قصار ورا بعض = قائمة مش عناوين

      out[i] = '## ' + t;
      changed++;
    }
    return { text: out.join('\n'), changed };
  }

  /* ---------- لصق مع الحفاظ على التنسيق ---------- */
  const CELLISH = new Set(['TD', 'TH']);
  const BLOCK = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'TR', 'UL', 'OL', 'TABLE', 'BLOCKQUOTE', 'SECTION', 'ARTICLE', 'PRE']);

  function isBold(el, inherited) {
    const fw = (el.style && el.style.fontWeight || '').toLowerCase();
    if (fw) {
      if (fw === 'bold' || fw === 'bolder' || parseInt(fw, 10) >= 600) return true;
      if (fw === 'normal' || fw === 'lighter' || parseInt(fw, 10) < 600) return false;
    }
    if (el.tagName === 'B' || el.tagName === 'STRONG') return true;
    return inherited;
  }

  function htmlToMarkup(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('style,script,head,meta,title,xml,o\\:p').forEach(n => n.remove());

    const lines = [];
    let cur = [];            // runs {text,bold}
    let prefix = '';
    let listStack = [];
    let inCell = 0;

    function flush(force) {
      // دمج runs متتالية بنفس الحالة
      const merged = [];
      cur.forEach(r => {
        const last = merged[merged.length - 1];
        if (last && last.bold === r.bold) last.text += r.text; else merged.push({ text: r.text, bold: r.bold });
      });
      let text = merged.map(r => {
        if (!r.bold) return r.text;
        const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(r.text);
        return m[2] ? m[1] + '**' + m[2] + '**' + m[3] : r.text;
      }).join('');
      text = text.replace(/[ \t ]+/g, ' ').trim();
      if (text || force) {
        lines.push(prefix && text ? prefix + text : text);
        prefix = '';
      }
      cur = [];
    }

    function walk(node, bold, inHeading) {
      if (node.nodeType === 3) {
        let t = node.nodeValue.replace(/[\r\n]+/g, ' ');
        if (inCell) t = t.replace(/\|/g, '/');
        if (t) cur.push({ text: t, bold: bold && !inHeading });
        return;
      }
      if (node.nodeType !== 1) return;
      const tag = node.tagName;
      if (tag === 'BR') { flush(true); return; }

      const b = isBold(node, bold);
      const block = BLOCK.has(tag) && !(inCell && tag !== 'TR' && tag !== 'TABLE');
      let heading = inHeading;
      let pre = null;

      if (block) {
        flush(false);
        if (/^H[1-6]$/.test(tag)) { pre = tag === 'H1' ? '# ' : '## '; heading = true; }
        else if (tag === 'P' && /(^|\s)(MsoTitle|Title)(\s|$)/.test(node.className || '')) { pre = '# '; heading = true; }
        else if (tag === 'P' && /MsoHeading|Heading/i.test(node.className || '')) { pre = '## '; heading = true; }
        else if (tag === 'UL') listStack.push({ type: 'ul', n: 0 });
        else if (tag === 'OL') listStack.push({ type: 'ol', n: 0 });
        else if (tag === 'LI') {
          const top = listStack[listStack.length - 1];
          if (top && top.type === 'ol') { top.n++; pre = top.n + '. '; }
          else pre = '- ';
        }
      }
      const cellish = CELLISH.has(tag);
      if (cellish) { cur.push({ text: ' | ', bold: false }); inCell++; }
      else if (inCell && (tag === 'P' || tag === 'DIV')) cur.push({ text: ' ', bold: false });

      if (pre !== null) prefix = pre;
      node.childNodes.forEach(c => walk(c, b, heading));
      if (cellish) inCell--;

      if (block) {
        flush(false);
        prefix = '';
        if (tag === 'UL' || tag === 'OL') listStack.pop();
        // Word/Docs: فقرة فاضية بين الفقرات
        if (tag === 'P' && !node.textContent.trim()) lines.push('');
      }
    }

    walk(doc.body, false, false);
    flush(false);

    // تقليل الأسطر الفاضية المتتالية لسطر واحد
    const out = [];
    lines.forEach(l => { if (l === '' && out[out.length - 1] === '') return; out.push(l); });
    while (out.length && out[0] === '') out.shift();
    while (out.length && out[out.length - 1] === '') out.pop();
    return out.join('\n');
  }

  global.RPM = global.RPM || {};
  global.RPM.autoFormat = autoFormat;
  global.RPM.htmlToMarkup = htmlToMarkup;
})(window);
