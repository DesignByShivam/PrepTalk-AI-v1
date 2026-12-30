const { generateLiveResponse, analyzeScreenContent, scoreLiveInterview } = require('../utils/ai');
const { getCompany } = require('../utils/companies');
const { getJob } = require('../utils/jobs');

// Store active interview sessions
// Map<socketId, { context: Object, history: Array }>
const sessions = new Map();

module.exports = (io) => {
    io.on('connection', (socket) => {
        console.log(`Client connected: ${socket.id}`);

        // Initialize session
        socket.on('start_interview', async (data) => {
            const { resumeText, jobRole, studentName } = data;
            const company = getCompany(data.company);
            const job = getJob(data.job);
            console.log(`Starting interview for ${studentName} (${jobRole}${company ? `, ${company.name} style` : ''})`);

            sessions.set(socket.id, {
                context: { resumeText, jobRole, studentName, company, job },
                history: [],
                startTime: Date.now()
            });

            // Send initial greeting
            const resumeNote = resumeText ? "I've read your resume. " : '';
            let greeting = `Hello ${studentName}, I'm your AI interviewer for the ${jobRole} position. I've reviewed your resume. Shall we begin with a brief introduction?`;
            if (company) {
                greeting = `Hello ${studentName}, I'm your AI interviewer. Today we'll practise an interview in the style of ${company.name}, for the ${jobRole} role. ${resumeNote}To start, please introduce yourself.`;
            } else if (job) {
                greeting = `Hello ${studentName}, I'm your AI interviewer. I've read the job description for the ${jobRole} role, and my questions will follow what it asks for. ${resumeNote}To start, please introduce yourself.`;
            }

            // Add to history
            const session = sessions.get(socket.id);
            session.history.push({ role: 'assistant', content: greeting });

            socket.emit('ai_response', {
                text: greeting,
                audio: null // TODO: Add TTS generation here later
            });
        });

        // Handle user speech (transcribed text)
        socket.on('user_audio_text', async (data) => {
            const { text } = data;
            const session = sessions.get(socket.id);

            if (!session) {
                return socket.emit('error', { message: 'Session not found' });
            }

            console.log(`User (${socket.id}): ${text}`);

            // Add user message to history
            session.history.push({ role: 'user', content: text });

            try {
                // Generate AI response
                const aiResponse = await generateLiveResponse(session.history, session.context);

                // Add AI response to history
                session.history.push({ role: 'assistant', content: aiResponse });

                socket.emit('ai_response', {
                    text: aiResponse,
                    audio: null
                });

            } catch (error) {
                console.error('AI Generation Error:', error);
                socket.emit('error', { message: 'Failed to generate response' });
            }
        });

        // Handle screen sharing checks
        socket.on('screen_frame', async (data) => {
            const { imageBase64 } = data; // frame from canvas

            try {
                const analysis = await analyzeScreenContent(imageBase64);
                socket.emit('screen_analysis', {
                    feedback: analysis
                });
            } catch (error) {
                console.error('Screen Analysis Error:', error);
            }
        });

        // End interview and generate report
        socket.on('end_interview', async () => {
            const session = sessions.get(socket.id);
            if (!session || session.isScoring) return;

            console.log(`Ending interview for ${socket.id}`);
            session.isScoring = true;
            const duration = Math.floor((Date.now() - session.startTime) / 1000);
            const history = [...session.history];

            try {
                const feedback = await scoreLiveInterview(history, session.context);
                socket.emit('interview_report', { duration, messageCount: history.length, feedback, history });
                sessions.delete(socket.id);
            } catch (error) {
                console.error('Interview Scoring Error:', error);
                // Keep the session so the user can press End Session again
                session.isScoring = false;
                socket.emit('interview_report_error', {
                    message: 'We could not score your interview. Please press End Session to try again.'
                });
            }
        });

        socket.on('disconnect', () => {
            console.log(`Client disconnected: ${socket.id}`);
            sessions.delete(socket.id);
        });
    });
};
