import "dotenv/config";
import mongoose from "mongoose";
import fs from "fs";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
const P = (id, f) => `https://videos.pexels.com/video-files/${id}/${f}`;
// english title -> [new arabic title, new english title, new video]
const FIX = {
 "Dumbbell workout for men at the gym": ["تمرين قوة وبناء عضلات للرجال","Strength and muscle building for men",P(7671779,"7671779-sd_506_960_25fps.mp4")],
 "Fitness and strength training at the gym": ["راجل بيتمرن لياقة في الجيم","Man training fitness at the gym",P(10551476,"10551476-sd_640_360_25fps.mp4")],
 "Carpenter working on wood": ["نجار شغال على الخشب في الورشة","Carpenter working on wood in the workshop",P(4480575,"4480575-hd_1920_1080_30fps.mp4")],
 "Photographer working behind the lens": ["مصور بيصور بالكاميرا","Photographer shooting with a camera",P(12677539,"12677539-sd_640_360_24fps.mp4")],
 "Event hall decor and preparation": ["مكان فرح مجهز بالديكور والكراسي","Wedding venue prepared with decor and chairs",P(12334176,"12334176-sd_360_640_30fps.mp4")],
};
let seed = fs.readFileSync("scripts/seed-reels16.js", "utf8");
await mongoose.connect(uri);
const col = mongoose.connection.collection("services");
for (const [oldEn, [ar, en, url]] of Object.entries(FIX)) {
  const doc = await col.findOne({ "i18n.en.title": oldEn });
  if (!doc) { console.log("NOT FOUND:", oldEn); continue; }
  const vid = url.match(/video-files\/(\d+)\//)[1];
  const cover = `https://images.pexels.com/videos/${vid}/free-video-${vid}.jpg?auto=compress&cs=tinysrgb&w=900`;
  const media = doc.media.map((m) => m.kind === "video"
    ? { ...m, name: en, url: url + "#poster=" + encodeURIComponent(cover) }
    : { ...m, name: en, url: cover });
  await col.updateOne({ _id: doc._id }, { $set: {
    media, "images.0.url": cover, title: ar,
    "i18n.ar.title": ar, "i18n.en.title": en,
  }});
  seed = seed.split(doc.media.find((m) => m.kind === "video").url.split("#poster=")[0]).join(url);
  console.log("replaced:", ar);
}
fs.writeFileSync("scripts/seed-reels16.js", seed);
console.log("Video cards in DB:", await col.countDocuments({ "media.kind": "video" }));
await mongoose.disconnect();
console.log("Done.");
