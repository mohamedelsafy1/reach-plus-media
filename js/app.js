(function () {
  const $ = id => document.getElementById(id);
  const src = $('source'), pagesEl = $('pages'), box = $('box'), stage = $('stage');
  const nameEl = $('filename'), dirEl = $('dir'), statusEl = $('status');
  const btnDocx = $('btn-docx'), btnPdf = $('btn-pdf'), btnPrint = $('btn-print');
  const STORE = 'rpm-doc-v1';

  let nameTouched = false;
  let timer = null;

  /* ---------- حفظ مسودة محلية ---------- */
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (s) { src.value = s.text || ''; nameEl.value = s.name || ''; nameTouched = !!s.touched; if (s.dir) dirEl.value = s.dir; }
    } catch (e) { /* ignore */ }
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify({ text: src.value, name: nameEl.value, touched: nameTouched, dir: dirEl.value })); } catch (e) { /* ignore */ }
  }

  /* ---------- المعاينة ---------- */
  function currentBlocks() { return RPM.parse(src.value, dirEl.value); }

  function fitScale() {
    const avail = stage.clientWidth - parseFloat(getComputedStyle(stage).paddingLeft) - parseFloat(getComputedStyle(stage).paddingRight);
    const s = Math.min(1, Math.max(0.3, avail / 794));
    pagesEl.style.transform = 'scale(' + s + ')';
    box.style.width = Math.round(794 * s) + 'px';
    box.style.height = Math.ceil(pagesEl.scrollHeight * s) + 'px';
  }

  function render() {
    const blocks = currentBlocks();
    const pages = RPM.buildPages(blocks, pagesEl);
    $('page-count').textContent = pages.length + (pages.length === 1 ? ' صفحة' : pages.length === 2 ? ' صفحتان' : pages.length <= 10 ? ' صفحات' : ' صفحة');
    fitScale();
    if (!nameTouched) nameEl.value = RPM.plainTitle(src.value);
    save();
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(render, 120); }

  /* ---------- أدوات التنسيق على السطور المحددة ---------- */
  function lineRange() {
    const v = src.value;
    const a = v.lastIndexOf('\n', src.selectionStart - 1) + 1;
    let b = v.indexOf('\n', src.selectionEnd);
    if (b === -1) b = v.length;
    return [a, b];
  }
  function replaceRange(a, b, text, selStart, selEnd) {
    src.focus();
    src.setSelectionRange(a, b);
    // execCommand يحافظ على undo/redo في أغلب المتصفحات
    if (!document.execCommand || !document.execCommand('insertText', false, text)) {
      src.value = src.value.slice(0, a) + text + src.value.slice(b);
    }
    src.setSelectionRange(selStart != null ? selStart : a, selEnd != null ? selEnd : a + text.length);
    schedule();
  }
  function markLines(kind) {
    const [a, b] = lineRange();
    const block = src.value.slice(a, b);
    const out = block.split('\n').map(l => {
      const bare = l.replace(/^\s*#{1,2}\s+/, '');
      if (kind === 'title') return bare.trim() ? '# ' + bare : l;
      if (kind === 'section') return bare.trim() ? '## ' + bare : l;
      return bare;
    }).join('\n');
    replaceRange(a, b, out);
  }
  function toggleBold() {
    const s = src.selectionStart, e = src.selectionEnd;
    if (s === e) return;
    const sel = src.value.slice(s, e);
    const wrapped = /^\*\*[\s\S]*\*\*$/.test(sel) ? sel.slice(2, -2) : '**' + sel + '**';
    replaceRange(s, e, wrapped, s, s + wrapped.length);
  }
  function pageBreak() {
    const [, b] = lineRange();
    const ins = '\n===\n';
    replaceRange(b, b, ins, b + ins.length, b + ins.length);
  }

  document.querySelectorAll('.tool').forEach(btn => {
    btn.addEventListener('mousedown', e => e.preventDefault()); // لا تفقد التحديد
    btn.addEventListener('click', () => {
      const k = btn.dataset.mark;
      if (k === 'bold') toggleBold();
      else if (k === 'pagebreak') pageBreak();
      else markLines(k);
    });
  });
  src.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); toggleBold(); }
  });

  /* ---------- أسماء الملفات والتنزيل ---------- */
  function fileBase() { return RPM.sanitizeFilename(nameEl.value || RPM.plainTitle(src.value)); }

  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  function setStatus(msg, err) { statusEl.textContent = msg || ''; statusEl.classList.toggle('error', !!err); }

  function hasContent() { return src.value.trim().length > 0; }

  async function run(btn, label, job) {
    if (!hasContent()) { setStatus('اكتب أو الصق نصاً أولاً.', true); src.focus(); return; }
    btn.disabled = true; btnDocx.disabled = btnPdf.disabled = true;
    setStatus(label);
    try { await job(); setStatus('تم التحميل ✓'); setTimeout(() => setStatus(''), 3500); }
    catch (err) { console.error(err); setStatus('حصلت مشكلة: ' + (err && err.message ? err.message : err), true); }
    finally { btnDocx.disabled = btnPdf.disabled = false; }
  }

  btnDocx.addEventListener('click', () => run(btnDocx, 'جاري تجهيز ملف Word…', async () => {
    const base = fileBase();
    const blob = await RPM.buildDocxBlob(currentBlocks(), base);
    download(blob, base + '.docx');
  }));

  btnPdf.addEventListener('click', () => run(btnPdf, 'جاري تجهيز ملف PDF…', async () => {
    const base = fileBase();
    const blob = await RPM.buildPdfBlob(currentBlocks(), (i, n) => setStatus('جاري تجهيز PDF… صفحة ' + i + ' من ' + n));
    download(blob, base + '.pdf');
  }));

  btnPrint.addEventListener('click', () => {
    if (!hasContent()) { setStatus('اكتب أو الصق نصاً أولاً.', true); return; }
    const old = document.title;
    document.title = fileBase();
    const restore = () => { document.title = old; window.removeEventListener('afterprint', restore); };
    window.addEventListener('afterprint', restore);
    window.print();
  });

  /* ---------- أحداث ---------- */
  src.addEventListener('input', schedule);
  dirEl.addEventListener('change', render);
  nameEl.addEventListener('input', () => { nameTouched = nameEl.value.trim() !== ''; if (!nameTouched) nameEl.value = RPM.plainTitle(src.value); save(); });
  window.addEventListener('resize', fitScale);

  load();
  const fontLoads = ['400', '600', '700'].map(w => document.fonts.load(w + ' 15px "IBM Plex Sans Arabic"', 'أبجد')
    .then(() => document.fonts.load(w + ' 15px "IBM Plex Sans"', 'Abc')));
  Promise.all(fontLoads).catch(() => {}).then(() => document.fonts.ready).then(render);
  render();
})();
