# ابدأ من هنا — رفيق 7.0.2 على Cloudflare

هذه هي حزمة المصدر الجديدة لرفيق. لا ترفع ملفاتها داخل محرر Worker التجريبي يدويًا؛ المشروع متعدد الملفات ويحتاج ربط مستودع Git أو النشر باستخدام Wrangler.

## قرار البداية الجديدة

هذه الحزمة مخصصة لتشغيل رفيق على Cloudflare وحدها: Worker + Static Assets + D1 + R2 + Better Auth. لا تحتاج إلى مشروع Firebase أو Firebase Hosting أو Firestore أو Firebase Storage. ملفات التوافق المسماة `firebase.js` و`firebase-config.js` لا تتصل بـFirebase؛ هي واجهة توافق قديمة الاسم تتصل بـCloudflare API.

## قبل أي تغيير

- الاستضافة القديمة ملغاة، وهذه نسخة جديدة مستقلة على Cloudflare. لا نستخدم Firebase أو الاستضافة السابقة في تشغيل رفيق الجديد.
- لا تغيّر DNS للدومين `afaqcareers.com` ولا تربطه برفيق؛ سنبدأ على نطاق `workers.dev` الخاص بالـWorker.
- الموجود على Worker هو الإصدار السابق 7.0.1. هذه الحزمة 7.0.2 هي التحديث الذي سننشره بعد اكتمال الفحص.
- لا تضع أي كلمة مرور أو مفتاح خاص في ملفات الواجهة أو GitHub.

## موارد Cloudflare التي جهزتها بالفعل

- D1: `rafeeq-db`، ومعرّفها الحقيقي موجود داخل `wrangler.jsonc`.
- R2: `rafeeq-files`.
- Worker bindings: `DB` و`FILES`.
- Worker URL: `https://rafeeq-api.adelnabilabdullah.workers.dev`.

لا تنشئ موارد ثانية بنفس الأسماء، ولا تغيّر DNS أو الدومين الحالي. الحزمة مضبوطة على الموارد التي أنشأتها في حسابك.

## إعداد بريد المالك والأسرار

قبل أول استخدام لصفحة المالك:

1. غيّر `RAFEEQ_ADMIN_EMAIL` في `wrangler.jsonc` إلى بريد المالك الفعلي. القيمة الحالية مضبوطة بالفعل على البريد المؤكد؛ لا تغيّرها إلا إذا تغيّر بريد حساب الإدارة.
2. من Cloudflare افتح Worker `rafeeq-api` ثم **Settings → Variables and Secrets**.
3. أضف سرين من نوع **Secret** (وليس Plaintext Variable):
   - `BETTER_AUTH_SECRET`: قيمة عشوائية قوية لا تقل عن 32 بايت.
   - `ADMIN_BOOTSTRAP_TOKEN`: رمز عشوائي مؤقت طويل لا يقل عن 32 حرفًا.
4. لا تضع السرّين في ملفات المشروع أو GitHub أو Build variables.

يمكن إنشاء القيم العشوائية من مدير كلمات المرور الموثوق لديك. لا تستخدم النصوص التوضيحية الموجودة في `.dev.vars.example` كقيم فعلية.

## إعداد GitHub والنشر من الهاتف

بعد رفع محتويات هذه الحزمة إلى جذر المستودع الخاص `rafeeq-cloudflare`:

1. افتح Cloudflare → Workers & Pages → `rafeeq-api` → Settings → Builds → Connect.
2. اختر حساب GitHub الذي يملك `rafeeq-cloudflare` والفرع `main`.
3. اترك Root directory فارغًا.
4. اترك Build command فارغًا.
5. اكتب Deploy command هكذا بالضبط: `npm run deploy`.
6. احفظ الربط. عند كل نشر، ينفذ السكربت `npm run check` ثم `npm test` ثم `npm run db:remote` ثم `wrangler deploy`.

لا تستخدم `npx wrangler deploy` مباشرة في إعداد Builds؛ هذا يتجاوز سكربت التحقق وترحيل قاعدة البيانات.

## تهيئة الحساب الأول

بعد ظهور نجاح النشر، افتح:

`https://rafeeq-api.adelnabilabdullah.workers.dev/api/health`

المفروض أن تظهر استجابة JSON فيها `ok: true` و`storageReady: true`.

ثم افتح:

`https://rafeeq-api.adelnabilabdullah.workers.dev/owner-setup.html`

أدخل رمز `ADMIN_BOOTSTRAP_TOKEN` نفسه، وبريد المالك المطابق لـ`RAFEEQ_ADMIN_EMAIL`، واسم المالك وكلمة مرور لا تقل عن 10 أحرف. ستقوم الصفحة بإنشاء جداول Better Auth وتهيئة أول حساب إدارة.

بعد نجاح التهيئة، احذف أو دوّر `ADMIN_BOOTSTRAP_TOKEN` فورًا من إعدادات Worker. احتفظ بـ`BETTER_AUTH_SECRET` لأنه مطلوب لاستمرار الجلسات.

## خدمات اختيارية لا تمنع التشغيل الأساسي

- `RESEND_API_KEY` و`EMAIL_FROM`: لإرسال روابط إعادة تعيين كلمة المرور. يلزم توثيق نطاق البريد عند مزود الخدمة.
- `GOOGLE_CLIENT_ID` و`GOOGLE_CLIENT_SECRET`: لتفعيل Google OAuth؛ غير مطلوبين لتسجيل البريد وكلمة المرور.
- `TURNSTILE_SITE_KEY` و`TURNSTILE_SECRET`: لحماية بلاغات الطوارئ للزوار.
- مفاتيح VAPID/Push: إشعارات المتصفح الخارجية لم تُفعّل في هذه الحزمة.

## مهم قبل الإطلاق العام

- لا يوجد تكامل دفع إلكتروني مع Paymob أو Fawry في هذه الحزمة. طلبات الإيداع والسحب يدوية ولا تعني وجود تحصيل مصرفي.
- لا تستقبل أموال جمهور ولا تعد بصرف أرصدة قبل مراجعة قانونية مصرية والتعاقد مع مقدم خدمات دفع مرخص.
- اختبر رفع الملفات الخاصة، صلاحيات الإدارة، KYC، المحفظة، الطلبات، والمحادثات على حسابات تجريبية.
- لا تعتبر نجاح الاختبارات المحلية إثباتًا للنشر أو التشغيل الحي. يلزم اختبار Cloudflare الفعلي بعد ربط الخدمات.
