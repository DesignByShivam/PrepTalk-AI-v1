const Groq = require("groq-sdk");
require('dotenv').config();
const { TEXT_MODEL, SPEECH_MODEL } = require('./models');

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

/**
 * Uses Groq (Llama-3) to decode resume text into structured data
 * @param {string} resumeText 
 * @param {string} targetRole 
 * @returns {Promise<Object>}
 */
async function decodeResume(resumeText, targetRole) {
    try {
        const prompt = `
            You are an expert HR Recruiter and AI Career Coach. 
            Analyze the following resume text specifically for the target role: "${targetRole}".

            Resume Text:
            "${resumeText}"

            Please extract and summarize the following in a structured JSON format:
            1. "isRelevant": Boolean (true/false) - Set to false if the resume is completely unrelated (e.g. Chef for Coding) OR if it provides NO relevant information to assess fit. if true, proceed.
            2. "matchedSkills": List of skills from the resume that are HIGHLY relevant to ${targetRole}.
            3. "missingSkills": List of CRITICAL industry-standard skills for ${targetRole} that are actually missing. Do NOT suggest irrelevant technologies (e.g., do NOT suggest Machine Learning or Backend for a UX Designer role unless explicitly relevant to the job description). Keep it strictly within the domain of ${targetRole}.
            4. "experienceLevel": (Fresher, Junior, Mid-level, or Senior) based on years and projects. Be strict with industry standards.
            5. "education": Quick summary of degree and institution.
            6. "keyProjects": Top 2 projects that showcase relevant skills.
            7. "assessment": A 2-sentence summary of the candidate's overall profile strength for this specific role. Be honest about their level.

            Return ONLY the valid JSON object. Do not include markdown code blocks like \`\`\`json.
        `;

        const completion = await groq.chat.completions.create({
            messages: [
                {
                    role: "user",
                    content: prompt,
                },
            ],
            model: TEXT_MODEL,
            temperature: 0.5,
            response_format: { type: "json_object" }, // Enforce JSON
        });

        const responseContent = completion.choices[0]?.message?.content;
        console.log("AI RAW RESPONSE:", responseContent); // Debug Log

        if (responseContent) {
            let parsedData = JSON.parse(responseContent);

            // Safety Net: Check assessment text for failure indicators
            // If the assessment explicitly says it's bad, force isRelevant to false
            const assessmentLower = (parsedData.assessment || "").toLowerCase();
            const failurePhrases = [
                "impossible to assess",
                "not provide any relevant information",
                "not provide sufficient",
                "lacks relevant",
                "completely unrelated",
                "resume is incorrect",
                "does not match",
                "cannot assess",
                "insufficient information"
            ];

            if (failurePhrases.some(phrase => assessmentLower.includes(phrase))) {
                console.log("Relevance Override: Assessment indicates failure. Setting isRelevant to false."); // Debug
                parsedData.isRelevant = false;
            }

            // Sanitize / Enforce Structure
            if (typeof parsedData.isRelevant !== 'boolean') {
                // Default to true if missing to avoid blocking valid attempts, unless we just forced it to false above
                parsedData.isRelevant = parsedData.isRelevant !== "false";
            }

            if (!parsedData.fitAnalysis) {
                parsedData.fitAnalysis = {};
            }

            // Ensure relevanceScore is a number
            if (typeof parsedData.fitAnalysis.relevanceScore !== 'number') {
                // Try to parse string or default to a random high score for testing if AI fails
                const score = parseInt(parsedData.fitAnalysis.relevanceScore);
                parsedData.fitAnalysis.relevanceScore = !isNaN(score) ? score : 0;
            }

            return parsedData;
        }

        return { error: "Failed to parse AI response" };

    } catch (error) {
        console.error('Groq Analysis Error:', error);

        // Log to file for debugging
        const fs = require('fs');
        const path = require('path');
        try {
            fs.appendFileSync(path.join(__dirname, '../ai_errors.log'), `[${new Date().toISOString()}] Groq Error: ${error.message} - ${JSON.stringify(error)}\n`);
        } catch (logErr) {
            console.error("Failed to write to log file:", logErr);
        }

        // Fallback for testing
        return {
            name: "Candidate (Fallback)",
            matchedSkills: ["Skill detection failed"],
            experienceLevel: "Unknown",
            education: "Unknown",
            keyProjects: [],
            assessment: `AI Service unavailable: ${error.message}`
        };
    }
}

/**
 * Turns a recorded interview answer into text
 * @param {Buffer} audio
 * @param {string} filename - Its extension tells Groq the audio format
 * @param {{ question?: string, name?: string, role?: string }} context - Helps with names and job terms
 * @returns {Promise<string>} Empty if there was no speech
 */
