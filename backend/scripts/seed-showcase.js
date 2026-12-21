import "dotenv/config";
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
if (!uri) { console.error("Mongo URI not found in backend/.env"); process.exit(1); }

// High quality cover photos (Unsplash, 1600px wide)
const img = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=85`;
// Short vertical videos (Pexels). The cover photo travels inside the link after #poster= so the reel never looks black.
const vid = (url, cover) => `${url}#poster=${encodeURIComponent(cover)}`;

// [category, arabic title, english title, price, photo id, video url or "", type]
const SERVICES = [
  ["design", "لوجو وهوية بصرية كاملة لعلامات الأكل والكافيهات", "Logo and full brand identity for food brands and cafes", 1800, "1558655146-9f40138edfeb", "https://videos.pexels.com/video-files/6912052/6912052-sd_360_640_25fps.mp4", "digital"],
  ["design", "باقة سوشيال ميديا: 12 بوست و3 ستوري بهوية صفحتك", "Social media pack: 12 posts and 3 stories in your brand style", 1200, "1611926653458-09294b3142bf", "", "digital"],
  ["design", "تصميم منيو مطعم فاخر جاهز للطباعة وQR", "Premium restaurant menu design, print and QR ready", 950, "1414235077428-338989a2e8c0", "", "digital"],
  ["dev", "صفحة هبوط سريعة بـ React جاهزة للإطلاق", "Fast React landing page, ready to launch", 2500, "1499951360447-b19be8fe80f5", "https://videos.pexels.com/video-files/5377696/5377696-sd_360_640_25fps.mp4", "digital"],
  ["dev", "متجر إلكتروني كامل بالدفع والشحن وإدارة الطلبات", "Full online store with payment, shipping and order management", 8500, "1556742049-0cfed4f6a45d", "", "digital"],
  ["dev", "تطبيق موبايل لطلبات المطاعم والحجوزات", "Mobile app for restaurant orders and bookings", 12000, "1512941937669-90a1b58e7e9c", "", "digital"],
  ["wood", "مطبخ خشب مفصّل بقياسات من المكان وتركيب كامل", "Custom wooden kitchen, measured on site, fully installed", 18000, "1556911220-bff31c812dba", "", "onsite"],
  ["wood", "دولاب ملابس عمولة بتقسيمة عملية وإضاءة داخلية", "Custom wardrobe with smart layout and inner lighting", 9500, "1558997519-83ea9252edf8", "", "onsite"],
  ["wood", "تجديد أثاث قديم ورجوعه جديد بالدهان والتنجيد", "Old furniture restored with fresh paint and upholstery", 3200, "1493663284031-b7e3aefcae8e", "", "onsite"],
  ["plumb", "كشف وإصلاح تسريبات الحمام خلال 24 ساعة", "Bathroom leak detection and repair within 24 hours", 450, "1585704032915-c3400ca199e7", "", "onsite"],
  ["plumb", "تأسيس سباكة شقة كاملة بضمان على التنفيذ", "Full apartment plumbing setup with workmanship warranty", 6500, "1504328345606-18bbc8c9d7d1", "", "onsite"],
  ["plumb", "تركيب سخانات وفلاتر مياه وصيانة دورية", "Water heaters and filters installation and maintenance", 600, "1584622650111-993a426fbf0a", "", "onsite"],
  ["photo", "جلسة تصوير منتجات: 20 صورة معدّلة لمتجرك", "Product photo shoot: 20 edited images for your store", 1800, "1523275335684-37898b6baf30", "https://videos.pexels.com/video-files/5874503/5874503-sd_506_960_30fps.mp4", "digital"],
  ["photo", "تصوير أكل ومنيو يفتح النفس لصفحتك", "Food and menu photography that sells", 2200, "1504674900247-0877df9cc836", "https://videos.pexels.com/video-files/6419986/6419986-sd_360_640_30fps.mp4", "onsite"],
  ["photo", "تصوير أفراح ومناسبات بألبوم فاخر وفيديو قصير", "Wedding and events photography with a luxury album", 7500, "1519741497674-611481863552", "https://videos.pexels.com/video-files/6551823/6551823-sd_506_960_25fps.mp4", "onsite"],
  ["law", "مراجعة عقد ونصيحة قانونية مكتوبة خلال 48 ساعة", "Contract review with written legal advice in 48 hours", 1500, "1505664194779-8beaceb93744", "", "digital"],
  ["law", "تأسيس شركة واستخراج السجل التجاري والبطاقة الضريبية", "Company formation, commercial register and tax card", 5000, "1450101499163-c8848c66ca85", "", "digital"],
  ["law", "صياغة عقود عمل وشراكة تحفظ حق الطرفين", "Employment and partnership contracts that protect both sides", 2000, "1454165804606-c3d57bc86b40", "", "digital"],
  ["fit", "خطة تدريب منزلي 4 أسابيع بمتابعة أسبوعية", "Four-week home training plan with weekly check-ins", 900, "1571019613454-1cb2f99b2d8b", "https://videos.pexels.com/video-files/6390168/6390168-sd_360_640_25fps.mp4", "digital"],
  ["fit", "برنامج تغذية وخسارة وزن بدون حرمان", "Nutrition and weight loss program without deprivation", 1100, "1490645935967-10de6ba17061", "", "digital"],
  ["fit", "تدريب شخصي في الجيم: بناء عضلات وقوة", "Personal gym coaching: muscle and strength building", 2400, "1517836357463-d25dfeac3438", "https://videos.pexels.com/video-files/4943927/4943927-sd_506_960_24fps.mp4", "onsite"],
  ["event", "تنظيم حفلة عيد ميلاد: ديكور وضيافة وتنسيق كامل", "Birthday party planning: decor, catering and full coordination", 4500, "1530103862676-de8c9debad1d", "https://videos.pexels.com/video-files/7826147/7826147-sd_360_640_30fps.mp4", "onsite"],
  ["event", "ديكور خطوبة وفرح بثيم من اختيارك", "Engagement and wedding decor in your chosen theme", 9000, "1511795409834-ef04bbd61622", "", "onsite"],
  ["event", "تنظيم افتتاح محل أو كافيه يلفت الأنظار", "Shop or cafe opening event that turns heads", 6000, "1554118811-1e0d58224f24", "", "onsite"],
  ["cake", "تورتة مصممة خصيصًا لمناسبتك بأي ثيم", "Custom designed cake for your occasion, any theme", 850, "1578985545062-69928b1d9587", "https://videos.pexels.com/video-files/4686840/4686840-sd_506_960_25fps.mp4", "onsite"],
  ["cake", "كب كيك وحلويات لطلبات المناسبات والشركات", "Cupcakes and desserts for events and corporate orders", 650, "1486427944299-d1955d23e34d", "https://videos.pexels.com/video-files/7351675/7351675-sd_506_960_30fps.mp4", "onsite"],
  ["cake", "تورتة فرح متعددة الأدوار بتصميم فاخر", "Luxury multi-tier wedding cake", 3500, "1535254973040-607b474cb50d", "https://videos.pexels.com/video-files/6206282/6206282-sd_360_640_25fps.mp4", "onsite"],
];

