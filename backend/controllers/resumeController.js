import asyncHandler from "express-async-handler";
import fetch from "node-fetch";
import FormData from "form-data";
import mongoose from "mongoose";
import ResumeAnalysis from "../models/ResumeAnalysisModel.js";

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || "http://localhost:8000";

// @desc    Compare a resume PDF with a job description
// @route   POST /api/resume
// @access  Private
const analyzeResume = asyncHandler(async (req, res) => {
    const jobDescription = (req.body?.jobDescription || "").trim();
    const jobTitle = (req.body?.jobTitle || "").trim().slice(0, 100);

    if (!req.file || !jobDescription) {
        res.status(400);
        throw new Error("Please add a resume PDF and a job description.");
    }

    const form = new FormData();
    form.append("file", req.file.buffer, { filename: "resume.pdf", contentType: "application/pdf" });
    form.append("job_description", jobDescription);

    let aiResponse;
    try {
        aiResponse = await fetch(`${AI_SERVICE_URL}/analyze-resume`, {
            method: "POST",
            body: form,
            headers: form.getHeaders(),
        });
    } catch {
        res.status(503);
        throw new Error("The AI service is not running.");
    }

    const result = await aiResponse.json().catch(() => ({}));
    if (!aiResponse.ok) {
        res.status(aiResponse.status);
        throw new Error(typeof result.detail === "string" ? result.detail : "The resume could not be analyzed.");
    }

    const analysis = await ResumeAnalysis.create({
        user: req.user._id,
        fileName: req.file.originalname.slice(0, 200),
        jobTitle,
        matchScore: result.matchScore,
        matchedSkills: result.matchedSkills,
        missingRequired: result.missingRequired,
        missingPreferred: result.missingPreferred,
        questions: result.questions,
    });
    res.status(201).json(analysis);
});

// @desc    List the current user's analyses, newest first
// @route   GET /api/resume
// @access  Private
const getAnalyses = asyncHandler(async (req, res) => {
    res.json(await ResumeAnalysis.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(20));
});

// @desc    Delete one of the current user's analyses
// @route   DELETE /api/resume/:id
// @access  Private
const deleteAnalysis = asyncHandler(async (req, res) => {
    const deleted = mongoose.isValidObjectId(req.params.id)
        && await ResumeAnalysis.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!deleted) {
        res.status(404);
        throw new Error("Analysis not found.");
    }
    res.json({ id: req.params.id });
});

export { analyzeResume, getAnalyses, deleteAnalysis };
