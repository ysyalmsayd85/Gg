# مكتبة بيان — الواجهة الأمامية الموحّدة

> **ابدأ من هنا:** [`docs/00-overview.md`](../../docs/00-overview.md) (نظرة عامة) ·
> العقد [`docs/04-contracts/API_CONTRACT.md`](../../docs/04-contracts/API_CONTRACT.md) ·
> `docs/03-frontend/` للواجهة · `archive/` للأرشيف.
> ما يلي مرجع التشغيل/البيئة/المسارات (صحّحت روابطه في مرحلة التوثيق 5).

> **الإصدار:** v3.0-final
> **آخر تحديث:** يوليو 2026
> **حالة النظام:** ✅ جميع المسارات 200، لا توجد بيانات وهمية، جميع مسارات API متوافقة مع العقد
> **تدقيق يوليو:** مؤرشف في `archive/` (الحالة الحالية: `docs/` + `docs/04-contracts/`)

مشروع Next.js واحد يجمع 8 أجزاء صُممت عبر v0.dev في تطبيق موحّد. متصل بالخادم الخلفي المباشر (`bayan-backend-production-d073.up.railway.app`).

---

## التشغيل

```bash
npm install
npm run dev        # تطوير — http://localhost:3000
npm run build      # بناء إنتاج
npm start          # تشغيل الإنتاج
```

---

## متغيرات البيئة (Environment Variables)

> **⚠️ مطلوب للنشر في Vercel:** اضبط `NEXT_PUBLIC_API_BASE_URL` في متغيرات بيئة Vercel.

```bash
# انسخ .env.example إلى .env.local للتطوير المحلي
cp .env.example .env.local
```

| المتغير | الوصف | القيمة الافتراضية |
|---------|-------|-------------------|
| `NEXT_PUBLIC_API_BASE_URL` | رابط الـ API (للباك-إند) | `http://localhost:8000/api/v1` |
| `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME` | اسم بوت تيليجرام لتسجيل الدخول | غير مضبوط — مطلوب لتفعيل زر تيليجرام |

### أعلام الميزات (Feature Flags)

| العلم | الوصف | القيمة الافتراضية |
|-------|-------|-------------------|
| `NEXT_PUBLIC_FEATURE_LIBRARY` | المكتبة | `true` |
| `NEXT_PUBLIC_FEATURE_READER` | القارئ الداخلي | `true` |
| `NEXT_PUBLIC_FEATURE_REVIEWS` | التقييمات والمراجعات | `true` |
| `NEXT_PUBLIC_FEATURE_NOTIFICATIONS` | الإشعارات | `true` |
| `NEXT_PUBLIC_FEATURE_DISCOVER` | صفحة الاكتشاف | `true` |
| `NEXT_PUBLIC_FEATURE_PROFILE_EXTENDED` | الملف الشخصي الموسّع | `true` |
| `NEXT_PUBLIC_FEATURE_ADMIN_EXTENDED` | لوحة الإدارة الموسّعة | `true` |
| `NEXT_PUBLIC_FEATURE_CHAT` | مساعد بيان الذكي | `true` |
| `NEXT_PUBLIC_FEATURE_GAMIFICATION` | الألعاب والتحديات (معطّل افتراضياً) | `false` |
| `NEXT_PUBLIC_FEATURE_CONTENT_LICENSING` | عرض تراخيص المحتوى (جديد v3.0) | `false` |
| `NEXT_PUBLIC_FEATURE_CONTENT_REPORTING` | الإبلاغ عن المحتوى (جديد v3.0) | `false` |
| `NEXT_PUBLIC_FEATURE_SELF_PUBLISHING` | سوق النشر الذاتي (جديد v3.0) | `false` |

> **ملاحظة:** جميع الأعلام الجديدة (v3.0) معطّلة افتراضياً. يتم تفعيلها بوضع `true` في متغيرات البيئة.

راجع `.env.example` للحصول على رابط الإنتاج والأعلام.

---

## المسارات

