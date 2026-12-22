import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
if (!uri) { console.error("Mongo URI not found in backend/.env"); process.exit(1); }
const img = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=85`;
const vid = (url, cover) => `${url}#poster=${encodeURIComponent(cover)}`;
const DESC_AR = (t) => t + ". \u0634\u063a\u0644 \u0645\u062a\u0642\u0646 \u0648\u062a\u0648\u0627\u0635\u0644 \u0648\u0627\u0636\u062d \u0637\u0648\u0644 \u0627\u0644\u062a\u0646\u0641\u064a\u0630 \u0648\u062a\u0633\u0644\u064a\u0645 \u0641\u064a \u0627\u0644\u0645\u0639\u0627\u062f \u0627\u0644\u0645\u062a\u0641\u0642 \u0639\u0644\u064a\u0647. \u0627\u0644\u0641\u0644\u0648\u0633 \u0645\u062d\u062c\u0648\u0632\u0629 \u0641\u064a \u0627\u0644\u0636\u0645\u0627\u0646 \u0648\u0645\u0628\u062a\u062a\u062d\u0631\u0631\u0634 \u063a\u064a\u0631 \u0644\u0645\u0627 \u062a\u0623\u0643\u062f \u0627\u0644\u0627\u0633\u062a\u0644\u0627\u0645. \u0627\u0628\u0639\u062a\u0644\u064a \u062a\u0641\u0627\u0635\u064a\u0644\u0643 \u0648\u0647\u0646\u0628\u062f\u0623 \u0639\u0644\u0649 \u0637\u0648\u0644.";
const DESC_EN = (t) => t + ". Careful work, clear communication, delivery on the agreed date. Your money stays in escrow until you confirm receipt. Send me your details and we start right away.";
// [cat, ar, en, price, photo, video, type]
const SERVICES = [
  ["fit","\u062e\u0637\u0629 \u062a\u062f\u0631\u064a\u0628 \u0645\u0646\u0632\u0644\u064a 4 \u0623\u0633\u0627\u0628\u064a\u0639 \u0628\u0645\u062a\u0627\u0628\u0639\u0629 \u0623\u0633\u0628\u0648\u0639\u064a\u0629","Four-week home training plan with weekly check-ins",900,"1517963879433-6ad2b056d712","https://videos.pexels.com/video-files/11121740/11121740-sd_640_360_30fps.mp4","digital"],
  ["fit","\u062a\u062f\u0631\u064a\u0628 \u0634\u062e\u0635\u064a \u0641\u064a \u0627\u0644\u062c\u064a\u0645: \u0628\u0646\u0627\u0621 \u0639\u0636\u0644\u0627\u062a \u0648\u0642\u0648\u0629","Personal gym coaching: muscle and strength building",2400,"1534438327276-14e5300c3a48","https://videos.pexels.com/video-files/6797051/6797051-sd_640_360_30fps.mp4","onsite"],
  ["social","\u0625\u062f\u0627\u0631\u0629 \u0635\u0641\u062d\u0627\u062a \u0633\u0648\u0634\u064a\u0627\u0644 \u0645\u064a\u062f\u064a\u0627 \u0634\u0647\u0631 \u0643\u0627\u0645\u0644: \u0645\u062d\u062a\u0648\u0649 \u0648\u0631\u062f\u0648\u062f \u0648\u062a\u0642\u0627\u0631\u064a\u0631","Full social media management for a month: content, replies and reports",3500,"1611926653458-09294b3142bf","","digital"],
  ["social","\u0625\u0639\u0644\u0627\u0646\u0627\u062a \u0645\u0645\u0648\u0644\u0629 \u0641\u064a\u0633\u0628\u0648\u0643 \u0648\u0625\u0646\u0633\u062a\u062c\u0631\u0627\u0645 \u0628\u0627\u0633\u062a\u0647\u062f\u0627\u0641 \u062f\u0642\u064a\u0642 \u0648\u062a\u0642\u0631\u064a\u0631 \u0646\u062a\u0627\u0626\u062c","Facebook and Instagram ads with precise targeting and results report",2500,"1460925895917-afdab827c52f","","digital"],
  ["social","\u062e\u0637\u0629 \u0645\u062d\u062a\u0648\u0649 \u0634\u0647\u0631\u064a\u0629 \u0644\u0628\u0631\u0627\u0646\u062f\u0643: \u0623\u0641\u0643\u0627\u0631 \u0648\u062c\u062f\u0648\u0644\u0629 \u0648\u0643\u0627\u0628\u0634\u0646\u0627\u062a \u062c\u0627\u0647\u0632\u0629","Monthly content plan for your brand: ideas, schedule and ready captions",1800,"1432888622747-4eb9a8efeb07","","digital"],
  ["social","\u062a\u062d\u0633\u064a\u0646 \u0645\u062d\u0631\u0643\u0627\u062a \u0627\u0644\u0628\u062d\u062b SEO \u0644\u062a\u0635\u062f\u0631 \u062c\u0648\u062c\u0644 \u0648\u0632\u064a\u0627\u062f\u0629 \u0627\u0644\u0632\u064a\u0627\u0631\u0627\u062a","SEO to rank on Google and grow your traffic",4000,"1571171637578-41bc2dd41cd2","","digital"],
  ["social","\u0643\u062a\u0627\u0628\u0629 \u0645\u062d\u062a\u0648\u0649 \u062a\u0633\u0648\u064a\u0642\u064a \u064a\u0628\u064a\u0639: \u0648\u0635\u0641 \u0645\u0646\u062a\u062c\u0627\u062a \u0648\u0635\u0641\u062d\u0627\u062a \u0647\u0628\u0648\u0637","Marketing copy that sells: product descriptions and landing pages",1200,"1455390582262-044cdead277a","","digital"],
  ["social","\u0645\u0648\u0646\u062a\u0627\u062c \u0631\u064a\u0644\u0632 \u0627\u062d\u062a\u0631\u0627\u0641\u064a: \u0642\u0635 \u0648\u062a\u0631\u062c\u0645\u0629 \u0648\u0645\u0624\u062b\u0631\u0627\u062a \u062a\u062c\u0630\u0628 \u0627\u0644\u0645\u0634\u0627\u0647\u062f","Professional reels editing: cuts, captions and effects that hook viewers",900,"1574717024653-61fd2cf4d44d","","digital"],
  ["design","\u062a\u0635\u0645\u064a\u0645 \u0647\u0648\u064a\u0629 \u0628\u0635\u0631\u064a\u0629 \u0644\u0628\u0631\u0627\u0646\u062f \u0645\u0644\u0627\u0628\u0633 \u0634\u0628\u0627\u0628\u064a","Brand identity design for a youth clothing brand",2200,"1441986300917-64674bd600d8","","digital"],
  ["dev","\u0628\u0631\u0645\u062c\u0629 \u062f\u0627\u0634\u0628\u0648\u0631\u062f \u0625\u062f\u0627\u0631\u0629 \u0644\u0645\u0634\u0631\u0648\u0639\u0643 \u0628\u062a\u0642\u0627\u0631\u064a\u0631 \u0644\u062d\u0638\u064a\u0629","Admin dashboard for your business with live reports",6500,"1551288049-bebda4e38f71","","digital"],
  ["photo","\u062a\u0635\u0648\u064a\u0631 \u0645\u0646\u062a\u062c\u0627\u062a \u0628\u0625\u0636\u0627\u0621\u0629 \u0627\u0633\u062a\u0648\u062f\u064a\u0648 \u0648\u062e\u0644\u0641\u064a\u0629 \u0628\u064a\u0636\u0627\u0621 \u0644\u0644\u0645\u062a\u0627\u062c\u0631","Studio product photography on white background for stores",1600,"1523275335684-37898b6baf30","","digital"],
  ["event","\u062a\u0646\u0638\u064a\u0645 \u0641\u0631\u062d \u0643\u0627\u0645\u0644: \u0642\u0627\u0639\u0629 \u0648\u062f\u064a\u0643\u0648\u0631 \u0648\u0636\u064a\u0627\u0641\u0629 \u0648\u062a\u0646\u0633\u064a\u0642 \u064a\u0648\u0645 \u0627\u0644\u062d\u062f\u062b","Full wedding planning: venue, decor, catering and day coordination",15000,"1519741497674-611481863552","","onsite"],
];
// [cat, ar, en, min, max, type, photo]
const JOBS = [
  ["social","\u0645\u062d\u062a\u0627\u062c \u0645\u062f\u064a\u0631 \u0633\u0648\u0634\u064a\u0627\u0644 \u0645\u064a\u062f\u064a\u0627 \u0644\u0635\u0641\u062d\u0629 \u0645\u0637\u0639\u0645 \u0644\u0645\u062f\u0629 \u0634\u0647\u0631","Need a social media manager for a restaurant page for one month",2500,4000,"digital","1517248135467-4c7edcad34c4"],
  ["social","\u0639\u0627\u064a\u0632 \u062d\u0645\u0644\u0629 \u0625\u0639\u0644\u0627\u0646\u0627\u062a \u0645\u0645\u0648\u0644\u0629 \u0644\u0645\u062a\u062c\u0631 \u0645\u0644\u0627\u0628\u0633 \u0623\u0648\u0646\u0644\u0627\u064a\u0646","Paid ads campaign for an online clothing store",2000,3500,"digital","1441986300917-64674bd600d8"],
  ["social","\u0645\u062d\u062a\u0627\u062c \u0643\u0627\u062a\u0628 \u0645\u062d\u062a\u0648\u0649 \u0644\u0645\u062f\u0648\u0646\u0629 \u0645\u0648\u0642\u0639\u064a 10 \u0645\u0642\u0627\u0644\u0627\u062a","Content writer for my blog: 10 articles",1500,2500,"digital","1455390582262-044cdead277a"],
  ["social","\u0639\u0627\u064a\u0632 \u0645\u0648\u0646\u062a\u0627\u062c 15 \u0631\u064a\u0644\u0632 \u0644\u0635\u0641\u062d\u0629 \u0639\u064a\u0627\u062f\u0629","Editing 15 reels for a clinic page",1200,2000,"digital","1574717024653-61fd2cf4d44d"],
  ["design","\u0645\u062d\u062a\u0627\u062c \u0645\u0635\u0645\u0645 \u0644\u0648\u062c\u0648 \u0644\u0645\u062d\u0644 \u0642\u0647\u0648\u0629 \u0645\u062e\u062a\u0635\u0629","Logo designer for a specialty coffee shop",1000,2000,"digital","1554118811-1e0d58224f24"],
  ["dev","\u0639\u0627\u064a\u0632 \u0645\u0648\u0642\u0639 \u062a\u0639\u0631\u064a\u0641\u064a \u0644\u0634\u0631\u0643\u0629 \u0645\u0642\u0627\u0648\u0644\u0627\u062a","Company profile website for a contracting firm",5000,9000,"digital","1504307651254-35680f356dfd"],
  ["photo","\u0645\u062d\u062a\u0627\u062c \u0645\u0635\u0648\u0631 \u0645\u0646\u062a\u062c\u0627\u062a \u0644\u0628\u0631\u0627\u0646\u062f \u0639\u0637\u0648\u0631","Product photographer for a perfume brand",2000,3500,"onsite","1541643600914-78b084683601"],
  ["event","\u0639\u0627\u064a\u0632 \u0645\u0646\u0638\u0645 \u062d\u0641\u0644\u0627\u062a \u0644\u0627\u0641\u062a\u062a\u0627\u062d \u0645\u062d\u0644 \u062c\u062f\u064a\u062f","Event planner for a new shop opening",4000,7000,"onsite","1530103862676-de8c9debad1d"],
  ["fit","\u0645\u062d\u062a\u0627\u062c \u0645\u062f\u0631\u0628 \u0644\u064a\u0627\u0642\u0629 \u0644\u062e\u0637\u0629 \u0645\u0646\u0632\u0644\u064a\u0629 \u0628\u062f\u0648\u0646 \u0623\u062f\u0648\u0627\u062a","Fitness coach for a no-equipment home plan",800,1500,"digital","1517963879433-6ad2b056d712"],
  ["plumb","\u0639\u0627\u064a\u0632 \u0633\u0628\u0627\u0643 \u0644\u062a\u0631\u0643\u064a\u0628 \u062e\u0644\u0627\u0637\u0627\u062a \u062d\u0645\u0627\u0645 \u0648\u0645\u0637\u0628\u062e","Plumber to install bathroom and kitchen mixers",500,1000,"onsite","1585704032915-c3400ca199e7"],
];
await mongoose.connect(uri);
const db = mongoose.connection;
const providers = await db.collection("users").find({ role: "provider" }).toArray();
const clients = await db.collection("users").find({ role: "client" }).toArray();
if (!providers.length || !clients.length) { console.error("Seed users first."); process.exit(1); }
const now = Date.now();
// remove the two old fit cards and any previous copy of the new ones
let r = await db.collection("services").deleteMany({ "i18n.en.title": { $in: SERVICES.map((s) => s[2]) } });
console.log("Removed old services:", r.deletedCount);
const services = SERVICES.map(([cat, ar, en, price, photo, video, type], i) => {
  const cover = img(photo);
  const media = [{ kind: "image", name: en, url: cover }];
  if (video) media.push({ kind: "video", name: en, url: vid(video, cover) });
  return {
    i18n: { ar: { title: ar, description: DESC_AR(ar) }, en: { title: en, description: DESC_EN(en) } },
    title: ar, description: DESC_AR(ar), categories: [cat], owner: providers[i % providers.length]._id,
    priceType: "fixed", price, serviceType: type,
    location: { type: "Point", coordinates: [31.2357 + (i % 7) * 0.01, 30.0444 + (i % 5) * 0.01], addressString: type === "onsite" ? "Cairo" : "" },
    images: [{ url: cover, public_id: `extra-${i}` }], tags: [cat], ordersCount: 8 + (i * 7) % 90,
    averageRating: Math.round((4.6 + (i % 5) * 0.1) * 10) / 10, reviewsCount: 9 + (i * 5) % 60,
    isActive: true, viewsCount: 180 + (i * 149) % 3000, edited: false, lang: "ar", media, hiddenByBan: false,
    createdAt: new Date(now - i * 3 * 36e5), updatedAt: new Date(now - i * 3 * 36e5),
  };
});
await db.collection("services").insertMany(services);
console.log(`Inserted ${services.length} services`);
r = await db.collection("jobposts").deleteMany({ "i18n.en.title": { $in: JOBS.map((j) => j[2]) } });
console.log("Removed old jobs:", r.deletedCount);
const jobs = JOBS.map(([cat, ar, en, min, max, type, photo], i) => ({
  i18n: { ar: { title: ar, description: DESC_AR(ar) }, en: { title: en, description: DESC_EN(en) } },
  title: ar, description: DESC_AR(ar), client: clients[i % clients.length]._id, categories: [cat],
  budgetType: "fixed", budget: { min, max }, skillsRequired: [cat], jobType: type,
  location: { type: "Point", coordinates: [31.2357, 30.0444], addressString: type === "onsite" ? "Cairo" : "" },
  attachments: [], status: "open", proposalsCount: 1 + (i * 3) % 12, viewsCount: 70 + (i * 53) % 800,
  isActive: true, lang: "ar", media: [{ kind: "image", name: en, url: img(photo) }], edited: false, hiddenByBan: false,
  createdAt: new Date(now - i * 4 * 36e5), updatedAt: new Date(now - i * 4 * 36e5),
}));
await db.collection("jobposts").insertMany(jobs);
console.log(`Inserted ${jobs.length} job posts`);
await mongoose.disconnect();
console.log("Done.");