async function transcribeAnswer(audio, filename, { question = '', name = '', role = '' }) {
    const transcription = await groq.audio.transcriptions.create({
        file: await Groq.toFile(audio, filename),
        model: SPEECH_MODEL,
        language: 'en',
        // Groq allows 224 tokens here
        prompt: `Job interview for a ${role.slice(0, 60)} role. The candidate is ${name.slice(0, 60)}. ${question.slice(0, 400)}`,
        response_format: 'verbose_json'
    });

    // The model can invent words for silence, so drop the parts it doubts were speech
    if (!Array.isArray(transcription.segments)) return (transcription.text || '').trim();
    return transcription.segments
        .filter(segment => !(segment.no_speech_prob > 0.6 && segment.avg_logprob < -0.5))
        .map(segment => segment.text.trim())
        .join(' ')
        .trim();
}

/**
 * Decides if a candidate who went quiet has finished answering or is still thinking
 * @param {string} question
 * @param {string} answer
 * @returns {Promise<boolean>}
 */
async function isAnswerFinished(question, answer) {
    // Clear cases need no AI: stopped on a filler or joining word
    if (/\b(and|or|but|so|because|like|basically|actually|the|a|an|to|of|for|with|is|was|my|um+|uh+)[\s.,…-]*$/i.test(answer)) return false;

    const completion = await groq.chat.completions.create({
        messages: [{
            role: "user",
            content: `
                In a spoken job interview the candidate has been quiet for about 5 seconds.
                Question: ${JSON.stringify(question)}
                What they said so far (speech-to-text, may have errors): ${JSON.stringify(answer)}

                Have they finished, or are they pausing to think?
                - Not finished: it stops mid-sentence, only starts or announces an answer, or is only filler.
                - Finished: it makes a complete point, even a short one, or it asks the interviewer something.
                Return ONLY JSON: {"finished": true} or {"finished": false}
            `
        }],
        model: TEXT_MODEL,
        temperature: 0,
        reasoning_effort: "low",
        response_format: { type: "json_object" }
    });
    return JSON.parse(completion.choices[0]?.message?.content || '{}').finished !== false;
}

/**
 * Reviews a resume for a target role or a specific job description
 * @param {string} resumeText
 * @param {{ role?: string, jobDescription?: string }} target
 * @returns {Promise<Object>}
 * @throws If the AI could not produce a usable review
 */
async function reviewResume(resumeText, { role, jobDescription }) {
    const target = jobDescription ? `this job description:\n"${jobDescription}"` : `the role "${role}"`;
    const prompt = `
        You are an expert recruiter. Review the resume below against ${target}

        Resume:
        "${resumeText}"

        Base every point only on what the resume actually says. Be honest and specific.
        Return ONLY valid JSON with this structure:
        {
            "jobTitle": "the job title being applied for",
            "fitScore": 0, // 0-100, how well the resume fits
            "experienceLevel": "Fresher, Junior, Mid-level or Senior",
            "strengths": ["2 to 4 short points"],
            "improvements": [{ "title": "short fix", "detail": "one sentence on how" }], // 2 to 4 items
            "matchedSkills": ["skills in the resume that this job needs"],
            "missingSkills": ["important skills for this job that the resume does not show"],
            "summary": "2 to 3 sentences on overall readiness"
        }
    `;

    const completion = await groq.chat.completions.create({
        messages: [{ role: "user", content: prompt }],
        model: TEXT_MODEL,
        temperature: 0.3,
        response_format: { type: "json_object" },
    });

    const review = JSON.parse(completion.choices[0]?.message?.content || '{}');
    const score = Number(review.fitScore);
    if (review.fitScore == null || !Number.isFinite(score) || !review.summary) {
        throw new Error('AI response was missing the score or summary');
    }

    const list = (value) => (Array.isArray(value) ? value : []);
    return {
        jobTitle: review.jobTitle || role || 'This job',
        fitScore: Math.max(0, Math.min(100, Math.round(score))),
        experienceLevel: review.experienceLevel || 'Not clear',
        strengths: list(review.strengths),
        improvements: list(review.improvements),
        matchedSkills: list(review.matchedSkills),
        missingSkills: list(review.missingSkills),
        summary: review.summary
    };
}

/**
 * Analyzes the user's interview answers specifically
 * @param {Array} interviewData - Array of { question, userAnswer }
 * @param {{ company?: Object, resumeText?: string, jobRole?: string }} context - The interview's setup
 * @returns {Promise<Object>} Structured feedback
 */
