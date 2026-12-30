require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');

const { parseResume } = require('./utils/parser');
const { TIERS, COMPANIES } = require('./utils/companies');
const { decodeResume, isAnswerFinished, reviewResume, transcribeAnswer, analyzeJobDescription } = require('./utils/ai');
const { generateQuestions } = require('./utils/questions');
const { TEXT_MODEL } = require('./utils/models');
const { requireUser } = require('./utils/auth');
const { limitRequests } = require('./utils/limits');

const http = require('http');
const { Server } = require('socket.io');
const { initSocket, requireInterview } = require('./controllers/socketController');

const APP_VERSION = '1.12'; // Keep in step with frontend/src/pages/LiveInterview.jsx

// Websites that may use this backend, separated by commas
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map(origin => origin.trim().replace(/\/$/, ''));

const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: ALLOWED_ORIGINS,
        methods: ["GET", "POST"]
    }
});

// Initialize Socket Controller
initSocket(io);

const PORT = process.env.PORT || 5005;

// Middleware
app.use(cors({ origin: ALLOWED_ORIGINS }));
app.use(express.json());

// Set up Multer for file storage (memory storage for parsing)
const storage = multer.memoryStorage();
const upload = multer({ storage: storage, limits: { fileSize: 10 * 1024 * 1024 } });

// Basic Health Check
app.get('/', (req, res) => {
    res.send('PrepTalk AI Backend is running.');
});

/**
 * Endpoint: Upload Resume and Parse Content
 * POST /api/upload
 */
app.post('/api/upload', requireUser, limitRequests, upload.single('resume'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded.' });
        }

        const targetRole = req.body.role || 'Software Developer';
        const fileBuffer = req.file.buffer;
        const fileExt = path.extname(req.file.originalname).toLowerCase();

        // Validate File Type
        const allowedExtensions = ['.pdf', '.doc', '.docx'];
        if (!allowedExtensions.includes(fileExt)) {
            return res.status(400).json({ success: false, message: 'Invalid file type. Only PDF and DOC/DOCX are allowed.' });
        }

        // Parse resume based on extension
        const textContent = await parseResume(fileBuffer, fileExt);

        if (!textContent) {
            return res.status(422).json({ success: false, message: 'We could not read any text in this file. If it is a scanned resume, please upload a text-based PDF or DOCX.' });
        }

        // AI Decoding Phase
        const aiAnalysis = await decodeResume(textContent, targetRole);

        // Phase 2: AI Question Generation
        const duration = req.body.duration || 15;
        const questions = await generateQuestions(aiAnalysis, duration, targetRole);

        res.json({
            success: true,
            filename: req.file.originalname,
            analysis: aiAnalysis,
            questions: questions,
            resumeText: textContent // Needed for Live Interview context
        });

    } catch (error) {
        console.error('Upload Error:', error);
        res.status(500).json({ success: false, message: 'Server error during upload/parsing.' });
    }
});

// Endpoint: Companies for the company-based interview
app.get('/api/companies', (req, res) => {
    const tiers = Object.entries(TIERS).map(([id, { label, difficulty }]) => ({ id: Number(id), label, difficulty }));
    res.json({ success: true, tiers, companies: COMPANIES });
});

// Endpoint: Find what a job description asks for, for the job-specific interview
app.post('/api/analyze-job', requireUser, limitRequests, async (req, res) => {
    try {
        const jobDescription = String(req.body.jobDescription || '').trim().slice(0, 10000);
        if (!jobDescription) return res.status(400).json({ success: false, message: 'Please paste a job description.' });

        const job = await analyzeJobDescription(jobDescription);
        if (!job) {
            return res.status(422).json({ success: false, message: 'This does not look like a job description. Please paste the full text, including the required skills.' });
        }
        res.json({ success: true, job });
    } catch (error) {
        console.error('Job Analysis Error:', error);
        res.status(502).json({ success: false, message: 'The AI could not read this job description right now. Please try again.' });
    }
});

