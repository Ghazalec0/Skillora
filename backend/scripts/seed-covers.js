import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
if (!uri) { console.error("Mongo URI not found"); process.exit(1); }
const img = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=85`;
// unique cover per reel title: no two cards share a cover
const COVER = {
 "Custom furniture carpentry in the workshop":"1416879595882-3373a0480b5b",
 "Natural wood finishing and polishing":"1601058268499-e52658b8bb88",
 "Modern kitchen installation step by step":"1556911220-bff31c812dba",
 "Plumbing maintenance and leak repair":"1585704032915-c3400ca199e7",
 "New bathroom pipe installation":"1584622650111-993a426fbf0a",
 "Modern bathroom fittings installation":"1620626011761-996317b8d101",
 "Legal consultation at the office":"1505664194779-8beaceb93744",
 "Contract signing and document approval":"1450101499163-c8848c66ca85",
 "Online legal consultation session":"1521791136064-7986c2920216",
 "Specialty coffee and latte art":"1495474472287-4d71bcdd2085",
 "Cafe operation and barista training":"1442512595331-e89e73853f31",
 "Digital drawing on tablet":"1542038784456-1ea8e935640e",
 "App UI interface design":"1551650975-87deedd944c3",
 "Professional video editing":"1574717024653-61fd2cf4d44d",
 "Live coding from the laptop":"1499951360447-b19be8fe80f5",
 "Web development and site testing":"1547658719-da2b51169166",
 "Dev team meeting and code review":"1522071820081-009f0129c71c",
 "Studio photography with pro lighting":"1471341971476-ae15ff5dd4ea",
 "Mens fashion photo session":"1507003211169-0a1dd7228f2d",
 "Product photography for stores":"1523275335684-37898b6baf30",
 "Baking and decorating luxury desserts":"1486427944299-d1955d23e34d",
 "Croissants and French pastries":"1555507036-ab1f4038808a",
 "Celebration cake with a chef touch":"1578985545062-69928b1d9587",
 "Marketing meeting and results analysis":"1460925895917-afdab827c52f",
 "Presenting a marketing plan to the client":"1552664730-d307ca884978",
 "Social media campaign management":"1611926653458-09294b3142bf",
 "Wedding flower arrangements":"1519225421980-715cb0215aed",
 "Luxury wedding hall decor":"1511795409834-ef04bbd61622",
 "Event table setup and styling":"1530103862676-de8c9debad1d",
 "Barbell strength training":"1517836357463-d25dfeac3438",
 "Intense crossfit training":"1571019613454-1cb2f99b2d8b",
 "Warm-up and mobility for men":"1544367567-0f2fcb009e0b",
 "Phone content shooting for your page":"1516035069371-29a1b244cc32",
 "Managing pages from your phone":"1512941937669-90a1b58e7e9c",
 "Digital marketing data analysis":"1551288049-bebda4e38f71",
 "Four-week home training plan with weekly check-ins":"1517963879433-6ad2b056d712",
};
// spare unique covers for any older card whose cover repeats
const POOL = ["1506905925346-21bda4d32df4","1493246507139-91e8fad9978e","1470071459604-3b5ec3a7fe05","1441974231531-c6227db76b6e","1472214103451-9374bd1c798e","1500530855697-b586d89ba3ee","1493863641943-9b68992a8d07","1488190211105-8b0e65b80b4e","1499750310107-5fef28a66643","1517842645767-c639042777db","1454165804606-c3d57bc86b40","1553877522-43269d4ea984","1561070791-2526d30994b5","1558655146-9f40138edfeb","1581291518857-4e27b48ff24e","1467232004584-a241de8bcf5d","1559028012-481c04fa702d","1522542550221-31fd19575a2d","1504639725590-34d0984388bd","1519389950473-47ba0277781c","1531482615303-58248dde6c76","1504384308090-c894fdcc538d","1498050108023-c5249f4df085","1461749280684-dccba630e2f6","1555066931-4365d14bab8c","1517180102446-f3ece451e9d8","1484417894907-623942c8ee29","1526374965328-7f61d4dc18c5","1550745165-9bc0b252726f","1531297484001-80022131f5a1"];
await mongoose.connect(uri);
const col = mongoose.connection.collection("services");
const all = await col.find({}).sort({ createdAt: -1 }).toArray();
const used = new Set(); let fixed = 0, poolIdx = 0;
for (const doc of all) {
  const en = doc.i18n?.en?.title || "";
  let coverId = COVER[en];
  const current = doc.images?.[0]?.url || "";
  if (!coverId) {
    const m = current.match(/photo-([0-9a-z-]+)/i);
    coverId = m ? m[1] : null;
  }
  if (!coverId || used.has(coverId)) {
    while (poolIdx < POOL.length && used.has(POOL[poolIdx])) poolIdx++;
    coverId = POOL[poolIdx++] || coverId;
  }
  if (!coverId) continue;
  used.add(coverId);
  const cover = img(coverId);
  if (current === cover) continue;
  const media = (doc.media || []).map((m) =>
    m.kind === "image" ? { ...m, url: cover }
    : m.kind === "video" ? { ...m, url: String(m.url).split("#")[0] + "#poster=" + encodeURIComponent(cover) }
    : m);
  if (!media.some((m) => m.kind === "image")) media.unshift({ kind: "image", name: en, url: cover });
  await col.updateOne({ _id: doc._id }, { $set: {
    images: [{ url: cover, public_id: doc.images?.[0]?.public_id || "cover" }], media } });
  fixed++;
}
console.log("Covers made unique:", fixed, "| total cards:", all.length, "| distinct covers:", used.size);
await mongoose.disconnect();
console.log("Done.");
