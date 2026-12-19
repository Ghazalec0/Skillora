# ربط الفرونت بالباك (Skillora)

المشروع في فولدر واحد:

```
skillora/
├── backend/    الـ API (Node + Express 5 + MongoDB + Redis)
├── frontend/   الموقع (React + Vite)
└── package.json  أوامر التشغيل للاتنين مع بعض
```

## التشغيل

```bash
npm run install:all     # تثبيت الحزم للباك والفرونت (وconcurrently في الجذر)
npm install             # مرة واحدة في الجذر
cd backend && cp .env.example .env   # لو ملف .env مش موجود، واملا بياناتك (Mongo / Redis / JWT ...)
npm run seed            # بيانات تجريبية (مرة واحدة)
npm run dev             # الباك على :5000 والفرونت على :5173
```

- الفرونت في وضع التطوير بيبعت أي طلب على `/api` للباك عن طريق proxy في `frontend/vite.config.js`، فمفيش CORS ولا مشاكل كوكيز.
- `frontend/.env.development` و`.env.production` فيهم `VITE_USE_MOCK=false` (يعني الموقع بيكلم الباك الحقيقي). الاختبارات التلقائية (`npm run test:frontend`) بتشتغل على بيانات الـ mock زي ما كانت.
- حسابات التجربة بعد `npm run seed` (كلمة السر لكلهم `Demo@1234`):

| الحساب | الدور |
|---|---|
| admin@example.com | أدمن |
| mona@example.com / ahmed@example.com | موهبة معتمدة |
| hassan@example.com | موهبة طلبها لسه تحت المراجعة |
| sara@example.com | عميل |

- الدفع في التطوير **sandbox**: الدفعة بتنجح فورًا من غير بوابة دفع (`PAYMENTS_SANDBOX=true`، وده الافتراضي خارج production).

## إزاي الربط شغال

```
الصفحات  →  frontend/src/api/index.js  →  axios (http.js)  →  /api/v1/auth/*  (تسجيل دخول، OTP، refresh)
                                                          →  /api/v1/web/*   (كل شاشات الموقع)
```

1. **الدخول والتوكن** (`frontend/src/api/http.js` + `auth.js`): الـ access token بيتحفظ في الذاكرة بس، والـ refresh token كوكي HttpOnly. أول ما الصفحة تتفتح بيتطلب token جديد من `/auth/refresh`؛ ولو أي طلب رجع 401 بيتجدد التوكن مرة واحدة ويتعاد الطلب. لو الجلسة خلصت (بان، تغيير كلمة السر، انتهاء) بيتبعت حدث `sk:session-ended` والموقع يرجع لصفحة الدخول.
2. **واجهة الموقع في الباك** (`backend/src/routes/web.route.js` + `controllers/web/*`): بترجع الداتا بالشكل اللي الشاشات محتاجاه (الموقع بيتعامل بالإيميل كهوية وبيسمي الـ provider "talent"، والتحويل ده في مكان واحد: `utils/webSerializer.util.js`). الـ REST بتاعك الأصلي (`/api/v1/user`, `/order`, `/service`, `/job-post`, `/ticket` ...) زي ما هو.
3. **الأخطاء**: الباك بيرجع مفتاح ترجمة (`errPerm`, `errAmount`, `errDeposit` ...) والموقع بيعرضه بـ `t(message)`.

## كل استدعاء في الفرونت ↔ endpoint

