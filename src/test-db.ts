import { Client } from "pg";
import dotenv from "dotenv";

dotenv.config();

async function testConnection() {
  const client = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  try {
    await client.connect();
    console.log("✅ Connected to DB");
  } catch (err) {
    console.error("❌ DB connection failed:", err);
  } finally {
    await client.end();
  }
}

testConnection();
