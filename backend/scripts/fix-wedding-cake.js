import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
await mongoose.connect(uri);
const col = mongoose.connection.collection("services");
const doc = await col.findOne({ "i18n.ar.title": "طبخ على نار الحطب في المطبخ" });
if (doc) {
  const id = 7235789;
  const url = `https://videos.pexels.com/video-files/${id}/${id}-sd_360_640_30fps.mp4`;
  const cover = `https://images.pexels.com/videos/${id}/pictures/preview-0.jpg?auto=compress&cs=tinysrgb&w=900`;
  const media = doc.media.map((m) => m.kind === "video"
    ? { ...m, name: "Wedding cake decorated with flowers", url: url + "#poster=" + encodeURIComponent(cover) }
    : { ...m, name: "Wedding cake decorated with flowers", url: cover });
  await col.updateOne({ _id: doc._id }, { $set: { media, "images.0.url": cover, title: "تورتة فرح مزينة بالورد", category: "cake", categoryKey: "cake", "i18n.ar.title": "تورتة فرح مزينة بالورد", "i18n.en.title": "Wedding cake decorated with flowers" } });
  console.log("replaced: تورتة فرح مزينة بالورد");
} else console.log("cooking card not found");
await mongoose.disconnect();
