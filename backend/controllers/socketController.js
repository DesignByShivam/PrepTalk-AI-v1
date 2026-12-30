const { generateLiveResponse, scoreLiveInterview } = require('../utils/ai');
const { getCompany } = require('../utils/companies');
const { getJob } = require('../utils/jobs');
const { verifyUser } = require('../utils/auth');
const { reserveInterview } = require('../utils/limits');

const DURATIONS = [10, 15, 30];
const RECONNECT_MS = 5 * 60 * 1000; // How long an interview waits for a user who lost connection
const MAX_ANSWER_LENGTH = 5000;

// The interview each user is taking now
// Map<uid, { id, socket, context, history, startTime, maxAnswers, isScoring, report, cleanup }>
const interviews = new Map();

const endInterview = (uid, interview) => {
    clearTimeout(interview.cleanup);
    if (interviews.get(uid) === interview) interviews.delete(uid);
};

const isRateLimited = (error) => /\b429\b|rate limit/i.test(`${error.status} ${error.message}`);

const getGreeting = ({ studentName, jobRole, resumeText, company, job }) => {
    const resumeNote = resumeText ? "I've read your resume. " : '';
    if (company) {
        return `Hello ${studentName}, I'm your AI interviewer. Today we'll practise an interview in the style of ${company.name}, for the ${jobRole} role. ${resumeNote}To start, please introduce yourself.`;
    }
    if (job) {
        return `Hello ${studentName}, I'm your AI interviewer. I've read the job description for the ${jobRole} role, and my questions will follow what it asks for. ${resumeNote}To start, please introduce yourself.`;
    }
    return `Hello ${studentName}, I'm your AI interviewer for the ${jobRole} position. I've reviewed your resume. Shall we begin with a brief introduction?`;
};

const initSocket = (io) => {
    io.use(async (socket, next) => {
        try {
            socket.uid = await verifyUser(socket.handshake.auth.token);
            next();
        } catch (error) {
            console.error('Login check failed:', error.message);
            next(new Error('Please log in again to continue.'));
        }
    });

    io.on('connection', (socket) => {
        const { uid } = socket;
        const { interviewId } = socket.handshake.auth;

        // Back after a lost connection: continue the same interview
        let interview = interviews.get(uid);
        if (interview && interviewId && interview.id === interviewId) {
            clearTimeout(interview.cleanup);
            interview.socket = socket;
            if (interview.report) {
                socket.emit('interview_report', interview.report);
                endInterview(uid, interview);
            } else {
                const last = interview.history[interview.history.length - 1];
                socket.emit('interview_resumed', { lastMessage: last.role === 'assistant' ? last.content : null });
            }
        } else {
            interview = null;
        }

        socket.on('start_interview', (data) => {
            if (interview) return; // Continued above

            const minutes = DURATIONS.includes(data.duration) ? data.duration : DURATIONS[0];
            const blocked = reserveInterview(uid, minutes);
            if (blocked) return socket.emit('interview_blocked', { message: blocked });

            const previous = interviews.get(uid);
            if (previous) endInterview(uid, previous);

            const context = {
                studentName: String(data.studentName || 'Candidate').slice(0, 60),
                jobRole: String(data.jobRole || '').slice(0, 80),
                resumeText: String(data.resumeText || '').slice(0, 20000),
                company: getCompany(data.company),
                job: getJob(data.job)
            };
            const greeting = getGreeting(context);
            interview = {
                id: interviewId,
                socket,
                context,
                history: [{ role: 'assistant', content: greeting }],
                startTime: Date.now(),
                maxAnswers: minutes * 2
            };
            interviews.set(uid, interview);
            console.log(`Interview started (${minutes} min)`);
            socket.emit('ai_response', { text: greeting });
        });

        // The user's answer, already turned into text
        socket.on('user_audio_text', async (data) => {
            const current = interview;
            if (!current || current.isScoring) return;

            current.history.push({ role: 'user', content: String(data.text || '').slice(0, MAX_ANSWER_LENGTH) });
            if (current.history.filter(message => message.role === 'user').length > current.maxAnswers) {
                return current.socket.emit('ai_response', { text: "That's all the questions for this session. Please press End Session to see your report." });
            }

            try {
                const text = await generateLiveResponse(current.history, current.context);
                current.history.push({ role: 'assistant', content: text });
                current.socket.emit('ai_response', { text });
            } catch (error) {
                console.error('Live Reply Error:', error.message);
                current.socket.emit('ai_response', {
                    text: isRateLimited(error)
                        ? 'The free AI service is busy right now. Please wait a minute, then say that again.'
                        : "I'm having trouble connecting. Please say that again."
                });
            }
        });

        // End the interview and make the report
        socket.on('end_interview', async () => {
            const current = interview;
            if (!current || current.isScoring) return;

            current.isScoring = true;
            const duration = Math.floor((Date.now() - current.startTime) / 1000);
            const history = [...current.history];
            try {
                const feedback = await scoreLiveInterview(history, current.context);
                current.report = { duration, messageCount: history.length, feedback, history };
                // If the user lost connection meanwhile, they get the report when they are back
                if (current.socket.connected) {
                    current.socket.emit('interview_report', current.report);
                    endInterview(uid, current);
                }
            } catch (error) {
                console.error('Interview Scoring Error:', error.message);
                // Keep the interview so the user can press End Session again
                current.isScoring = false;
                current.socket.emit('interview_report_error', {
                    message: isRateLimited(error)
                        ? 'The free AI service is busy, so we could not score your interview yet. Please wait a minute and press End Session again.'
                        : 'We could not score your interview. Please press End Session to try again.'
                });
            }
        });

        socket.on('disconnect', () => {
            const current = interview;
            if (!current || current.socket !== socket) return;
            current.cleanup = setTimeout(() => endInterview(uid, current), RECONNECT_MS);
        });
    });
};

// Express middleware: speech endpoints work only during an interview. Use after requireUser
const requireInterview = (req, res, next) => {
    if (!interviews.has(req.uid)) {
        return res.status(403).json({ success: false, message: 'Please start an interview first.' });
    }
    next();
};

module.exports = { initSocket, requireInterview };
