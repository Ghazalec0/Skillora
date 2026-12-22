import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
await mongoose.connect(uri);
const col = mongoose.connection.collection("services");
const doc = await col.findOne({ "i18n.en.title": "Fitness coaching for men" });
if (!doc) { console.error("Card not found"); process.exit(1); }
const media = (doc.media || []).map((m) => {
  if (m.kind !== "video") return m;
  const hash = m.url.includes("#poster=") ? "#poster=" + m.url.split("#poster=")[1].split("&audio=")[0] : "";
  return { ...m, url: "https://videos.pexels.com/video-files/3195394/3195394-hd_1920_1080_25fps.mp4" + hash };
});
await col.updateOne({ _id: doc._id }, { $set: { media } });
console.log("Replaced video for:", doc.i18n.ar.title);
await mongoose.disconnect();
console.log("Done.");