const DESC = {
  ar: (t) => `${t}. شغل متقن بخامات وذوق عالي، تواصل واضح طول التنفيذ، وتسليم في المعاد المتفق عليه. الفلوس محجوزة في الضمان ومبتتحررش غير لما تأكد الاستلام. ابعتلي تفاصيلك وهنبدأ على طول.`,
  en: (t) => `${t}. Careful work with a high standard, clear communication all the way, and delivery on the agreed date. Your money stays in escrow and is only released when you confirm receipt. Send me your details and we start right away.`,
};

// [category, arabic title, english title, min, max, type, photo id]
const JOBS = [
  ["design", "محتاج لوجو وهوية لكافيه جديد في مدينة نصر", "Need a logo and identity for a new cafe in Nasr City", 1500, 3000, "digital", "1554118811-1e0d58224f24"],
  ["design", "تصميم 15 بوست سوشيال ميديا لبراند ملابس", "Design 15 social media posts for a clothing brand", 800, 1500, "digital", "1441986300917-64674bd600d8"],
  ["dev", "موقع تعريفي لعيادة أسنان مع حجز أونلاين", "Clinic website with online booking for a dental clinic", 4000, 7000, "digital", "1622253692010-333f2da6031d"],
  ["dev", "تطبيق توصيل طلبات لمطعم صغير", "Delivery app for a small restaurant", 8000, 15000, "digital", "1512941937669-90a1b58e7e9c"],
  ["wood", "مطبخ خشب لشقة 120 متر في التجمع", "Wooden kitchen for a 120m apartment in New Cairo", 15000, 25000, "onsite", "1556911220-bff31c812dba"],
  ["wood", "مكتبة ودولاب لغرفة أطفال", "Bookshelf and wardrobe for a kids room", 6000, 10000, "onsite", "1595428774223-ef52624120d2"],
  ["plumb", "تسريب مياه في الحمام محتاج إصلاح عاجل", "Urgent bathroom water leak repair needed", 300, 700, "onsite", "1585704032915-c3400ca199e7"],
  ["photo", "تصوير منتجات لمتجر إكسسوارات: 30 منتج", "Product photography for an accessories store: 30 items", 1500, 2500, "onsite", "1523275335684-37898b6baf30"],
  ["law", "مراجعة عقد شراكة قبل التوقيع", "Review a partnership contract before signing", 1000, 2000, "digital", "1505664194779-8beaceb93744"],
  ["fit", "مدرب شخصي لخسارة 10 كيلو في 3 شهور", "Personal trainer to lose 10kg in 3 months", 1500, 3000, "digital", "1571019613454-1cb2f99b2d8b"],
  ["event", "تنظيم عيد ميلاد بنتي 7 سنين: ديكور وتورتة", "Organize my daughter's 7th birthday: decor and cake", 3000, 5000, "onsite", "1530103862676-de8c9debad1d"],
  ["cake", "تورتة خطوبة لعدد 50 فرد بثيم وردي", "Engagement cake for 50 guests, pink theme", 1200, 2000, "onsite", "1578985545062-69928b1d9587"],
];

