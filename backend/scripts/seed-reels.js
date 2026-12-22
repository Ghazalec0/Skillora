import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
if (!uri) { console.error("Mongo URI not found"); process.exit(1); }
const img = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=85`;
const vid = (u, c) => `${u}#poster=${encodeURIComponent(c)}`;
const P = (id, f) => `https://videos.pexels.com/video-files/${id}/${f}`;
const V = {
  design: P(6912052, "6912052-sd_360_640_25fps.mp4"), dev: P(5377696, "5377696-sd_360_640_25fps.mp4"),
  photo: P(5874503, "5874503-sd_506_960_30fps.mp4"), food: P(6419986, "6419986-sd_360_640_30fps.mp4"),
  wedding: P(6551823, "6551823-sd_506_960_25fps.mp4"), party: P(7826147, "7826147-sd_360_640_30fps.mp4"),
  cake: P(4686840, "4686840-sd_506_960_25fps.mp4"), cup: P(7351675, "7351675-sd_506_960_30fps.mp4"),
  wcake: P(6206282, "6206282-sd_360_640_25fps.mp4"), bar: P(4859732, "4859732-sd_640_360_25fps.mp4"),
  bench: P(6389825, "6389825-sd_640_360_25fps.mp4"), raise: P(6293119, "6293119-sd_960_506_25fps.mp4"),
};
const D = (t) => t + ". \u0634\u063a\u0644 \u0645\u062a\u0642\u0646 \u0648\u062a\u0648\u0627\u0635\u0644 \u0648\u0627\u0636\u062d \u0648\u062a\u0633\u0644\u064a\u0645 \u0641\u064a \u0627\u0644\u0645\u0639\u0627\u062f. \u0627\u0644\u0641\u0644\u0648\u0633 \u0645\u062d\u062c\u0648\u0632\u0629 \u0641\u064a \u0627\u0644\u0636\u0645\u0627\u0646 \u0648\u0645\u0628\u062a\u062a\u062d\u0631\u0631\u0634 \u063a\u064a\u0631 \u0644\u0645\u0627 \u062a\u0623\u0643\u062f \u0627\u0644\u0627\u0633\u062a\u0644\u0627\u0645.";
const DE = (t) => t + ". Careful work, clear communication, on-time delivery. Money stays in escrow until you confirm receipt.";
// [cat, ar, en, price, photo, videoKey, type]
const S = [
 ["social","\u0625\u062f\u0627\u0631\u0629 \u0625\u0639\u0644\u0627\u0646\u0627\u062a \u062c\u0648\u062c\u0644 \u0644\u0632\u064a\u0627\u062f\u0629 \u0627\u0644\u0645\u0628\u064a\u0639\u0627\u062a","Google Ads management to grow sales",3000,"1460925895917-afdab827c52f","dev","digital"],
 ["social","\u062a\u0635\u0648\u064a\u0631 \u0631\u064a\u0644\u0632 \u0645\u0646\u062a\u062c\u0627\u062a \u0644\u0635\u0641\u062d\u062a\u0643 \u0628\u0627\u0644\u0645\u0648\u0628\u0627\u064a\u0644","Product reels shot for your page",1500,"1611926653458-09294b3142bf","photo","digital"],
 ["design","\u0631\u0633\u0645 \u0644\u0648\u062c\u0648 \u064a\u062f\u0648\u064a \u0645\u0646 \u0627\u0644\u0627\u0633\u0643\u062a\u0634 \u0644\u0644\u062a\u0646\u0641\u064a\u0630","Hand-drawn logo from sketch to final",1400,"1558655146-9f40138edfeb","design","digital"],
 ["design","\u062a\u0635\u0645\u064a\u0645 \u0628\u0648\u0633\u062a\u0627\u062a \u0633\u0648\u0634\u064a\u0627\u0644 \u0645\u064a\u062f\u064a\u0627 \u0645\u062a\u062d\u0631\u0643\u0629","Animated social media post designs",1100,"1561070791-2526d30994b5","design","digital"],
 ["dev","\u0628\u0631\u0645\u062c\u0629 \u0645\u0648\u0642\u0639\u0643 \u0645\u0646 \u0627\u0644\u0635\u0641\u0631 \u0644\u0627\u064a\u0641","Building your website from scratch, live",4500,"1499951360447-b19be8fe80f5","dev","digital"],
 ["dev","\u062a\u0637\u0648\u064a\u0631 \u062a\u0637\u0628\u064a\u0642 \u0645\u0648\u0628\u0627\u064a\u0644 \u062e\u0637\u0648\u0629 \u0628\u062e\u0637\u0648\u0629","Mobile app development step by step",9000,"1512941937669-90a1b58e7e9c","dev","digital"],
 ["photo","\u062c\u0644\u0633\u0629 \u062a\u0635\u0648\u064a\u0631 \u0628\u0648\u0631\u062a\u0631\u064a\u0647 \u0627\u062d\u062a\u0631\u0627\u0641\u064a\u0629","Professional portrait photo session",1300,"1502920917128-1aa500764cbd","photo","onsite"],
 ["photo","\u062a\u0635\u0648\u064a\u0631 \u0623\u0641\u0631\u0627\u062d \u0633\u064a\u0646\u0645\u0627\u0626\u064a \u0642\u0635\u064a\u0631","Short cinematic wedding film",6000,"1519741497674-611481863552","wedding","onsite"],
 ["event","\u062f\u064a\u0643\u0648\u0631 \u0639\u064a\u062f \u0645\u064a\u0644\u0627\u062f \u0623\u0637\u0641\u0627\u0644 \u0628\u0627\u0644\u0628\u0627\u0644\u0648\u0646\u0627\u062a","Kids birthday balloon decor",2800,"1530103862676-de8c9debad1d","party","onsite"],
 ["event","\u062a\u0646\u0633\u064a\u0642 \u0648\u0631\u062f \u0648\u062f\u064a\u0643\u0648\u0631 \u062e\u0637\u0648\u0628\u0629","Engagement flowers and decor styling",5500,"1511795409834-ef04bbd61622","party","onsite"],
 ["cake","\u062a\u0632\u064a\u064a\u0646 \u062a\u0648\u0631\u062a\u0629 \u0639\u064a\u062f \u0645\u064a\u0644\u0627\u062f \u0628\u0627\u0644\u0643\u0631\u064a\u0645\u0629","Birthday cake cream decorating",750,"1578985545062-69928b1d9587","cake","onsite"],
 ["cake","\u062a\u0634\u0643\u064a\u0644 \u0639\u062c\u064a\u0646\u0629 \u0633\u0643\u0631 \u0644\u0623\u0634\u0643\u0627\u0644 \u0643\u0631\u062a\u0648\u0646\u064a\u0629","Fondant cartoon figure modelling",950,"1486427944299-d1955d23e34d","cup","onsite"],
 ["fit","\u062a\u0645\u0631\u064a\u0646 \u0635\u062f\u0631 \u0628\u0627\u0644\u0628\u0627\u0631\u0628\u0644 \u0644\u0644\u0645\u0628\u062a\u062f\u0626\u064a\u0646","Barbell chest workout for beginners",1000,"1534438327276-14e5300c3a48","bar","digital"],
 ["fit","\u062a\u0645\u0631\u064a\u0646 \u0623\u0643\u062a\u0627\u0641 \u0628\u0627\u0644\u062f\u0645\u0628\u0644 \u0641\u064a \u0627\u0644\u0628\u064a\u062a","Dumbbell shoulder workout at home",850,"1517963879433-6ad2b056d712","raise","digital"],
 ["wood","\u0646\u062c\u0627\u0631\u0629 \u0637\u0627\u0648\u0644\u0629 \u062e\u0634\u0628 \u0637\u0628\u064a\u0639\u064a","Natural wood table carpentry",4200,"1533090481720-856c3ea3c1f6","design","onsite"],
 ["wood","\u062a\u0631\u0643\u064a\u0628 \u0645\u0637\u0628\u062e \u062e\u0634\u0628 \u0639\u0645\u0648\u0644\u0629","Custom wooden kitchen installation",16000,"1556911220-bff31c812dba","food","onsite"],
 ["plumb","\u0635\u064a\u0627\u0646\u0629 \u062e\u0644\u0627\u0637\u0627\u062a \u0648\u062a\u0633\u0631\u064a\u0628\u0627\u062a \u062d\u0645\u0627\u0645","Bathroom mixer and leak maintenance",550,"1585704032915-c3400ca199e7","food","onsite"],
 ["plumb","\u062a\u0631\u0643\u064a\u0628 \u0633\u062e\u0627\u0646 \u0648\u0641\u0644\u0627\u062a\u0631 \u0645\u064a\u0627\u0647","Water heater and filters installation",700,"1584622650111-993a426fbf0a","photo","onsite"],
 ["law","\u0627\u0633\u062a\u0634\u0627\u0631\u0629 \u0642\u0627\u0646\u0648\u0646\u064a\u0629 \u0644\u062a\u0623\u0633\u064a\u0633 \u0634\u0631\u0643\u062a\u0643","Legal consultation to found your company",1800,"1505664194779-8beaceb93744","dev","digital"],
 ["law","\u0645\u0631\u0627\u062c\u0639\u0629 \u0639\u0642\u0648\u062f \u0634\u0631\u0627\u0643\u0629 \u0642\u0628\u0644 \u0627\u0644\u062a\u0648\u0642\u064a\u0639","Partnership contract review before signing",1600,"1454165804606-c3d57bc86b40","dev","digital"],
];
await mongoose.connect(uri);
const db = mongoose.connection, col = db.collection("services");
const providers = await db.collection("users").find({ role: "provider" }).toArray();
if (!providers.length) { console.error("Seed users first."); process.exit(1); }
// replace the home-training reel video (woman) with a barbell video and a clean cover
const cover = img("1534438327276-14e5300c3a48");
const upd = await col.updateMany(
  { "i18n.en.title": "Four-week home training plan with weekly check-ins" },
  [{ $set: { images: [{ url: cover, public_id: "extra-0" }], media: [
      { kind: "image", name: "Four-week home training plan with weekly check-ins", url: cover },
      { kind: "video", name: "Four-week home training plan with weekly check-ins", url: vid(V.bar, cover) } ] } }]);
