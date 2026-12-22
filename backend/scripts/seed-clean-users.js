import "dotenv/config";
import mongoose from "mongoose";
import fs from "fs";
import { argon2id } from "hash-wasm";
import crypto from "crypto";

const uri = process.env.MONGODB_URI || process.env.MONGO_URI || process.env.DATABASE_URL || process.env.DB_URI;
const PASSWORD = "Skillora@1234";

const clients = [
"Ahmed Samir","Mohamed Adel","Mahmoud Fathy","Mostafa Nasser","Omar Khalil","Youssef Hamdy","Karim Shawky","Ali Mansour","Hassan Radwan","Ibrahim Selim",
"Khaled Farouk","Tarek Aziz","Amr Gamal","Sherif Nabil","Hossam Eldin","Fatma Elzahraa","Mariam Ashraf","Nour Eldin","Sara Maher","Hana Walid",
"Salma Rami","Dina Hesham","Rana Sameh","Yasmin Fouad","Aya Tamer","Mona Bassam","Heba Magdy","Shimaa Adel","Eman Mostafa","Nada Karim",
"Ahmed Lotfy","Mohamed Zaki","Mahmoud Osman","Mostafa Gaber","Omar Rady","Youssef Samy","Karim Nader","Ali Fawzy","Hassan Amin","Ibrahim Yassin",
"Khaled Mourad","Tarek Saad","Amr Helmy","Sherif Wagdy","Hossam Barakat","Fatma Nour","Mariam Samy","Nour Hany","Sara Adel","Hana Sherif",
"Salma Mostafa","Dina Khaled","Rana Tarek","Yasmin Amr","Aya Mohamed","Mona Ahmed","Heba Samir","Shimaa Khalil","Eman Rady","Nada Fathy"
];

const talents = [
"Ahmed Masry","Mohamed Shaban","Mahmoud Attia","Mostafa Hegazy","Omar Elsayed","Youssef Badr","Karim Elshamy","Ali Elgendy","Hassan Elbadry","Ibrahim Elkomy",
"Khaled Desouky","Tarek Elnagar","Amr Elhawary","Sherif Elmasry","Hossam Elshazly","Fatma Elshamy","Mariam Elgendy","Nour Elbadry","Sara Hegazy","Hana Desouky",
"Salma Elsayed","Dina Badr","Rana Elhawary","Yasmin Shaban","Aya Attia","Mona Elshazly","Heba Elkomy","Shimaa Elnagar","Eman Masry","Nada Elshamy"
];

await mongoose.connect(uri);
const users = mongoose.connection.collection("users");

await users.deleteMany({ email: { $regex: "\\.(hassan|ibrahim)(1[0-5][0-9]|2[0-2][0-9])@gmail\\.com$" } });
console.log("Old fake users deleted");

const hashedPassword = await argon2id({ password: PASSWORD, salt: crypto.randomBytes(16), parallelism: 1, iterations: 3, memorySize: 65536, hashLength: 32, outputType: "encoded" });

async function addUsers(names, role, start) {
  const rows = [];
  for (let i = 0; i < names.length; i++) {
    const name = names[i];
    const email = name.toLowerCase().replace(" ", ".") + (start + i) + "@gmail.com";
    await users.updateOne({ email }, { $setOnInsert: {
      name, email, password: hashedPassword, role,
      isEmailVerified: true, isVerified: true, isActive: true, status: "active",
      skills: role === "provider" ? ["Web Development", "Node.js", "React"] : [],
      bio: role === "provider" ? "Experienced freelancer ready to work on new projects." : "",
      hourlyRate: role === "provider" ? 25 : 0,
      isAvailable: role === "provider",
      createdAt: new Date(), updatedAt: new Date()
    }}, { upsert: true });
    rows.push(`${i + 1}. ${name} | ${email}`);
  }
  return rows;
}

const clientRows = await addUsers(clients, "client", 300);
const talentRows = await addUsers(talents, "provider", 400);

const output = "CLIENTS\n" + clientRows.join("\n") + "\n\nTALENTS\n" + talentRows.join("\n") + "\n\nPassword: " + PASSWORD;
fs.writeFileSync("fake-users-clean.txt", output);
console.log(output);
await mongoose.disconnect();
