import multer from "multer";

// Kept in memory, not on disk, because a resume holds personal details.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype === "application/pdf") return cb(null, true);
        cb(new Error("Please upload a PDF file."));
    },
}).single("resumeFile");

const uploadResume = (req, res, next) => {
    upload(req, res, (error) => {
        if (!error) return next();
        res.status(400);
        next(error.code === "LIMIT_FILE_SIZE" ? new Error("The PDF must be smaller than 5 MB.") : error);
    });
};

export { uploadResume };
