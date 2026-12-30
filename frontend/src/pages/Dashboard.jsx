import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import db from '../utils/db'

const Dashboard = () => {
    const navigate = useNavigate()
    const [interviews, setInterviews] = useState([])
    const [isLoading, setIsLoading] = useState(true)
    const [loadError, setLoadError] = useState(false)
    const [stats, setStats] = useState({
        totalSessions: 0,
        avgScore: 0,
        improvement: 0,
        lastDate: '-'
    })

    useEffect(() => {
        const loadInterviews = async () => {
            const data = await db.getUserInterviews() // Oldest first
            setInterviews([...data].reverse()) // Show newest first
            if (data.length === 0) return

            const total = data.length
            const lastSession = data[total - 1]
            const totalScore = data.reduce((acc, curr) => acc + (curr.feedback?.overall_score || 0), 0)
            const avg = (totalScore / total) * 10 // Convert to % roughly if out of 10

            // Calc improvement (Last vs Average of Previous)
            let imp = 0
            if (total > 1) {
                const lastScore = data[total - 1].feedback.overall_score
                const previousScores = data.slice(0, total - 1).reduce((acc, curr) => acc + curr.feedback.overall_score, 0)
                const prevAvg = previousScores / (total - 1)
                if (prevAvg > 0) imp = ((lastScore - prevAvg) / prevAvg) * 100
            }

            setStats({
                totalSessions: total,
                avgScore: Math.round(avg),
                improvement: Math.round(imp),
                lastDate: new Date(lastSession.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
            })
        }

        loadInterviews()
            .catch((error) => {
                console.error('Load Interviews Error:', error)
                setLoadError(true)
            })
            .finally(() => setIsLoading(false))
    }, [])

    const viewInterview = (interview) => {
        navigate('/interview', {
            state: {
                feedback: interview.feedback,
                role: interview.role
            }
        })
    }

    return (
        <div className="bg-background-light dark:bg-background-dark font-display text-slate-900 dark:text-slate-100 min-h-screen">
            <main className="max-w-[1200px] mx-auto px-6 py-10">
                {/* Page Heading */}
                <div className="mb-10">
                    <h2 className="text-4xl font-black tracking-tight text-slate-900 dark:text-white">Your Interview Progress</h2>
                    <p className="text-slate-500 dark:text-slate-400 text-lg mt-2">Track how your confidence and communication have improved over time.</p>
                </div>
                {/* Metrics Row */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mb-1">Interviews Completed</p>
                        <div className="flex items-end gap-2">
                            <p className="text-3xl font-bold text-slate-900 dark:text-white">{stats.totalSessions}</p>
                            <span className="text-primary text-sm font-bold mb-1">Sessions</span>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mb-1">Avg. Score</p>
                        <p className="text-3xl font-bold text-slate-900 dark:text-white">{stats.avgScore}%</p>
                    </div>
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mb-1">Recent Trend</p>
                        <div className="flex items-center gap-2">
                            <p className="text-3xl font-bold text-slate-900 dark:text-white">{stats.improvement > 0 ? '+' : ''}{stats.improvement}%</p>
                            <div className={`flex items-center text-sm font-bold ${stats.improvement >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                                <span className="material-symbols-outlined text-sm">{stats.improvement >= 0 ? 'trending_up' : 'trending_down'}</span>
                            </div>
                        </div>
                    </div>
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mb-1">Last Session</p>
                        <p className="text-3xl font-bold text-slate-900 dark:text-white">{stats.lastDate}</p>
                    </div>
                </div>
                {/* Charts Section - Replaced with Specific Metrics */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
                    {/* Confidence & Quality Growth */}
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <div className="flex justify-between items-start mb-6">
                            <div>
                                <h3 className="font-bold text-slate-900 dark:text-white">Skill Breakdown</h3>
                                <p className="text-slate-500 text-xs">Based on recent sessions</p>
                            </div>
                        </div>

                        <div className="space-y-6">
                            {/* Confidence Progress */}
                            <div>
                                <div className="flex justify-between text-sm mb-2">
                                    <span className="font-medium text-slate-700 dark:text-slate-300">Avg. Confidence</span>
                                    <span className="font-bold text-slate-900 dark:text-white">
                                        {Math.round(interviews.reduce((acc, curr) => acc + (curr.feedback?.confidence_score || 0), 0) / (interviews.length || 1))}%
                                    </span>
                                </div>
                                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-3">
                                    <div className="bg-blue-500 h-3 rounded-full transition-all" style={{ width: `${Math.round(interviews.reduce((acc, curr) => acc + (curr.feedback?.confidence_score || 0), 0) / (interviews.length || 1))}%` }}></div>
                                </div>
                            </div>

                            {/* Quality Progress */}
                            <div>
                                <div className="flex justify-between text-sm mb-2">
                                    <span className="font-medium text-slate-700 dark:text-slate-300">Answer Quality</span>
                                    <span className="font-bold text-slate-900 dark:text-white">
                                        {Math.round(interviews.reduce((acc, curr) => acc + (curr.feedback?.communication_quality || 0), 0) / (interviews.length || 1))}%
                                    </span>
                                </div>
                                <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-3">
                                    <div className="bg-purple-500 h-3 rounded-full transition-all" style={{ width: `${Math.round(interviews.reduce((acc, curr) => acc + (curr.feedback?.communication_quality || 0), 0) / (interviews.length || 1))}%` }}></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Tone & Expression Analysis */}
                    <div className="bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
                        <div className="flex justify-between items-start mb-6">
                            <div>
                                <h3 className="font-bold text-slate-900 dark:text-white">AI Behavioral Analysis</h3>
                                <p className="text-slate-500 text-xs">Recent session insights</p>
                            </div>
                        </div>

                        {interviews.length > 0 ? (
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-orange-50 dark:bg-orange-900/10 p-4 rounded-xl border border-orange-100 dark:border-orange-500/10">
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="material-symbols-outlined text-orange-600 dark:text-orange-400">record_voice_over</span>
                                        <h4 className="text-xs font-bold text-orange-800 dark:text-orange-300 uppercase">Tone</h4>
                                    </div>
                                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                                        {interviews[0].feedback?.tone_analysis || "N/A"}
                                    </p>
                                </div>

                                <div className="bg-teal-50 dark:bg-teal-900/10 p-4 rounded-xl border border-teal-100 dark:border-teal-500/10">
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="material-symbols-outlined text-teal-600 dark:text-teal-400">face</span>
                                        <h4 className="text-xs font-bold text-teal-800 dark:text-teal-300 uppercase">Expression</h4>
                                    </div>
                                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                                        {interviews[0].feedback?.facial_expression_prediction || "N/A"}
                                    </p>
                                    <p className='text-[10px] text-slate-400 mt-1 italic'>(Inferred from speech)</p>
                                </div>
                                <div className='col-span-2'>
                                    <p className="text-xs text-slate-400 text-center mt-2">AI detects these nuances from your answer quality and speech patterns.</p>
                                </div>
                            </div>
                        ) : (
                            <div className="h-32 flex items-center justify-center text-slate-400 text-sm">
                                Start an interview to see facial & tone insights.
                            </div>
                        )}
                    </div>
                </div>
                {/* Main Content Area: History & Sidebar */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
                    {/* Interview History */}
                    <div className="xl:col-span-2">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-xl font-bold text-slate-900 dark:text-white">Interview History</h3>
                        </div>
                        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-slate-50 dark:bg-slate-800/50">
                                    <tr>
                                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Role</th>
                                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Date</th>
                                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Score</th>
                                        <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {interviews.length === 0 ? (
                                        <tr>
                                            <td colSpan="4" className="px-6 py-8 text-center text-slate-500">
                                                {isLoading && 'Loading your interviews...'}
                                                {loadError && 'We could not load your interviews. Please refresh the page.'}
                                                {!isLoading && !loadError && <>No interviews yet. <Link to="/interview" className="text-primary font-bold hover:underline">Start one now!</Link></>}
                                            </td>
                                        </tr>
                                    ) : (
                                        interviews.map((int) => (
                                            <tr key={int.id} onClick={() => viewInterview(int)} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors cursor-pointer group">
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="size-8 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded flex items-center justify-center">
                                                            <span className="material-symbols-outlined text-lg">work</span>
                                                        </div>
                                                        <span className="font-medium text-slate-900 dark:text-white">{int.role}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                                                    {new Date(int.date).toLocaleDateString()}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${int.feedback.overall_score >= 8 ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' :
                                                        int.feedback.overall_score >= 5 ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400' :
                                                            'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                                        }`}>
                                                        {int.feedback.overall_score}/10
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <span className="text-slate-400 group-hover:text-primary material-symbols-outlined">visibility</span>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    )
}

export default Dashboard