| الفرونت | الباك |
|---|---|
| login / verify / register / logout | `POST /auth/login`, `/auth/register/send-otp`, `/auth/register/verify-otp`, `/auth/logout` |
| forgot / reset / changePassword | `POST /auth/forgotpassword/resend-otp`, `/auth/forgotpassword/verify-otp`, `/auth/change-password` |
| me / saveProfile / profileOf | `GET /web/me`, `PATCH /web/users/me`, `GET /web/users/:email/profile` |
| services / service / create / update / delete / view | `/web/services` (GET, POST, PATCH, DELETE) و`POST /web/services/:id/view` |
| orders / order / createOrder / orderAction / reviseOrder | `/web/orders` ، `PATCH /web/orders/:id/(accept\|deliver\|confirm\|cancel\|dispute)` ، `POST /web/orders/:id/revise` |
| payOrder / fundJob | `POST /web/payments/checkout` (orderId أو jobId + amount) |
| chat / send | `GET/POST /web/threads/(order-ID\|job-ID)/messages` |
| jobs / job / createJob / updateJob / deleteJob | `/web/jobs` |
| sendProposal / withdrawProposal / myProposals / acceptProposal | `/web/jobs/:id/proposals`, `/web/proposals/...` |
| deliverJob / reviseJob / confirmJob / disputeJob / resolveDispute | `/web/jobs/:id/(deliver\|revise\|confirm\|dispute)` و`/web/admin/jobs/:id/resolve` |
| rate | `POST /web/reviews` |
| feed / reels / earnings / translate / matchTalents | `/web/feed`, `/web/reels`, `/web/earnings`, `/web/translate`, `/web/match` |
| tickets / ticket / createTicket / reply / setStatus | `/web/tickets`, `/web/admin/tickets/:id/status` |
| applications / myApplication / submitApplication / reviewApplication | `/web/talent-applications`, `/web/admin/talent-applications` |
| adminTalents / banUser / unbanUser / allOrders / stats | `/web/admin/talents`, `/web/admin/users/:email/ban`, `/web/admin/orders`, `/web/admin/stats` |

## قواعد العمل اللي اتنفذت في الباك

- **الأوردر من خدمة**: `brief_sent` ← الموهبة تقبل ← `awaiting_payment` ← العميل يدفع ← `in_escrow` ← الموهبة تسلّم ← `delivered` ← العميل يأكد (لازم يكون دفع كل المبلغ) ← `completed`. التحويل بين حالات الموقع وحالات قاعدة البيانات في `webSerializer.util.js`.
- **الوظايف**: لما العميل يقبل عرض، الباك بيعمل Order مربوط بالوظيفة (حقل `job`)، وكل الضمان/التسليم/التعديل/النزاع بيمشي على نفس الـ Order. حالة الوظيفة بتتزامن معاه.
- **الدفع على دفعات**: أول دفعة 25% على الأقل، وكل دفعة ناجحة بتزود `paidAmount`. الأوردر مش بيتحرر قبل ما يتدفع كامل (وده كمان في الـ worker بتاع التحرير التلقائي).
- **العمولة بالشرائح**: أقل من 1000 ← 20%، أقل من 5000 ← 15%، غير كده 10% (`MARKETPLACE` في `constants.js`).
- **النزاع**: فترة انتظار 7 أيام، بعدها الأدمن يقرر: تحرير للموهبة / استرداد للعميل (في المحفظة) / تقسيم 50-50.
- **الموهبة**: لازم الأدمن يوافق على طلبها (`talentStatus`) قبل ما تنشر خدمة أو تبعت عرض. قرار الأدمن بيوصلها بإيميل.
- **البان**: بالمدة أو دائم (`blockedUntil`). البان بيقفل الجلسات ويخفي خدمات ووظايف اليوزر (`hiddenByBan`)، وبيرجع كل حاجة لوحده لما المدة تخلص (عند تسجيل الدخول + فحص كل 10 دقايق في `server.js`). رد الدخول للمحظور فيه `code: "ACCOUNT_BANNED"` وتفاصيل البان.
- **التيكتس**: `support` و`conference` (محادثة العميل والموهبة والأدمن على أوردر أو وظيفة).
- **الميديا**: الصور والفيديو والملفات بتتبعت من المتصفح، الباك بيتأكد من النوع والحجم وبيرفعها على Cloudinary (وفي التطوير من غير Cloudinary بتتحفظ مع المنشور). ملفات الهوية في طلب الانضمام بتترفع كـ `authenticated` (مش public).
- **الترجمة**: لو `ANTHROPIC_API_KEY` موجود بتشتغل (والنتيجة بتتخزن في Redis)، ولو مش موجود الزرار بيرد "مفيش ترجمة".
- **الثقة (trust)**: رقم من 0 لـ 100 بيتحسب من تأكيد الإيميل واعتماد الموهبة والتقييم وعدد الأوردرات المكتملة.

## الدخول بجوجل وفيسبوك

