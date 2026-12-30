require('dotenv').config();

// Groq retires models regularly. If AI calls start failing with "model_decommissioned",
// set GROQ_MODEL in .env to a current one: https://console.groq.com/docs/models
const TEXT_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

// Turns spoken answers into text. whisper-large-v3-turbo is faster but less accurate
const SPEECH_MODEL = process.env.GROQ_SPEECH_MODEL || 'whisper-large-v3';

// Small, quick checks. It has its own daily limit on Groq, which leaves more of TEXT_MODEL's for interviews
const CHECK_MODEL = process.env.GROQ_CHECK_MODEL || 'openai/gpt-oss-20b';

module.exports = { TEXT_MODEL, SPEECH_MODEL, CHECK_MODEL };
