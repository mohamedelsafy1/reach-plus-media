/* تحويل النص الخام إلى كتل (blocks) قابلة للتنسيق
 *
 * # عنوان        -> title   (أحمر، وسط، 16pt، غامق)
 * ## قسم         -> section (شريط رمادي + نص أحمر)
 * ===            -> pagebreak
 * **نص**         -> غامق
 * (سطر فاضي)    -> blank  (يتحفظ زي ما هو)
 * أي سطر تاني   -> body
 */
(function (global) {
  const AR = /[֐-ࣿיִ-﷿ﹰ-ﻼ]/;
  const LATIN = /[A-Za-zÀ-ɏ]/;

  function detectDir(text) {
    for (const ch of text) {
      if (AR.test(ch)) return 'rtl';
      if (LATIN.test(ch)) return 'ltr';
    }
    return null;
  }

  function parseInline(text) {
    // **غامق**  — العلامات غير المتزنة تتعامل كنص عادي
    const parts = text.split('**');
    if (parts.length % 2 === 0) return [{ text: text.replace(/\*\*/g, ''), bold: false }];
    const runs = [];
    parts.forEach((p, i) => {
      if (p === '') return;
      runs.push({ text: p, bold: i % 2 === 1 });
    });
    return runs;
  }

  function parse(source, dirMode) {
    dirMode = dirMode || 'auto';
    const lines = String(source || '').replace(/\r\n?/g, '\n').split('\n');
    const hasMarkers = lines.some(l => /^\s*#{1,2}\s+\S/.test(l));
    let firstDone = false;
    let lastDir = 'rtl';
    const blocks = [];

    for (let raw of lines) {
      const line = raw.replace(/[ \t ]+$/g, '');
      const trimmed = line.trim();

      if (/^={3,}$/.test(trimmed)) {
        blocks.push({ type: 'pagebreak' });
        continue;
      }
      if (trimmed === '') {
        blocks.push({ type: 'blank', runs: [], dir: dirMode === 'auto' ? lastDir : dirMode });
        continue;
      }

      let type = 'body';
      let text = line;
      let m;
      if ((m = /^\s*##\s+(.*)$/.exec(line))) { type = 'section'; text = m[1]; }
      else if ((m = /^\s*#\s+(.*)$/.exec(line))) { type = 'title'; text = m[1]; }
      else if (!hasMarkers && !firstDone) { type = 'title'; }
      firstDone = true;

      text = text.trim();
      const runs = parseInline(text);
      const plain = runs.map(r => r.text).join('');
      let dir = dirMode;
      if (dirMode === 'auto') {
        dir = detectDir(plain) || lastDir;
        lastDir = dir;
      }
      blocks.push({ type, runs, dir });
    }
    return blocks;
  }

  function plainTitle(source) {
    for (const l of String(source || '').split(/\r?\n/)) {
      const t = l.replace(/^\s*#{1,2}\s+/, '').replace(/\*\*/g, '').trim();
      if (t && !/^={3,}$/.test(t)) return t;
    }
    return '';
  }

  function sanitizeFilename(name) {
    let n = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001F]/g, ' ').replace(/\s+/g, ' ').trim();
    n = n.replace(/\.(docx|pdf)$/i, '').replace(/[. ]+$/g, '');
    return n.slice(0, 120) || 'Reach Plus Media';
  }

  global.RPM = global.RPM || {};
  global.RPM.parse = parse;
  global.RPM.plainTitle = plainTitle;
  global.RPM.sanitizeFilename = sanitizeFilename;
})(window);
