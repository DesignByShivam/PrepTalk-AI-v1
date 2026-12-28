import React, { useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'

const JOB_DOMAINS = {
    "Software Development": [
        "Frontend Developer", "Backend Developer", "Full Stack Developer",
        "Mobile App Developer", "DevOps Engineer", "Software Architect"
    ],
    "Data & Analytics": [
        "Data Analyst", "Data Scientist", "Machine Learning Engineer",
        "Business Intelligence Analyst", "Big Data Engineer"
    ],
    "Product & Design": [
        "Product Manager", "UX/UI Designer", "Product Designer",
        "User Researcher", "Graphic Designer"
    ],
    "Marketing & Sales": [
        "Digital Marketing Specialist", "Content Strategist", "SEO Specialist",
        "Sales Representative", "Account Manager"
    ],
    "Management & Operations": [
        "Project Manager", "Scrum Master", "Operations Manager",
        "Human Resources Specialist", "Business Analyst"
    ],
    "Finance & Accounting": [
        "Financial Analyst", "Accountant", "Investment Banker",
        "Risk Manager", "Auditor"
    ]
}

const MockInterview = () => {
    const [resumeFile, setResumeFile] = useState(null)
    const [domain, setDomain] = useState('')
    const [role, setRole] = useState('')
    const [duration, setDuration] = useState(10)
    const [loading, setLoading] = useState(false)

    // Analysis State
    const [showAnalysis, setShowAnalysis] = useState(false)
    const [analysisData, setAnalysisData] = useState(null)
    const [generatedQuestions, setGeneratedQuestions] = useState([])
    const [resumeText, setResumeText] = useState('') // New state

    const fileInputRef = useRef(null)
    const navigate = useNavigate()

    const handleFileChange = (e) => {
        const file = e.target.files[0]
        if (file) {
            setResumeFile(file)
        }
    }

    const triggerFileInput = () => {
        fileInputRef.current.click()
    }

    const handleStartInterview = async () => {
        if (!resumeFile) {
            alert('Please upload your resume first.')
            return
        }
        if (!domain || !role) {
            alert('Please select both a Domain and a Specific Role.')
            return
        }

        setLoading(true)
        try {
            const formData = new FormData()
            formData.append('resume', resumeFile)
            formData.append('role', `${role} (${domain})`)
            formData.append('duration', duration)

            const response = await axios.post('http://localhost:5005/api/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            })

            if (response.data.success) {
                setAnalysisData(response.data.analysis)
                setGeneratedQuestions(response.data.questions)
                setResumeText(response.data.resumeText) // Store text
                setShowAnalysis(true) // Show the results modal
            } else {
                alert('Analysis failed: ' + response.data.message)
            }
        } catch (error) {
            console.error('Interview Setup Error:', error)
            alert(error.response?.data?.message || 'Failed to connect to backend. Please ensure the server is running on port 5005.')
        } finally {
            setLoading(false)
        }
    }

    const proceedToInterview = () => {
        navigate('/live-interview', {
            state: {
                analysis: analysisData,
                duration,
                jobRole: role, // Remapped for LiveInterview
                resumeText: resumeText, // Passed for Live context
                questions: generatedQuestions
            }
        })
    }

    const isAnalysisRelevant = (data) => {
        if (!data) return false;
        if (data.isRelevant === false) return false;

        // Client-side safety check for negative phrases in assessment
        const assessmentLower = (data.assessment || "").toLowerCase();
        const failurePhrases = [
            "impossible to take interview",
            "not relevant to the specific skills",
            "not provide sufficient",
            "lacks relevant",
            "completely unrelated",
            "resume is incorrect",
            "does not match",
            "cannot assess",
            "impossible to assess",
            "does not contain any relevant"
        ];

        if (failurePhrases.some(phrase => assessmentLower.includes(phrase))) {
            return false;
        }

        return true;
    };

    return (
        <div className="bg-background-light dark:bg-background-dark min-h-screen text-[#131118] dark:text-white font-display relative">

            {/* Analysis Result Modal */}
            {showAnalysis && analysisData && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white dark:bg-[#1c1829] w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden border border-white/10 flex flex-col max-h-[90vh]">
                        <div className="p-6 md:p-8 bg-primary/5 border-b border-primary/10">
                            <h2 className="text-2xl font-black text-[#131118] dark:text-white mb-2">Resume Analyzed!</h2>
                            <p className="text-[#6c6388] dark:text-white/60">Here is our assessment for <span className="text-primary font-bold">{role}</span>.</p>
                        </div>

                        <div className="p-6 md:p-8 overflow-y-auto space-y-6">
                            {/* Assessment */}
                            <div className={`p-5 rounded-xl ${!isAnalysisRelevant(analysisData) ? 'bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/20' : 'bg-background-light dark:bg-white/5'}`}>
                                <h3 className={`text-sm font-bold uppercase tracking-wider mb-2 ${!isAnalysisRelevant(analysisData) ? 'text-red-600 dark:text-red-400' : 'text-[#6c6388] dark:text-white/40'}`}>
                                    {!isAnalysisRelevant(analysisData) ? '⚠️ Resume Mismatch Detected' : 'AI Assessment'}
                                </h3>
                                <p className="text-[#131118] dark:text-white/90 leading-relaxed font-medium">
                                    "{analysisData.assessment}"
                                </p>
                            </div>

                            {/* Skills Gap (if any) */}
                            {analysisData.missingSkills && analysisData.missingSkills.length > 0 && (
                                <div>
                                    <h3 className="text-sm font-bold uppercase tracking-wider text-red-500 mb-3">Missing Skills to Improve</h3>
                                    <div className="flex flex-wrap gap-2">
                                        {analysisData.missingSkills.map((skill, i) => (
                                            <span key={i} className="px-3 py-1 rounded-full bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-bold border border-red-100 dark:border-red-500/20">
                                                {skill}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-6 border-t border-[#dedce5] dark:border-white/10 flex justify-end gap-3 bg-gray-50 dark:bg-white/5">
                            {!isAnalysisRelevant(analysisData) ? (
                                <>
                                    <button
                                        onClick={() => setShowAnalysis(false)}
                                        className="px-6 py-3 rounded-xl font-bold bg-[#f1f0f4] dark:bg-white/10 text-[#131118] dark:text-white hover:bg-[#e2e1e9] dark:hover:bg-white/20 transition-all flex items-center gap-2"
                                    >
                                        <span className="material-symbols-outlined">upload_file</span>
                                        <span>Reupload Resume</span>
                                    </button>
                                    <button
                                        disabled
                                        className="px-8 py-3 rounded-xl font-bold bg-primary/20 text-primary/40 cursor-not-allowed flex items-center gap-2"
                                    >
                                        <span>Start Interview</span>
                                        <span className="material-symbols-outlined">arrow_forward</span>
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button
                                        onClick={() => setShowAnalysis(false)}
                                        className="px-6 py-3 rounded-xl font-bold text-[#6c6388] dark:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={proceedToInterview}
                                        className="px-8 py-3 rounded-xl font-bold bg-primary text-white hover:bg-primary/90 shadow-lg shadow-primary/25 transition-all flex items-center gap-2"
                                    >
                                        <span>Start Interview</span>
                                        <span className="material-symbols-outlined">arrow_forward</span>
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <main className="flex flex-col items-center py-12 px-4">
                <div className="max-w-[800px] w-full space-y-8">
                    {/* PageHeading */}
                    <div className="text-center space-y-3">
                        <h1 className="text-[#131118] dark:text-white text-4xl md:text-5xl font-black leading-tight tracking-[-0.033em]">Resume-Based Mock Interview</h1>
                        <p className="text-[#6c6388] dark:text-white/60 text-lg font-normal leading-normal">Practice a general interview based on your resume and job role.</p>
                    </div>
                    {/* Setup Card */}
                    <div className="bg-white dark:bg-[#1c1829] rounded-xl shadow-xl shadow-primary/5 p-6 md:p-10 border border-[#f1f0f4] dark:border-white/5">
                        {/* Resume Upload */}
                        <div className="mb-8">
                            <h3 className="text-[#131118] dark:text-white text-lg font-bold mb-4 flex items-center gap-2">
                                <span className="material-symbols-outlined text-primary">description</span>
                                Step 1: Upload Resume
                            </h3>
                            <input
                                type="file"
                                ref={fileInputRef}
                                onChange={handleFileChange}
                                className="hidden"
                                accept=".pdf,.doc,.docx"
                            />
                            <div
                                onClick={triggerFileInput}
                                className={`flex flex-col items-center gap-4 rounded-xl border-2 border-dashed ${resumeFile ? 'border-primary bg-primary/5' : 'border-[#dedce5] dark:border-white/10 bg-background-light/30 dark:bg-background-dark/30'} px-6 py-10 hover:border-primary/50 cursor-pointer transition-all`}
                            >
                                <div className="flex max-w-[480px] flex-col items-center gap-2">
                                    <span className={`material-symbols-outlined text-4xl ${resumeFile ? 'text-primary' : 'text-[#6c6388]'}`}>
                                        {resumeFile ? 'task' : 'upload_file'}
                                    </span>
                                    <p className="text-[#131118] dark:text-white text-lg font-bold leading-tight text-center">
                                        {resumeFile ? resumeFile.name : 'Click to upload your resume'}
                                    </p>
                                    <p className="text-[#6c6388] dark:text-white/60 text-sm font-normal text-center">
                                        {resumeFile ? `${(resumeFile.size / 1024 / 1024).toFixed(2)} MB` : 'PDF or DOCX (Max 5MB)'}
                                    </p>
                                </div>
                                {!resumeFile && (
                                    <button className="flex min-w-[120px] items-center justify-center rounded-xl h-10 px-6 bg-[#f1f0f4] dark:bg-white/10 text-[#131118] dark:text-white text-sm font-bold transition-all hover:bg-[#e2e1e9]">
                                        Select File
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                            {/* Domain Selection */}
                            <div className="flex flex-col gap-2">
                                <label className="text-[#131118] dark:text-white text-base font-bold flex items-center gap-2">
                                    <span className="material-symbols-outlined text-primary">category</span>
                                    Step 2: Industry Domain
                                </label>
                                <select
                                    value={domain}
                                    onChange={(e) => {
                                        setDomain(e.target.value)
                                        setRole('') // Reset role when domain changes
                                    }}
                                    className="w-full h-14 rounded-xl border border-[#dedce5] dark:border-white/10 bg-white dark:bg-background-dark text-[#131118] dark:text-white px-4 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none"
                                >
                                    <option value="">Select Domain...</option>
                                    {Object.keys(JOB_DOMAINS).map((d) => (
                                        <option key={d} value={d}>{d}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Role Selection */}
                            <div className="flex flex-col gap-2">
                                <label className={`text-[#131118] dark:text-white text-base font-bold flex items-center gap-2 ${!domain && 'opacity-50'}`}>
                                    <span className="material-symbols-outlined text-primary">work</span>
                                    Step 3: Specific Role
                                </label>
                                <select
                                    value={role}
                                    onChange={(e) => setRole(e.target.value)}
                                    disabled={!domain}
                                    className="w-full h-14 rounded-xl border border-[#dedce5] dark:border-white/10 bg-white dark:bg-background-dark text-[#131118] dark:text-white px-4 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none disabled:cursor-not-allowed disabled:bg-gray-100 dark:disabled:bg-white/5"
                                >
                                    <option value="">{domain ? 'Select Role...' : 'Choose Domain First'}</option>
                                    {domain && JOB_DOMAINS[domain].map((r) => (
                                        <option key={r} value={r}>{r}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Duration Selection */}
                        <div className="mb-8">
                            <label className="text-[#131118] dark:text-white text-base font-bold flex items-center gap-2 mb-3">
                                <span className="material-symbols-outlined text-primary">schedule</span>
                                Step 4: Interview Duration
                            </label>
                            <div className="grid grid-cols-3 gap-3">
                                {[10, 15, 30].map((mins) => (
                                    <button
                                        key={mins}
                                        onClick={() => setDuration(mins)}
                                        className={`flex flex-col items-center justify-center gap-1 p-3 rounded-xl border-2 transition-all ${duration === mins ? 'border-primary bg-primary/5 dark:bg-primary/20 text-primary' : 'border-[#dedce5] dark:border-white/10 hover:border-primary/50 text-[#6c6388] dark:text-white/60'}`}
                                    >
                                        <span className="text-[10px] font-bold uppercase tracking-wider">{mins === 10 ? 'Quick' : mins === 15 ? 'Standard' : 'In-depth'}</span>
                                        <span className="text-sm font-black">{mins} min</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                        {/* Tips Info Box */}
                        <div className="bg-primary/5 dark:bg-primary/10 border border-primary/20 rounded-xl p-5 mb-10">
                            <div className="flex gap-3">
                                <span className="material-symbols-outlined text-primary text-2xl">lightbulb</span>
                                <div>
                                    <p className="text-primary font-bold text-sm mb-1 uppercase tracking-wider">Pro Tips for Success</p>
                                    <ul className="text-[#514b6e] dark:text-white/70 text-sm space-y-1 list-disc list-inside">
                                        <li>Answer naturally as if it's a real person.</li>
                                        <li>Use the <span className="font-bold">STAR method</span> for behavioral questions.</li>
                                        <li>Ensure your microphone and camera are working.</li>
                                        <li>Speak clearly and maintain a professional posture.</li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                        {/* Primary CTA */}
                        <button
                            onClick={handleStartInterview}
                            disabled={loading}
                            className={`w-full ${loading ? 'bg-primary/70 cursor-not-allowed' : 'bg-primary hover:bg-primary/90'} text-white text-lg font-bold py-4 rounded-xl shadow-lg shadow-primary/25 transition-all flex items-center justify-center gap-3 active:scale-[0.98]`}
                        >
                            <span>{loading ? 'AI Analyzing Resume...' : 'Analyze & Start Interview'}</span>
                            {loading ? (
                                <svg className="animate-spin h-6 w-6 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                            ) : (
                                <span className="material-symbols-outlined">analytics</span>
                            )}
                        </button>
                    </div>
                    {/* Footer Small */}
                    <p className="text-center text-[#6c6388] dark:text-white/40 text-sm">
                        By starting, you agree to our Terms of Service. Your data is encrypted and secure.
                    </p>
                </div>
            </main>
        </div>
    )
}

export default MockInterview
