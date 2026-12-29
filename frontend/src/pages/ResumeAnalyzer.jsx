import React, { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'

const MAX_FILE_SIZE = 5 * 1024 * 1024

const ResumeAnalyzer = () => {
    const navigate = useNavigate()
    const fileInputRef = useRef(null)
    const [activeTab, setActiveTab] = useState('general')
    const [resumeFile, setResumeFile] = useState(null)
    const [role, setRole] = useState('')
    const [jobDescription, setJobDescription] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [results, setResults] = useState({}) // { general, specific }: each { review, resumeText }

    const result = results[activeTab]
    const review = result?.review

    const selectTab = (tab) => {
        setActiveTab(tab)
        setError('')
    }

    const chooseFile = (file) => {
        if (!file) return
        if (!/\.(pdf|docx)$/i.test(file.name)) return setError('Please upload a PDF or DOCX file.')
        if (file.size > MAX_FILE_SIZE) return setError('This file is larger than 5MB. Please upload a smaller one.')
        setError('')
        setResumeFile(file)
        setResults({})
    }

    const openFilePicker = () => fileInputRef.current.click()

    const dropProps = {
        onClick: openFilePicker,
        onDragOver: (e) => e.preventDefault(),
        onDrop: (e) => {
            e.preventDefault()
            chooseFile(e.dataTransfer.files[0])
        }
    }

    const checkResume = async () => {
        const tab = activeTab
        if (!resumeFile) return setError('Please upload your resume first.')
        if (tab === 'general' && !role) return setError('Please select a target job role.')
        if (tab === 'specific' && jobDescription.trim().length < 50) {
            return setError('Please paste the full job description text. Links cannot be read.')
        }

        setError('')
        setLoading(true)
        try {
            const formData = new FormData()
            formData.append('resume', resumeFile)
            if (tab === 'general') formData.append('role', role)
            else formData.append('jobDescription', jobDescription.trim())

            const { data } = await axios.post('http://localhost:5005/api/check-resume', formData)
            setResults(prev => ({ ...prev, [tab]: { review: data.review, resumeText: data.resumeText } }))
        } catch (err) {
            console.error('Resume Check Error:', err)
            setError(err.response?.data?.message || 'Failed to connect to backend. Please ensure the server is running on port 5005.')
        } finally {
            setLoading(false)
        }
    }

    const practiceInterview = () => {
        navigate('/live-interview', {
            state: { jobRole: review.jobTitle, resumeText: result.resumeText, duration: 15 }
        })
    }

    const tryAgain = () => {
        setResumeFile(null)
        setResults({})
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    const errorMessage = error && (
        <p role="alert" className="text-red-600 bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20 rounded-xl px-4 py-3 text-sm font-medium">{error}</p>
    )

    return (
        <div className="bg-background-light dark:bg-background-dark font-display min-h-screen text-[#131118] dark:text-white transition-colors duration-300">
            <div className="layout-container flex h-full grow flex-col">
                <main className="flex flex-1 justify-center py-10 px-4">
                    <div className="layout-content-container flex flex-col max-w-[960px] flex-1 gap-8">
                        {/* PageHeading */}
                        <div className="flex flex-wrap justify-between gap-3 mb-6">
                            <div className="flex min-w-72 flex-col gap-2">
                                <h1 className="text-[#131118] dark:text-white text-4xl font-black leading-tight tracking-[-0.033em]">Resume Job-Fit Analyzer</h1>
                                <p className="text-[#6c6388] dark:text-gray-400 text-base font-normal leading-normal">Analyze your resume and understand where you stand in the job market.</p>
                            </div>
                        </div>
                        {/* Tabs */}
                        <div className="mb-8">
                            <div className="flex border-b border-[#dedce5] dark:border-white/10 gap-8">
                                <button
                                    onClick={() => selectTab('general')}
                                    className={`flex flex-col items-center justify-center border-b-[3px] pb-[13px] pt-4 transition-all ${activeTab === 'general' ? 'border-b-primary text-primary' : 'border-b-transparent text-[#6c6388] dark:text-gray-400 hover:text-primary'}`}
                                >
                                    <p className="text-sm font-bold leading-normal tracking-[0.015em]">General Analysis</p>
                                </button>
                                <button
                                    onClick={() => selectTab('specific')}
                                    className={`flex flex-col items-center justify-center border-b-[3px] pb-[13px] pt-4 transition-all ${activeTab === 'specific' ? 'border-b-primary text-primary' : 'border-b-transparent text-[#6c6388] dark:text-gray-400 hover:text-primary'}`}
                                >
                                    <p className="text-sm font-bold leading-normal tracking-[0.015em]">Job-Specific Resume Match</p>
                                </button>
                            </div>
                        </div>

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".pdf,.docx"
                            className="hidden"
                            onChange={(e) => {
                                chooseFile(e.target.files[0])
                                e.target.value = ''
                            }}
                        />

                        {/* General Analysis Content */}
                        {activeTab === 'general' && (
                            <>
                                {/* Input Section Card */}
                                <div className="bg-white dark:bg-[#1c182b] rounded-xl shadow-sm border border-[#f1f0f4] dark:border-[#2d2a3d] p-8 flex flex-col gap-8">
                                    {/* File Upload */}
                                    <div className="flex flex-col gap-4">
                                        <p className="text-[#131118] dark:text-white text-base font-bold">Upload Resume</p>
                                        <div {...dropProps} className="flex flex-col items-center gap-6 rounded-xl border-2 border-dashed border-primary/30 dark:border-primary/50 bg-primary/5 dark:bg-primary/10 px-6 py-12 hover:border-primary transition-colors group cursor-pointer">
                                            <div className="flex flex-col items-center gap-4 text-center">
                                                <div className="size-16 rounded-full bg-primary/20 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                                                    <span className="material-symbols-outlined text-4xl">upload_file</span>
                                                </div>
                                                <div className="flex flex-col gap-1">
                                                    <p className="text-[#131118] dark:text-white text-lg font-bold">{resumeFile ? resumeFile.name : 'Drag and drop your file here'}</p>
                                                    <p className="text-[#6c6388] dark:text-gray-400 text-sm">Supports PDF, DOCX (Max 5MB)</p>
                                                </div>
                                            </div>
                                            <button className="flex min-w-[140px] cursor-pointer items-center justify-center rounded-xl h-12 px-6 bg-white dark:bg-[#2d2a3d] text-primary border border-primary/20 text-sm font-bold shadow-sm hover:shadow-md transition-all">
                                                <span>Browse Files</span>
                                            </button>
                                        </div>
                                    </div>
                                    {/* Target Role Select */}
                                    <div className="flex flex-col gap-4">
                                        <label className="flex flex-col gap-2">
                                            <span className="text-[#131118] dark:text-white text-base font-bold">Target Job Role</span>
                                            <div className="relative">
                                                <select value={role} onChange={(e) => setRole(e.target.value)} className="appearance-none w-full rounded-xl border border-[#dedce5] dark:border-[#3b3654] bg-white dark:bg-[#2d2a3d] text-[#131118] dark:text-white h-14 px-4 text-base focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all cursor-pointer">
                                                    <option disabled value="">Select a role (e.g. Software Developer, UX/UI)</option>
                                                    <option value="Software Developer">Software Developer</option>
                                                    <option value="UX/UI Designer">UX/UI Designer</option>
                                                    <option value="Product Manager">Product Manager</option>
                                                    <option value="Data Analyst">Data Analyst</option>
                                                </select>
                                                <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-[#6c6388]">
                                                    <span className="material-symbols-outlined">expand_more</span>
                                                </div>
                                            </div>
                                        </label>
                                    </div>
                                    {/* CTA */}
                                    {errorMessage}
                                    <button onClick={checkResume} disabled={loading} className="disabled:opacity-70 w-full bg-primary hover:bg-[#4d26cc] text-white font-bold h-14 rounded-xl text-lg shadow-lg shadow-primary/20 transition-all flex items-center justify-center gap-2">
                                        <span className="material-symbols-outlined">analytics</span>
                                        {loading ? 'Analyzing...' : 'Analyze My Resume'}
                                    </button>
                                </div>
                                {/* Analysis Preview / Results Section */}
                                {review && <div className="flex flex-col gap-6">
                                    <div className="flex items-center justify-between px-4">
                                        <h2 className="text-[#131118] dark:text-white text-2xl font-bold">Analysis Results</h2>
                                        <span className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">Analysis Complete</span>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        {/* Score Card */}
                                        <div className="md:col-span-1 bg-white dark:bg-[#1c182b] rounded-xl border border-[#f1f0f4] dark:border-[#2d2a3d] p-6 flex flex-col items-center justify-center gap-4 text-center">
                                            <p className="text-[#6c6388] dark:text-gray-400 font-semibold text-sm">Resume Experience Level</p>
                                            <div className="relative size-32 flex items-center justify-center">
                                                <svg className="size-full transform -rotate-90">
                                                    <circle className="text-[#f1f0f4] dark:text-[#2d2a3d]" cx="64" cy="64" fill="transparent" r="58" stroke="currentColor" strokeWidth="8"></circle>
                                                    <circle className="text-primary" cx="64" cy="64" fill="transparent" r="58" stroke="currentColor" strokeDasharray="364.4" strokeDashoffset="0" strokeWidth="8"></circle>
                                                </svg>
                                                <span className="absolute text-sm font-black text-primary px-2">{review.experienceLevel}</span>
                                            </div>
                                            <div>
                                                <p className="text-[#131118] dark:text-white text-xl font-bold">{review.fitScore}% role fit</p>
                                                <p className="text-[#6c6388] dark:text-gray-400 text-xs mt-1">AI estimate for {review.jobTitle}.</p>
                                            </div>
                                        </div>
                                        {/* Key Strengths & Areas for Improvement */}
                                        <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            {/* Strengths */}
                                            <div className="bg-green-50/50 dark:bg-green-900/10 border border-green-100 dark:border-green-900/20 rounded-xl p-5">
                                                <div className="flex items-center gap-2 text-green-700 dark:text-green-400 mb-4">
                                                    <span className="material-symbols-outlined">check_circle</span>
                                                    <span className="font-bold">Key Strengths</span>
                                                </div>
                                                <ul className="space-y-3">
                                                    {review.strengths.map((item, i) => (
                                                        <li key={i} className="flex gap-3 text-sm text-[#131118] dark:text-gray-300">
                                                            <span className="text-green-500 font-bold">•</span>
                                                            {item}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                            {/* Areas for Improvement */}
                                            <div className="bg-orange-50/50 dark:bg-orange-900/10 border border-orange-100 dark:border-orange-900/20 rounded-xl p-5">
                                                <div className="flex items-center gap-2 text-orange-700 dark:text-orange-400 mb-4">
                                                    <span className="material-symbols-outlined">bolt</span>
                                                    <span className="font-bold">Needs Improvement</span>
                                                </div>
                                                <ul className="space-y-3">
                                                    {review.improvements.map((item, i) => (
                                                        <li key={i} className="flex gap-3 text-sm text-[#131118] dark:text-gray-300">
                                                            <span className="text-orange-500 font-bold">•</span>
                                                            <span><strong>{item.title}.</strong> {item.detail}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        </div>
                                    </div>
                                    {/* Summary & Action */}
                                    <div className="bg-white dark:bg-[#1c182b] rounded-xl border border-[#f1f0f4] dark:border-[#2d2a3d] p-8 flex flex-col gap-6">
                                        <div className="flex flex-col gap-2">
                                            <h3 className="text-[#131118] dark:text-white text-lg font-bold">Overall Resume Readiness</h3>
                                            <p className="text-[#6c6388] dark:text-gray-400 text-sm leading-relaxed">
                                                {review.summary}
                                            </p>
                                        </div>
                                        <div className="flex flex-col sm:flex-row gap-4">
                                            <button onClick={practiceInterview} className="flex-1 bg-primary text-white font-bold h-12 rounded-xl flex items-center justify-center gap-2 hover:bg-opacity-90 transition-all">
                                                <span className="material-symbols-outlined">record_voice_over</span>
                                                Practice Mock Interview Based on This Resume
                                            </button>
                                            <button onClick={() => window.print()} className="px-8 border border-[#dedce5] dark:border-[#3b3654] text-[#131118] dark:text-white font-bold h-12 rounded-xl hover:bg-gray-5 dark:hover:bg-[#2d2a3d] transition-all">
                                                Download Analysis (PDF)
                                            </button>
                                        </div>
                                    </div>
                                </div>}
                            </>
                        )}

                        {/* Job Specific Analysis Content */}
                        {activeTab === 'specific' && (
                            <>
                                {/* Input Section Grid */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
                                    <div className="flex flex-col gap-4">
                                        <h3 className="text-[#131118] dark:text-white text-lg font-bold leading-tight tracking-[-0.015em]">1. Upload your Resume</h3>
                                        {/* EmptyState / Upload */}
                                        <div className="flex flex-col h-full">
                                            <div {...dropProps} className="cursor-pointer flex flex-col items-center justify-center gap-6 rounded-xl border-2 border-dashed border-[#dedce5] dark:border-white/20 px-6 py-14 bg-white dark:bg-white/5 flex-1">
                                                <div className="flex flex-col items-center gap-2">
                                                    <span className="material-symbols-outlined text-4xl text-primary/60 mb-2">upload_file</span>
                                                    <p className="text-[#131118] dark:text-white text-lg font-bold leading-tight tracking-[-0.015em] text-center">{resumeFile ? resumeFile.name : 'Click or drag resume here'}</p>
                                                    <p className="text-[#6c6388] dark:text-gray-400 text-sm font-normal leading-normal text-center">Supports PDF and DOCX (Max 5MB)</p>
                                                </div>
                                                <button className="flex min-w-[120px] cursor-pointer items-center justify-center overflow-hidden rounded-xl h-10 px-4 bg-[#f1f0f4] dark:bg-white/10 text-[#131118] dark:text-white text-sm font-bold leading-normal tracking-[0.015em] hover:bg-primary/10 transition-colors">
                                                    <span className="truncate">Select File</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex flex-col gap-4">
                                        <h3 className="text-[#131118] dark:text-white text-lg font-bold leading-tight tracking-[-0.015em]">2. Job Description</h3>
                                        <div className="flex flex-col flex-1 h-full">
                                            <textarea value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} className="w-full flex-1 min-h-[200px] rounded-xl border-2 border-[#dedce5] dark:border-white/20 bg-white dark:bg-white/5 p-4 text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all dark:text-white placeholder-[#6c6388] dark:placeholder-gray-500" placeholder="Paste the full job description here..."></textarea>
                                        </div>
                                    </div>
                                </div>
                                {/* Primary CTA */}
                                <div className="flex flex-col items-center gap-4 mb-16">
                                    {errorMessage}
                                    <button onClick={checkResume} disabled={loading} className="disabled:opacity-70 flex min-w-[240px] cursor-pointer items-center justify-center overflow-hidden rounded-xl h-14 px-8 bg-primary text-white text-lg font-bold leading-normal tracking-[0.015em] shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all hover:scale-[1.02]">
                                        <span className="material-symbols-outlined mr-2">analytics</span>
                                        {loading ? 'Checking...' : 'Check Job Fit'}
                                    </button>
                                </div>
                                {/* Result Preview Section */}
                                {review && <div className="bg-white dark:bg-white/5 rounded-2xl border border-[#dedce5] dark:border-white/10 p-8 shadow-sm">
                                    <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
                                        <div>
                                            <h2 className="text-2xl font-bold mb-1">Analysis Results</h2>
                                            <p className="text-[#6c6388] dark:text-gray-400">{review.summary}</p>
                                        </div>
                                        <div className={`flex items-center gap-3 px-4 py-2 rounded-full border ${review.fitScore >= 60 ? 'bg-[#e6fcf5] dark:bg-green-500/10 border-[#c2f3e3] dark:border-green-500/20 text-green-700 dark:text-green-400' : 'bg-orange-50 dark:bg-orange-500/10 border-orange-100 dark:border-orange-500/20 text-orange-700 dark:text-orange-400'}`}>
                                            <span className="material-symbols-outlined">{review.fitScore >= 60 ? 'check_circle' : 'warning'}</span>
                                            <span className="font-bold">{review.fitScore >= 75 ? 'Good Fit' : review.fitScore >= 60 ? 'Fair Fit' : 'Needs Work'} ({review.fitScore}%)</span>
                                        </div>
                                    </div>
                                    {/* Skill Match Summary */}
                                    <div className="mb-10">
                                        <h4 className="text-sm font-bold uppercase tracking-wider text-[#6c6388] dark:text-gray-400 mb-4">Skill Match Summary</h4>
                                        <div className="flex flex-wrap gap-2">
                                            {review.matchedSkills.map((skill) => (
                                                <span key={skill} className="px-3 py-1.5 bg-primary/10 text-primary rounded-lg text-sm font-medium border border-primary/20">{skill}</span>
                                            ))}
                                            {review.missingSkills.map((skill) => (
                                                <span key={skill} className="px-3 py-1.5 bg-gray-100 dark:bg-white/5 text-[#6c6388] dark:text-gray-300 rounded-lg text-sm font-medium border border-transparent">Missing: {skill}</span>
                                            ))}
                                        </div>
                                    </div>
                                    {/* Missing Areas */}
                                    <div className="mb-10">
                                        <h4 className="text-sm font-bold uppercase tracking-wider text-[#6c6388] dark:text-gray-400 mb-4">Areas for Improvement</h4>
                                        <div className="grid grid-cols-1 gap-3">
                                            {review.improvements.map((item, i) => (
                                                <div key={i} className="flex items-start gap-4 p-4 rounded-xl bg-orange-50 dark:bg-orange-500/5 border border-orange-100 dark:border-orange-500/10">
                                                    <span className="material-symbols-outlined text-orange-600 dark:text-orange-400">lightbulb</span>
                                                    <div>
                                                        <p className="font-bold text-[#131118] dark:text-white text-sm">{item.title}</p>
                                                        <p className="text-[#6c6388] dark:text-gray-400 text-sm">{item.detail}</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    {/* Final Actions */}
                                    <div className="flex flex-col sm:flex-row gap-4 pt-6 border-t border-[#f1f0f4] dark:border-white/10">
                                        <button onClick={tryAgain} className="flex-1 flex items-center justify-center gap-2 h-12 rounded-xl border-2 border-primary text-primary font-bold hover:bg-primary/5 transition-all">
                                            <span className="material-symbols-outlined">edit_note</span>
                                            Improve Resume & Retry
                                        </button>
                                        <button onClick={practiceInterview} className="flex-1 flex items-center justify-center gap-2 h-12 rounded-xl bg-primary text-white font-bold hover:bg-primary/90 shadow-lg shadow-primary/20 transition-all">
                                            <span className="material-symbols-outlined">forum</span>
                                            Practice Job-Specific Interview
                                        </button>
                                    </div>
                                </div>}
                            </>
                        )}

                        <div className="h-10"></div>
                    </div>
                </main>
            </div>
        </div>
    )
}

export default ResumeAnalyzer