console.log("Home training video replaced:", upd.modifiedCount);
let r = await col.deleteMany({ "i18n.en.title": { $in: S.map((s) => s[2]) } });
console.log("Removed old reels:", r.deletedCount);
const now = Date.now();
await col.insertMany(S.map(([cat, ar, en, price, photo, vk, type], i) => {
  const c = img(photo);
  return {
    i18n: { ar: { title: ar, description: D(ar) }, en: { title: en, description: DE(en) } },
    title: ar, description: D(ar), categories: [cat], owner: providers[i % providers.length]._id,
    priceType: "fixed", price, serviceType: type,
    location: { type: "Point", coordinates: [31.2357 + (i % 7) * 0.01, 30.0444 + (i % 5) * 0.01], addressString: type === "onsite" ? "Cairo" : "" },
    images: [{ url: c, public_id: `reel-${i}` }], tags: [cat], ordersCount: 6 + (i * 5) % 70,
    averageRating: Math.round((4.6 + (i % 5) * 0.1) * 10) / 10, reviewsCount: 8 + (i * 4) % 50,
    isActive: true, viewsCount: 150 + (i * 131) % 2600, edited: false, lang: "ar",
    media: [{ kind: "image", name: en, url: c }, { kind: "video", name: en, url: vid(V[vk], c) }],
    hiddenByBan: false, createdAt: new Date(now - i * 2 * 36e5), updatedAt: new Date(now - i * 2 * 36e5),
  };
}));
console.log(`Inserted ${S.length} reel services`);
await mongoose.disconnect();
console.log("Done.");
