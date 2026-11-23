/* تصدير Word (.docx) بنفس تنسيق ملف المثال: ليتر-هيد خلف الصفحة، هوامش، ألوان البراند */
(function (global) {
  const COLORS = { red: 'CD2520', ink: '373737', band: 'F2F2F2' };
  const FONT_AR = 'IBM Plex Sans Arabic';
  const FONT_LAT = 'IBM Plex Sans';

  // يفصل النص إلى مقاطع لاتينية/أرقام ومقاطع عربية، حتى يتحدد اتجاه كل مقطع صح داخل Word
  const LATIN_SEQ = /([A-Za-z0-9À-ɏ]+(?:[ \t.,:/@_\-+%&#]*[A-Za-z0-9À-ɏ]+)*)/g;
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

  function toParagraph(D, block) {
    const rtl = block.dir !== 'ltr';
    if (block.type === 'pagebreak') {
      return new D.Paragraph({ children: [new D.PageBreak()] });
    }
    const base = {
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
        children: blocks.map(b => toParagraph(D, b)),
      }],
    });

    return D.Packer.toBlob(doc);
  }

  global.RPM = global.RPM || {};
  global.RPM.buildDocxBlob = buildDocxBlob;
})(window);