| المسار | الوصف | بوابة المصادقة |
|--------|-------|----------------|
| `/` | الشاشة الرئيسية للمكتبة (PWA) | ✅ يُعيد التوجيه إلى `/auth` |
| `/auth` | تسجيل الدخول والتسجيل والتحقق | ❌ عام |
| `/explore` | استكشاف الكتب والبحث والفلاتر | ✅ يُعيد التوجيه إلى `/auth` |
| `/book/[id]` | صفحة تفاصيل الكتاب | ❌ عام |
| `/bayan` | مساعد بيان الذكي (دردشة AI) | ❌ |
| `/library` | مكتبتي والمجموعات | ❌ |
| `/requests` | تتبع طلبات الكتب | ❌ |
| `/discover` | صفحة الاكتشاف والترشيحات | ❌ |
| `/reader` | القارئ الداخلي | ❌ |
| `/profile` | الملف الشخصي والإحصائيات والإشعارات | ❌ |
| `/reviews` | التقييمات والمراجعات | ✅ أزيلت علامات تبويب الإنجازات والتحديات |
| `/design-system` | معرض المكونات الأساسية (مرجع داخلي) | ❌ |
| `/billing` | خطط الاشتراك والفواتير | ❌ |
| `/admin` | لوحة الإدارة | ❌ |
| `/publish` | سوق النشر الذاتي | ❌ (مقيد بالعلم) |

---

## بنية المشروع

```
app/                    ← المسارات (كل صفحة بمجلدها)
components/
  ui/                   ← مكونات shadcn المشتركة (نسخة واحدة)
  bayan/                ← مكونات بيان الأساسية + الدردشة + auth/
  explore/  library/  discover/  requests/
  reader/   profile/  notifications/
  reviews/
  *.tsx                 ← مكونات الشاشة الرئيسية (book-card, theme-toggle...)
lib/
  api/                  ← وحدات API (واحدة لكل ميزة، كلها D14 compliant)
  stores/               ← Zustand stores (بدون بيانات وهمية)
  hooks/                ← React hooks (ترمي الأخطاء ولا تبتلعها)
  types/                ← أنواع TypeScript
  dev-fixtures/         ← بيانات تجريبية (معزولة — لا تُستخدم في الإنتاج)
public/                 ← الأيقونات وأغلفة الكتب و manifest الـ PWA
docs/handoff/           ← عقد API والتقارير
```

---

## قرارات الدمج

- **الثيم الموحّد**: اللون الأساسي أزرق `#1D4ED8`. لتغييره عدّل `--primary` في `app/globals.css`.
- **المكونات المكررة** (مثل `book-card`) بقيت منفصلة داخل مجلد كل ميزة عمداً — كل نسخة مصممة لسياقها.
- **globals.css** مدموج: كل الرموز (tokens) والأنماط المخصصة (glass, shimmer, prose-bayan, flame...) موجودة في ملف واحد.
- **طبقات تحويل البيانات** في `lib/api/` تحوّط استجابات API إلى أشكال تتوقعها المكونات (راجع PROJECT_MAP.md).

---

## سير العمل (Workflow)

- **الفروع**: كل إصلاح/مهمة في فرع خاص يبدأ بـ `fix/<معرف-المهمة>-وصف-مختصر`، مثال: `fix/p0-0-guardrails` أو `fix/t1-1-search-results`. تُدمج الفروع إلى `main` عبر PR فقط.
- **بوابات CI**: كل PR يجب أن يجتاز lint + typecheck + اختبارات الوحدة (مع تقرير التغطية) + البناء قبل الدمج. راجع `.github/workflows/ci.yml`.
- **التغطية**: الحدود الدنيا معرّفة في `vitest.config.ts`؛ أي تراجع في التغطية يفشل الاختبارات.

---

## متطلبات الإنتاج

1. **اضبط `NEXT_PUBLIC_API_BASE_URL`** في Vercel → `https://bayan-backend-production-d073.up.railway.app/api/v1`
2. **تأكد من CORS** — الخادم الخلفي يجب أن يسمح بـ `https://bayan-frontend.vercel.app`
3. **أعد النشر** بعد تعيين المتغير

---

## المراجع

- `PROJECT_MAP.md` — (مؤرشف المحتوى؛ الخريطة الحالية: `docs/03-frontend/` + `docs/00-overview.md`)
- `docs/handoff/API_CONTRACT.md` — (نُقل إلى `docs/04-contracts/API_CONTRACT.md` الإصدار 3.0)
- `.env.example` — قالب متغيرات البيئة
