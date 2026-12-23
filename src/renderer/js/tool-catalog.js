export const TOOL_CATALOG = [
  { id:'open', category:'file', status:'ready', action:'open', en:{title:'Open and read PDF',description:'Open, view, search and navigate PDF pages.'}, ar:{title:'فتح وقراءة PDF',description:'فتح ملفات PDF وعرض صفحاتها والبحث داخل النص.'} },
  { id:'merge', category:'organize', status:'ready', action:'merge', en:{title:'Merge PDF',description:'Combine multiple PDF files into one document.'}, ar:{title:'دمج PDF',description:'جمع عدة ملفات PDF في مستند واحد.'} },
  { id:'split', category:'organize', status:'ready', action:'split', en:{title:'Split PDF into files',description:'Create one PDF per page and save all files in a ZIP archive.'}, ar:{title:'تقسيم PDF إلى ملفات',description:'إنشاء ملف PDF مستقل لكل صفحة وحفظ الملفات في أرشيف ZIP.'} },
  { id:'rotate', category:'organize', status:'ready', action:'rotate', en:{title:'Rotate PDF page',description:'Rotate the current page by 90 degrees.'}, ar:{title:'تدوير صفحة PDF',description:'تدوير الصفحة الحالية بمقدار 90 درجة.'} },
  { id:'compress', category:'optimize', status:'partial', action:'optimize', en:{title:'Optimize PDF structure',description:'Re-save and optimize the PDF object structure; image downsampling compression is not included.'}, ar:{title:'تحسين بنية PDF',description:'إعادة حفظ وتحسين بنية الملف؛ ضغط الصور وتقليل دقتها غير متاح حالياً.'} },
  { id:'pdf-image', category:'convert', status:'ready', action:'export-images', en:{title:'PDF to images',description:'Export the current page or all pages as PNG/JPEG; multi-page exports are ZIP files.'}, ar:{title:'تحويل PDF إلى صور',description:'تصدير الصفحة الحالية أو كل الصفحات بصيغة PNG/JPEG؛ الصفحات المتعددة تحفظ في ZIP.'} },
  { id:'image-pdf', category:'convert', status:'ready', action:'scan', en:{title:'Image to PDF',description:'Import an image or capture it with the camera and add it to a PDF.'}, ar:{title:'تحويل صورة إلى PDF',description:'استيراد صورة أو التقاطها بالكاميرا وإضافتها إلى PDF.'} },
  { id:'edit', category:'edit', status:'partial', action:'edit', en:{title:'Annotate PDF',description:'Add text, marks, drawings and images; editing existing PDF text is not supported.'}, ar:{title:'التعليق على PDF',description:'إضافة نصوص وعلامات ورسومات وصور؛ تعديل النص الأصلي داخل الملف غير مدعوم.'} },
  { id:'protect', category:'security', status:'planned', action:null, en:{title:'Protect PDF',description:'Add password encryption to a PDF.'}, ar:{title:'حماية PDF',description:'إضافة تشفير بكلمة مرور إلى ملف PDF.'} },
  { id:'unlock', category:'security', status:'planned', action:null, en:{title:'Unlock PDF',description:'Remove PDF restrictions when authorized.'}, ar:{title:'فتح PDF المحمي',description:'إزالة قيود PDF عند امتلاك الصلاحية.'} },
  { id:'watermark', category:'edit', status:'ready', action:'watermark', en:{title:'Watermark',description:'Add a customizable text watermark to pages.'}, ar:{title:'علامة مائية',description:'إضافة علامة مائية نصية قابلة للتخصيص إلى الصفحات.'} },
  { id:'word', category:'convert', status:'planned', action:null, en:{title:'PDF to Word',description:'Convert PDF content into an editable Word document.'}, ar:{title:'PDF إلى Word',description:'تحويل محتوى PDF إلى مستند Word قابل للتحرير.'} },
  { id:'excel', category:'convert', status:'planned', action:null, en:{title:'PDF to Excel',description:'Extract tables into an Excel spreadsheet.'}, ar:{title:'PDF إلى Excel',description:'استخراج الجداول إلى ملف Excel.'} },
  { id:'powerpoint', category:'convert', status:'planned', action:null, en:{title:'PDF to PowerPoint',description:'Convert PDF pages into presentation slides.'}, ar:{title:'PDF إلى PowerPoint',description:'تحويل صفحات PDF إلى شرائح عرض.'} },
  { id:'ocr', category:'extract', status:'partial', action:'ocr', en:{title:'OCR text recognition',description:'Recognize printed Arabic and English locally, review uncertain words and save corrected TXT. Searchable PDF export is still planned.'}, ar:{title:'التعرف الضوئي OCR',description:'استخراج النص العربي والإنجليزي المطبوع محلياً ومراجعة الكلمات غير الواضحة وحفظ TXT؛ PDF القابل للبحث قيد التطوير.'} },
  { id:'page-numbers', category:'edit', status:'ready', action:'page-numbers', en:{title:'Add page numbers',description:'Add sequential page numbers to every page.'}, ar:{title:'إضافة أرقام الصفحات',description:'إضافة أرقام متسلسلة إلى جميع الصفحات.'} },
  { id:'web-pdf', category:'convert', status:'planned', action:null, en:{title:'Web page to PDF',description:'Save a web page as a PDF document.'}, ar:{title:'صفحة ويب إلى PDF',description:'حفظ صفحة ويب في مستند PDF.'} },
  { id:'crop', category:'edit', status:'ready', action:'crop', en:{title:'Crop PDF pages',description:'Crop all pages by entering top, right, bottom and left margins in PDF points.'}, ar:{title:'قص صفحات PDF',description:'قص جميع الصفحات بإدخال الهوامش العلوية واليمنى والسفلية واليسرى بالنقاط.'} },
  { id:'colors', category:'edit', status:'partial', action:'enhance', en:{title:'Adjust scan brightness and contrast',description:'Adjust brightness and contrast on the current page; the page is rasterized and text search is lost.'}, ar:{title:'ضبط سطوع وتباين المسح',description:'ضبط السطوع والتباين للصفحة الحالية؛ تتحول الصفحة إلى صورة ويفقد البحث النصي.'} },
  { id:'reorder', category:'organize', status:'ready', action:'reorder', en:{title:'Reorder pages',description:'Move pages up or down using the page controls.'}, ar:{title:'ترتيب الصفحات',description:'نقل الصفحات للأعلى أو الأسفل من أدوات الصفحات.'} },
  { id:'signature', category:'security', status:'partial', action:'signature', en:{title:'Add signature',description:'Add a typed signature; handwritten and certificate-based digital signatures are not included.'}, ar:{title:'إضافة توقيع',description:'إضافة توقيع مكتوب؛ التوقيع اليدوي الرقمي وتوقيع الشهادات غير متاحين.'} },
  { id:'print', category:'output', status:'planned', action:null, en:{title:'Print PDF',description:'Print a document with page and layout options.'}, ar:{title:'طباعة PDF',description:'طباعة المستند مع خيارات الصفحات والتخطيط.'} },
  { id:'email', category:'share', status:'planned', action:null, en:{title:'Email PDF',description:'Prepare and share a PDF through an email client.'}, ar:{title:'إرسال PDF بالبريد',description:'تجهيز ومشاركة ملف PDF عبر تطبيق البريد.'} },
  { id:'cloud', category:'share', status:'planned', action:null, en:{title:'Cloud storage',description:'Optional encrypted backup and synchronization.'}, ar:{title:'التخزين السحابي',description:'نسخ احتياطي ومزامنة اختيارية مشفرة.'} },
  { id:'find-replace', category:'extract', status:'partial', action:'search', en:{title:'Find text',description:'Search selectable PDF text; replacing existing text is not available.'}, ar:{title:'البحث عن نص',description:'البحث داخل النص القابل للتحديد؛ استبدال النص الأصلي غير متاح.'} },
  { id:'page-size', category:'edit', status:'planned', action:null, en:{title:'Page size',description:'Resize pages to common paper formats.'}, ar:{title:'حجم الصفحة',description:'تغيير أبعاد الصفحات إلى أحجام الورق الشائعة.'} },
  { id:'html', category:'convert', status:'partial', action:'html', en:{title:'PDF to HTML',description:'Export selectable text into a readable HTML file; scanned pages require OCR first.'}, ar:{title:'PDF إلى HTML',description:'تصدير النص القابل للتحديد إلى HTML؛ الصفحات المصورة تحتاج OCR أولاً.'} },
  { id:'forms', category:'edit', status:'partial', action:'forms', en:{title:'Fill PDF forms',description:'Discover and fill supported interactive form fields.'}, ar:{title:'ملء نماذج PDF',description:'اكتشاف وملء حقول النماذج التفاعلية المدعومة.'} },
  { id:'secure-share', category:'security', status:'planned', action:null, en:{title:'Secure sharing',description:'Share protected documents with controlled access.'}, ar:{title:'مشاركة آمنة',description:'مشاركة المستندات المحمية مع التحكم في الوصول.'} },
  { id:'mobile', category:'optimize', status:'planned', action:null, en:{title:'Mobile optimize',description:'Prepare a smaller, mobile-friendly PDF copy.'}, ar:{title:'تحسين للهاتف',description:'إنشاء نسخة PDF أصغر ومناسبة للهاتف.'} },
  { id:'batch', category:'optimize', status:'ready', action:'batch', en:{title:'Batch PDF optimization',description:'Optimize up to 100 PDFs offline and save the results together in a ZIP archive.'}, ar:{title:'تحسين PDF جماعياً',description:'تحسين ما يصل إلى 100 ملف PDF دون اتصال وحفظ النتائج في أرشيف ZIP واحد.'} }
];

export const TOOL_CATEGORIES = [
  { id:'all', en:'All tools', ar:'كل الأدوات' },
  { id:'file', en:'Files', ar:'الملفات' },
  { id:'organize', en:'Organize', ar:'تنظيم' },
  { id:'convert', en:'Convert', ar:'تحويل' },
  { id:'edit', en:'Edit', ar:'تعديل' },
  { id:'extract', en:'Extract', ar:'استخراج' },
  { id:'optimize', en:'Optimize', ar:'تحسين' },
  { id:'security', en:'Security', ar:'الحماية' },
  { id:'output', en:'Output', ar:'إخراج' },
  { id:'share', en:'Share', ar:'مشاركة' }
];

export const TOOL_STATUS_LABELS = {
  ready: { en:'Available', ar:'متاحة' },
  partial: { en:'Limited', ar:'جزئية' },
  planned: { en:'Coming soon', ar:'قريباً' }
};
