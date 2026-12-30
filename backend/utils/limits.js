// Daily limits, because Groq's free plan allows about 100 AI requests a day for the whole site.
// An interview uses roughly one request per minute. The counts are kept in memory,
// so they start again when the server restarts.
const DAILY_MINUTES = Number(process.env.DAILY_INTERVIEW_MINUTES) || 90;
const DAILY_USER_MINUTES = Number(process.env.DAILY_USER_INTERVIEW_MINUTES) || 30;
const DAILY_USER_REQUESTS = 15; // Resume checks, job descriptions and so on

let day = '';
let totalMinutes = 0;
let users = new Map(); // uid -> { minutes, requests }

function getUsage(uid) {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== day) {
        day = today;
        totalMinutes = 0;
        users = new Map();
    }
    if (!users.has(uid)) users.set(uid, { minutes: 0, requests: 0 });
    return users.get(uid);
}

/**
 * Counts an interview towards today's limits
 * @returns {string|null} Why it can't start, or null if it can
 */
function reserveInterview(uid, minutes) {
    const usage = getUsage(uid);
    if (usage.minutes + minutes > DAILY_USER_MINUTES) {
        const left = DAILY_USER_MINUTES - usage.minutes;
        return left >= 10
            ? `You have ${left} minutes of practice left today. Please choose a shorter interview.`
            : `You have used your ${DAILY_USER_MINUTES} free practice minutes for today. Please come back tomorrow.`;
    }
    if (totalMinutes + minutes > DAILY_MINUTES) {
        return "PrepTalk has reached today's free AI limit for all users. Please try again tomorrow.";
    }
    usage.minutes += minutes;
    totalMinutes += minutes;
    return null;
}

// Express middleware for AI features outside the interview. Use after requireUser
function limitRequests(req, res, next) {
    const usage = getUsage(req.uid);
    if (usage.requests >= DAILY_USER_REQUESTS) {
        return res.status(429).json({ success: false, message: "You have reached today's free limit for this feature. Please try again tomorrow." });
    }
    usage.requests++;
    next();
}

module.exports = { reserveInterview, limitRequests };
