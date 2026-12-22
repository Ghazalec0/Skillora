import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
const P = (id, f) => `https://videos.pexels.com/video-files/${id}/${f}`;
// 32 brand-new videos, none of the old ones. Hands, tools, objects, men in normal clothes.
const V = {
 social:[P(6285659,"6285659-sd_640_360_30fps.mp4"),P(8632595,"8632595-sd_640_360_25fps.mp4"),P(5592439,"5592439-sd_640_360_25fps.mp4"),P(9908982,"9908982-sd_960_506_25fps.mp4"),P(4318552,"4318552-sd_640_360_30fps.mp4")],
 design:[P(1970039,"1970039-sd_640_360_30fps.mp4"),P(5008996,"5008996-sd_360_640_25fps.mp4"),P(8126367,"8126367-sd_640_360_25fps.mp4")],
 dev:[P(9908067,"9908067-sd_506_960_25fps.mp4"),P(854167,"854167-sd_640_360_25fps.mp4"),P(10374892,"10374892-sd_360_640_24fps.mp4")],
 photo:[P(4093788,"4093788-hd_1280_720_30fps.mp4"),P(16041851,"16041851-hd_1280_720_25fps.mp4"),P(35245577,"14931606_360_640_24fps.mp4")],
 event:[P(13038199,"13038199-sd_640_360_25fps.mp4"),P(3327282,"3327282-hd_1920_1080_30fps.mp4"),P(3056769,"3056769-hd_1920_1080_30fps.mp4")],
 cake:[P(4253348,"4253348-hd_1366_720_50fps.mp4"),P(4253302,"4253302-hd_1920_1080_25fps.mp4"),P(8626273,"8626273-sd_640_360_25fps.mp4")],
 fit:[P(3195394,"3195394-hd_1920_1080_25fps.mp4"),P(4110435,"4110435-sd_640_360_30fps.mp4"),P(3130284,"3130284-hd_1280_720_30fps.mp4")],
 wood:[P(4480607,"4480607-sd_360_640_30fps.mp4"),P(4549682,"4549682-hd_1920_1080_30fps.mp4"),P(5972110,"5972110-uhd_2560_1440_25fps.mp4")],
 plumb:[P(19228416,"19228416-sd_640_360_30fps.mp4"),P(9058260,"9058260-sd_640_360_25fps.mp4"),P(3912607,"3912607-sd_640_360_25fps.mp4")],
 law:[P(5311423,"5311423-hd_1920_1080_25fps.mp4"),P(11701177,"11701177-hd_1920_1080_25fps.mp4"),P(7841860,"7841860-hd_1280_720_30fps.mp4")],
};
const T = {
 social:[["\u0625\u062f\u0627\u0631\u0629 \u062d\u0645\u0644\u0627\u062a \u0625\u0639\u0644\u0627\u0646\u064a\u0629 \u0645\u0645\u0648\u0644\u0629","Paid ads campaign management"],["\u062a\u062d\u0644\u064a\u0644 \u0646\u062a\u0627\u0626\u062c \u0627\u0644\u062a\u0633\u0648\u064a\u0642 \u0648\u0632\u064a\u0627\u062f\u0629 \u0627\u0644\u0645\u0628\u064a\u0639\u0627\u062a","Marketing analysis to grow sales"],["\u0625\u062f\u0627\u0631\u0629 \u0635\u0641\u062d\u0627\u062a \u0633\u0648\u0634\u064a\u0627\u0644 \u0645\u064a\u062f\u064a\u0627","Social media page management"],["\u062a\u0635\u0648\u064a\u0631 \u0645\u062d\u062a\u0648\u0649 \u0631\u064a\u0644\u0632 \u0644\u0644\u0628\u0631\u0627\u0646\u062f\u0627\u062a","Reels content shooting for brands"],["\u062e\u0637\u0629 \u0645\u062d\u062a\u0648\u0649 \u0634\u0647\u0631\u064a\u0629 \u0644\u0635\u0641\u062d\u062a\u0643","Monthly content plan for your page"]],
 design:[["\u062a\u0635\u0645\u064a\u0645 \u0647\u0648\u064a\u0629 \u0628\u0635\u0631\u064a\u0629 \u0643\u0627\u0645\u0644\u0629","Complete brand identity design"],["\u0631\u0633\u0645 \u0648\u062a\u0635\u0645\u064a\u0645 \u062c\u0631\u0627\u0641\u064a\u0643 \u0627\u062d\u062a\u0631\u0627\u0641\u064a","Professional graphic design"],["\u062a\u0635\u0645\u064a\u0645 \u0648\u0627\u062c\u0647\u0627\u062a \u062a\u0637\u0628\u064a\u0642\u0627\u062a \u0648\u0645\u0648\u0627\u0642\u0639","App and website UI design"]],
 dev:[["\u0628\u0631\u0645\u062c\u0629 \u0645\u0648\u0627\u0642\u0639 \u0625\u0644\u0643\u062a\u0631\u0648\u0646\u064a\u0629","Website development"],["\u062a\u0637\u0648\u064a\u0631 \u062a\u0637\u0628\u064a\u0642\u0627\u062a \u0645\u0648\u0628\u0627\u064a\u0644","Mobile app development"],["\u0628\u0631\u0645\u062c\u0629 \u0623\u0646\u0638\u0645\u0629 \u0648\u0644\u0648\u062d\u0627\u062a \u062a\u062d\u0643\u0645","Systems and dashboards development"]],
 photo:[["\u062a\u0635\u0648\u064a\u0631 \u0645\u0646\u062a\u062c\u0627\u062a \u0644\u0644\u0645\u062a\u0627\u062c\u0631 \u0627\u0644\u0625\u0644\u0643\u062a\u0631\u0648\u0646\u064a\u0629","E-commerce product photography"],["\u062a\u0635\u0648\u064a\u0631 \u0627\u0633\u062a\u0648\u062f\u064a\u0648 \u0627\u062d\u062a\u0631\u0627\u0641\u064a","Professional studio photography"],["\u062a\u0635\u0648\u064a\u0631 \u0645\u0646\u0627\u0633\u0628\u0627\u062a \u0648\u0641\u0639\u0627\u0644\u064a\u0627\u062a","Events photography"]],
 event:[["\u062a\u0646\u0638\u064a\u0645 \u062d\u0641\u0644\u0627\u062a \u0648\u0645\u0646\u0627\u0633\u0628\u0627\u062a","Parties and events planning"],["\u062f\u064a\u0643\u0648\u0631 \u0623\u0641\u0631\u0627\u062d \u0648\u062e\u0637\u0648\u0628\u0629","Wedding and engagement decor"],["\u062a\u0646\u0633\u064a\u0642 \u0648\u0631\u062f \u0648\u0628\u0648\u0641\u064a\u0647 \u0645\u0646\u0627\u0633\u0628\u0627\u062a","Flowers and buffet styling"]],
 cake:[["\u062a\u0648\u0631\u062a \u0648\u062d\u0644\u0648\u064a\u0627\u062a \u0645\u0646\u0627\u0633\u0628\u0627\u062a","Celebration cakes and desserts"],["\u0645\u062e\u0628\u0648\u0632\u0627\u062a \u0648\u0645\u0639\u062c\u0646\u0627\u0627 \u0641\u0627\u062e\u0631\u0629","Luxury baked goods and pastries"],["\u062d\u0644\u0648\u064a\u0627\u062a \u0634\u0631\u0642\u064a\u0629 \u0648\u063a\u0631\u0628\u064a\u0629","Oriental and western desserts"]],
 fit:[["\u062a\u062f\u0631\u064a\u0628 \u0644\u064a\u0627\u0642\u0629 \u0644\u0644\u0631\u062c\u0627\u0644","Fitness coaching for men"],["\u062a\u0645\u0627\u0631\u064a\u0646 \u0642\u0648\u0629 \u0648\u0628\u0646\u0627\u0621 \u0639\u0636\u0644\u0627\u062a","Strength and muscle building"],["\u0628\u0631\u0646\u0627\u0645\u062c \u062a\u0645\u0631\u064a\u0646 \u0645\u0646\u0632\u0644\u064a \u0644\u0644\u0631\u062c\u0627\u0644","Home workout program for men"]],
 wood:[["\u0646\u062c\u0627\u0631\u0629 \u0623\u062b\u0627\u062b \u0639\u0645\u0648\u0644\u0629","Custom furniture carpentry"],["\u062a\u0634\u0637\u064a\u0628 \u0648\u062a\u0631\u0643\u064a\u0628 \u0645\u0637\u0627\u0628\u062e \u062e\u0634\u0628","Wooden kitchen finishing"],["\u0623\u0639\u0645\u0627\u0644 \u0646\u062c\u0627\u0631\u0629 \u0648\u062f\u064a\u0643\u0648\u0631 \u062e\u0634\u0628","Carpentry and wood decor"]],
 plumb:[["\u0635\u064a\u0627\u0646\u0629 \u0633\u0628\u0627\u0643\u0629 \u0648\u0625\u0635\u0644\u0627\u062d \u062a\u0633\u0631\u064a\u0628\u0627\u062a","Plumbing maintenance and leaks"],["\u062a\u0623\u0633\u064a\u0633 \u0648\u062a\u0634\u0637\u064a\u0628 \u062d\u0645\u0627\u0645\u0627\u062a","Bathroom installation and finishing"],["\u062a\u0631\u0643\u064a\u0628 \u0623\u0637\u0642\u0645 \u0648\u062e\u0644\u0627\u0637\u0627\u062a \u062d\u0645\u0627\u0645","Bathroom fittings and mixers"]],
 law:[["\u0627\u0633\u062a\u0634\u0627\u0631\u0627\u062a \u0642\u0627\u0646\u0648\u0646\u064a\u0629 \u0644\u0644\u0634\u0631\u0643\u0627\u062a","Legal consultations for companies"],["\u0645\u0631\u0627\u062c\u0639\u0629 \u0648\u062a\u0648\u0642\u064a\u0639 \u0639\u0642\u0648\u062f","Contract review and signing"],["\u062a\u0623\u0633\u064a\u0633 \u0634\u0631\u0643\u0627\u062a \u0648\u0627\u0639\u062a\u0645\u0627\u062f \u0645\u0633\u062a\u0646\u062f\u0627\u062a","Company formation and documents"]],
};
// 32 different covers, none repeated
const COVERS = ["1557804506-669a67965ba0","1522071820081-009f0129c71c","1431540015161-0bf868a2d407","1493723843671-1d655e66ac1c","1504868584819-f8e8b4b6d7e3","1561070791-2526d30994b5","1572044162444-ad60f128bdea","1586717791821-3f44a563fa4c","1461749280684-dccba630e2f6","1550439062-609e1531270e","1517180102446-f3ece451e9d8","1502920917128-1aa500764cbd","1493863641943-9b68992a8d07","1516035069371-29a1b244cc32","1478146896981-b80fe463b330","1464366400600-7168b8af9bc3","1513151233558-d860c5398176","1533174072545-7a4b6a7a6c3a","1558961363-fa8fdf82db35","1509440159596-0249088772ff","1517433670267-08bbd4be890f","1574680096145-d05b474e2155","1583454110551-21f2fa2afe61","1517963879433-6ad2b056d712","1504148455328-c376907d081c","1530124566582-a618bc2615dc","1416879595882-3373a0480b5b","1585704032915-c3400ca199e7","1556911220-e15b29be8c8f","1607472586893-edb57bdc0e39","1589829545856-d10d557cf95f","1423666639041-f56000c27a9a"];
const img = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=85`;
const D = (t) => t + ". \u0634\u063a\u0644 \u0645\u062a\u0642\u0646 \u0648\u062a\u0648\u0627\u0635\u0644 \u0648\u0627\u0636\u062d \u0648\u062a\u0633\u0644\u064a\u0645 \u0641\u064a \u0627\u0644\u0645\u0639\u0627\u062f. \u0627\u0644\u0641\u0644\u0648\u0633 \u0645\u062d\u062c\u0648\u0632\u0629 \u0641\u064a \u0627\u0644\u0636\u0645\u0627\u0646 \u0648\u0645\u0628\u062a\u062a\u062d\u0631\u0631\u0634 \u063a\u064a\u0631 \u0644\u0645\u0627 \u062a\u0623\u0643\u062f \u0627\u0644\u0627\u0633\u062a\u0644\u0627\u0645.";
const DE = (t) => t + ". Careful work, clear communication, on-time delivery. Money stays in escrow until you confirm receipt.";
await mongoose.connect(uri);
const db = mongoose.connection, col = db.collection("services");
const providers = await db.collection("users").find({ role: "provider" }).toArray();
if (!providers.length) { console.error("Seed users first."); process.exit(1); }
// DELETE every card that has a video, plus any previous reel titles. Nothing old stays.
const del = await col.deleteMany({ $or: [{ "media.kind": "video" }, { "i18n.en.title": { $in: Object.values(T).flat().map((t) => t[1]) } }] });
console.log("Deleted old video cards:", del.deletedCount);
const rows = [], cats = Object.keys(T);
for (let i = 0; i < 5; i++) for (const cat of cats) if (T[cat][i]) rows.push([cat, T[cat][i], V[cat][i]]);
console.log("New videos:", rows.length, "| unique videos:", new Set(rows.map((r) => r[2])).size, "| unique covers:", new Set(COVERS).size);
const now = Date.now();
await col.insertMany(rows.map(([cat, [ar, en], url], i) => {
  const vid = url.match(/video-files\/(\d+)\//)[1]; const c = `https://images.pexels.com/videos/${vid}/free-video-${vid}.jpg?auto=compress&cs=tinysrgb&w=900`, type = ["social","design","dev","law"].includes(cat) ? "digital" : "onsite";
  const audio = `https://www.soundhelix.com/examples/mp3/SoundHelix-Song-${(i % 16) + 1}.mp3`;
  return {
    i18n: { ar: { title: ar, description: D(ar) }, en: { title: en, description: DE(en) } },
    title: ar, description: D(ar), categories: [cat], owner: providers[i % providers.length]._id,
    priceType: "fixed", price: 700 + (i * 137) % 4200, serviceType: type,
    location: { type: "Point", coordinates: [31.2357 + (i % 7) * 0.01, 30.0444 + (i % 5) * 0.01], addressString: type === "onsite" ? "Cairo" : "" },
    images: [{ url: c, public_id: `reelnew-${i}` }], tags: [cat], ordersCount: 6 + (i * 5) % 70,
    averageRating: Math.round((4.6 + (i % 5) * 0.1) * 10) / 10, reviewsCount: 8 + (i * 4) % 50,
    isActive: true, viewsCount: 150 + (i * 131) % 2600, edited: false, lang: "ar",
    media: [{ kind: "image", name: en, url: c }, { kind: "video", name: en, url: url + "#poster=" + encodeURIComponent(c) + "&audio=" + encodeURIComponent(audio) }],
    hiddenByBan: false, createdAt: new Date(now - i * 36e5), updatedAt: new Date(now - i * 36e5),
  };
}));
const total = await col.countDocuments({ "media.kind": "video" });
console.log("Inserted:", rows.length, "| video cards in DB now:", total);
await mongoose.disconnect();
console.log("Done.");


