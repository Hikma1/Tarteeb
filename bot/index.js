require("dotenv").config();
const express = require("express");
const { Pool } = require("pg");

const app = express();
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl:
    process.env.DATABASE_URL && !process.env.DATABASE_URL.includes("localhost")
      ? { rejectUnauthorized: false }
      : false,
});

// Your Tarteeb user id (from: SELECT id, email FROM users;)
const MY_USER_ID = parseInt(process.env.MY_USER_ID || "1", 10);

const keywords = ["exam", "assignment", "deadline", "quiz", "submission", "due", "project"];

function findMatchedKeyword(text) {
  const lower = text.toLowerCase();
  return keywords.find((k) => lower.includes(k)) || null;
}

async function handleIncomingMessage(message) {
  const text = message.text || message.caption;
  if (!text) return;

  const matched = findMatchedKeyword(text);
  if (!matched) {
    console.log("No keyword found, skipped:", text.slice(0, 60));
    return;
  }

  await pool.query(
    "INSERT INTO announcements (text, detected_keyword, user_id) VALUES ($1, $2, $3)",
    [text, matched, MY_USER_ID]
  );
  console.log("Saved announcement, keyword:", matched);
}

// Telegram sends every new message here
app.post("/webhook", async (req, res) => {
  try {
    const update = req.body;
    if (update && update.message) {
      await handleIncomingMessage(update.message);
    }
  } catch (error) {
    console.error("WEBHOOK ERROR:", error.message);
  }
  res.sendStatus(200); // always answer 200 so Telegram doesn't retry forever
});

app.get("/", (req, res) => res.send("Tarteeb bot is running."));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log("Bot listening on port " + PORT));