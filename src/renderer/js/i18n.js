const strings = {
  en: {
    open:'Open PDF', export:'Export', pages:'PAGES', noPages:'Open a PDF to see its pages here.', offline:'Local workspace · Offline ready', fit:'Fit', rotate:'Rotate', addPage:'Add page', deletePage:'Delete page', search:'Search in document', welcomeTitle:'A calmer way to work with PDFs.', welcomeCopy:'Open, organize, review and export your documents. Your files stay on your device unless you choose otherwise.', openFirst:'Open your first PDF', featureOne:'Private by default', featureTwo:'Works offline', featureThree:'Original pages preserved', ready:'Ready', page:'Page', of:'of', opened:'Document opened', exported:'PDF exported successfully', added:'Blank page added', deleted:'Page deleted', rotated:'Page rotated', noSearch:'No matching text found.'
  },
  ar: {
    open:'فتح PDF', export:'تصدير', pages:'الصفحات', noPages:'افتح ملف PDF لعرض صفحاته هنا.', offline:'مساحة محلية · تعمل دون إنترنت', fit:'ملاءمة', rotate:'تدوير', addPage:'إضافة صفحة', deletePage:'حذف الصفحة', search:'ابحث داخل المستند', welcomeTitle:'طريقة أكثر هدوءاً للعمل مع ملفات PDF.', welcomeCopy:'افتح مستنداتك ونظّمها وراجعها وصدّرها. تبقى ملفاتك على جهازك ما لم تختر غير ذلك.', openFirst:'افتح أول ملف PDF', featureOne:'خصوصية افتراضية', featureTwo:'يعمل دون إنترنت', featureThree:'الحفاظ على الصفحات الأصلية', ready:'جاهز', page:'صفحة', of:'من', opened:'تم فتح المستند', exported:'تم تصدير PDF بنجاح', added:'تمت إضافة صفحة فارغة', deleted:'تم حذف الصفحة', rotated:'تم تدوير الصفحة', noSearch:'لم يتم العثور على نص مطابق.'
  }
};
let current = localStorage.getItem('orvex-language') || 'en';
export function t(key){ return strings[current]?.[key] ?? strings.en[key] ?? key; }
export function setLanguage(lang){ current = lang === 'ar' ? 'ar' : 'en'; localStorage.setItem('orvex-language', current); document.documentElement.lang=current; document.documentElement.dir=current==='ar'?'rtl':'ltr'; document.querySelectorAll('[data-i18n]').forEach(el=>{el.textContent=t(el.dataset.i18n)}); document.querySelectorAll('[data-i18n-placeholder]').forEach(el=>{el.placeholder=t(el.dataset.i18nPlaceholder)}); return current; }
export function getLanguage(){ return current; }
