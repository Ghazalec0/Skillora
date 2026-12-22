import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
if (!uri) { console.error("Mongo URI not found"); process.exit(1); }
const img = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=85`;
const P = (id, f) => `https://videos.pexels.com/video-files/${id}/${f}`;
// candidate pool per category: hands, tools, objects, men in normal clothes. No women.
const POOL = {
 social:[P(7692918,"7692918-sd_640_360_25fps.mp4"),P(7692858,"7692858-sd_640_360_25fps.mp4"),P(6930654,"6930654-sd_360_640_25fps.mp4"),P(5377684,"5377684-sd_506_960_25fps.mp4"),P(3205917,"3205917-hd_1920_1080_25fps.mp4"),P(6774633,"6774633-hd_1920_1080_30fps.mp4"),P(8266175,"8266175-sd_960_540_25fps.mp4"),P(7693468,"7693468-sd_960_540_25fps.mp4")],
 design:[P(3875076,"3875076-sd_360_640_30fps.mp4"),P(9694443,"9694443-hd_1920_1080_25fps.mp4"),P(18324241,"18324241-sd_640_360_30fps.mp4"),P(6912052,"6912052-sd_360_640_25fps.mp4"),P(14904151,"14904151-hd_1280_720_30fps.mp4"),P(20765858,"20765858-sd_640_360_25fps.mp4")],
 dev:[P(5495899,"5495899-sd_360_640_30fps.mp4"),P(6804123,"6804123-sd_960_506_25fps.mp4"),P(6964235,"6964235-sd_640_360_25fps.mp4"),P(5377696,"5377696-sd_360_640_25fps.mp4"),P(8478949,"8478949-sd_640_360_25fps.mp4"),P(10839354,"10839354-sd_960_506_30fps.mp4"),P(7581246,"7581246-sd_640_360_30fps.mp4")],
 photo:[P(7206150,"7206150-hd_1280_720_25fps.mp4"),P(3917702,"3917702-sd_506_960_25fps.mp4"),P(2278095,"2278095-hd_1280_720_25fps.mp4"),P(5874503,"5874503-sd_506_960_30fps.mp4"),P(7779446,"7779446-sd_960_506_25fps.mp4")],
 event:[P(7857042,"7857042-sd_360_640_24fps.mp4"),P(7762075,"7762075-hd_1920_1080_25fps.mp4"),P(8848960,"8848960-sd_360_640_30fps.mp4"),P(7826147,"7826147-sd_360_640_30fps.mp4"),P(8798426,"8798426-sd_506_960_25fps.mp4"),P(7121772,"7121772-sd_360_640_30fps.mp4")],
 cake:[P(6516822,"6516822-hd_1280_720_30fps.mp4"),P(2832316,"2832316-hd_1920_1080_30fps.mp4"),P(5660584,"5660584-sd_960_506_30fps.mp4"),P(4686840,"4686840-sd_506_960_25fps.mp4"),P(7351675,"7351675-sd_506_960_30fps.mp4"),P(6419986,"6419986-sd_360_640_30fps.mp4")],
 fit:[P(4761711,"4761711-hd_1920_1080_25fps.mp4"),P(3196428,"3196428-sd_640_360_25fps.mp4"),P(6697837,"6697837-sd_640_360_25fps.mp4"),P(6797051,"6797051-sd_640_360_30fps.mp4"),P(4859732,"4859732-sd_640_360_25fps.mp4"),P(6389825,"6389825-sd_640_360_25fps.mp4"),P(6293119,"6293119-sd_960_506_25fps.mp4")],
 wood:[P(4480575,"4480575-hd_1920_1080_30fps.mp4"),P(7482652,"7482652-hd_1366_720_25fps.mp4"),P(3571264,"3571264-hd_1920_1080_30fps.mp4"),P(4480607,"4480607-sd_360_640_30fps.mp4"),P(4549682,"4549682-hd_1920_1080_30fps.mp4"),P(5972110,"5972110-uhd_2560_1440_25fps.mp4")],
 plumb:[P(9890450,"9890450-hd_1280_720_30fps.mp4"),P(7584762,"7584762-uhd_2560_1440_25fps.mp4"),P(8853520,"8853520-hd_720_1280_24fps.mp4"),P(19228416,"19228416-sd_640_360_30fps.mp4"),P(9058260,"9058260-sd_640_360_25fps.mp4"),P(3912607,"3912607-sd_640_360_25fps.mp4")],
 law:[P(2818546,"2818546-uhd_2560_1440_24fps.mp4"),P(7841860,"7841860-hd_1280_720_30fps.mp4"),P(8115965,"8115965-uhd_2560_1440_25fps.mp4"),P(5311423,"5311423-hd_1920_1080_25fps.mp4"),P(11701177,"11701177-hd_1920_1080_25fps.mp4")],
};
const EXTRA = {
 social:[P(6285659,"6285659-sd_640_360_30fps.mp4"),P(8632595,"8632595-sd_640_360_25fps.mp4"),P(5592439,"5592439-sd_640_360_25fps.mp4"),P(9908982,"9908982-sd_960_506_25fps.mp4"),P(4318552,"4318552-sd_640_360_30fps.mp4"),P(8264016,"8264016-sd_360_640_25fps.mp4"),P(7683361,"7683361-sd_360_640_24fps.mp4"),P(7490371,"7490371-sd_640_360_30fps.mp4")],
 design:[P(1970039,"1970039-sd_640_360_30fps.mp4"),P(5008996,"5008996-sd_360_640_25fps.mp4"),P(8126367,"8126367-sd_640_360_25fps.mp4"),P(6593835,"6593835-sd_640_360_30fps.mp4"),P(852423,"852423-sd_640_360_24fps.mp4"),P(6594016,"6594016-sd_360_640_30fps.mp4"),P(5384675,"5384675-sd_960_506_30fps.mp4"),P(8738386,"8738386-hd_1920_1080_25fps.mp4"),P(6214510,"6214510-uhd_2560_1440_25fps.mp4")],
 dev:[P(9908067,"9908067-sd_506_960_25fps.mp4"),P(854167,"854167-sd_640_360_25fps.mp4"),P(10374892,"10374892-sd_360_640_24fps.mp4"),P(19532053,"19532053-sd_360_640_30fps.mp4")],
 photo:[P(4093788,"4093788-hd_1280_720_30fps.mp4"),P(16041851,"16041851-hd_1280_720_25fps.mp4"),P(29372103,"29372103/12653662_2560_1440_25fps.mp4".split("/")[1] ? "12653662_2560_1440_25fps.mp4" : ""),P(35245577,"14931606_360_640_24fps.mp4"),P(30988883,"13248687_360_640_24fps.mp4")],
 event:[P(13038199,"13038199-sd_640_360_25fps.mp4"),P(3327282,"3327282-hd_1920_1080_30fps.mp4"),P(3056769,"3056769-hd_1920_1080_30fps.mp4"),P(1679784,"1679784-hd_1920_1080_24fps.mp4"),P(5532765,"5532765-uhd_2560_1440_25fps.mp4"),P(4317192,"4317192-sd_640_360_25fps.mp4")],
 cake:[P(4253348,"4253348-hd_1366_720_50fps.mp4"),P(4253302,"4253302-hd_1920_1080_25fps.mp4"),P(4253330,"4253330-hd_1366_720_50fps.mp4"),P(8626273,"8626273-sd_640_360_25fps.mp4"),P(3768941,"3768941-hd_1920_1080_25fps.mp4"),P(5780179,"5780179-sd_640_360_24fps.mp4")],
 fit:[P(11121740,"11121740-sd_640_360_30fps.mp4"),P(4110435,"4110435-sd_640_360_30fps.mp4"),P(4754030,"4754030-sd_640_338_25fps.mp4"),P(3130284,"3130284-hd_1280_720_30fps.mp4"),P(3195394,"3195394-hd_1920_1080_25fps.mp4"),P(10988075,"10988075-hd_1920_1080_25fps.mp4")],
};
for (const [c, urls] of Object.entries(EXTRA)) POOL[c].push(...urls);
const TITLES = {
 social:[["\u0625\u062f\u0627\u0631\u0629 \u062d\u0645\u0644\u0627\u062a \u0625\u0639\u0644\u0627\u0646\u064a\u0629 \u0645\u0645\u0648\u0644\u0629","Paid ads campaign management"],["\u062a\u062d\u0644\u064a\u0644 \u0646\u062a\u0627\u0626\u062c \u0627\u0644\u062a\u0633\u0648\u064a\u0642 \u0648\u0632\u064a\u0627\u062f\u0629 \u0627\u0644\u0645\u0628\u064a\u0639\u0627\u062a","Marketing analysis to grow sales"],["\u0625\u062f\u0627\u0631\u0629 \u0635\u0641\u062d\u0627\u062a \u0633\u0648\u0634\u064a\u0627\u0644 \u0645\u064a\u062f\u064a\u0627","Social media page management"],["\u062a\u0635\u0648\u064a\u0631 \u0645\u062d\u062a\u0648\u0649 \u0631\u064a\u0644\u0632 \u0644\u0644\u0628\u0631\u0627\u0646\u062f\u0627\u062a","Reels content shooting for brands"],["\u062e\u0637\u0629 \u0645\u062d\u062a\u0648\u0649 \u0634\u0647\u0631\u064a\u0629 \u0644\u0635\u0641\u062d\u062a\u0643","Monthly content plan for your page"]],
 design:[["\u062a\u0635\u0645\u064a\u0645 \u0647\u0648\u064a\u0629 \u0628\u0635\u0631\u064a\u0629 \u0643\u0627\u0645\u0644\u0629","Complete brand identity design"],["\u0631\u0633\u0645 \u0648\u062a\u0635\u0645\u064a\u0645 \u062c\u0631\u0627\u0641\u064a\u0643 \u0627\u062d\u062a\u0631\u0627\u0641\u064a","Professional graphic design"],["\u062a\u0635\u0645\u064a\u0645 \u0648\u0627\u062c\u0647\u0627\u062a \u062a\u0637\u0628\u064a\u0642\u0627\u062a \u0648\u0645\u0648\u0627\u0642\u0639","App and website UI design"]],
 dev:[["\u0628\u0631\u0645\u062c\u0629 \u0645\u0648\u0627\u0642\u0639 \u0625\u0644\u0643\u062a\u0631\u0648\u0646\u064a\u0629","Website development"],["\u062a\u0637\u0648\u064a\u0631 \u062a\u0637\u0628\u064a\u0642\u0627\u062a \u0645\u0648\u0628\u0627\u064a\u0644","Mobile app development"],["\u0628\u0631\u0645\u062c\u0629 \u0623\u0646\u0638\u0645\u0629 \u0648\u0644\u0648\u062d\u0627\u062a \u062a\u062d\u0643\u0645","Systems and dashboards development"]],
 photo:[["\u062a\u0635\u0648\u064a\u0631 \u0645\u0646\u062a\u062c\u0627\u062a \u0644\u0644\u0645\u062a\u0627\u062c\u0631 \u0627\u0644\u0625\u0644\u0643\u062a\u0631\u0648\u0646\u064a\u0629","E-commerce product photography"],["\u062a\u0635\u0648\u064a\u0631 \u0627\u0633\u062a\u0648\u062f\u064a\u0648 \u0627\u062d\u062a\u0631\u0627\u0641\u064a","Professional studio photography"],["\u062a\u0635\u0648\u064a\u0631 \u0645\u0646\u0627\u0633\u0628\u0627\u062a \u0648\u0641\u0639\u0627\u0644\u064a\u0627\u062a","Events photography"]],
 event:[["\u062a\u0646\u0638\u064a\u0645 \u062d\u0641\u0644\u0627\u062a \u0648\u0645\u0646\u0627\u0633\u0628\u0627\u062a","Parties and events planning"],["\u062f\u064a\u0643\u0648\u0631 \u0623\u0641\u0631\u0627\u062d \u0648\u062e\u0637\u0648\u0628\u0629","Wedding and engagement decor"],["\u062a\u0646\u0633\u064a\u0642 \u0648\u0631\u062f \u0648\u0628\u0648\u0641\u064a\u0647 \u0645\u0646\u0627\u0633\u0628\u0627\u062a","Flowers and buffet styling"]],
 cake:[["\u062a\u0648\u0631\u062a \u0648\u062d\u0644\u0648\u064a\u0627\u062a \u0645\u0646\u0627\u0633\u0628\u0627\u062a","Celebration cakes and desserts"],["\u0645\u062e\u0628\u0648\u0632\u0627\u062a \u0648\u0645\u0639\u062c\u0646\u0627\u062a \u0641\u0627\u062e\u0631\u0629","Luxury baked goods and pastries"],["\u062d\u0644\u0648\u064a\u0627\u062a \u0634\u0631\u0642\u064a\u0629 \u0648\u063a\u0631\u0628\u064a\u0629","Oriental and western desserts"]],
 fit:[["\u062a\u062f\u0631\u064a\u0628 \u0644\u064a\u0627\u0642\u0629 \u0644\u0644\u0631\u062c\u0627\u0644","Fitness coaching for men"],["\u062a\u0645\u0627\u0631\u064a\u0646 \u0642\u0648\u0629 \u0648\u0628\u0646\u0627\u0621 \u0639\u0636\u0644\u0627\u062a","Strength and muscle building"],["\u0628\u0631\u0646\u0627\u0645\u062c \u062a\u0645\u0631\u064a\u0646 \u0645\u0646\u0632\u0644\u064a \u0644\u0644\u0631\u062c\u0627\u0644","Home workout program for men"]],
 wood:[["\u0646\u062c\u0627\u0631\u0629 \u0623\u062b\u0627\u062b \u0639\u0645\u0648\u0644\u0629","Custom furniture carpentry"],["\u062a\u0634\u0637\u064a\u0628 \u0648\u062a\u0631\u0643\u064a\u0628 \u0645\u0637\u0627\u0628\u062e \u062e\u0634\u0628","Wooden kitchen finishing"],["\u0623\u0639\u0645\u0627\u0644 \u0646\u062c\u0627\u0631\u0629 \u0648\u062f\u064a\u0643\u0648\u0631 \u062e\u0634\u0628","Carpentry and wood decor"]],
 plumb:[["\u0635\u064a\u0627\u0646\u0629 \u0633\u0628\u0627\u0643\u0629 \u0648\u0625\u0635\u0644\u0627\u062d \u062a\u0633\u0631\u064a\u0628\u0627\u062a","Plumbing maintenance and leaks"],["\u062a\u0623\u0633\u064a\u0633 \u0648\u062a\u0634\u0637\u064a\u0628 \u062d\u0645\u0627\u0645\u0627\u062a","Bathroom installation and finishing"],["\u062a\u0631\u0643\u064a\u0628 \u0623\u0637\u0642\u0645 \u0648\u062e\u0644\u0627\u0637\u0627\u062a \u062d\u0645\u0627\u0645","Bathroom fittings and mixers"]],
 law:[["\u0627\u0633\u062a\u0634\u0627\u0631\u0627\u062a \u0642\u0627\u0646\u0648\u0646\u064a\u0629 \u0644\u0644\u0634\u0631\u0643\u0627\u062a","Legal consultations for companies"],["\u0645\u0631\u0627\u062c\u0639\u0629 \u0648\u062a\u0648\u0642\u064a\u0639 \u0639\u0642\u0648\u062f","Contract review and signing"],["\u062a\u0623\u0633\u064a\u0633 \u0634\u0631\u0643\u0627\u062a \u0648\u0627\u0639\u062a\u0645\u0627\u062f \u0645\u0633\u062a\u0646\u062f\u0627\u062a","Company formation and documents"]],
};
const COVERS = ["1460925895917-afdab827c52f","1552664730-d307ca884978","1611926653458-09294b3142bf","1516035069371-29a1b244cc32","1499750310107-5fef28a66643","1558655146-9f40138edfeb","1542038784456-1ea8e935640e","1551650975-87deedd944c3","1499951360447-b19be8fe80f5","1512941937669-90a1b58e7e9c","1551288049-bebda4e38f71","1523275335684-37898b6baf30","1471341971476-ae15ff5dd4ea","1519741497674-611481863552","1530103862676-de8c9debad1d","1519225421980-715cb0215aed","1511795409834-ef04bbd61622","1578985545062-69928b1d9587","1555507036-ab1f4038808a","1486427944299-d1955d23e34d","1517836357463-d25dfeac3438","1571019613454-1cb2f99b2d8b","1534438327276-14e5300c3a48","1416879595882-3373a0480b5b","1556911220-bff31c812dba","1601058268499-e52658b8bb88","1585704032915-c3400ca199e7","1620626011761-996317b8d101","1584622650111-993a426fbf0a","1505664194779-8beaceb93744","1450101499163-c8848c66ca85","1521791136064-7986c2920216"];
const D = (t) => t + ". \u0634\u063a\u0644 \u0645\u062a\u0642\u0646 \u0648\u062a\u0648\u0627\u0635\u0644 \u0648\u0627\u0636\u062d \u0648\u062a\u0633\u0644\u064a\u0645 \u0641\u064a \u0627\u0644\u0645\u0639\u0627\u062f. \u0627\u0644\u0641\u0644\u0648\u0633 \u0645\u062d\u062c\u0648\u0632\u0629 \u0641\u064a \u0627\u0644\u0636\u0645\u0627\u0646 \u0648\u0645\u0628\u062a\u062a\u062d\u0631\u0631\u0634 \u063a\u064a\u0631 \u0644\u0645\u0627 \u062a\u0623\u0643\u062f \u0627\u0644\u0627\u0633\u062a\u0644\u0627\u0645.";
const DE = (t) => t + ". Careful work, clear communication, on-time delivery. Money stays in escrow until you confirm receipt.";
// true only when the mp4 really contains an audio track
async function hasAudio(url) {
  try {
    const head = await fetch(url, { method: "HEAD" });
    const len = Number(head.headers.get("content-length") || 0);
    const ranges = ["bytes=0-2097151"];
    if (len > 2097152) ranges.push(`bytes=${len - 2097152}-${len - 1}`);
    for (const r of ranges) {
      const res = await fetch(url, { headers: { Range: r } });
      const buf = Buffer.from(await res.arrayBuffer()).toString("latin1");
      if (buf.includes("mp4a") || buf.includes("soun")) return true;
    }
  } catch {}
  return false;
}
const picked = {};
for (const [cat, urls] of Object.entries(POOL)) {
  const need = TITLES[cat].length, got = [];
  for (const u of urls) { if (got.length >= need) break; if (await hasAudio(u)) got.push(u); }
  picked[cat] = got;
  console.log(cat, "with sound:", got.length, "/", need);
}
const missing = Object.entries(picked).filter(([c, g]) => g.length < TITLES[c].length);
if (missing.length) { console.error("Not enough videos WITH SOUND in:", missing.map(([c]) => c).join(", "), "- nothing changed."); process.exit(1); }
await mongoose.connect(uri);
const db = mongoose.connection, col = db.collection("services");
const providers = await db.collection("users").find({ role: "provider" }).toArray();
if (!providers.length) { console.error("Seed users first."); process.exit(1); }
// arena must be exactly these 32: strip video from every other card
const all = await col.find({}).toArray(); let stripped = 0;
for (const doc of all) {
  const media = (doc.media || []).filter((m) => m.kind !== "video");
  if (media.length !== (doc.media || []).length) { await col.updateOne({ _id: doc._id }, { $set: { media } }); stripped++; }
}
console.log("Old videos stripped from cards:", stripped);
const enTitles = Object.values(TITLES).flat().map((t) => t[1]);
await col.deleteMany({ "i18n.en.title": { $in: enTitles } });
// interleave categories so neighbours never look alike
const rows = [], cats = Object.keys(TITLES);
for (let i = 0; i < 5; i++) for (const cat of cats) if (TITLES[cat][i]) rows.push([cat, TITLES[cat][i], picked[cat][i]]);
const now = Date.now();
await col.insertMany(rows.map(([cat, [ar, en], url], i) => {
  const c = img(COVERS[i]), type = ["social","design","dev","law"].includes(cat) ? "digital" : "onsite";
  return {
    i18n: { ar: { title: ar, description: D(ar) }, en: { title: en, description: DE(en) } },
    title: ar, description: D(ar), categories: [cat], owner: providers[i % providers.length]._id,
    priceType: "fixed", price: 700 + (i * 137) % 4200, serviceType: type,
    location: { type: "Point", coordinates: [31.2357 + (i % 7) * 0.01, 30.0444 + (i % 5) * 0.01], addressString: type === "onsite" ? "Cairo" : "" },
    images: [{ url: c, public_id: `reel32-${i}` }], tags: [cat], ordersCount: 6 + (i * 5) % 70,
    averageRating: Math.round((4.6 + (i % 5) * 0.1) * 10) / 10, reviewsCount: 8 + (i * 4) % 50,
    isActive: true, viewsCount: 150 + (i * 131) % 2600, edited: false, lang: "ar",
    media: [{ kind: "image", name: en, url: c }, { kind: "video", name: en, url: url + "#poster=" + encodeURIComponent(c) }],
    hiddenByBan: false, createdAt: new Date(now - i * 36e5), updatedAt: new Date(now - i * 36e5),
  };
}));
console.log("Inserted exactly", rows.length, "reels, all with sound");
await mongoose.disconnect();
console.log("Done.");

