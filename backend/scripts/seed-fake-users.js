import "dotenv/config";
import mongoose from "mongoose";
import fs from "fs";

import { argon2id } from 'hash-wasm';
import crypto from 'crypto';

const uri =
  process.env.MONGODB_URI ||
  process.env.MONGO_URI ||
  process.env.DATABASE_URL ||
  process.env.DB_URI;

if (!uri) {
  console.error("Mongo URI not found in backend/.env");
  process.exit(1);
}

const firstNames = [
  "Ahmed", "Mohamed", "Mahmoud", "Mostafa", "Omar", "Youssef", "Karim",
  "Ali", "Hassan", "Ibrahim", "Khaled", "Tarek", "Amr", "Sherif", "Hossam",
  "Fatma", "Mariam", "Nour", "Sara", "Hana", "Salma", "Dina", "Rana",
  "Yasmin", "Aya", "Mona", "Heba", "Shimaa", "Eman", "Nada"
];

const lastNames = [
  "Hassan", "Ibrahim", "Mahmoud", "Ali", "Mohamed", "Ahmed", "Khalil",
  "Samir", "Nasser", "Farouk", "Adel", "Samy", "Rady", "Fathy", "Gaber",
  "Osman", "Zaki", "Hamdy", "Lotfy", "Shawky"
];

const PASSWORD = "Skillora@1234";
const COUNT = 60;

await mongoose.connect(uri);

const hashedPassword = await argon2id({ password: PASSWORD, salt: crypto.randomBytes(16), parallelism: 1, iterations: 3, memorySize: 65536, hashLength: 32, outputType: 'encoded' });
const usersCollection = mongoose.connection.collection("users");

const created = [];

for (let i = 0; i < COUNT; i++) {
  const first = firstNames[i % firstNames.length];
  const last = lastNames[Math.floor(i / firstNames.length) % lastNames.length];
  const name = `${first} ${last}`;
  const email = `${first.toLowerCase()}.${last.toLowerCase()}${100 + i}@gmail.com`;

  await usersCollection.updateOne(
    { email },
    {
      $setOnInsert: {
        name,
        email,
        password: hashedPassword,
        role: "student",
        isEmailVerified: true,
        isVerified: true,
        isActive: true,
        status: "active",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    },
    { upsert: true }
  );

  created.push({ name, email, password: PASSWORD });
}

const output = created
  .map((u) => `${u.name} | ${u.email} | ${u.password}`)
  .join("\n");

fs.writeFileSync("fake-users.txt", output);

console.log(output);
console.log(`\nDone: ${created.length} users added/checked.`);
console.log("Saved to fake-users.txt");

await mongoose.disconnect();

