console.log('Backend starting up...');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const admin = require('firebase-admin');
require('dotenv').config();

// Initialize Firebase
try {
    const serviceAccount = require('./serviceAccountKey.json');
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
        storageBucket: `${serviceAccount.project_id}.appspot.com`
    });
    console.log('Firebase Admin initialized successfully.');
} catch (error) {
    console.error('Firebase Initialization Error:', error.message);
}

const { parseResume } = require('./utils/parser');
const { TIERS, COMPANIES } = require('./utils/companies');
const { decodeResume, isAnswerFinished, reviewResume, transcribeAnswer, analyzeJobDescription } = require('./utils/ai');
const { generateQuestions } = require('./utils/questions');
const { TEXT_MODEL } = require('./utils/models');

const http = require('http');
const { Server } = require('socket.io');
const initSocket = require('./controllers/socketController');

const APP_VERSION = '1.11'; // Keep in step with frontend/src/pages/LiveInterview.jsx

const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: "*", // Allow all for dev, restrict in prod
        methods: ["GET", "POST"]
    }
});

// Initialize Socket Controller
initSocket(io);

const PORT = process.env.PORT || 5005;

// Middleware
app.use(cors());
app.use(express.json());

// Set up Multer for file storage (memory storage for parsing)
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// Basic Health Check
app.get('/', (req, res) => {
    res.send('PrepTalk AI Backend is running.');
});

// AI & System Status Check
app.get('/api/status', async (req, res) => {
    try {
        res.json({
            success: true,
            backend: "Online",
            gemini: "Ready (will test during upload)",
            firebase: admin.apps.length > 0 ? "Initialized" : "Error",
            socket: "Active",
            message: "Backend is ready to accept resume uploads!"
        });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * Endpoint: Upload Resume and Parse Content
 * POST /api/upload
 */
app.post('/api/upload', upload.single('resume'), async (req, res) => {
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

        console.log(`Parsing file for ${targetRole}: ${req.file.originalname}`);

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
app.post('/api/analyze-job', async (req, res) => {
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
app.post('/api/read-resume', upload.single('resume'), async (req, res) => {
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
app.post('/api/transcribe', upload.single('audio'), async (req, res) => {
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
app.post('/api/answer-finished', async (req, res) => {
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
app.post('/api/check-resume', upload.single('resume'), async (req, res) => {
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
app.post('/api/analyze-interview', async (req, res) => {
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

// In-memory OTP Store (Map: email -> { code, expiresAt })
const otpStore = new Map();

// Endpoint: Send OTP
app.post('/api/auth/send-otp', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ success: false, message: "Email is required" });

        // Generate 6-digit code
        const otpCode = Math.floor(100000 + Math.random() * 900000).toString();

        // Save to store (expires in 10 mins)
        otpStore.set(email, {
            code: otpCode,
            expiresAt: Date.now() + 10 * 60 * 1000
        });

        // Send Email
        const { sendOTPEmail } = require('./utils/email');
        const sent = await sendOTPEmail(email, otpCode);

        if (sent) {
            res.json({ success: true, message: "OTP sent successfully" });
        } else {
            res.status(500).json({ success: false, message: "Failed to send email" });
        }

    } catch (error) {
        console.error("OTP Error:", error);
        res.status(500).json({ success: false, message: "Server error" });
    }
});

// Endpoint: Verify OTP
app.post('/api/auth/verify-otp', (req, res) => {
    try {
        const { email, otp } = req.body;
        if (!email || !otp) return res.status(400).json({ success: false, message: "Missing fields" });

        const record = otpStore.get(email);

        if (!record) {
            return res.status(400).json({ success: false, message: "OTP not found or expired" });
        }

        if (Date.now() > record.expiresAt) {
            otpStore.delete(email);
            return res.status(400).json({ success: false, message: "OTP expired" });
        }

        if (record.code === otp) {
            otpStore.delete(email); // One-time use
            return res.json({ success: true, message: "Verified" });
        } else {
            return res.status(400).json({ success: false, message: "Invalid code" });
        }

    } catch (error) {
        console.error("Verify Error:", error);
        res.status(500).json({ success: false, message: "Server error" });
    }
});

httpServer.listen(PORT, () => {
    console.log(`PrepTalk version ${APP_VERSION}`);
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Socket.IO Server running`);
    console.log(`AI Engine: Groq (${TEXT_MODEL})`);
});