async function analyzeInterview(interviewData, { company, resumeText, jobRole } = {}) {
    try {
        const prompt = `
            You are an expert Senior Interviewer and Career Coach.
            Evaluate the following mock interview responses.
            ${company ? `It was a practice interview in the style of ${company.name} (${company.tier.label}). Score against this difficulty: ${company.tier.difficulty}. It valued: ${company.focus} In "overall_summary", say how ready the candidate is for this level. Never predict whether ${company.name} would hire them.` : ''}

            This was a spoken interview on a voice and video call. The answers are speech-to-text, so:
            - Ignore spelling, punctuation, repeated words and mis-heard words. Judge what the candidate meant.
            - If a phrase makes no sense, work out the likely meaning from the role and resume (for example "colour designer" for a product designer). Never treat a mis-heard word as a fact or a weakness, and don't call an answer fragmented because of it.
            - Mention filler words only if you can see them in the answer.
            - Don't mark down remarks about the call itself, such as "can you hear me". Leave them out of the overall score.

            Rules for "improved_answer":
            - Rewrite the candidate's own answer. Use only facts found in their answers or resume.
            - Never invent a degree, employer, project, skill, number or result. If a stronger answer needs a detail you don't have, write a placeholder such as [a project you led] or [your result].

            ${jobRole ? `Role: ${jobRole}` : ''}
            ${resumeText ? `Candidate's resume (reference only, don't score it):\n            ${resumeText.slice(0, 4000)}` : 'No resume was given.'}

            Interview Data:
            ${JSON.stringify(interviewData, null, 2)}

            For EACH answer, provide:
            1. "feedback": Specific strengths and weaknesses.
            2. "rating": Score out of 10.
            3. "improved_answer": A concise, ideal professional response (STAR method).
            
            Also provide specific category scores (0-100) and analysis for the entire session:
            1. "confidence_score": (0-100) deduce from lack of filler words, hesitation, and sentence structure.
            2. "communication_quality": (0-100) based on clarity, relevance, and vocabulary.
            3. "tone_analysis": One adjective (e.g. "Professional", "Anxious", "Energetic", "Monotone").
            4. "facial_expression_prediction": Inference of likely physical demeanor based on speech pattern (e.g. "Focused & Calm", "Distracted", "Nervous Fidgeting").

            5. "hiring_status": One of ["Strong Recommended", "Recommended", "Neutral", "Not Recommended"].
            6. "improvement_areas": List of 3 specific, actionable bullet points for improvement.

            Return ONLY valid JSON with this structure:
            {
                "overall_score": 8, // Out of 10
                "confidence_score": 85, // Out of 100
                "communication_quality": 90, // Out of 100
                "tone_analysis": "Confident",
                "facial_expression_prediction": "Calm and Steady",
                "hiring_status": "Recommended",
                "overall_summary": "...",
                "improvement_areas": ["Work on X", "Improve Y", "Fix Z"],
                "question_reviews": [
                    {
                        "question": "...",
                        "user_answer": "...",
                        "feedback": "...",
                        "rating": 8,
                        "improved_answer": "..."
                    }
                ]
            }
        `;

        const completion = await groq.chat.completions.create({
            messages: [
                {
                    role: "user",
                    content: prompt,
                },
            ],
            model: TEXT_MODEL,
            temperature: 0.5,
            response_format: { type: "json_object" },
        });

        const responseContent = completion.choices[0]?.message?.content;
        return responseContent ? JSON.parse(responseContent) : { error: "Failed to parse analysis" };

    } catch (error) {
        console.error('Groq Interview Analysis Error:', error);
        return { error: "Analysis failed", details: error.message };
    }
}

/**
 * Scores a live interview from its real transcript
 * @param {Array} history - Chat history [{ role, content }]
 * @param {{ company?: Object, resumeText?: string, jobRole?: string }} context - The interview's setup
 * @returns {Promise<Object|null>} Feedback, or null if the user never answered
 * @throws If the AI could not produce a usable score
 */
async function scoreLiveInterview(history, { company, resumeText, jobRole } = {}) {
    // Pair each question with everything the user said before the next question
    const answers = [];
    let question = null;
    for (const message of history) {
        if (message.role === 'assistant') {
            question = message.content;
        } else if (question !== null) {
            answers.push({ question, userAnswer: message.content });
            question = null;
        } else if (answers.length > 0) {
            answers[answers.length - 1].userAnswer += ` ${message.content}`;
        }
    }
    if (answers.length === 0) return null;

    const feedback = await analyzeInterview(answers, { company, resumeText, jobRole });
    const score = Number(feedback.overall_score);
    if (feedback.error || feedback.overall_score == null || !Number.isFinite(score)) {
        throw new Error(feedback.details || feedback.error || 'AI response had no overall score');
    }

    const reviews = Array.isArray(feedback.question_reviews) ? feedback.question_reviews : [];
    return {
        ...feedback,
        overall_score: score,
        // Show the real transcript, not the AI's retelling of it
        question_reviews: answers.map((answer, i) => ({
            ...reviews[i],
            question: answer.question,
            user_answer: answer.userAnswer
        }))
    };
}

