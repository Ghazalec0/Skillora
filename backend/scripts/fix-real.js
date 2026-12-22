import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
// old english title -> [arabic, english, category, pexels id verified from its page]
const FIX = {
 "Wedding hall prepared with decor": ["تنظيم حفلة عيد ميلاد","Birthday party organizing","event",8015361],
 "Wedding and events hall decor": ["تسويق منتجات على إنستجرام","Marketing products on Instagram","social",7308225],
 "Decorating a celebration cake": ["تورتة فرح مزينة بالورد","Wedding cake decorated with flowers","cake",7235789],
 "Chef preparing a cake dessert": ["تورتة عيد ميلاد بالشمع","Birthday cake with candles","cake",7826147],
 "Man lifting dumbbells at the gym": ["سباك بيصلح حنفية","Plumber repairing a faucet","plumb",9890448],
 "Bench press workout at the gym": ["برمجة موقع إلكتروني","Programming a website","dev",7989667],
 "Carpentry and wood panels work": ["طقم سفرة خشب جاهز","Ready wooden dining set","wood",5823588],
 "Wood finishing in the carpentry workshop": ["تصميم لوجو وهوية بصرية","Logo and brand identity design","design",9412048],
};
async function lightFile(id) {
  const names = [`${id}-sd_640_360_25fps.mp4`,`${id}-sd_640_360_30fps.mp4`,`${id}-sd_360_640_25fps.mp4`,`${id}-sd_360_640_30fps.mp4`,`${id}-sd_360_640_24fps.mp4`,`${id}-sd_506_960_25fps.mp4`,`${id}-sd_960_506_25fps.mp4`,`${id}-sd_960_506_30fps.mp4`,`${id}-hd_1280_720_25fps.mp4`,`${id}-hd_1280_720_30fps.mp4`];
  for (const n of names) {
    const url = `https://videos.pexels.com/video-files/${id}/${n}`;
    const r = await fetch(url, { method: "HEAD" }).catch(() => null);
    if (r?.ok) return url;
  }
  return null;
}
await mongoose.connect(uri);
const col = mongoose.connection.collection("services");
for (const [oldEn, [ar, en, cat, id]] of Object.entries(FIX)) {
  const url = await lightFile(id);
  if (!url) { console.log("NO LIGHT FILE:", id, en); continue; }
  const doc = await col.findOne({ "i18n.en.title": oldEn });
  if (!doc) { console.log("NOT FOUND:", oldEn); continue; }
  const cover = `https://images.pexels.com/videos/${id}/free-video-${id}.jpg?auto=compress&cs=tinysrgb&w=900`;
  const media = doc.media.map((m) => m.kind === "video"
    ? { ...m, name: en, url: url + "#poster=" + encodeURIComponent(cover) }
    : { ...m, name: en, url: cover });
  await col.updateOne({ _id: doc._id }, { $set: { media, "images.0.url": cover, title: ar, category: cat, categoryKey: cat, "i18n.ar.title": ar, "i18n.en.title": en } });
  console.log("replaced:", ar, "->", url.split("/").pop());
}
console.log("Video cards in DB:", await col.countDocuments({ "media.kind": "video" }));
await mongoose.disconnect();
console.log("Done.");
