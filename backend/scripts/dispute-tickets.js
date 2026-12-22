import "dotenv/config";
import mongoose from "mongoose";
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
await mongoose.connect(uri);
const orders = mongoose.connection.collection("orders");
const tickets = mongoose.connection.collection("tickets");
let made = 0;
for await (const o of orders.find({ status: "disputed" })) {
  if (await tickets.findOne({ order: o._id, type: "conference", status: { $ne: "closed" } })) continue;
  const opener = o.disputeBy === "provider" ? o.provider : o.client;
  await tickets.insertOne({
    user: opener, type: "conference",
    subject: `نزاع: ${(o.title || "طلب").toString()}`.slice(0, 120),
    status: "open", order: o._id, ...(o.job ? { job: o.job } : {}),
    participants: [o.client, o.provider],
    messages: [{ sender: opener, senderRole: o.disputeBy === "provider" ? "talent" : "client", message: o.disputeText || "تم فتح نزاع على الطلب", createdAt: new Date(), updatedAt: new Date() }],
    createdAt: new Date(), updatedAt: new Date(),
  });
  made++; console.log("ticket for order:", o._id.toString());
}
console.log("made:", made);
await mongoose.disconnect();