// Endpoint: Read the text of a resume, without an AI review
app.post('/api/read-resume', requireUser, upload.single('resume'), async (req, res) => {
    try {
        const fileExt = path.extname(req.file?.originalname || '').toLowerCase();
        if (!['.pdf', '.docx'].includes(fileExt)) {
            return res.status(400).json({ success: false, message: 'Please upload a PDF or DOCX file.' });
        }
        const resumeText = await parseResume(req.file.buffer, fileExt);
        if (!resumeText) {
            return res.status(422).json({ success: false, message: 'We could not read any text in this file. If it is a scanned resume, please upload a text-based PDF or DOCX.' });
        }
        res.json({ success: true, resumeText });
    } catch (error) {
        console.error('Read Resume Error:', error);
        res.status(500).json({ success: false, message: 'We could not read this resume. Please try another file.' });
    }
});

// Endpoint: Turn a spoken interview answer into text
app.post('/api/transcribe', requireUser, requireInterview, upload.single('audio'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No audio uploaded.' });
        }
        const { question, name, role } = req.body;
        const text = await transcribeAnswer(req.file.buffer, req.file.originalname, { question, name, role });
        res.json({ success: true, text });
    } catch (error) {
        console.error('Transcription Error:', error.message);
        res.status(502).json({ success: false, message: 'Could not transcribe the answer.' });
    }
});

// Endpoint: Has the candidate finished answering, or are they still thinking?
app.post('/api/answer-finished', requireUser, requireInterview, async (req, res) => {
    try {
        const { question, answer } = req.body;
        if (!answer) return res.status(400).json({ success: false, message: 'No answer given.' });
        res.json({ success: true, finished: await isAnswerFinished(question || '', answer) });
    } catch (error) {
        console.error('Answer Check Error:', error);
        res.status(502).json({ success: false, message: 'Could not check the answer.' });
    }
});

// Endpoint: Resume Checker (by role or job description)
app.post('/api/check-resume', requireUser, limitRequests, upload.single('resume'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'Please upload your resume first.' });
        }
        const fileExt = path.extname(req.file.originalname).toLowerCase();
        if (!['.pdf', '.docx'].includes(fileExt)) {
            return res.status(400).json({ success: false, message: 'Please upload a PDF or DOCX file.' });
        }
        const { role, jobDescription } = req.body;
        if (!role && !jobDescription) {
            return res.status(400).json({ success: false, message: 'Please choose a role or paste a job description.' });
        }

        const resumeText = await parseResume(req.file.buffer, fileExt);
        if (!resumeText) {
            return res.status(422).json({ success: false, message: 'We could not read any text in this file. If it is a scanned resume, please upload a text-based PDF or DOCX.' });
        }

        const review = await reviewResume(resumeText, { role, jobDescription });
        res.json({ success: true, review, resumeText });
    } catch (error) {
        console.error('Resume Check Error:', error);
        res.status(502).json({ success: false, message: 'The AI could not review your resume right now. Please try again.' });
    }
});

// Endpoint: Analyze Interview (Feedback)
app.post('/api/analyze-interview', requireUser, limitRequests, async (req, res) => {
    try {
        const { interviewData } = req.body;

        if (!interviewData || !Array.isArray(interviewData)) {
            return res.status(400).json({ success: false, message: "Invalid interview data format" });
        }

        const { analyzeInterview } = require('./utils/ai');
        const feedback = await analyzeInterview(interviewData);

        res.json({
            success: true,
            feedback: feedback
        });

    } catch (error) {
        console.error('Analysis Error:', error);
        res.status(500).json({ success: false, message: 'Server error during analysis.' });
    }
});

// Errors from the steps before an endpoint, such as a file that is too large
app.use((error, req, res, next) => {
    console.error('Request Error:', error.message);
    if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ success: false, message: 'This file is too large. Please use a file under 10 MB.' });
    }
    res.status(400).json({ success: false, message: 'We could not process this request.' });
});

httpServer.listen(PORT, () => {
    console.log(`PrepTalk version ${APP_VERSION}`);
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Socket.IO Server running`);
    console.log(`AI Engine: Groq (${TEXT_MODEL})`);
});
