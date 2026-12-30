import React, { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import api from '../utils/api'
import db from '../utils/db'

const Interview = () => {
    const location = useLocation()
    const { analysis, questions, role, feedback } = location.state || {}

    // Direct View Mode (History)
    if (feedback) {
        return <FeedbackView feedback={feedback} role={role || "Past Interview"} />
    }

    // New Interview Mode
    if (analysis && questions) {
        return <InterviewRoom analysis={analysis} questions={questions} role={role} />
    }

    return <InterviewMenu />
}

// Sub-component: The Active Interview Interface
const InterviewRoom = ({ analysis, questions, role }) => {
    const navigate = useNavigate()
    const videoRef = useRef(null)

    // Core State
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
    const [isSubmitted, setIsSubmitted] = useState(false)
    const [feedbackData, setFeedbackData] = useState(null)
    const [isLoadingFeedback, setIsLoadingFeedback] = useState(false)

    // Media & Speech State
    const [stream, setStream] = useState(null)
    const [permissionError, setPermissionError] = useState(null)
    const [isSpeaking, setIsSpeaking] = useState(false)
    const [isListening, setIsListening] = useState(false)
    const [isMicOn, setIsMicOn] = useState(true)
    const [isCameraOn, setIsCameraOn] = useState(true)

    // Data Capture
    const [userAnswers, setUserAnswers] = useState([]) // [{ questionId, question, transcript }]
    const [currentTranscript, setCurrentTranscript] = useState("")

    // Refs
    const synthesisRef = useRef(window.speechSynthesis)
    const utteranceRef = useRef(null)
    const recognitionRef = useRef(null)
    const interimTranscriptRef = useRef("") // Store interim results here

    // Initialize Camera on Mount
    useEffect(() => {
        const startCamera = async () => {
            try {
                const mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
                setStream(mediaStream)
                if (videoRef.current) {
                    videoRef.current.srcObject = mediaStream
                }
            } catch (err) {
                console.error("Camera Error:", err)
                setPermissionError("Camera/Microphone access denied. Please enable permissions.")
            }
        }
        startCamera()

        // Initialize Speech Recognition
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
            recognitionRef.current = new SpeechRecognition()
            recognitionRef.current.continuous = true
            recognitionRef.current.interimResults = true
            recognitionRef.current.lang = 'en-US'

            recognitionRef.current.onresult = (event) => {
                let interimTranscript = ''
                for (let i = event.resultIndex; i < event.results.length; ++i) {
                    if (event.results[i].isFinal) {
                        setCurrentTranscript(prev => prev + " " + event.results[i][0].transcript)
                    } else {
                        interimTranscript += event.results[i][0].transcript
                    }
                }
                interimTranscriptRef.current = interimTranscript // Update ref
            }

            recognitionRef.current.onerror = (event) => {
                console.error('Speech recognition error', event.error)
                setIsListening(false)
            }
        } else {
            console.warn("Speech Recognition not supported in this browser.")
        }

        return () => {
            if (stream) {
                stream.getTracks().forEach(track => track.stop())
            }
            synthesisRef.current.cancel()
            if (recognitionRef.current) recognitionRef.current.stop()
        }
    }, [])

    // Ensure video ref is updated if stream changes
    useEffect(() => {
        if (videoRef.current && stream) {
            videoRef.current.srcObject = stream
        }
    }, [stream, isCameraOn])

    // Speak Question when index changes (only if not submitted)
    useEffect(() => {
        if (!isSubmitted && questions[currentQuestionIndex]) {
            const text = questions[currentQuestionIndex].question
            if (text) setTimeout(() => speakQuestion(text), 500)
        }
    }, [currentQuestionIndex, questions, isSubmitted])

    const speakQuestion = (text) => {
        synthesisRef.current.cancel()
        const utterance = new SpeechSynthesisUtterance(text)
        utterance.rate = 0.9
        utterance.onstart = () => setIsSpeaking(true)
        utterance.onend = () => setIsSpeaking(false)
        utteranceRef.current = utterance
        synthesisRef.current.speak(utterance)
    }

    const toggleAudio = () => {
        if (stream) {
            const audioTrack = stream.getAudioTracks()[0]
            if (audioTrack) {
                audioTrack.enabled = !audioTrack.enabled
                setIsMicOn(audioTrack.enabled)
            }
        }
    }

    const toggleVideo = () => {
        if (stream) {
            const videoTrack = stream.getVideoTracks()[0]
            if (videoTrack) {
                videoTrack.enabled = !videoTrack.enabled
                setIsCameraOn(videoTrack.enabled)
            }
        }
    }

    const toggleRecording = () => {
        if (isListening) {
            recognitionRef.current.stop()
            setIsListening(false)
        } else {
            setCurrentTranscript("") // Reset for new answer segment
            interimTranscriptRef.current = "" // Reset interim
            recognitionRef.current.start()
            setIsListening(true)
        }
    }

    const saveCurrentAnswer = () => {
        // Stop listening if active
        if (isListening) {
            recognitionRef.current.stop()
            setIsListening(false)
        }

        // Combine Final + Interim for completeness
        const fullAnswer = (currentTranscript + " " + interimTranscriptRef.current).trim();

        // Save to state
        const currentQ = questions[currentQuestionIndex]
        setUserAnswers(prev => {
            const existing = prev.filter(a => a.questionId !== currentQ.id)
            return [...existing, {
                questionId: currentQ.id,
                question: currentQ.question,
                userAnswer: fullAnswer || "(No verbal answer recorded)"
            }]
        })

        setCurrentTranscript("")
        interimTranscriptRef.current = ""
    }

    const handleNext = () => {
        saveCurrentAnswer()
        synthesisRef.current.cancel()

        if (currentQuestionIndex < questions.length - 1) {
            setCurrentQuestionIndex(prev => prev + 1)
        } else {
            handleSubmitInterview()
        }
    }

    const handleSubmitInterview = async () => {
        if (confirm("Submit Interview and Generate Feedback?")) {
            setIsLoadingFeedback(true)
            // Ensure last answer is saved
            saveCurrentAnswer()

            // Wait a tick for state update (or use a ref/temp var in production, here we just use the currentTranscript for the last one if needed)
            // Ideally we pass the latest data constructed.
            // Let's construct the final payload carefully.

            const finalAnswers = [...userAnswers]
            // If the last question wasn't added yet (because saveCurrentAnswer is async in state), let's push manually
            const currentQ = questions[currentQuestionIndex]
            if (!finalAnswers.find(a => a.questionId === currentQ.id)) {
                finalAnswers.push({
                    questionId: currentQ.id,
                    question: currentQ.question,
                    userAnswer: currentTranscript || "(No verbal answer recorded)"
                })
            }

            try {
                const response = await api.post('/analyze-interview', {
                    interviewData: finalAnswers
                })

                if (response.data.success) {
                    const feedback = response.data.feedback;

                    // SAVE TO DATABASE
                    const savedRecord = db.saveInterview({
                        role: role || "General Interview",
                        feedback: feedback,
                        questions: questions,
                        answers: finalAnswers,
                        duration: questions.length * 2, // Estimate or pass real duration
                        type: role ? "Role Specific" : "General"
                    }).catch(error => console.error("Save Interview Error:", error));

                    setFeedbackData(feedback)
                    setIsSubmitted(true)
                }
            } catch (error) {
                console.error("Submission error:", error)
                alert("Failed to transform interview. Please try again.")
            } finally {
                setIsLoadingFeedback(false)
            }
        }
    }

    const currentQuestion = questions[currentQuestionIndex]

    if (isSubmitted && feedbackData) {
        return <FeedbackView feedback={feedbackData} role={role} />
    }

    if (isLoadingFeedback) {
        return (
            <div className="bg-[#131118] min-h-screen flex flex-col items-center justify-center text-white space-y-4">
                <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                <h2 className="text-2xl font-bold">Analyzing Your Interview...</h2>
                <p className="text-white/60">Our AI is evaluating your responses against the {role} role.</p>
            </div>
        )
    }

    return (
        <div className="bg-background-light dark:bg-background-dark min-h-screen text-[#131118] dark:text-white font-display flex flex-col">
            {/* Header */}
            <header className="h-16 border-b border-[#dedce5] dark:border-white/10 flex items-center justify-between px-6 bg-white dark:bg-[#1c1829] transition-colors">
                <div className="flex items-center gap-4">
                    <div className="flex flex-col">
                        <span className="text-[#6c6388] dark:text-white/60 text-xs font-bold uppercase tracking-wider">Role</span>
                        <span className="text-[#131118] dark:text-white font-bold text-sm">{role}</span>
                    </div>
                    <div className="w-px h-8 bg-[#dedce5] dark:bg-white/10 mx-2"></div>
                    <div className="flex flex-col">
                        <span className="text-[#6c6388] dark:text-white/60 text-xs font-bold uppercase tracking-wider">Progress</span>
                        <span className="text-primary font-bold text-sm">{currentQuestionIndex + 1} <span className="text-[#6c6388] dark:text-white/40 font-normal">/ {questions.length}</span></span>
                    </div>
                </div>
                <button
                    onClick={() => navigate('/dashboard')}
                    className="group flex items-center gap-2 px-4 py-2 rounded-full bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 font-bold text-sm transition-all"
                >
                    <span className="material-symbols-outlined !text-lg group-hover:scale-110 transition-transform">close</span>
                    Exit
                </button>
            </header>

            <main className="flex-1 flex flex-col md:flex-row p-4 md:p-6 gap-6 h-[calc(100vh-64px)] overflow-hidden">
                {/* Visualizer / Video Area */}
                <div className="flex-1 relative bg-black rounded-3xl overflow-hidden shadow-2xl border border-[#dedce5] dark:border-white/10 group">
                    {permissionError ? (
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-[#1c1829]">
                            <span className="material-symbols-outlined text-5xl text-red-500 mb-4 bg-red-500/10 p-4 rounded-full">videocam_off</span>
                            <h3 className="text-white text-xl font-bold mb-2">Camera Access Denied</h3>
                        </div>
                    ) : (
                        <>
                            <video
                                ref={videoRef}
                                autoPlay
                                muted
                                playsInline
                                className={`w-full h-full object-cover transform scale-x-[-1] transition-opacity duration-300 ${isCameraOn ? 'opacity-100' : 'opacity-0'}`}
                            />
                            {!isCameraOn && (
                                <div className="absolute inset-0 flex items-center justify-center bg-[#1c1829]">
                                    <div className="flex flex-col items-center gap-3">
                                        <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center">
                                            <span className="material-symbols-outlined text-4xl text-white/40">videocam_off</span>
                                        </div>
                                        <p className="text-white/40 font-medium">Camera is Off</p>
                                    </div>
                                </div>
                            )}
                        </>
                    )}

                    {/* Live Transcript Overlay */}
                    {currentTranscript && (
                        <div className="absolute bottom-28 left-6 right-6 bg-black/70 backdrop-blur p-4 rounded-xl text-white/90 text-lg font-medium text-center border border-white/10 animate-fade-in-up">
                            "{currentTranscript}"
                        </div>
                    )}

                    {/* Floating Controls Bar */}
                    <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-[#131118]/80 backdrop-blur-xl p-2 pl-3 pr-3 rounded-full border border-white/10 shadow-2xl z-20">
                        <button
                            onClick={toggleAudio}
                            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${isMicOn ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-red-500 text-white hover:bg-red-600'}`}
                            title={isMicOn ? "Mute Microphone" : "Unmute Microphone"}
                        >
                            <span className="material-symbols-outlined">{isMicOn ? 'mic' : 'mic_off'}</span>
                        </button>

                        <button
                            onClick={toggleVideo}
                            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${isCameraOn ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-red-500 text-white hover:bg-red-600'}`}
                            title={isCameraOn ? "Camera Toggle" : "Camera Toggle"}
                        >
                            <span className="material-symbols-outlined">{isCameraOn ? 'videocam' : 'videocam_off'}</span>
                        </button>

                        <div className="w-px h-8 bg-white/10 mx-1"></div>

                        <button
                            className={`px-6 h-12 rounded-full font-bold flex items-center gap-2 transition-all ${isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-primary text-white hover:bg-primary/90'}`}
                            onClick={toggleRecording}
                        >
                            {isListening ? (
                                <>
                                    <span className="material-symbols-outlined !text-xl">stop_circle</span>
                                    <span>Stop Recording</span>
                                </>
                            ) : (
                                <>
                                    <span className="material-symbols-outlined !text-xl">radio_button_checked</span>
                                    <span>Record Answer</span>
                                </>
                            )}
                        </button>
                    </div>

                    {/* Indicators */}
                    {isSpeaking && (
                        <div className="absolute bottom-8 right-8 flex items-center gap-2 bg-black/60 backdrop-blur-md px-4 py-2 rounded-full border border-white/10">
                            <span className="material-symbols-outlined text-primary animate-pulse">graphic_eq</span>
                            <span className="text-sm font-bold text-white">Interviewer Speaking...</span>
                        </div>
                    )}
                </div>

                {/* Sidebar */}
                <div className="w-full md:w-[420px] flex flex-col gap-6 h-full overflow-y-auto pb-4">
                    <div className="bg-white dark:bg-[#1c1829] p-6 md:p-8 rounded-3xl shadow-xl border border-[#dedce5] dark:border-white/5 relative overflow-hidden flex-1 flex flex-col justify-center min-h-[300px]">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-bl-full -mr-10 -mt-10 pointer-events-none"></div>
                        <div className="flex items-center gap-3 mb-6 relative">
                            <span className="inline-flex items-center justify-center px-4 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-extrabold uppercase tracking-wider">
                                {currentQuestion.category}
                            </span>
                            <button
                                onClick={() => speakQuestion(currentQuestion.question)}
                                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${isSpeaking ? 'bg-primary text-white' : 'bg-[#dedce5] dark:bg-white/10 text-[#6c6388] dark:text-white hover:bg-primary/20 hover:text-primary'}`}
                                title="Replay"
                            >
                                <span className="material-symbols-outlined !text-xl">volume_up</span>
                            </button>
                        </div>
                        <h2 className="text-[#131118] dark:text-white text-2xl md:text-3xl font-extrabold leading-tight mb-4 relative z-10">
                            {currentQuestion.question}
                        </h2>
                    </div>

                    <div className="flex-1"></div>

                    <button
                        onClick={handleNext}
                        className="h-16 rounded-2xl bg-[#131118] dark:bg-white text-white dark:text-[#131118] font-black text-lg hover:opacity-90 transition-all flex items-center justify-center gap-3 shadow-lg hover:shadow-xl hover:-translate-y-1"
                    >
                        <span>{currentQuestionIndex < questions.length - 1 ? "Next Question" : "Submit Interview"}</span>
                        <span className="material-symbols-outlined">arrow_forward</span>
                    </button>
                </div>
            </main>
        </div>
    )
}

// Sub-component: Feedback View
const JOB_MATCH_STYLES = {
    'Shown well': 'bg-green-100 text-green-700',
    'Partly shown': 'bg-yellow-100 text-yellow-700',
    'Not shown': 'bg-red-100 text-red-700',
    'Not asked': 'bg-gray-100 text-gray-600'
}

// Sub-component: How well the answers met the job description's requirements
const JobMatch = ({ match }) => {
    const askedCount = match.requirements.filter(requirement => requirement.status !== 'Not asked').length

    return (
        <div className="bg-white dark:bg-[#1c1829] p-6 md:p-8 rounded-2xl border border-[#dedce5] dark:border-white/5 shadow-sm break-inside-avoid">
            <div className="flex items-start justify-between gap-4 mb-6">
                <div>
                    <h3 className="text-xl font-bold">Match With the Job Requirements</h3>
                    <p className="text-sm text-[#6c6388] dark:text-white/60 mt-1">Based on the {askedCount} of {match.requirements.length} requirements covered in this interview.</p>
                </div>
                {match.score !== null && <span className="text-3xl font-black text-primary">{match.score}%</span>}
            </div>
            <ul className="space-y-4">
                {match.requirements.map((requirement, i) => (
                    <li key={i} className="flex items-start justify-between gap-4 text-sm">
                        <div>
                            <p className="font-bold">{requirement.name}</p>
                            {requirement.evidence && <p className="text-[#6c6388] dark:text-white/70">{requirement.evidence}</p>}
                        </div>
                        <span className={`shrink-0 px-3 py-1 rounded-full text-xs font-bold ${JOB_MATCH_STYLES[requirement.status]}`}>{requirement.status}</span>
                    </li>
                ))}
            </ul>
        </div>
    )
}

const FeedbackView = ({ feedback, role }) => {
    const navigate = useNavigate()

    return (
        <div className="bg-[#f8f9fb] dark:bg-background-dark min-h-screen text-[#131118] dark:text-white font-display p-8 print:p-0 print:bg-white print:text-black">
            <div className="max-w-4xl mx-auto space-y-8">
                {/* print-only header */}
                <div className="hidden print:block text-center mb-8">
                    <h1 className="text-3xl font-bold">Mock Interview Report</h1>
                    <p>{role}</p>
                </div>

                {/* Header Actions (Screen Only) */}
                <div className="flex flex-col md:flex-row items-center justify-between gap-4 print:hidden">
                    <div>
                        <h1 className="text-3xl font-black mb-2">Interview Analysis</h1>
                        <p className="text-[#6c6388] dark:text-white/60">Detailed feedback on your performance for <span className="text-primary font-bold">{role}</span>.</p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => window.print()}
                            className="h-12 px-6 rounded-xl bg-white dark:bg-white/10 border border-[#dedce5] dark:border-white/10 font-bold hover:bg-gray-50 dark:hover:bg-white/20 transition-all flex items-center gap-2"
                        >
                            <span className="material-symbols-outlined">download</span>
                            Download PDF
                        </button>
                        <button
                            onClick={() => navigate('/dashboard')}
                            className="h-12 px-6 rounded-xl bg-primary text-white font-bold hover:bg-primary/90 transition-all flex items-center gap-2"
                        >
                            <span className="material-symbols-outlined">home</span>
                            Back to Home
                        </button>
                    </div>
                </div>

                {/* Score Card & Hiring Decision */}
                <div className="bg-white dark:bg-[#1c1829] rounded-3xl p-8 shadow-xl border border-[#dedce5] dark:border-white/5 grid grid-cols-1 md:grid-cols-3 gap-8 print:border print:shadow-none">
                    <div className="md:col-span-1 border-r border-slate-100 dark:border-white/5 flex flex-col items-center justify-center p-4">
                        <div className="relative w-40 h-40 flex-shrink-0 flex items-center justify-center mb-4">
                            <div className="absolute inset-0 rounded-full border-[12px] border-primary/10"></div>
                            <div
                                className="absolute inset-0 rounded-full border-[12px] border-primary border-t-transparent border-l-transparent -rotate-45"
                                style={{ clipPath: `polygon(0 0, 100% 0, 100% 100%, 0 100%)` }} // Visual approximation
                            ></div>
                            <div className="text-center">
                                <span className="text-5xl font-black text-[#131118] dark:text-white block">{feedback.overall_score}</span>
                                <span className="text-sm font-bold text-[#6c6388] dark:text-white/40 uppercase">Out of 10</span>
                            </div>
                        </div>
                        <div className={`px-6 py-2 rounded-full font-black uppercase tracking-widest text-sm border ${feedback.hiring_status?.includes('Not') ? 'bg-red-50 text-red-600 border-red-100' :
                            feedback.hiring_status?.includes('Strong') ? 'bg-green-50 text-green-600 border-green-100' :
                                'bg-blue-50 text-blue-600 border-blue-100'
                            }`}>
                            {feedback.hiring_status || "Evaluated"}
                        </div>
                    </div>

                    <div className="md:col-span-2 space-y-6">
                        <div>
                            <h3 className="text-2xl font-bold mb-2">Performance Summary</h3>
                            <p className="text-[#6c6388] dark:text-white/80 text-lg leading-relaxed">{feedback.overall_summary}</p>

                            {/* Key Improvements */}
                            {feedback.improvement_areas && (
                                <div className="mt-6 bg-orange-50 dark:bg-orange-900/10 p-5 rounded-2xl border border-orange-100 dark:border-orange-500/10">
                                    <h4 className="flex items-center gap-2 font-bold text-orange-800 dark:text-orange-300 mb-3">
                                        <span className="material-symbols-outlined">trending_up</span>
                                        Key Areas for Improvement
                                    </h4>
                                    <ul className="space-y-2">
                                        {feedback.improvement_areas.map((area, i) => (
                                            <li key={i} className="flex items-start gap-2 text-sm text-[#131118] dark:text-white/80">
                                                <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0"></span>
                                                {area}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Advanced Metrics Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Skills */}
                    <div className="bg-white dark:bg-[#1c1829] p-6 rounded-2xl border border-[#dedce5] dark:border-white/5 shadow-sm">
                        <h3 className="font-bold text-[#131118] dark:text-white mb-6">Skill Breakdown</h3>
                        <div className="space-y-6">
                            <div>
                                <div className="flex justify-between text-sm mb-2">
                                    <span className="font-medium text-slate-500">Confidence</span>
                                    <span className="font-bold">{feedback.confidence_score || 0}%</span>
                                </div>
                                <div className="w-full bg-slate-100 dark:bg-white/10 rounded-full h-2">
                                    <div className="bg-blue-500 h-2 rounded-full" style={{ width: `${feedback.confidence_score || 0}%` }}></div>
                                </div>
                            </div>
                            <div>
                                <div className="flex justify-between text-sm mb-2">
                                    <span className="font-medium text-slate-500">Quality of Answers</span>
                                    <span className="font-bold">{feedback.communication_quality || 0}%</span>
                                </div>
                                <div className="w-full bg-slate-100 dark:bg-white/10 rounded-full h-2">
                                    <div className="bg-purple-500 h-2 rounded-full" style={{ width: `${feedback.communication_quality || 0}%` }}></div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Behavioral */}
                    <div className="bg-white dark:bg-[#1c1829] p-6 rounded-2xl border border-[#dedce5] dark:border-white/5 shadow-sm">
                        <h3 className="font-bold text-[#131118] dark:text-white mb-6">Unspoken Signals</h3>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-900/10 border border-indigo-100 dark:border-indigo-500/10">
                                <span className="block text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1">Tone</span>
                                <span className="text-lg font-black text-indigo-900 dark:text-indigo-100">{feedback.tone_analysis || "Neutral"}</span>
                            </div>
                            <div className="p-4 rounded-xl bg-pink-50 dark:bg-pink-900/10 border border-pink-100 dark:border-pink-500/10">
                                <span className="block text-xs font-bold text-pink-400 uppercase tracking-wider mb-1">Demeanor</span>
                                <span className="text-lg font-black text-pink-900 dark:text-pink-100">{feedback.facial_expression_prediction || "Neutral"}</span>
                            </div>
                        </div>
                        <p className="text-xs text-slate-400 mt-4 text-center">
                            * AI inference based on speech patterns, pacing, and sentiment.
                        </p>
                    </div>
                </div>

                {feedback.job_match && <JobMatch match={feedback.job_match} />}

                {/* Detailed Breakdown */}
                <div className="space-y-6">
                    <h3 className="text-xl font-bold px-2">Question Breakdown</h3>
                    {feedback.question_reviews.map((item, index) => (
                        <div key={index} className="bg-white dark:bg-[#1c1829] rounded-2xl p-6 md:p-8 shadow-sm border border-[#dedce5] dark:border-white/5 break-inside-avoid print:border-gray-300">
                            <div className="flex items-start justify-between gap-4 mb-4">
                                <h4 className="text-lg font-bold text-[#131118] dark:text-white">
                                    <span className="text-primary mr-2">Q{index + 1}.</span>
                                    {item.question}
                                </h4>
                                <span className={`flex-shrink-0 px-3 py-1 rounded-full text-xs font-bold ${item.rating >= 7 ? 'bg-green-100 text-green-700' : item.rating >= 4 ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'}`}>
                                    Score: {item.rating}/10
                                </span>
                            </div>

                            <div className="space-y-4">
                                <div className="bg-background-light dark:bg-black/20 p-4 rounded-xl">
                                    <p className="text-xs font-bold text-[#6c6388] dark:text-white/40 uppercase mb-2">Your Answer</p>
                                    <p className="text-[#131118] dark:text-white/90 italic">"{item.user_answer}"</p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="bg-blue-50 dark:bg-blue-900/10 p-4 rounded-xl border border-blue-100 dark:border-blue-500/10">
                                        <p className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase mb-2 flex items-center gap-1">
                                            <span className="material-symbols-outlined !text-sm">analytics</span> Feedback
                                        </p>
                                        <p className="text-sm text-[#131118] dark:text-white/80">{item.feedback}</p>
                                    </div>
                                    <div className="bg-green-50 dark:bg-green-900/10 p-4 rounded-xl border border-green-100 dark:border-green-500/10">
                                        <p className="text-xs font-bold text-green-600 dark:text-green-400 uppercase mb-2 flex items-center gap-1">
                                            <span className="material-symbols-outlined !text-sm">check_circle</span> Ideal Answer
                                        </p>
                                        <p className="text-sm text-[#131118] dark:text-white/80">{item.improved_answer}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="h-12"></div>
            </div>
        </div>
    )
}

// Sub-component: The Default Menu (Original Code)
const InterviewMenu = () => {
    return (
        <div className="bg-[#f8f9fb] dark:bg-background-dark min-h-screen text-[#131118] dark:text-white font-display">
            <div className="relative flex h-auto min-h-screen w-full flex-col group/design-root overflow-x-hidden">
                <div className="layout-container flex h-full grow flex-col">
                    <main className="flex-1 flex flex-col items-center justify-center py-16 px-6">
                        <div className="max-w-[1100px] w-full flex flex-col items-center">
                            <div className="flex flex-col gap-3 mb-14 text-center max-w-2xl">
                                <h1 className="text-[#131118] dark:text-white text-4xl md:text-5xl font-extrabold leading-tight tracking-[-0.03em]">Choose Your Interview Practice Mode</h1>
                                <p className="text-[#6c6388] dark:text-gray-400 text-lg font-normal leading-normal">Select the path that best fits your current stage of preparation. We'll handle the rest.</p>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full mb-12">
                                {/* Resume Based */}
                                <div className="group card-hover bg-white dark:bg-white/5 border border-[#f1f0f4] dark:border-white/10 p-8 rounded-2xl flex flex-col items-center text-center shadow-sm hover:shadow-xl transition-all h-full">
                                    <div className="w-16 h-16 mb-6 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
                                        <span className="material-symbols-outlined !text-3xl">description</span>
                                    </div>
                                    <h3 className="text-[#131118] dark:text-white text-xl font-bold mb-3">Resume-Based</h3>
                                    <p className="text-[#6c6388] dark:text-gray-400 text-base font-normal leading-relaxed mb-8 flex-1">
                                        Tailored questions based on your background and unique experiences. Ideal for general confidence building.
                                    </p>
                                    <Link to="/mock-interview" className="w-full h-12 rounded-xl bg-primary text-white font-bold tracking-wide hover:bg-primary/90 transition-all flex items-center justify-center gap-2">
                                        Start Interview
                                    </Link>
                                </div>
                                {/* Company Based */}
                                <div className="group card-hover bg-white dark:bg-white/5 border border-[#f1f0f4] dark:border-white/10 p-8 rounded-2xl flex flex-col items-center text-center shadow-sm hover:shadow-xl transition-all h-full border-2 border-transparent">
                                    <div className="w-16 h-16 mb-6 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
                                        <span className="material-symbols-outlined !text-3xl">apartment</span>
                                    </div>
                                    <h3 className="text-[#131118] dark:text-white text-xl font-bold mb-3">Company-Wise</h3>
                                    <p className="text-[#6c6388] dark:text-gray-400 text-base font-normal leading-relaxed mb-8 flex-1">
                                        Practice in the interview style of companies like Google, Flipkart, or TCS, at their level of difficulty.
                                    </p>
                                    <Link to="/company-interview" className="w-full h-12 rounded-xl bg-primary text-white font-bold tracking-wide hover:bg-primary/90 transition-all flex items-center justify-center gap-2">
                                        Select Company
                                    </Link>
                                </div>
                                {/* Role Focused */}
                                <div className="group card-hover bg-white dark:bg-white/5 border border-[#f1f0f4] dark:border-white/10 p-8 rounded-2xl flex flex-col items-center text-center shadow-sm hover:shadow-xl transition-all h-full">
                                    <div className="w-16 h-16 mb-6 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
                                        <span className="material-symbols-outlined !text-3xl">work_history</span>
                                    </div>
                                    <h3 className="text-[#131118] dark:text-white text-xl font-bold mb-3">Role Focused</h3>
                                    <p className="text-[#6c6388] dark:text-gray-400 text-base font-normal leading-relaxed mb-8 flex-1">
                                        Align your practice with a specific job description for highly targeted preparation and relevancy.
                                    </p>
                                    <Link to="/job-interview" className="w-full h-12 rounded-xl bg-primary text-white font-bold tracking-wide hover:bg-primary/90 transition-all flex items-center justify-center gap-2">
                                        Paste Job Description
                                    </Link>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 group cursor-help bg-white dark:bg-white/5 px-4 py-2 rounded-full border border-[#f1f0f4] dark:border-white/10 shadow-sm transition-all">
                                <span className="material-symbols-outlined text-[#6c6388] !text-lg">help_outline</span>
                                <p className="text-[#6c6388] dark:text-gray-400 text-sm font-medium underline decoration-dotted underline-offset-4 hover:text-primary transition-colors">
                                    Which one should I choose?
                                </p>
                            </div>
                        </div>
                    </main>

                </div>
            </div>
        </div>
    )
}

export default Interview
