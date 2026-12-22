import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
await mongoose.connect(uri);
const col = mongoose.connection.collection("services");
const docs = await col.find({ "media.kind": "video" }).toArray();
let ok = 0, bad = [];
for (const doc of docs) {
  const vid = (doc.media || []).find((m) => m.kind === "video");
  const id = vid?.url.match(/video-files\/(\d+)\//)?.[1];
  if (!id) { bad.push(doc.i18n?.en?.title); continue; }
  const cover = `https://images.pexels.com/videos/${id}/free-video-${id}.jpg?auto=compress&cs=tinysrgb&w=900`;
  const head = await fetch(cover, { method: "HEAD" }).catch(() => null);
  if (!head?.ok) { bad.push(doc.i18n?.en?.title + " cover " + (head?.status || "fail")); continue; }
  const media = doc.media.map((m) => m.kind === "video"
    ? { ...m, url: m.url.split("#poster=")[0] + "#poster=" + encodeURIComponent(cover) }
    : { ...m, url: cover });
  const images = (doc.images || []).map((im, i) => i === 0 ? { ...im, url: cover } : im);
  await col.updateOne({ _id: doc._id }, { $set: { media, images } });
  ok++;
  console.log("cover fixed:", doc.categories?.[0], "-", doc.i18n?.ar?.title);
}
console.log("Covers fixed:", ok, "/", docs.length);
if (bad.length) console.log("Failed:", bad.join(" | "));
await mongoose.disconnect();
console.log("Done.");
