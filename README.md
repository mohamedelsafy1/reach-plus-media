# Reach Plus Media — منسّق المستندات

موقع ثابت (بدون سيرفر) بيحوّل أي نص لمستند بليتر-هيد Reach Plus Media (هيدر + فوتر) وبألوان الهوية وخط IBM Plex Sans، وتحمّله **Word** أو **PDF** باسم تختاره.

## الاستخدام
1. الصق النص في المربع.
2. السطر الأول = عنوان المستند تلقائياً.
   - `# عنوان` عنوان رئيسي (أحمر، وسط)
   - `## قسم` عنوان قسم (شريط رمادي + نص أحمر)
   - `**نص**` غامق
   - `===` صفحة جديدة
3. اكتب اسم الملف واضغط **تحميل Word** أو **تحميل PDF**.

## النشر على GitHub Pages
1. ارفع محتويات المجلد على repo (مثلاً `reach-plus-media`).
2. Settings ← Pages ← Source: `Deploy from a branch` ← Branch: `main` / `(root)`.
3. الموقع هيشتغل على `https://<username>.github.io/reach-plus-media/`.

> الموقع لازم يتفتح من رابط (GitHub Pages أو سيرفر محلي) مش بفتح `index.html` مباشرة، عشان المتصفح يسمح بتحميل صورة الليتر-هيد.
> محلياً: `python3 -m http.server` ثم افتح `http://localhost:8000`.

## الملفات
- `assets/letterhead.png` — الليتر-هيد (من ملف المثال)
- `assets/logo.png`, `assets/symbol.png` — اللوجو
- `assets/fonts/` — IBM Plex Sans + IBM Plex Sans Arabic
- `vendor/` — مكتبات docx / html2canvas / jsPDF (محلية، تشتغل بدون إنترنت)
- `css/` و `js/` — الواجهة والمنطق

## ملاحظات
- ملف Word بيستخدم خطوط `IBM Plex Sans` و `IBM Plex Sans Arabic` — لازم تكون منصّبة على الجهاز اللي بيفتح الملف.
- PDF المباشر عبارة عن صور عالية الجودة للصفحات (النص مش قابل للتحديد). للحصول على PDF نصي قابل للنسخ استخدم زر **PDF نصي (طباعة)** واختر «حفظ كـ PDF».
- الألوان: `#CD2520` (أحمر) و `#373737` (رمادي غامق).
