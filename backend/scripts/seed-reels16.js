import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
const P = (id, f) => `https://videos.pexels.com/video-files/${id}/${f}`;
// [category, arabic title = exactly what happens in the video, english title, video]
const ROWS = [
 ["social","اجتماع تسويق ومناقشة خطة الشغل","Marketing meeting and work plan discussion",P(6285659,"6285659-sd_640_360_30fps.mp4")],
 ["social","إدارة شغل التسويق من المكتب","Managing marketing work from the office",P(8632595,"8632595-sd_640_360_25fps.mp4")],
 ["design","رسم لوحة فنية بالفرشاة والألوان","Painting artwork with brush and colors",P(1970039,"1970039-sd_640_360_30fps.mp4")],
 ["design","تلوين ورسم جرافيك احترافي","Professional graphic painting and coloring",P(5008996,"5008996-sd_360_640_25fps.mp4")],
 ["dev","كتابة كود برمجة على اللابتوب","Writing programming code on a laptop",P(5495899,"5495899-sd_360_640_30fps.mp4")],
 ["dev","شغل برمجة على الكيبورد","Programming work on the keyboard",P(854167,"854167-sd_640_360_25fps.mp4")],
 ["photo","تصوير بالكاميرا الاحترافية","Shooting with a professional camera",P(4093788,"4093788-hd_1280_720_30fps.mp4")],
 ["photo","مصور شغال بعدسة الكاميرا","Photographer working behind the lens",P(2278095,"2278095-hd_1280_720_25fps.mp4")],
 ["event","قاعة أفراح مجهزة للمناسبات","Wedding hall prepared for events",P(13038199,"13038199-sd_640_360_25fps.mp4")],
 ["event","ديكور وتجهيز قاعات المناسبات","Event hall decor and preparation",P(5532765,"5532765-uhd_2560_1440_25fps.mp4")],
 ["cake","طبخ على نار الحطب في المطبخ","Cooking over wood fire in the kitchen",P(4253348,"4253348-hd_1366_720_50fps.mp4")],
 ["cake","شيف بيحضر الأكل في المطبخ","Chef preparing food in the kitchen",P(8626273,"8626273-sd_640_360_25fps.mp4")],
 ["fit","تمرين دمبل للرجال في الجيم","Dumbbell workout for men at the gym",P(3195394,"3195394-hd_1920_1080_25fps.mp4")],
 ["fit","تدريب لياقة وقوة في الجيم","Fitness and strength training at the gym",P(4110435,"4110435-sd_640_360_30fps.mp4")],
 ["wood","نشر وتقطيع خشب في الورشة","Sawing and cutting wood in the workshop",P(4480607,"4480607-sd_360_640_30fps.mp4")],
 ["wood","نجار شغال على الخشب","Carpenter working on wood",P(3571264,"3571264-hd_1920_1080_30fps.mp4")],
];
const D = (t) => t + ". شغل متقن وتواصل واضح وتسليم في المعاد. الفلوس محجوزة في الضمان ومبتتحررش غير لما تأكد الاستلام.";
const DE = (t) => t + ". Careful work, clear communication, on-time delivery. Money stays in escrow until you confirm receipt.";
await mongoose.connect(uri);
const db = mongoose.connection, col = db.collection("services");
const providers = await db.collection("users").find({ role: "provider" }).toArray();
if (!providers.length) { console.error("Seed users first."); process.exit(1); }
const del = await col.deleteMany({ "media.kind": "video" });
console.log("Deleted ALL old video cards:", del.deletedCount);
const now = Date.now();
await col.insertMany(ROWS.map(([cat, ar, en, url], i) => {
  const vid = url.match(/video-files\/(\d+)\//)[1];
  const cover = `https://images.pexels.com/videos/${vid}/free-video-${vid}.jpg?auto=compress&cs=tinysrgb&w=900`;
  const type = ["social","design","dev"].includes(cat) ? "digital" : "onsite";
  return {
    i18n: { ar: { title: ar, description: D(ar) }, en: { title: en, description: DE(en) } },
    title: ar, description: D(ar), categories: [cat], owner: providers[i % providers.length]._id,
    priceType: "fixed", price: 700 + (i * 137) % 4200, serviceType: type,
    location: { type: "Point", coordinates: [31.2357 + (i % 7) * 0.01, 30.0444 + (i % 5) * 0.01], addressString: type === "onsite" ? "Cairo" : "" },
    images: [{ url: cover, public_id: `reel16-${i}` }], tags: [cat], ordersCount: 6 + (i * 5) % 70,
    averageRating: Math.round((4.6 + (i % 5) * 0.1) * 10) / 10, reviewsCount: 8 + (i * 4) % 50,
    isActive: true, viewsCount: 150 + (i * 131) % 2600, edited: false, lang: "ar",
    media: [{ kind: "image", name: en, url: cover }, { kind: "video", name: en, url: url + "#poster=" + encodeURIComponent(cover) }],
    hiddenByBan: false, createdAt: new Date(now - i * 36e5), updatedAt: new Date(now - i * 36e5),
  };
}));
console.log("Inserted:", ROWS.length, "| video cards in DB now:", await col.countDocuments({ "media.kind": "video" }));
await mongoose.disconnect();
console.log("Done.");
