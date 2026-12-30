import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { JOB_DOMAINS } from '../utils/jobRoles'

const API = 'http://localhost:5005/api'
const OTHER = 'other'

const selectStyle = 'w-full h-14 rounded-xl border border-[#dedce5] dark:border-white/10 bg-white dark:bg-background-dark text-[#131118] dark:text-white px-4 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none disabled:cursor-not-allowed disabled:bg-gray-100 dark:disabled:bg-white/5'
const optionStyle = (selected) => `rounded-xl border-2 font-bold transition-all ${selected ? 'border-primary bg-primary/5 dark:bg-primary/20 text-primary' : 'border-[#dedce5] dark:border-white/10 hover:border-primary/50 text-[#6c6388] dark:text-white/60'}`

const StepTitle = ({ icon, children }) => (
    <h3 className="text-[#131118] dark:text-white text-lg font-bold mb-4 flex items-center gap-2">
        <span className="material-symbols-outlined text-primary">{icon}</span>
        {children}
    </h3>
)

const CompanyInterview = () => {
    const navigate = useNavigate()
    const [tiers, setTiers] = useState([])
    const [companies, setCompanies] = useState([])
    const [loadError, setLoadError] = useState(false)

    const [companyId, setCompanyId] = useState('')
    const [otherName, setOtherName] = useState('')
    const [otherTier, setOtherTier] = useState(2)
    const [domain, setDomain] = useState('')
    const [role, setRole] = useState('')
    const [resumeFile, setResumeFile] = useState(null)
    const [duration, setDuration] = useState(10)
    const [loading, setLoading] = useState(false)

    const loadCompanies = async () => {
        setLoadError(false)
        try {
            const { data } = await axios.get(`${API}/companies`)
            setTiers(data.tiers)
            setCompanies(data.companies)
        } catch (error) {
            console.error('Load Companies Error:', error)
            setLoadError(true)
        }
    }

    useEffect(() => { loadCompanies() }, [])

    const selected = companyId === OTHER
        ? { id: OTHER, name: otherName.trim(), tier: otherTier }
        : companies.find(company => company.id === companyId)
    const selectedTier = tiers.find(tier => tier.id === selected?.tier)

    const handleStart = async () => {
        if (!selected?.name) {
            alert(companyId === OTHER ? 'Please type the company name.' : 'Please select a company.')
            return
        }
        if (!role) {
            alert('Please select both a Domain and a Specific Role.')
            return
        }

        setLoading(true)
        try {
            let resumeText = ''
            if (resumeFile) {
                const formData = new FormData()
                formData.append('resume', resumeFile)
                const { data } = await axios.post(`${API}/read-resume`, formData)
                resumeText = data.resumeText
            }
            navigate('/live-interview', {
                state: {
                    jobRole: role,
                    duration,
                    resumeText,
                    company: { id: selected.id, name: selected.name, tier: selected.tier, difficulty: selectedTier.difficulty }
                }
            })
        } catch (error) {
            console.error('Company Interview Setup Error:', error)
            alert(error.response?.data?.message || 'Failed to connect to backend. Please ensure the server is running on port 5005.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="bg-background-light dark:bg-background-dark min-h-screen text-[#131118] dark:text-white font-display">
            <main className="flex flex-col items-center py-12 px-4">
                <div className="max-w-[800px] w-full space-y-8">
                    <div className="text-center space-y-3">
                        <h1 className="text-4xl md:text-5xl font-black leading-tight tracking-[-0.033em]">Company-Based Mock Interview</h1>
                        <p className="text-[#6c6388] dark:text-white/60 text-lg">Pick a company and practice at its level and style.</p>
                    </div>

                    <div className="bg-white dark:bg-[#1c1829] rounded-xl shadow-xl shadow-primary/5 p-6 md:p-10 border border-[#f1f0f4] dark:border-white/5 space-y-10">
                        <section>
                            <StepTitle icon="apartment">Step 1: Select Company</StepTitle>
                            {loadError && (
                                <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 text-sm font-medium">
                                    We could not load the companies. Please make sure the backend is running.
                                    <button onClick={loadCompanies} className="font-bold underline">Try again</button>
                                </div>
                            )}
                            <div className="space-y-6">
                                {tiers.map((tier) => (
                                    <div key={tier.id}>
                                        <p className="text-sm font-bold mb-3 flex items-center gap-2">
                                            {tier.label}
                                            <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">{tier.difficulty}</span>
                                        </p>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                            {companies.filter(company => company.tier === tier.id).map((company) => (
                                                <button
                                                    key={company.id}
                                                    onClick={() => setCompanyId(company.id)}
                                                    aria-pressed={companyId === company.id}
                                                    className={`p-3 text-sm ${optionStyle(companyId === company.id)}`}
                                                >
                                                    {company.name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                                {tiers.length > 0 && (
                                    <button
                                        onClick={() => setCompanyId(OTHER)}
                                        aria-pressed={companyId === OTHER}
                                        className={`w-full p-3 text-sm ${optionStyle(companyId === OTHER)}`}
                                    >
                                        Another company
                                    </button>
                                )}
                            </div>

                            {companyId === OTHER && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                                    <input
                                        value={otherName}
                                        onChange={(e) => setOtherName(e.target.value)}
                                        maxLength={60}
                                        placeholder="Company name"
                                        aria-label="Company name"
                                        className={selectStyle}
                                    />
                                    <select value={otherTier} onChange={(e) => setOtherTier(Number(e.target.value))} aria-label="Type of company" className={selectStyle}>
                                        {tiers.map(tier => <option key={tier.id} value={tier.id}>{tier.label} ({tier.difficulty})</option>)}
                                    </select>
                                </div>
                            )}

                            {selected?.name && (
                                <div className="mt-6 flex gap-3 bg-primary/5 dark:bg-primary/10 border border-primary/20 rounded-xl p-5">
                                    <span className="material-symbols-outlined text-primary text-2xl">info</span>
                                    <div className="text-sm text-[#514b6e] dark:text-white/70 space-y-1">
                                        <p className="text-primary font-bold">{selected.name}-style interview</p>
                                        {selected.focus && <p><span className="font-bold">Focus:</span> {selected.focus}</p>}
                                        <p>This is a simulation of the general style. The questions are written by AI. They are not real {selected.name} questions, and PrepTalk is not connected with the company.</p>
                                    </div>
                                </div>
                            )}
                        </section>

                        <section>
                            <StepTitle icon="work">Step 2: Role</StepTitle>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <select
                                    value={domain}
                                    onChange={(e) => { setDomain(e.target.value); setRole('') }}
                                    aria-label="Industry domain"
                                    className={selectStyle}
                                >
                                    <option value="">Select Domain...</option>
                                    {Object.keys(JOB_DOMAINS).map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                                <select value={role} onChange={(e) => setRole(e.target.value)} disabled={!domain} aria-label="Specific role" className={selectStyle}>
                                    <option value="">{domain ? 'Select Role...' : 'Choose Domain First'}</option>
                                    {domain && JOB_DOMAINS[domain].map(r => <option key={r} value={r}>{r}</option>)}
                                </select>
                            </div>
                        </section>

                        <section>
                            <StepTitle icon="description">Step 3: Resume (optional)</StepTitle>
                            <div className="flex items-center gap-3">
                                <label className={`flex-1 min-w-0 flex items-center gap-3 rounded-xl border-2 border-dashed px-5 py-4 cursor-pointer transition-all hover:border-primary/50 focus-within:border-primary ${resumeFile ? 'border-primary bg-primary/5' : 'border-[#dedce5] dark:border-white/10'}`}>
                                    <span className={`material-symbols-outlined ${resumeFile ? 'text-primary' : 'text-[#6c6388]'}`}>{resumeFile ? 'task' : 'upload_file'}</span>
                                    <span className="text-sm font-medium truncate">{resumeFile ? resumeFile.name : 'Add your resume to get questions about your own work (PDF or DOCX)'}</span>
                                    <input
                                        type="file"
                                        accept=".pdf,.docx"
                                        className="sr-only"
                                        onChange={(e) => {
                                            if (e.target.files[0]) setResumeFile(e.target.files[0])
                                            e.target.value = '' // Lets the same file be chosen again after removing it
                                        }}
                                    />
                                </label>
                                {resumeFile && (
                                    <button onClick={() => setResumeFile(null)} className="text-sm font-bold text-[#6c6388] dark:text-white/60 hover:text-red-500">Remove</button>
                                )}
                            </div>
                        </section>

                        <section>
                            <StepTitle icon="schedule">Step 4: Interview Duration</StepTitle>
                            <div className="grid grid-cols-3 gap-3">
                                {[[10, 'Quick'], [15, 'Standard'], [30, 'In-depth']].map(([mins, label]) => (
                                    <button
                                        key={mins}
                                        onClick={() => setDuration(mins)}
                                        aria-pressed={duration === mins}
                                        className={`flex flex-col items-center gap-1 p-3 ${optionStyle(duration === mins)}`}
                                    >
                                        <span className="text-[10px] uppercase tracking-wider">{label}</span>
                                        <span className="text-sm font-black">{mins} min</span>
                                    </button>
                                ))}
                            </div>
                        </section>

                        <button
                            onClick={handleStart}
                            disabled={loading}
                            className={`w-full ${loading ? 'bg-primary/70 cursor-not-allowed' : 'bg-primary hover:bg-primary/90'} text-white text-lg font-bold py-4 rounded-xl shadow-lg shadow-primary/25 transition-all flex items-center justify-center gap-3 active:scale-[0.98]`}
                        >
                            {loading ? 'Reading your resume...' : 'Start Interview'}
                            {!loading && <span className="material-symbols-outlined">arrow_forward</span>}
                        </button>
                    </div>
                </div>
            </main>
        </div>
    )
}

export default CompanyInterview