await mongoose.connect(uri);
const db = mongoose.connection;
const users = db.collection("users");
const providers = await users.find({ role: "provider" }).toArray();
const clients = await users.find({ role: "client" }).toArray();
if (!providers.length || !clients.length) { console.error(`Providers: ${providers.length}, clients: ${clients.length}. Seed users first.`); process.exit(1); }
console.log(`Providers: ${providers.length}, clients: ${clients.length}`);

// Make the talent cards look trusted: rating, trust score and finished jobs
for (let i = 0; i < providers.length; i++) {
  await users.updateOne({ _id: providers[i]._id }, { $set: { trustScore: 82 + (i % 16), averageRating: Math.round((4.6 + (i % 5) * 0.1) * 10) / 10, reviewsCount: 18 + (i * 7) % 90 } });
}

// Delete the old showcase content only (users stay)
for (const name of ["services", "jobposts", "proposals"]) {
  const r = await db.collection(name).deleteMany({});
  console.log(`Deleted ${r.deletedCount} from ${name}`);
}

const now = Date.now();
const services = SERVICES.map(([cat, ar, en, price, photo, video, type], i) => {
  const cover = img(photo);
  const media = [{ kind: "image", name: en, url: cover }];
  if (video) media.push({ kind: "video", name: en, url: vid(video, cover) });
  return {
    i18n: { ar: { title: ar, description: DESC.ar(ar) }, en: { title: en, description: DESC.en(en) } },
    title: ar, description: DESC.ar(ar), categories: [cat], owner: providers[i % providers.length]._id,
    priceType: "fixed", price, serviceType: type,
    location: { type: "Point", coordinates: [31.2357 + (i % 7) * 0.01, 30.0444 + (i % 5) * 0.01], addressString: type === "onsite" ? "Cairo" : "" },
    images: [{ url: cover, public_id: `showcase-${i}` }], tags: [cat], ordersCount: 12 + (i * 9) % 140,
    averageRating: Math.round((4.6 + (i % 5) * 0.1) * 10) / 10, reviewsCount: 10 + (i * 6) % 80,
    isActive: true, viewsCount: 240 + (i * 173) % 4200, edited: false, lang: "ar", media, hiddenByBan: false,
    createdAt: new Date(now - i * 5 * 36e5), updatedAt: new Date(now - i * 5 * 36e5),
  };
});
await db.collection("services").insertMany(services);
console.log(`Inserted ${services.length} services, ${services.filter((s) => s.media.some((m) => m.kind === "video")).length} with video`);

const jobs = JOBS.map(([cat, ar, en, min, max, type, photo], i) => ({
  i18n: { ar: { title: ar, description: DESC.ar(ar) }, en: { title: en, description: DESC.en(en) } },
  title: ar, description: DESC.ar(ar), client: clients[i % clients.length]._id, categories: [cat],
  budgetType: "fixed", budget: { min, max }, skillsRequired: [cat], jobType: type,
  location: { type: "Point", coordinates: [31.2357, 30.0444], addressString: type === "onsite" ? "Cairo" : "" },
  attachments: [], status: "open", proposalsCount: 2 + (i * 3) % 14, viewsCount: 90 + (i * 61) % 900,
  isActive: true, lang: "ar", media: [{ kind: "image", name: en, url: img(photo) }], edited: false, hiddenByBan: false,
  createdAt: new Date(now - i * 7 * 36e5), updatedAt: new Date(now - i * 7 * 36e5),
}));
await db.collection("jobposts").insertMany(jobs);
console.log(`Inserted ${jobs.length} job posts`);

await mongoose.disconnect();
console.log("Done. Open Explore, the reels view and the deals arena.");