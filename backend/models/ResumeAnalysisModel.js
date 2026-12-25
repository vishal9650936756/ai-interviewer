import mongoose from "mongoose";

// Only the result is stored. The resume file and its text are never saved.
const resumeAnalysisSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true,
    },
    fileName: { type: String, required: true },
    jobTitle: { type: String, default: "" },
    matchScore: { type: Number, required: true, min: 0, max: 100 },
    matchedSkills: [String],
    missingRequired: [String],
    missingPreferred: [String],
    questions: [String],
}, {
    timestamps: true
});

export default mongoose.model("ResumeAnalysis", resumeAnalysisSchema);
