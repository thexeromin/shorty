import { customAlphabet } from "nanoid";
import { db } from "../db/database.js";
const nanoid = customAlphabet("1234567890abcdef", 10);

export const shortenUrl = (req, res) => {
  const url = req.body?.url;
  const baseUrl = `${req.protocol}://${req.get("host")}`;

  if (typeof url !== "string" || !url.trim()) {
    return res.status(400).json({ msg: "Please specify the url" });
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return res.status(400).json({ msg: "Invalid url" });
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    return res
      .status(400)
      .json({ msg: "Only http and https urls are allowed" });
  }

  // insert in database
  const insert = db.prepare(
    "INSERT INTO urls (shortCode, longUrl) VALUES (?, ?)",
  );

  try {
    const shortCode = nanoid(8);
    insert.run(shortCode, parsed.href);
    res.send(`${baseUrl}/${shortCode}`);
  } catch (err) {
    console.error(err);
    // instead of seding json pass error message to a view
    res.status(500).json({ error: "Failed to create short URL" });
  }
};

export const routeToOriginalUrl = (req, res) => {
  let find = db.prepare("SELECT * FROM urls WHERE shortCode = ?")
  const data = find.get(req.params.id)

  // render view instead of json
  if (!data) res.status(404).json({ msg: "Not found" });

  res.redirect(data.longUrl);
};