- **جوجل:** الزرار بيفتح نافذة جوجل وبتعرض حسابات المتصفح. الباك بيتأكد من التوكن (إنه لتطبيقك والإيميل متأكد منه) وبيدخل اليوزر أو بيعمل له حساب عميل جديد. المطلوب: `GOOGLE_CLIENT_ID` في `backend/.env`، وفي Google Cloud Console ← Credentials ← الـ OAuth Client (Web) ضيف في **Authorized JavaScript origins** العنوان `http://localhost:5173`.
- **فيسبوك:** الزرار بيفتح نافذة فيسبوك وبيكمل بالحساب المسجّل دخول في المتصفح. المطلوب: تعمل تطبيق على developers.facebook.com وتضيف **Facebook Login**، وتحط الـ App ID في `FACEBOOK_APP_ID` في `backend/.env`، وتضيف `localhost` في Settings ← App Domains. ولو التطبيق في وضع Development، الحسابات اللي تقدر تدخل بيه هي حسابات الأدمن والمطورين والتستر المضافين للتطبيق بس.
- لو الـ ID مش متظبط، الموقع بيعرض رسالة "طريقة الدخول دي لسه مش متفعّلة" بدل ما يفشل.
- الـ IDs بتوصل للموقع من `GET /web/config`، فمفيش حاجة تتكتب في ملفات الفرونت.

## تغييرات في كودك الأصلي (لازم تعرفها)

- `User`: حقول جديدة `city, area, workType, talentStatus, trustScore, averageRating, reviewsCount, blockedUntil`.
- `Order`: `service` بقى اختياري لو فيه `job`، وحقول `job, proposal, paidAmount, revision, dispute*`؛ والحد الأدنى للمتطلبات بقى 10 حروف بدل 20.
- `Service`: وصف اختياري، وحقول `media, viewsCount, lang, edited, hiddenByBan`. `JobPost`: `media, lang, order, acceptedProvider, hiddenByBan` وحالة `disputed`.
- `Review`: التعليق اختياري. `Proposal`: عداد العروض بقى بيزيد مع العرض الجديد بس.
- `Payment`: hook الدفع بقى بيجمع الدفعات الجزئية ومبيرجعش أوردر متسلّم لورا. الـ webhooks كمان كده.
- `register` بقى بيقبل `role` (client / provider) و`workType`.
- مدة التحرير التلقائي بقت من `AUTO_RELEASE_HOURS` (افتراضي 48 ساعة زي ما الموقع بيقول) بدل 7 أيام، وحد الـ rate limit بقى قابل للتعديل.
- حد الـ JSON بقى 40MB عشان صور وفيديو المنشورات.

## حاجات لازم تعرفها

- **ما اتجرّبش تشغيل فعلي**: الكود اتراجع وعدّى فحص الـ syntax (`node --check`) وفحص الترجمة، لكن ما اتشغلش هنا (مفيش نت ولا قواعد بيانات). شغّل `npm run seed` وجرّب المسارات الأساسية (تسجيل، خدمة، أوردر، دفع، تسليم، تأكيد، نزاع، بان) قبل النشر.
- **ملف `backend/.env` فيه مفاتيح حقيقية** (Mongo, Redis, JWT, Cloudinary, Brevo, Google, PayPal). غيّرها كلها، وما تنزلهاش على Git.
- **الدفع الحقيقي**: لما `PAYMENTS_SANDBOX=false` الموقع بيحوّل العميل لصفحة كارت Paymob (محتاج `PAYMOB_IFRAME_ID`)، والـ webhook بتاع Paymob لازم يكون متضبط على الباك.
- **في production**: الأحسن الموقع والـ API على نفس الدومين (الكوكي `sameSite=none; secure` محتاج https لو الدومينين مختلفين) وتظبط `VITE_API_URL` لو الـ API على دومين تاني.
- **لسه مش موصّل**: لايكات المعرض (محلية في المتصفح)، تذكير واتساب قبل التحرير التلقائي، فتح صور هوية طلبات الانضمام للأدمن (محفوظة وخاصة، لكن مفيش رابط موقّع بيتعرض لسه)، واسترداد الفلوس على بوابة الدفع نفسها (الاسترداد بيروح لمحفظة العميل).
- واجهة التيكتس القديمة بتاعتي (`/api/v1/ticket`: support / dispute / cancellation) لسه شغالة، بس الموقع بيستخدم `/web/tickets`.
