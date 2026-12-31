import express from "express";
import { redirectToOriginalUrl, shortenUrl } from "../controller/urls.js";

const router = express.Router();

router.post("/shorten", shortenUrl);
router.get("/:id", redirectToOriginalUrl);

export default router;
