/* تصدير PDF: كل صفحة تُرسم بجودة عالية (≈ 230dpi) فوق الليتر-هيد وتتجمع في ملف A4 */
(function (global) {
  const SCALE = 2.4;

  async function buildPdfBlob(blocks, onProgress) {
    const { jsPDF } = global.jspdf;
    const holder = document.getElementById('measure');
    holder.style.opacity = '1';            // html2canvas لا يرسم العناصر شفافة
    const pages = global.RPM.buildPages(blocks, holder);

    try {
      await document.fonts.ready;
      const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
      const W = pdf.internal.pageSize.getWidth();
      const H = pdf.internal.pageSize.getHeight();

      for (let i = 0; i < pages.length; i++) {
        if (onProgress) onProgress(i + 1, pages.length);
        const canvas = await global.html2canvas(pages[i], {
          scale: SCALE, backgroundColor: '#ffffff', useCORS: true, logging: false,
          width: 794, height: 1123, windowWidth: 794,
        });
        const img = canvas.toDataURL('image/jpeg', 0.93);
        if (i > 0) pdf.addPage('a4', 'p');
        pdf.addImage(img, 'JPEG', 0, 0, W, H, undefined, 'FAST');
      }
      return pdf.output('blob');
    } finally {
      holder.style.opacity = '0';
      holder.innerHTML = '';
    }
  }

  global.RPM = global.RPM || {};
  global.RPM.buildPdfBlob = buildPdfBlob;
})(window);
