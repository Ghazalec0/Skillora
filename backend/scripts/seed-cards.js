import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
// [arabic, english, category, price, pexels photo id]
const NEW = [
 ["تصميم لوجو لبراند جديد","Logo design for a new brand","design",1500,196644],
 ["تصميم بوستات سوشيال ميديا","Social media posts design","social",900,905163],
 ["عمل موقع شركة تعريفي","Company profile website","dev",8000,546819],
 ["متجر إلكتروني كامل","Full online store","dev",15000,230544],
 ["تورتة زفاف ثلاث طبقات","Three-tier wedding cake","cake",3500,1721932],
 ["تورتة عيد ميلاد أطفال","Kids birthday cake","cake",1200,1056117],
 ["دولاب ملابس خشب عمولة","Custom wooden wardrobe","wood",18000,1080721],
 ["مكتب خشب بدرجين","Wooden desk with two drawers","wood",6500,373912],
 ["تصليح تسريب سباكة","Plumbing leak repair","plumb",800,6419128],
 ["تركيب خلاطات وحمامات","Faucets and bathroom installation","plumb",2500,1454806],
 ["تصوير منتجات للمتاجر","Product photography for stores","photo",2000,996329],
 ["تصوير فرح كامل","Full wedding photography","photo",7000,1264210],
 ["تنظيم حفلة خطوبة","Engagement party organizing","event",9000,3171837],
 ["ديكور قاعة أفراح","Wedding hall decor","event",12000,169190],
 ["صياغة عقود واتفاقيات","Contracts drafting","law",3000,5668473],
 ["برنامج تدريب وتغذية","Training and nutrition program","fit",1000,4162451],
];
await mongoose.connect(uri);
const col = mongoose.connection.collection("services");
const base = await col.findOne({ "media.kind": { $ne: "video" } }) || await col.findOne({});
let added = 0;
for (const [ar, en, cat, price, pid] of NEW) {
  if (await col.findOne({ "i18n.en.title": en })) { console.log("exists:", en); continue; }
  const img = `https://images.pexels.com/photos/${pid}/pexels-photo-${pid}.jpeg?auto=compress&cs=tinysrgb&w=900`;
  const r = await fetch(img, { method: "HEAD" }).catch(() => null);
  if (!r?.ok) { console.log("BAD IMAGE, skipped:", en); continue; }
  const doc = { ...base };
  delete doc._id; delete doc.slug;
  Object.assign(doc, {
    title: ar, category: cat, categoryKey: cat, price,
    description: `${ar}. شغل متقن وتواصل واضح وتسليم في المعاد. الفلوس محجوزة في الضمان ومبتتحررش غير لما تأكد الاستلام.`,
    images: [{ url: img }], media: [{ kind: "image", name: en, url: img }],
    i18n: { ar: { title: ar, description: `${ar}. شغل متقن وتسليم في المعاد.` }, en: { title: en, description: `${en}. Quality work and on-time delivery.` } },
    createdAt: new Date(), updatedAt: new Date(),
  });
  await col.insertOne(doc);
  added++; console.log("added:", ar);
}
console.log("added total:", added);
await mongoose.disconnect();
