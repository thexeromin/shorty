import express from "express";

import urls from "./routes/urls.js";

const app = express();
const PORT = process.env.PORT || 8000;

// for checking server status
app.get("/hello", (req, res) => {
  res.send("Hi...");
});

app.use(urls);

app.listen(PORT, () => {
  console.log("Server listening on PORT " + PORT);
});
