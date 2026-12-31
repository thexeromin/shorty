import { customAlphabet } from "nanoid";
import { db } from "../db/database.js";
const nanoid = customAlphabet("1234567890abcdef", 10);

export const shortenUrl = (req, res) => {
  const url = req.body?.url;
  const baseUrl = `${req.protocol}://${req.get("host")}`;

  if (typeof url !== "string" || !url.trim()) {
    return res.render("error", { msg: "Please specify the url" });
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return res.render("error", { msg: "Invalid url" });
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    return res.render("error", { msg: "Only http and https urls are allowed" });
  }

  // insert in database
  const insert = db.prepare(
    "INSERT INTO urls (shortCode, longUrl) VALUES (?, ?)",
  );

  try {
    const shortCode = nanoid(8);
    insert.run(shortCode, parsed.href);
    res.render("index", {
      shortUrl: `${baseUrl}/${shortCode}`,
    });
  } catch (err) {
    console.error(err);
    res.render("error", { msg: "Failed to create short URL" });
  }
};

const findByShortCode = db.prepare(
  "SELECT longUrl FROM urls WHERE shortCode = ?",
);

export const redirectToOriginalUrl = (req, res) => {
  try {
    const url = findByShortCode.get(req.params.id);

    if (!url) {
      return res.status(404).render("error", { msg: "The key is not valid" });
    }

    res.redirect(url.longUrl);
  } catch (error) {
    console.error("Redirect failed:", error);
    res.status(500).render("error", { msg: "Something went wrong" });
  }
};
