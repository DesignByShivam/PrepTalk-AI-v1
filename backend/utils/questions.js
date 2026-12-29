const Groq = require("groq-sdk");
require('dotenv').config();
const { TEXT_MODEL } = require('./models');

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

/**
 * Generates a sequence of interview questions based on resume analysis using Groq
 * @param {Object} analysis - The structured resume data
 * @param {number} duration - 10, 15, or 30 mins
 * @param {string} role - Target job role
 * @returns {Promise<Array>} List of question objects
 */
async function generateQuestions(analysis, duration, role) {
    try {
        // Calculate number of questions based on duration (approx 2-3 mins per question)
        const questionCount = duration === 10 ? 5 : duration === 15 ? 8 : 12;

        const prompt = `
            You are conducting a professional mock interview for a ${role} position.
            Candidate Profile Summary:
            - Experience Level: ${analysis.experienceLevel}
            - Education: ${analysis.education}
            - Top Skills: ${analysis.matchedSkills ? analysis.matchedSkills.join(', ') : 'N/A'}
            - Assessment: ${analysis.assessment}

            Generate exactly ${questionCount} interview questions. 
            
            IMPORTANT - Complexity Guidelines:
            - If duration is 10 mins: Keep questions concise and direct.
            - If duration is 15 mins: Include follow-up aspects in technical questions.
            - If duration is 30 mins: Generate complex, multi-part scenarios and deep behavioral questions. The "question sizes" should be longer and more detailed.

            The questions should follow this logical sequence:
            1. Introduction & Background (1 question)
            2. Resume-specific technical questions based on their projects/experience (approx 40% of total)
            3. Role-specific behavioral and situational questions (approx 40% of total)
            4. Closing/Culture-fit (1 question)

            Format the output as a JSON array of objects, where each object has:
            - id: index
            - category: (Introduction, Technical, Behavioral, Closing)
            - question: The actual question text (Ensure longer text for 30min duration).
            - target_competency: What this question aims to evaluate.

            Return ONLY the valid JSON array. Do not include markdown code blocks.
        `;

        const completion = await groq.chat.completions.create({
            messages: [
                {
                    role: "user",
                    content: prompt,
                },
            ],
            model: TEXT_MODEL,
            temperature: 0.7,
            response_format: { type: "json_object" }, // Enforce JSON
        });

        const responseContent = completion.choices[0]?.message?.content;

        if (responseContent) {
            // Groq's json_object mode usually returns an object key like { "questions": [...] } or sometimes just the structure requested.
            // Since we asked for an array, but json_object mode requires a root object usually, let's parse it and see.
            // Actually, Llama 3 is good at following instructions. Let's try to parse.

            // Note: response_format: { type: "json_object" } REQUIRES "json" to be in the prompt. (Checked above)
            const parsed = JSON.parse(responseContent);

            // If it returns an object with a key 'questions' or similar, extract it.
            // If it returns the array directly (rare with json_object mode), unlikely.
            // Let's assume it might wrap it or return an object. 

            if (Array.isArray(parsed)) return parsed;
            if (parsed.questions && Array.isArray(parsed.questions)) return parsed.questions;

            // If purely object, try to map values
            return Object.values(parsed).find(v => Array.isArray(v)) || [];
        }

        return [];
    } catch (error) {
        console.error('Groq Question Generation Error:', error);
        // Fallback
        return [
            { id: 1, category: "Introduction", question: "Tell me about yourself.", target_competency: "Communication" },
            { id: 2, category: "Behavioral", question: "Describe a challenge you faced.", target_competency: "Problem Solving" }
        ];
    }
}

module.exports = { generateQuestions };
