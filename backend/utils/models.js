require('dotenv').config();

// Groq retires models regularly. If AI calls start failing with "model_decommissioned",
// set GROQ_MODEL in .env to a current one: https://console.groq.com/docs/models
const TEXT_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

// Turns spoken answers into text. whisper-large-v3-turbo is faster but less accurate
const SPEECH_MODEL = process.env.GROQ_SPEECH_MODEL || 'whisper-large-v3';

module.exports = { TEXT_MODEL, SPEECH_MODEL };
