/* تصدير Word (.docx) بنفس تنسيق ملف المثال: ليتر-هيد خلف الصفحة، هوامش، ألوان البراند */
(function (global) {
  const COLORS = { red: 'CD2520', ink: '373737', band: 'F2F2F2' };
  const FONT_AR = 'IBM Plex Sans Arabic';
  const FONT_LAT = 'IBM Plex Sans';

  // يفصل النص إلى مقاطع لاتينية/أرقام ومقاطع عربية، حتى يتحدد اتجاه كل مقطع صح داخل Word
  const LATIN_SEQ = /(\u200E?[+\-\u2212]?[A-Za-z0-9À-ɏ]+(?:[ \t.,:/@_\-+%&#]*[A-Za-z0-9À-ɏ]+)*)/g;
  function segments(text) {
    const out = [];
    let last = 0, m;
    LATIN_SEQ.lastIndex = 0;
    while ((m = LATIN_SEQ.exec(text))) {
      if (m.index > last) out.push({ text: text.slice(last, m.index), latin: false });
      out.push({ text: m[0], latin: true });
      last = m.index + m[0].length;
    }
    if (last < text.length) out.push({ text: text.slice(last), latin: false });
    return out;
  }

  async function fetchBytes(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('تعذّر تحميل ' + url);
    return new Uint8Array(await r.arrayBuffer());
  }

  function makeRuns(D, block, style) {
    const runs = [];
    block.runs.forEach(r => {
      segments(r.text).forEach(seg => {
        runs.push(new D.TextRun({
          text: seg.text,
          bold: !!(style.bold || r.bold),
          boldComplexScript: !!(style.bold || r.bold),
          color: style.color,
          size: style.size,
          sizeComplexScript: style.size,
          font: { ascii: FONT_LAT, hAnsi: FONT_LAT, cs: FONT_AR, eastAsia: FONT_AR },
          rightToLeft: !seg.latin,
          language: { value: 'en-US', bidirectional: 'ar-EG' },
        }));
      });
    });
    return runs;
  }

  function toTable(D, block) {
    const rtl = block.dir !== 'ltr';
    const TOTAL = 9746; // عرض الصفحة 11906 - الهوامش 2160
    const n = block.cols;
    const base = Math.floor(TOTAL / n);
    const widths = Array.from({ length: n }, (_, i) => (i === n - 1 ? TOTAL - base * (n - 1) : base));
    const line = { style: D.BorderStyle.SINGLE, size: 4, color: 'D9D9D9' };

    const rows = block.rows.map((cells, ri) => {
      const header = ri === 0;
      return new D.TableRow({
        tableHeader: header,
        cantSplit: true,
        children: cells.map((runs, ci) => {
          const style = header
            ? { bold: true, color: 'FFFFFF', size: 20 }
            : { bold: false, color: COLORS.ink, size: 20 };
          const para = new D.Paragraph({
            bidirectional: rtl,
            alignment: (header || ci > 0) ? D.AlignmentType.CENTER : undefined,
            spacing: { after: 0, line: 312, lineRule: D.LineRuleType.AUTO },
            children: makeRuns(D, { runs: runs.length ? runs : [{ text: '', bold: false }] }, style),
          });
          const fill = header ? COLORS.red : (ri % 2 === 0 ? 'F7F7F7' : 'FFFFFF');
          return new D.TableCell({
            width: { size: widths[ci], type: D.WidthType.DXA },
            verticalAlign: D.VerticalAlign.CENTER,
            shading: { type: D.ShadingType.CLEAR, color: 'auto', fill },
            children: [para],
          });
        }),
      });
    });

    return new D.Table({
      width: { size: TOTAL, type: D.WidthType.DXA },
      columnWidths: widths,
      layout: D.TableLayoutType.FIXED,
      visuallyRightToLeft: rtl,
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      borders: { top: line, bottom: line, left: line, right: line, insideHorizontal: line, insideVertical: line },
      rows,
    });
  }

  function toParagraph(D, block, prev) {
    if (block.type === 'table') return toTable(D, block);
    const rtl = block.dir !== 'ltr';
    if (block.type === 'pagebreak') {
      return new D.Paragraph({ children: [new D.PageBreak()] });
    }
    const keepNext = block.type === 'title' || block.type === 'section' ||
      (block.type === 'blank' && prev && (prev.type === 'section' || prev.type === 'title' || (prev.type === 'blank' && prev.keep)));
    block.keep = keepNext;
    const base = {
      keepNext,
      bidirectional: rtl,
      spacing: { after: 0, line: 312, lineRule: D.LineRuleType.AUTO },
    };
    if (block.type === 'blank') {
      return new D.Paragraph(Object.assign(base, {
        children: [new D.TextRun({ text: '', size: 22, sizeComplexScript: 22,
          font: { ascii: FONT_LAT, hAnsi: FONT_LAT, cs: FONT_AR } })],
      }));
    }
    if (block.type === 'title') {
      return new D.Paragraph({
        keepNext: true,
        bidirectional: rtl,
        alignment: D.AlignmentType.CENTER,
        spacing: { after: 160, line: 259, lineRule: D.LineRuleType.AUTO },
        children: makeRuns(D, block, { bold: true, color: COLORS.red, size: 32 }),
      });
    }
    if (block.type === 'section') {
      return new D.Paragraph(Object.assign(base, {
        shading: { type: D.ShadingType.CLEAR, color: 'auto', fill: COLORS.band },
        children: makeRuns(D, block, { bold: false, color: COLORS.red, size: 22 }),
      }));
    }
    return new D.Paragraph(Object.assign(base, {
      children: makeRuns(D, block, { bold: false, color: COLORS.ink, size: 22 }),
    }));
  }

  async function buildDocxBlob(blocks, title) {
    const D = global.docx;
    const bg = await fetchBytes('assets/letterhead.png');

    const header = new D.Header({
      children: [new D.Paragraph({
        children: [new D.ImageRun({
          type: 'png',
          data: bg,
          transformation: { width: 793.7, height: 1122.5 },
          altText: { name: 'Reach Plus Media letterhead', title: 'Letterhead', description: 'Reach Plus Media letterhead' },
          floating: {
            horizontalPosition: { relative: D.HorizontalPositionRelativeFrom.PAGE, align: D.HorizontalPositionAlign.LEFT },
            verticalPosition: { relative: D.VerticalPositionRelativeFrom.PAGE, align: D.VerticalPositionAlign.TOP },
            behindDocument: true,
            allowOverlap: true,
            lockAnchor: false,
            wrap: { type: D.TextWrappingType.NONE },
          },
        })],
      })],
    });

    const doc = new D.Document({
      creator: 'Reach Plus Media',
      title: title || 'Reach Plus Media',
      styles: {
        default: {
          document: {
            run: {
              font: { ascii: FONT_LAT, hAnsi: FONT_LAT, cs: FONT_AR, eastAsia: FONT_AR },
              size: 22, sizeComplexScript: 22, color: COLORS.ink,
            },
          },
        },
      },
      sections: [{
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 2520, right: 1080, bottom: 2070, left: 1080, header: 720, footer: 720, gutter: 0 },
          },
        },
        headers: { default: header },
        children: (function () {
          const kids = blocks.map((b, i) => toParagraph(D, b, blocks[i - 1]));
          if (blocks.length && blocks[blocks.length - 1].type === 'table') kids.push(new D.Paragraph({}));
          return kids;
        })(),
      }],
    });

    return D.Packer.toBlob(doc);
  }

  global.RPM = global.RPM || {};
  global.RPM.buildDocxBlob = buildDocxBlob;
})(window);
