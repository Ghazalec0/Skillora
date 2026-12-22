import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
await mongoose.connect(uri);
const col = mongoose.connection.collection("services");
const docs = await col.find({ "media.url": /&audio=/ }).toArray();
let changed = 0;
for (const doc of docs) {
  const media = (doc.media || []).map((m) => ({ ...m, url: (m.url || "").split("&audio=")[0] }));
  await col.updateOne({ _id: doc._id }, { $set: { media } });
  changed++;
}
console.log("Audio removed from cards:", changed);
console.log("Video cards still in DB:", await col.countDocuments({ "media.kind": "video" }));
await mongoose.disconnect();
console.log("Done.");
