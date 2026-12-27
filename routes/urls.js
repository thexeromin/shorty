import express from "express";
import { routeToOriginalUrl, shortenUrl } from "../controller/urls.js";

const router = express.Router();

router.get("/:id", routeToOriginalUrl);
router.post("/shorten", shortenUrl);

export default router;
