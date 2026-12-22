import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
if (!uri) { console.error("Mongo URI not found"); process.exit(1); }
const img = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=85`;
const vid = (u, c) => `${u}#poster=${encodeURIComponent(c)}`;
const PHOTO = { wood:"1556911220-bff31c812dba", plumb:"1585704032915-c3400ca199e7", law:"1505664194779-8beaceb93744", event:"1511795409834-ef04bbd61622", design:"1558655146-9f40138edfeb", dev:"1499951360447-b19be8fe80f5", photo:"1523275335684-37898b6baf30", cake:"1578985545062-69928b1d9587", social:"1611926653458-09294b3142bf", fit:"1534438327276-14e5300c3a48" };
const D = (t) => t + ". \u0634\u063a\u0644 \u0645\u062a\u0642\u0646 \u0648\u062a\u0648\u0627\u0635\u0644 \u0648\u0627\u0636\u062d \u0648\u062a\u0633\u0644\u064a\u0645 \u0641\u064a \u0627\u0644\u0645\u0639\u0627\u062f. \u0627\u0644\u0641\u0644\u0648\u0633 \u0645\u062d\u062c\u0648\u0632\u0629 \u0641\u064a \u0627\u0644\u0636\u0645\u0627\u0646 \u0648\u0645\u0628\u062a\u062a\u062d\u0631\u0631\u0634 \u063a\u064a\u0631 \u0644\u0645\u0627 \u062a\u0623\u0643\u062f \u0627\u0644\u0627\u0633\u062a\u0644\u0627\u0645.";
const DE = (t) => t + ". Careful work, clear communication, on-time delivery. Money stays in escrow until you confirm receipt.";
const OLD = ["Google Ads management to grow sales","Product reels shot for your page","Hand-drawn logo from sketch to final","Animated social media post designs","Building your website from scratch, live","Mobile app development step by step","Professional portrait photo session","Short cinematic wedding film","Kids birthday balloon decor","Engagement flowers and decor styling","Birthday cake cream decorating","Fondant cartoon figure modelling","Barbell chest workout for beginners","Dumbbell shoulder workout at home","Natural wood table carpentry","Custom wooden kitchen installation","Bathroom mixer and leak maintenance","Water heater and filters installation","Legal consultation to found your company","Partnership contract review before signing"];
// [cat, ar, en, price, unique video url, type]
const S = [
 ["wood","\u0646\u062c\u0627\u0631\u0629 \u0623\u062b\u0627\u062b \u0639\u0645\u0648\u0644\u0629 \u0641\u064a \u0627\u0644\u0648\u0631\u0634\u0629","Custom furniture carpentry in the workshop",5200,"https://videos.pexels.com/video-files/4480575/4480575-hd_1920_1080_30fps.mp4","onsite"],
 ["wood","\u062a\u0634\u0637\u064a\u0628 \u062e\u0634\u0628 \u0637\u0628\u064a\u0639\u064a \u0648\u062a\u0644\u0645\u064a\u0639","Natural wood finishing and polishing",3400,"https://videos.pexels.com/video-files/7482652/7482652-hd_1366_720_25fps.mp4","onsite"],
 ["wood","\u062a\u0631\u0643\u064a\u0628 \u0645\u0637\u0628\u062e \u0645\u0648\u062f\u0631\u0646 \u062e\u0637\u0648\u0629 \u0628\u062e\u0637\u0648\u0629","Modern kitchen installation step by step",17500,"https://videos.pexels.com/video-files/3571264/3571264-hd_1920_1080_30fps.mp4","onsite"],
 ["plumb","\u0635\u064a\u0627\u0646\u0629 \u0633\u0628\u0627\u0643\u0629 \u0648\u0625\u0635\u0644\u0627\u062d \u062a\u0633\u0631\u064a\u0628","Plumbing maintenance and leak repair",600,"https://videos.pexels.com/video-files/9890450/9890450-hd_1280_720_30fps.mp4","onsite"],
 ["plumb","\u062a\u0623\u0633\u064a\u0633 \u0645\u0648\u0627\u0633\u064a\u0631 \u062d\u0645\u0627\u0645 \u062c\u062f\u064a\u062f","New bathroom pipe installation",6800,"https://videos.pexels.com/video-files/7584762/7584762-uhd_2560_1440_25fps.mp4","onsite"],
 ["plumb","\u062a\u0631\u0643\u064a\u0628 \u0623\u0637\u0642\u0645 \u062d\u0645\u0627\u0645 \u062d\u062f\u064a\u062b\u0629","Modern bathroom fittings installation",1900,"https://videos.pexels.com/video-files/8853520/8853520-hd_720_1280_24fps.mp4","onsite"],
 ["law","\u0627\u0633\u062a\u0634\u0627\u0631\u0629 \u0642\u0627\u0646\u0648\u0646\u064a\u0629 \u0641\u064a \u0627\u0644\u0645\u0643\u062a\u0628","Legal consultation at the office",1500,"https://videos.pexels.com/video-files/2818546/2818546-uhd_2560_1440_24fps.mp4","digital"],
 ["law","\u062a\u0648\u0642\u064a\u0639 \u0639\u0642\u0648\u062f \u0648\u0627\u0639\u062a\u0645\u0627\u062f \u0645\u0633\u062a\u0646\u062f\u0627\u062a","Contract signing and document approval",1200,"https://videos.pexels.com/video-files/7841860/7841860-hd_1280_720_30fps.mp4","digital"],
 ["law","\u062c\u0644\u0633\u0629 \u0627\u0633\u062a\u0634\u0627\u0631\u0629 \u0645\u062d\u0627\u0645\u0627\u0629 \u0623\u0648\u0646\u0644\u0627\u064a\u0646","Online legal consultation session",900,"https://videos.pexels.com/video-files/8115965/8115965-uhd_2560_1440_25fps.mp4","digital"],
 ["event","\u062a\u062d\u0636\u064a\u0631 \u0642\u0647\u0648\u0629 \u0645\u062e\u062a\u0635\u0629 \u0644\u0627\u062a\u064a\u0647 \u0622\u0631\u062a","Specialty coffee and latte art",800,"https://videos.pexels.com/video-files/4109361/4109361-hd_1920_1080_25fps.mp4","onsite"],
 ["event","\u062a\u0634\u063a\u064a\u0644 \u0643\u0627\u0641\u064a\u0647 \u0648\u062a\u062f\u0631\u064a\u0628 \u0628\u0627\u0631\u064a\u0633\u062a\u0627","Cafe operation and barista training",4500,"https://videos.pexels.com/video-files/3028991/3028991-hd_1920_1080_25fps.mp4","onsite"],
 ["design","\u0631\u0633\u0645 \u0631\u0642\u0645\u064a \u0639\u0644\u0649 \u0627\u0644\u062a\u0627\u0628\u0644\u062a","Digital drawing on tablet",1300,"https://videos.pexels.com/video-files/3875076/3875076-sd_360_640_30fps.mp4","digital"],
 ["design","\u062a\u0635\u0645\u064a\u0645 \u0648\u0627\u062c\u0647\u0627\u062a \u062a\u0637\u0628\u064a\u0642\u0627\u062a UI","App UI interface design",3800,"https://videos.pexels.com/video-files/9694443/9694443-hd_1920_1080_25fps.mp4","digital"],
 ["design","\u0645\u0648\u0646\u062a\u0627\u062c \u0641\u064a\u062f\u064a\u0648 \u0627\u062d\u062a\u0631\u0627\u0641\u064a","Professional video editing",1600,"https://videos.pexels.com/video-files/18324241/18324241-sd_640_360_30fps.mp4","digital"],
 ["dev","\u0628\u0631\u0645\u062c\u0629 \u0643\u0648\u062f \u0644\u0627\u064a\u0641 \u0645\u0646 \u0627\u0644\u0644\u0627\u0628\u062a\u0648\u0628","Live coding from the laptop",4200,"https://videos.pexels.com/video-files/5495899/5495899-sd_360_640_30fps.mp4","digital"],
 ["dev","\u062a\u0637\u0648\u064a\u0631 \u0648\u064a\u0628 \u0648\u0627\u062e\u062a\u0628\u0627\u0631 \u0627\u0644\u0645\u0648\u0642\u0639","Web development and site testing",5600,"https://videos.pexels.com/video-files/6804123/6804123-sd_960_506_25fps.mp4","digital"],
 ["dev","\u0627\u062c\u062a\u0645\u0627\u0639 \u0641\u0631\u064a\u0642 \u0628\u0631\u0645\u062c\u0629 \u0648\u0645\u0631\u0627\u062c\u0639\u0629 \u0643\u0648\u062f","Dev team meeting and code review",7000,"https://videos.pexels.com/video-files/6964235/6964235-sd_640_360_25fps.mp4","digital"],
 ["photo","\u062a\u0635\u0648\u064a\u0631 \u0627\u0633\u062a\u0648\u062f\u064a\u0648 \u0628\u0625\u0636\u0627\u0621\u0629 \u0627\u062d\u062a\u0631\u0627\u0641\u064a\u0629","Studio photography with pro lighting",2100,"https://videos.pexels.com/video-files/7206150/7206150-hd_1280_720_25fps.mp4","onsite"],
 ["photo","\u062c\u0644\u0633\u0629 \u062a\u0635\u0648\u064a\u0631 \u0623\u0632\u064a\u0627\u0621 \u0631\u062c\u0627\u0644\u064a","Mens fashion photo session",2600,"https://videos.pexels.com/video-files/3917702/3917702-sd_506_960_25fps.mp4","onsite"],
 ["photo","\u062a\u0635\u0648\u064a\u0631 \u0645\u0646\u062a\u062c\u0627\u062a \u0644\u0644\u0645\u062a\u0627\u062c\u0631","Product photography for stores",1700,"https://videos.pexels.com/video-files/2278095/2278095-hd_1280_720_25fps.mp4","digital"],
 ["cake","\u062e\u0628\u0632 \u0648\u062a\u0632\u064a\u064a\u0646 \u062d\u0644\u0648\u064a\u0627\u062a \u0641\u0627\u062e\u0631\u0629","Baking and decorating luxury desserts",1100,"https://videos.pexels.com/video-files/6516822/6516822-hd_1280_720_30fps.mp4","onsite"],
 ["cake","\u062a\u062d\u0636\u064a\u0631 \u0643\u0631\u0648\u0627\u0633\u0648\u0646 \u0648\u0645\u062e\u0628\u0648\u0632\u0627\u062a \u0641\u0631\u0646\u0633\u064a\u0629","Croissants and French pastries",900,"https://videos.pexels.com/video-files/2832316/2832316-hd_1920_1080_30fps.mp4","onsite"],
 ["cake","\u062a\u0648\u0631\u062a\u0629 \u0627\u062d\u062a\u0641\u0627\u0644\u0627\u062a \u0628\u0644\u0645\u0633\u0629 \u0634\u064a\u0641","Celebration cake with a chef touch",1400,"https://videos.pexels.com/video-files/5660584/5660584-sd_960_506_30fps.mp4","onsite"],
 ["social","\u0627\u062c\u062a\u0645\u0627\u0639 \u062a\u0633\u0648\u064a\u0642 \u0648\u062a\u062d\u0644\u064a\u0644 \u0646\u062a\u0627\u0626\u062c","Marketing meeting and results analysis",3200,"https://videos.pexels.com/video-files/7692918/7692918-sd_640_360_25fps.mp4","digital"],
 ["social","\u0639\u0631\u0636 \u062e\u0637\u0629 \u062a\u0633\u0648\u064a\u0642\u064a\u0629 \u0644\u0644\u0639\u0645\u064a\u0644","Presenting a marketing plan to the client",2800,"https://videos.pexels.com/video-files/7692858/7692858-sd_640_360_25fps.mp4","digital"],
 ["social","\u0625\u062f\u0627\u0631\u0629 \u062d\u0645\u0644\u0627\u062a \u0633\u0648\u0634\u064a\u0627\u0644 \u0645\u064a\u062f\u064a\u0627","Social media campaign management",3600,"https://videos.pexels.com/video-files/6930654/6930654-sd_360_640_25fps.mp4","digital"],
 ["event","\u062a\u0646\u0633\u064a\u0642 \u0648\u0631\u062f \u0644\u062d\u0641\u0644\u0627\u062a \u0627\u0644\u0632\u0641\u0627\u0641","Wedding flower arrangements",4800,"https://videos.pexels.com/video-files/7857042/7857042-sd_360_640_24fps.mp4","onsite"],
 ["event","\u062f\u064a\u0643\u0648\u0631 \u0642\u0627\u0639\u0629 \u0641\u0631\u062d \u0641\u0627\u062e\u0631\u0629","Luxury wedding hall decor",12000,"https://videos.pexels.com/video-files/7762075/7762075-hd_1920_1080_25fps.mp4","onsite"],
 ["event","\u062a\u062c\u0647\u064a\u0632 \u0637\u0627\u0648\u0644\u0627\u062a \u0645\u0646\u0627\u0633\u0628\u0627\u062a","Event table setup and styling",3900,"https://videos.pexels.com/video-files/8848960/8848960-sd_360_640_30fps.mp4","onsite"],
 ["fit","\u062a\u0645\u0631\u064a\u0646 \u0642\u0648\u0629 \u0628\u0627\u0644\u0628\u0627\u0631\u0628\u0644","Barbell strength training",1200,"https://videos.pexels.com/video-files/4761711/4761711-hd_1920_1080_25fps.mp4","onsite"],
 ["fit","\u062a\u0645\u0631\u064a\u0646 \u0643\u0631\u0648\u0633 \u0641\u064a\u062a \u0645\u0643\u062b\u0641","Intense crossfit training",1100,"https://videos.pexels.com/video-files/3196428/3196428-sd_640_360_25fps.mp4","onsite"],
 ["fit","\u0625\u062d\u0645\u0627\u0621 \u0648\u062a\u0645\u0627\u0631\u064a\u0646 \u0645\u0631\u0648\u0646\u0629 \u0644\u0644\u0631\u062c\u0627\u0644","Warm-up and mobility for men",700,"https://videos.pexels.com/video-files/6697837/6697837-sd_640_360_25fps.mp4","digital"],
 ["social","\u062a\u0635\u0648\u064a\u0631 \u0645\u062d\u062a\u0648\u0649 \u0628\u0627\u0644\u0645\u0648\u0628\u0627\u064a\u0644 \u0644\u0635\u0641\u062d\u062a\u0643","Phone content shooting for your page",1400,"https://videos.pexels.com/video-files/5377684/5377684-sd_506_960_25fps.mp4","digital"],
 ["social","\u0625\u062f\u0627\u0631\u0629 \u0635\u0641\u062d\u0627\u062a \u0645\u0646 \u0627\u0644\u0645\u0648\u0628\u0627\u064a\u0644","Managing pages from your phone",2200,"https://videos.pexels.com/video-files/3205917/3205917-hd_1920_1080_25fps.mp4","digital"],
 ["social","\u062a\u062d\u0644\u064a\u0644 \u0628\u064a\u0627\u0646\u0627\u062a \u0627\u0644\u062a\u0633\u0648\u064a\u0642 \u0627\u0644\u0631\u0642\u0645\u064a","Digital marketing data analysis",3400,"https://videos.pexels.com/video-files/6774633/6774633-hd_1920_1080_30fps.mp4","digital"],
];
await mongoose.connect(uri);
const db = mongoose.connection, col = db.collection("services");
const providers = await db.collection("users").find({ role: "provider" }).toArray();
if (!providers.length) { console.error("Seed users first."); process.exit(1); }
let r = await col.deleteMany({ "i18n.en.title": { $in: [...OLD, ...S.map((s) => s[2])] } });
console.log("Removed old reel services:", r.deletedCount);
// strip any repeated video from the remaining cards: first card keeps it, duplicates lose the video
const all = await col.find({}).sort({ createdAt: 1 }).toArray();
const seen = new Set(S.map((s) => s[4])); let stripped = 0;
for (const doc of all) {
  const media = doc.media || [], kept = [];
  for (const m of media) {
    if (m.kind === "video") { const base = String(m.url).split("#")[0]; if (seen.has(base)) { stripped++; continue; } seen.add(base); }
    kept.push(m);
  }
  if (kept.length !== media.length) await col.updateOne({ _id: doc._id }, { $set: { media: kept } });
}
console.log("Duplicate videos stripped:", stripped);
const now = Date.now();
await col.insertMany(S.map(([cat, ar, en, price, url, type], i) => {
  const c = img(PHOTO[cat]);
  return {
    i18n: { ar: { title: ar, description: D(ar) }, en: { title: en, description: DE(en) } },
    title: ar, description: D(ar), categories: [cat], owner: providers[i % providers.length]._id,
    priceType: "fixed", price, serviceType: type,
    location: { type: "Point", coordinates: [31.2357 + (i % 7) * 0.01, 30.0444 + (i % 5) * 0.01], addressString: type === "onsite" ? "Cairo" : "" },
    images: [{ url: c, public_id: `reel2-${i}` }], tags: [cat], ordersCount: 6 + (i * 5) % 70,
    averageRating: Math.round((4.6 + (i % 5) * 0.1) * 10) / 10, reviewsCount: 8 + (i * 4) % 50,
    isActive: true, viewsCount: 150 + (i * 131) % 2600, edited: false, lang: "ar",
    media: [{ kind: "image", name: en, url: c }, { kind: "video", name: en, url: vid(url, c) }],
    hiddenByBan: false, createdAt: new Date(now - i * 2 * 36e5), updatedAt: new Date(now - i * 2 * 36e5),
  };
}));
console.log(`Inserted ${S.length} unique reel services`);
await mongoose.disconnect();
console.log("Done.");
