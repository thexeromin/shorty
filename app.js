import express from "express";
import path from "path";

import urls from "./routes/urls.js";

const app = express();
const PORT = process.env.PORT || 8000;

app.set("view engine", "ejs");
app.use(express.urlencoded({ extended: true }));
app.use("/static", express.static(path.join(import.meta.dirname, "public")));
app.use(
  "/bootstrap",
  express.static(path.join(import.meta.dirname, "node_modules/bootstrap/dist")),
);

app.use((req, res, next) => {
  res.locals.path = req.path;
  res.locals.title = "Shorty";
  res.locals.shortUrl = null;
  res.locals.error = null;
  next();
});

app.get("/", (req, res) => {
  res.render("index");
});
app.get("/error", (req, res) => {
  res.render("error", { msg: "error" });
});

app.use(urls);

app.listen(PORT, () => {
  console.log(`Server running at: http://localhost:${PORT}`);
});
