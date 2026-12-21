# PrepTalk.AI (v1)

An AI mock interview platform for students. Upload your resume, and PrepTalk reads it, generates interview questions about your own experience, runs a live voice interview with an AI interviewer, and gives you a feedback report at the end.

v1 was built as a college team project in 2026. A redesigned v2 is in progress.

## What it does
- **Resume analysis:** upload a PDF or DOCX resume; the backend extracts the text and structures it with an LLM.
- **Personalised questions:** interview questions generated from your resume and target role.
- **Live AI interview:** a real-time voice interview with an AI interviewer avatar, over Socket.IO.
- **General mock interview:** practice by domain and role without a resume.
- **Feedback report and dashboard:** scores and suggestions after each interview.
- **Sign up and log in:** email and password, email OTP, or Google sign-in.

## Tech stack
- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Socket.IO client
- **Backend:** Node.js, Express 5, Socket.IO, Groq SDK (LLM), Multer, pdf-parse, Mammoth, Nodemailer, Firebase Admin

## Run it locally
You need Node.js 20 or newer.

1. Backend
   ```
   cd backend
   cp .env.example .env   # then add your Groq key and Gmail app password
   npm install
   node server.js
   ```
   It runs on http://localhost:5005. Firebase is optional: put a `serviceAccountKey.json` in `backend/` to enable it.
2. Frontend, in a second terminal
   ```
   cd frontend
   npm install
   npm run dev
   ```
   Open http://localhost:5173 in Chrome and allow the microphone and camera.

## Project structure
```
backend/
  server.js                  Express + Socket.IO server, resume upload endpoints
  controllers/socketController.js   live interview session logic
  utils/                     resume parsing, AI calls, question generation, email OTP
frontend/src/
  pages/                     Home, Login, Onboarding, ResumeAnalyzer, Interview, LiveInterview, Dashboard, ...
  components/                Navbar, Footer, AIAvatar, ProtectedRoute
```
