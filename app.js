import express from "express";
import path from "path";

import urls from "./routes/urls.js";

const app = express();
const PORT = process.env.PORT || 8000;

app.set("view engine", "ejs");
app.use("/static", express.static(path.join(import.meta.dirname, "public")));
app.use(express.urlencoded({ extended: true }));

// for checking server status
app.get("/hello", (req, res) => {
  res.send("Hi...");
});

app.get("/", (req, res) => {
  res.render("index");
});

app.use(urls);

app.listen(PORT, () => {
  console.log("Server listening on PORT " + PORT);
});
