import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { StepTitle, ResumeStep, DurationStep, readResume, selectStyle } from '../components/InterviewSetup'

const MIN_LENGTH = 100
const MAX_LENGTH = 10000

const JobInterview = () => {
    const navigate = useNavigate()
    const [jobDescription, setJobDescription] = useState('')
    const [job, setJob] = useState(null) // What the AI found in the job description
    const [resumeFile, setResumeFile] = useState(null)
    const [duration, setDuration] = useState(10)
    const [analyzing, setAnalyzing] = useState(false)
    const [starting, setStarting] = useState(false)

    const showError = (error) => {
        console.error('Job Interview Setup Error:', error)
        alert(error.response?.data?.message || 'Failed to connect to backend. Please ensure the server is running on port 5005.')
    }

    const handleAnalyze = async () => {
        if (jobDescription.trim().length < MIN_LENGTH) {
            alert('Please paste the full job description text. Links cannot be read.')
            return
        }
        setAnalyzing(true)
        try {
            const { data } = await axios.post('http://localhost:5005/api/analyze-job', { jobDescription })
            setJob(data.job)
        } catch (error) {
            showError(error)
        } finally {
            setAnalyzing(false)
        }
    }

    const handleStart = async () => {
        if (!job) {
            alert('Please paste a job description and click Analyze first.')
            return
        }
        if (!job.title.trim()) {
            alert('Please type the job title.')
            return
        }
        setStarting(true)
        try {
            const resumeText = await readResume(resumeFile)
            const title = job.title.trim()
            navigate('/live-interview', { state: { jobRole: title, duration, resumeText, job: { ...job, title } } })
        } catch (error) {
            showError(error)
        } finally {
            setStarting(false)
        }
    }

    return (
        <div className="bg-background-light dark:bg-background-dark min-h-screen text-[#131118] dark:text-white font-display">
            <main className="flex flex-col items-center py-12 px-4">
                <div className="max-w-[800px] w-full space-y-8">
                    <div className="text-center space-y-3">
                        <h1 className="text-4xl md:text-5xl font-black leading-tight tracking-[-0.033em]">Role-Focused Mock Interview</h1>
                        <p className="text-[#6c6388] dark:text-white/60 text-lg">Paste a job description and practice for exactly that job.</p>
                    </div>

                    <div className="bg-white dark:bg-[#1c1829] rounded-xl shadow-xl shadow-primary/5 p-6 md:p-10 border border-[#f1f0f4] dark:border-white/5 space-y-10">
                        <section>
                            <StepTitle icon="work_history">Step 1: Job Description</StepTitle>
                            <textarea
                                value={jobDescription}
                                onChange={(e) => {
                                    setJobDescription(e.target.value)
                                    setJob(null) // The old analysis no longer matches the text
                                }}
                                disabled={analyzing}
                                maxLength={MAX_LENGTH}
                                rows={9}
                                aria-label="Job description"
                                placeholder="Paste the full job description here, including the responsibilities and required skills."
                                className="w-full rounded-xl border border-[#dedce5] dark:border-white/10 bg-white dark:bg-background-dark p-4 text-sm leading-relaxed focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
                                <span className="text-xs text-[#6c6388] dark:text-white/60">{jobDescription.length} / {MAX_LENGTH} characters</span>
                                {!job && (
                                    <button
                                        onClick={handleAnalyze}
                                        disabled={analyzing}
                                        className="h-11 px-6 rounded-xl border-2 border-primary text-primary font-bold hover:bg-primary/5 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                                    >
                                        {analyzing ? 'Analyzing...' : 'Analyze Job Description'}
                                    </button>
                                )}
                            </div>
                        </section>

                        {job && (
                            <section>
                                <StepTitle icon="checklist">Step 2: What This Job Needs</StepTitle>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                    <label className="text-sm font-bold space-y-2">
                                        <span>Job title</span>
                                        <input value={job.title} onChange={(e) => setJob({ ...job, title: e.target.value })} maxLength={80} className={`${selectStyle} font-normal`} />
                                    </label>
                                    <div className="text-sm font-bold space-y-2">
                                        <span>Level</span>
                                        <p className="h-14 flex items-center font-normal text-[#514b6e] dark:text-white/70">{job.level}</p>
                                    </div>
                                </div>
                                <p className="text-sm text-[#514b6e] dark:text-white/70 mb-3">The interviewer will ask about these requirements, and your report will show how well your answers matched them.</p>
                                <ol className="space-y-3">
                                    {job.requirements.map((requirement, i) => (
                                        <li key={i} className="flex gap-3 rounded-xl bg-primary/5 dark:bg-primary/10 border border-primary/20 p-4 text-sm">
                                            <span className="font-bold text-primary">{i + 1}</span>
                                            <span>
                                                <span className="font-bold block">{requirement.name}</span>
                                                <span className="text-[#514b6e] dark:text-white/70">{requirement.detail}</span>
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                                <p className="text-xs text-[#6c6388] dark:text-white/60 mt-3">AI wrote this list and will write the questions. They are practice questions, not the employer's real ones.</p>
                            </section>
                        )}

                        <ResumeStep title={`Step ${job ? 3 : 2}: Resume (optional)`} file={resumeFile} onChange={setResumeFile} />
                        <DurationStep title={`Step ${job ? 4 : 3}: Interview Duration`} value={duration} onChange={setDuration} />

                        <button
                            onClick={handleStart}
                            disabled={starting || analyzing}
                            className="w-full bg-primary hover:bg-primary/90 disabled:bg-primary/70 disabled:cursor-not-allowed text-white text-lg font-bold py-4 rounded-xl shadow-lg shadow-primary/25 transition-all flex items-center justify-center gap-3 active:scale-[0.98]"
                        >
                            {starting ? 'Preparing your interview...' : 'Start Interview'}
                            {!starting && <span className="material-symbols-outlined">arrow_forward</span>}
                        </button>
                    </div>
                </div>
            </main>
        </div>
    )
}

export default JobInterview