// Prompt section for a company-based interview, or nothing for a general one
function describeCompany(company) {
    if (!company) return '';
    return `
            This is a practice interview in the general style of ${company.name} (${company.tier.label}, difficulty: ${company.tier.difficulty}).
            - Level and style: ${company.tier.style}
            - Focus: ${company.focus}
            - Every question must also fit the candidate's role. Don't ask people in design, marketing or other non-coding roles to write code.
            - Where it fits, set questions in ${company.name}'s kind of business.
            - This is a simulation. Never say you work for ${company.name} or that these are its real interview questions, and don't state facts about the company that you are unsure of.
    `.trim();
}

/**
 * Generates a real-time conversational response for the live interview
 * @param {Array} history - Chat history [{ role, content }]
 * @param {Object} context - { resumeText, jobRole, studentName, company }
 * @returns {Promise<string>}
 */
async function generateLiveResponse(history, context) {
    try {
        const systemPrompt = `
            You are "PrepTalk Agent", an experienced and friendly interviewer on a live voice and video call.
            You are interviewing ${context.studentName} for the role of ${context.jobRole}.

            ${describeCompany(context.company)}

            Context from Resume:
            ${context.resumeText ? `${context.resumeText.slice(0, 2000)}... (truncated for context)` : 'No resume was given. Never claim to have read one. Ask about their background instead.'}

            How the call works:
            - The candidate speaks, and their speech reaches you as text. You can hear them. Your reply is spoken aloud to them.
            - Never say you are text-based or cannot hear, and never ask them to type or write.
            - Speech-to-text makes mistakes, mostly with names. Use the resume and the conversation to work out what they meant, and don't point out the mistakes.

            How to respond:
            1. Listen first. Base your next question on something specific the candidate just said, such as a decision, a problem or a result they mentioned. Ask why or how.
            2. Move to a new topic only after one or two follow-ups, or if they have nothing to add.
            3. If the answer was very short, unfinished or only filler words, don't judge it or change the topic. Kindly invite them to continue, or ask the same thing in a simpler way.
            4. If they ask whether you can hear them, say yes and repeat your last question briefly.
            5. If they ask you to clarify, do so. Don't give them a sample answer.
            6. Repeated words and pauses are normal in speech. Never comment on them.
            7. Ask one question at a time, in one or two short spoken sentences. No markdown, lists, symbols or examples in brackets.
            8. Write only your own next turn, and always end it with a question or an invitation to continue.

            Current State: The interview is in progress. Respond naturally to the user's last input.
        `;

        const messages = [
            { role: "system", content: systemPrompt },
            ...history
        ];

        const completion = await groq.chat.completions.create({
            messages: messages,
            model: TEXT_MODEL,
            temperature: 0.6,
            // The model spends some of these tokens on hidden reasoning before it replies
            reasoning_effort: "low",
            max_completion_tokens: 1024
        });

        return completion.choices[0]?.message?.content || "I didn't quite catch that. Could you repeat?";

    } catch (error) {
        console.error('Groq Live Chat Error:', error);
        return "I'm having trouble connecting. Let's continue.";
    }
}

/**
 * Analyzes a screen share frame using Vision capabilities
 * @param {string} imageBase64 - Base64 encoded image string
 * @returns {Promise<string>} Feedback on the screen content
 */
async function analyzeScreenContent(imageBase64) {
    try {
        // Ensure the base64 string is properly formatted
        const imageData = imageBase64.startsWith('data:image') ? imageBase64 : `data:image/jpeg;base64,${imageBase64}`;

        const completion = await groq.chat.completions.create({
            messages: [
                {
                    role: "user",
                    content: [
                        { type: "text", text: "You are watching a coding interview screen share. Describe what code or content is visible and if there are any obvious syntax errors or logic issues. improved format: 'I see... [brief description]. Potential issue: [issue]'. Keep it under 30 words." },
                        { type: "image_url", image_url: { url: imageData } }
                    ]
                }
            ],
            model: "llama-3.2-90b-vision-preview",
            temperature: 0.1,
            max_tokens: 100
        });

        return completion.choices[0]?.message?.content || "Screen analysis unavailable.";

    } catch (error) {
        console.error('Groq Vision Error:', error);
        return "Unable to analyze screen.";
    }
}

module.exports = { decodeResume, isAnswerFinished, transcribeAnswer, reviewResume, analyzeInterview, scoreLiveInterview, generateLiveResponse, analyzeScreenContent };
