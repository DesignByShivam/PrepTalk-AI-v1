require('dotenv').config();

// Groq retires models regularly. If AI calls start failing with "model_decommissioned",
// set GROQ_MODEL in .env to a current one: https://console.groq.com/docs/models
const TEXT_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

const SPEECH_MODEL = process.env.GROQ_SPEECH_MODEL || 'whisper-large-v3-turbo';

module.exports = { TEXT_MODEL, SPEECH_MODEL };
