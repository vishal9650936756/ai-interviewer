import express from "express";
import { analyzeResume, deleteAnalysis, getAnalyses } from "../controllers/resumeController.js";
import { protect } from "../middleware/authMiddleware.js";
import { uploadResume } from "../middleware/resumeUploadMiddleware.js";

const router = express.Router();

router.use(protect);
router.route("/").get(getAnalyses).post(uploadResume, analyzeResume);
router.route("/:id").delete(deleteAnalysis);

export default router;
