import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
if (!uri) { console.error("Mongo URI not found in backend/.env"); process.exit(1); }
await mongoose.connect(uri);
const db = mongoose.connection;
const provider = await db.collection("users").findOne({ role: "provider" });
const client = await db.collection("users").findOne({ role: "client" });
if (!provider || !client) { console.error("No provider/client found"); process.exit(1); }
const cover = "https://images.unsplash.com/photo-1611926653458-09294b3142bf?auto=format&fit=crop&w=1600&q=85";
const arT = "\u0625\u062f\u0627\u0631\u0629 \u0648\u062a\u0633\u0648\u064a\u0642 \u0635\u0641\u062d\u0627\u062a \u0627\u0644\u0633\u0648\u0634\u064a\u0627\u0644 \u0645\u064a\u062f\u064a\u0627: \u0645\u062d\u062a\u0648\u0649 \u0648\u0625\u0639\u0644\u0627\u0646\u0627\u062a \u0645\u0645\u0648\u0644\u0629 \u0648\u0646\u0645\u0648 \u062d\u0642\u064a\u0642\u064a";
const enT = "Social media marketing and page management: content, paid ads and real growth";
const arD = "\u062e\u0637\u0629 \u062a\u0633\u0648\u064a\u0642 \u0633\u0648\u0634\u064a\u0627\u0644 \u0645\u064a\u062f\u064a\u0627 \u0643\u0627\u0645\u0644\u0629 \u0644\u0635\u0641\u062d\u062a\u0643: \u0645\u062d\u062a\u0648\u0649 \u0634\u0647\u0631\u064a \u0648\u0625\u0639\u0644\u0627\u0646\u0627\u062a \u0645\u0645\u0648\u0644\u0629 \u0648\u062a\u0642\u0627\u0631\u064a\u0631 \u0623\u062f\u0627\u0621 \u0648\u0627\u0636\u062d\u0629\u060c \u0648\u0641\u0644\u0648\u0633\u0643 \u0645\u062d\u0641\u0648\u0638\u0629 \u0641\u064a \u0627\u0644\u0636\u0645\u0627\u0646 \u0648\u0645\u0628\u062a\u062a\u062d\u0631\u0631\u0634 \u063a\u064a\u0631 \u0644\u0645\u0627 \u062a\u0623\u0643\u062f \u0627\u0644\u0627\u0633\u062a\u0644\u0627\u0645.";
const enD = "A full social media marketing plan for your page: monthly content, paid ads and clear performance reports. Your money stays in escrow and is only released when you confirm receipt.";
const now = new Date();
if (!(await db.collection("services").findOne({ categories: "social" }))) {
  await db.collection("services").insertOne({
    i18n: { ar: { title: arT, description: arD }, en: { title: enT, description: enD } },
    title: arT, description: arD, categories: ["social"], owner: provider._id,
    priceType: "fixed", price: 3500, serviceType: "digital",
    location: { type: "Point", coordinates: [31.2357, 30.0444], addressString: "" },
    images: [{ url: cover, public_id: "showcase-social" }], tags: ["social"], ordersCount: 64,
    averageRating: 4.9, reviewsCount: 47, isActive: true, viewsCount: 1800, edited: false, lang: "ar",
    media: [{ kind: "image", name: enT, url: cover }], hiddenByBan: false, createdAt: now, updatedAt: now,
  });
  console.log("Inserted social service card");
} else console.log("Social service already exists");
const jAr = "\u0645\u062d\u062a\u0627\u062c \u0645\u0633\u0648\u0651\u0642 \u0633\u0648\u0634\u064a\u0627\u0644 \u0645\u064a\u062f\u064a\u0627 \u064a\u062f\u064a\u0631 \u0635\u0641\u062d\u0629 \u0627\u0644\u0643\u0627\u0641\u064a\u0647 \u0628\u062a\u0627\u0639\u064a \u0634\u0647\u0631 \u0643\u0627\u0645\u0644";
const jEn = "Need a social media marketer to run my cafe page for a full month";
const jArD = "\u0639\u0627\u064a\u0632 \u062e\u0637\u0629 \u0645\u062d\u062a\u0648\u0649 \u0648\u0625\u0639\u0644\u0627\u0646\u0627\u062a \u0645\u0645\u0648\u0644\u0629 \u0644\u0635\u0641\u062d\u0629 \u0643\u0627\u0641\u064a\u0647 \u062c\u062f\u064a\u062f\u060c \u0645\u0639 \u062a\u0642\u0631\u064a\u0631 \u0623\u0633\u0628\u0648\u0639\u064a \u0628\u0627\u0644\u0623\u0631\u0642\u0627\u0645. \u0627\u0644\u062f\u0641\u0639 \u062f\u0627\u062e\u0644 \u0627\u0644\u0645\u0646\u0635\u0629 \u0641\u0642\u0637.";
const jEnD = "I want a content plan and paid ads for a new cafe page, with a weekly numbers report. Payment inside the platform only.";
if (!(await db.collection("jobposts").findOne({ categories: "social" }))) {
  await db.collection("jobposts").insertOne({
    i18n: { ar: { title: jAr, description: jArD }, en: { title: jEn, description: jEnD } },
    title: jAr, description: jArD, client: client._id, categories: ["social"],
    budgetType: "fixed", budget: { min: 2500, max: 4500 }, skillsRequired: ["social"], jobType: "digital",
    location: { type: "Point", coordinates: [31.2357, 30.0444], addressString: "" },
    attachments: [], status: "open", proposalsCount: 5, viewsCount: 320, isActive: true, lang: "ar",
    media: [{ kind: "image", name: jEn, url: cover }], edited: false, hiddenByBan: false, createdAt: now, updatedAt: now,
  });
  console.log("Inserted social job post");
} else console.log("Social job already exists");
await mongoose.disconnect();
console.log("Done");
