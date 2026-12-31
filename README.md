# PrepTalk.AI

**Practice job interviews out loud with an AI interviewer, and get a clear report on how you did.**

**[Try it live: prep-talk-ai-v1.vercel.app](https://prep-talk-ai-v1.vercel.app)** (free, best in Chrome on a computer with a microphone)

![PrepTalk.AI home page](docs/images/home.png)

## Why we built it

Many students know the subject but struggle to explain it in an interview. They rarely get to practice speaking, and they rarely hear what went wrong.

PrepTalk.AI gives them a place to practice. You answer by voice, like on a video call. The AI interviewer listens, waits while you think, and asks follow-up questions about what you just said. At the end you get a report that shows what to improve.

## What you can do

| Feature | What it does |
|---|---|
| **Resume-based interview** | Asks about your own projects and experience, from your PDF or DOCX resume |
| **Company-based interview** | Matches the style and difficulty of 22 companies, such as Google, Flipkart and TCS, or any company you type |
| **Job-specific interview** | Reads a job description, finds its main requirements, and shows how well your answers match them |
| **Resume Checker** | Compares your resume with a role or job description, and lists strengths, missing skills and fixes |
| **Feedback report** | Scores the interview and reviews each answer, with a stronger example |
| **Dashboard** | Keeps your past interviews and shows your progress |

Questions are written by AI. They are not real questions from any company, and PrepTalk.AI is not connected with the companies it lists.

## Screenshots

The data in these screenshots is sample data.

| Live interview | Choose an interview |
|---|---|
| ![Live interview with subtitles](docs/images/live.png) | ![Three interview types](docs/images/interview-types.png) |
| **Company-based interview** | **Dashboard** |
| ![Company selection](docs/images/company.png) | ![Dashboard with progress](docs/images/dashboard.png) |

## How it works

```mermaid
flowchart LR
    U[User in Chrome] --> W[Website<br/>React on Vercel]
    W -->|login, saved interviews| F[Firebase<br/>Auth and Firestore]
    W <-->|live interview, Socket.IO| B[Backend<br/>Node.js on Render]
    W -->|resume, job description, audio| B
    B -->|checks login token| F
    B -->|questions, replies, report| G[Groq<br/>gpt-oss-120b]
    B -->|speech to text| S[Groq<br/>Whisper]
```

1. Chrome shows live subtitles while you speak, which also tells the app when you pause.
2. After a pause, a small AI model checks whether your answer sounds finished. If not, the interviewer keeps waiting.
3. The recorded answer goes to Whisper for a more accurate text. If that fails, the app uses the subtitles.
4. The interviewer replies with a follow-up question based on your answer.
5. When the interview ends, the AI writes the report, and it is saved to your account.

## Tech stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Socket.IO client
- **Backend:** Node.js, Express 5, Socket.IO, Multer, pdf-parse, Mammoth
- **AI:** Groq, with `openai/gpt-oss-120b`, `openai/gpt-oss-20b` and `whisper-large-v3`
- **Login and database:** Firebase Authentication and Cloud Firestore
- **Hosting:** Vercel and Render

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer, Chrome, and a free [Groq API key](https://console.groq.com/keys).

**1. Get the code**

```
git clone https://github.com/DesignByShivam/PrepTalk-AI-v1.git
cd PrepTalk-AI-v1
```

**2. Start the backend**

```
cd backend
npm install
cp .env.example .env
```

On Windows Command Prompt, use `copy` instead of `cp`. Add your Groq key to `.env`, then run:

```
npm start
```

**3. Start the website** in a second terminal

```
cd frontend
npm install
npm run dev
```

Open [localhost:5173](http://localhost:5173) in Chrome, and allow the microphone and camera.

**Use your own Firebase project.** The code points to the live site's Firebase project, so accounts you create locally are real accounts there. To use your own, turn on Google and email login, publish `firestore.rules`, change the values in `frontend/src/utils/firebase.js`, and set `FIREBASE_PROJECT_ID` in `backend/.env`.

### Settings

| Where | Name | What it is for |
|---|---|---|
| Backend | `GROQ_API_KEY` | Required. Your Groq key |
| Backend | `ALLOWED_ORIGINS` | Websites that may use the backend. Default: `http://localhost:5173` |
| Backend | `FIREBASE_PROJECT_ID` | Your Firebase project, if you use your own |
| Backend | `DAILY_INTERVIEW_MINUTES` | Interview minutes a day for all users. Default: 90 |
| Backend | `DAILY_USER_INTERVIEW_MINUTES` | Interview minutes a day for each user. Default: 30 |
| Frontend | `VITE_API_URL` | The backend's address. Default: `http://localhost:5005` |

## Project structure

```
backend/
  server.js             API endpoints
  controllers/          Live interview over Socket.IO
  utils/                AI prompts, resume reading, login check, daily limits
frontend/src/
  pages/                One file per page
  components/           Shared parts, such as the header and the interview setup steps
  utils/                Firebase, API calls, audio recording, saved data
docs/images/            Screenshots for this page
firestore.rules         Who can read and write the database
render.yaml             Backend hosting settings
```

## Privacy and security

- The Groq key stays on the backend and never reaches the browser.
- AI features need a logged-in user with a verified email.
- Database rules let each user read and change only their own profile and interviews.
- Resumes and voice recordings are sent to Groq for processing. The backend does not save the files. The report and the text of your answers are saved in Firestore.

## Known limits

- The live site uses free plans, so it allows about 90 interview minutes a day in total.
- The backend sleeps after 15 quiet minutes. The next visitor may wait about a minute, and the website shows a message meanwhile.
- Voice is tested in Chrome on a computer. Other browsers may not show live subtitles.
- The tone and expression notes in the report are guesses from your words. The app does not analyze your camera video.

## Research paper

This project is described in our paper:

> Shivam Pandey, Siddhi Panhale, Jagruti Tarmale, Rahul Jinturkar. "PrepTalk AI: An Intelligent System for Real-Time Mock Interview." *Journal of Emerging Technologies and Innovative Research (JETIR)*, Volume 13, Issue 4, April 2026. Paper ID: JETIR2604852.

PrepTalk.AI began as a college team project at Watumull Institute of Engineering and Technology. A redesigned version 2 is in progress.
