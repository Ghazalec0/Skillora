import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
// old english title -> [new arabic, new english, pexels video id verified from its page]
const FIX = {
 "Wedding hall prepared for events": ["قاعة أفراح مجهزة بالديكور","Wedding hall prepared with decor",4317359],
 "Wedding venue prepared with decor and chairs": ["ديكور قاعة مناسبات وأفراح","Wedding and events hall decor",3916039],
 "Cooking over wood fire in the kitchen": ["تزيين وتجهيز تورتة مناسبات","Decorating a celebration cake",8478147],
 "Chef preparing food in the kitchen": ["شيف بيجهز حلوى وتورتة","Chef preparing a cake dessert",5660584],
 "Strength and muscle building for men": ["راجل بيرفع دمبل في الجيم","Man lifting dumbbells at the gym",4367578],
 "Man training fitness at the gym": ["تمرين بنش برس في الجيم","Bench press workout at the gym",6116240],
 "Sawing and cutting wood in the workshop": ["شغل نجارة وألواح خشب","Carpentry and wood panels work",7830747],
 "Carpenter working on wood in the workshop": ["تشطيب خشب في ورشة النجارة","Wood finishing in the carpentry workshop",4958038],
};
// find the lightest working file for a video id
async function lightFile(id) {
  const names = [`${id}-sd_640_360_25fps.mp4`,`${id}-sd_640_360_30fps.mp4`,`${id}-sd_360_640_25fps.mp4`,`${id}-sd_360_640_30fps.mp4`,`${id}-sd_506_960_25fps.mp4`,`${id}-sd_960_506_25fps.mp4`,`${id}-sd_960_506_30fps.mp4`,`${id}-hd_1280_720_25fps.mp4`,`${id}-hd_1280_720_30fps.mp4`];
  for (const n of names) {
    const url = `https://videos.pexels.com/video-files/${id}/${n}`;
    const r = await fetch(url, { method: "HEAD" }).catch(() => null);
    if (r?.ok) return url;
  }
  return null;
}
await mongoose.connect(uri);
const col = mongoose.connection.collection("services");
for (const [oldEn, [ar, en, id]] of Object.entries(FIX)) {
  const url = await lightFile(id);
  if (!url) { console.log("NO LIGHT FILE:", id, en); continue; }
  const doc = await col.findOne({ "i18n.en.title": oldEn });
  if (!doc) { console.log("NOT FOUND:", oldEn); continue; }
  const cover = `https://images.pexels.com/videos/${id}/free-video-${id}.jpg?auto=compress&cs=tinysrgb&w=900`;
  const media = doc.media.map((m) => m.kind === "video"
    ? { ...m, name: en, url: url + "#poster=" + encodeURIComponent(cover) }
    : { ...m, name: en, url: cover });
  await col.updateOne({ _id: doc._id }, { $set: { media, "images.0.url": cover, title: ar, "i18n.ar.title": ar, "i18n.en.title": en } });
  console.log("replaced:", ar, "->", url.split("/").pop());
}
console.log("Video cards in DB:", await col.countDocuments({ "media.kind": "video" }));
await mongoose.disconnect();
console.log("Done.");
