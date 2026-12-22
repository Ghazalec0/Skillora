import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
await mongoose.connect(uri);
const col = mongoose.connection.collection("services");
const docs = await col.find({ "media.kind": "video" }).toArray();
for (const doc of docs) {
  const v = doc.media.find((m) => m.kind === "video");
  const id = v.url.match(/video-files\/(\d+)\//)?.[1];
  if (!id) continue;
  const candidates = [
    `https://images.pexels.com/videos/${id}/pictures/preview-0.jpg?auto=compress&cs=tinysrgb&w=900`,
    `https://images.pexels.com/videos/${id}/free-video-${id}.jpg?auto=compress&cs=tinysrgb&w=900`,
  ];
  let cover = candidates[0];
  for (const c of candidates) {
    const r = await fetch(c, { method: "HEAD" }).catch(() => null);
    if (r?.ok) { cover = c; break; }
  }
  const ar = doc.i18n?.ar?.title || doc.title;
  const en = doc.i18n?.en?.title || ar;
  const media = doc.media.map((m) => m.kind === "video"
    ? { ...m, url: m.url.split("#poster=")[0] + "#poster=" + encodeURIComponent(cover) }
    : { ...m, url: cover });
  await col.updateOne({ _id: doc._id }, { $set: {
    media, "images.0.url": cover,
    description: `${ar}. شغل متقن وتواصل واضح وتسليم في المعاد. الفلوس محجوزة في الضمان ومبتتحررش غير لما تأكد الاستلام.`,
    "i18n.ar.description": `${ar}. شغل متقن وتواصل واضح وتسليم في المعاد. الفلوس محجوزة في الضمان ومبتتحررش غير لما تأكد الاستلام.`,
    "i18n.en.description": `${en}. Quality work, clear communication and on-time delivery. Payment stays in escrow until you confirm receipt.`,
  }});
  console.log("fixed:", ar);
}
console.log("total:", docs.length);
await mongoose.disconnect();
