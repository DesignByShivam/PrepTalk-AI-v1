import React, { useEffect, useState, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import io from 'socket.io-client';
import api, { API_URL, getLoginToken } from '../utils/api';
import AIAvatar from '../components/AIAvatar';
import db from '../utils/db';
import { recordAnswer } from '../utils/answerRecorder';
import { getSavedMic, saveMic } from '../utils/savedMic';


// Shown on the setup page, so it's clear which version is running. Keep in step with backend/server.js
const APP_VERSION = '1.12';

// People pause to think, so silence alone doesn't end an answer:
const LISTENING_HINT_MS = 2500; // show "I'm listening"
const CHECK_PAUSE_MS = 5000; // ask the AI if the answer sounds finished
const NUDGE_MS = 8000; // nothing said yet: ask "Are you there?" aloud
const MAX_PAUSE_MS = 10000; // move on even if the answer sounds unfinished
const MAX_NUDGES = 2; // per question
const TICK_MS = 250;
const MAX_CAPTION_ERRORS = 3;
const TRANSCRIBE_TIMEOUT_MS = 8000;
const SAVE_TIMEOUT_MS = 5000;

const LiveInterview = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { jobRole, resumeText, duration, company, job } = location.state || {};
    let interviewTitle = jobRole;
    if (company) interviewTitle = `${jobRole} (${company.name} style)`;
    else if (job) interviewTitle = `${jobRole} (job-specific)`;

    const [socket, setSocket] = useState(null);
    const [isConnected, setIsConnected] = useState(false);

    // Audio Debugging State (Hoisted)
    const [audioDevices, setAudioDevices] = useState([]);
    const [selectedAudioDevice, setSelectedAudioDevice] = useState('');
    const [audioLevel, setAudioLevel] = useState(0);
    const audioContextRef = useRef(null);
    const analyserRef = useRef(null);
    const requestAnimationFrameRef = useRef(null);

    // Lobby State
    const [isLobby, setIsLobby] = useState(true);

    // Media State
    const [micOn, setMicOn] = useState(false);
    const [camOn, setCamOn] = useState(false);
    const [isScreenSharing, setIsScreenSharing] = useState(false);

    // Timer
    const [timeLeft, setTimeLeft] = useState((duration || 15) * 60); // Use passed duration or default 15

    // AI State
    const [aiState, setAiState] = useState('idle'); // idle, listening, thinking, speaking
    const [currentTranscript, setCurrentTranscript] = useState('');
    const [aiResponseText, setAiResponseText] = useState('');
    const [isEnding, setIsEnding] = useState(false);
    // Live copies of state for speech and socket callbacks, which otherwise see old values
    const endingRef = useRef(false);
    const socketRef = useRef(null);
    const answerRef = useRef(null); // The answer being spoken now, or null
    const lastQuestionRef = useRef('');
    const submittingRef = useRef(null); // Promise while an answer is being turned into text and sent
    const [hint, setHint] = useState(''); // Small message while the user pauses
    const nudgesRef = useRef(0); // "Are you there?" count for the current question
    const captionErrorsRef = useRef(0);
    const heardRef = useRef(false); // Speech has reached us at least once, so the mic choice works
    const speakingRef = useRef(false);
    const micOnRef = useRef(false);
    micOnRef.current = micOn;
    const canSwapMicRef = useRef(true); // The chosen mic is also the Windows default one
    const mediaRequestRef = useRef(0); // Ignores camera/mic requests that a newer one replaced
    const joiningRef = useRef(false);
    const utteranceRef = useRef(null); // Chrome can drop onend if nothing holds the utterance
    const speechTimeoutRef = useRef(null);
    const useMicTrackRef = useRef(true); // Off if this browser can't transcribe the chosen mic

    const userVideoRef = useRef(null);
    const screenShareRef = useRef(null);
    const recognitionRef = useRef(null);

    const [subtitle, setSubtitle] = useState({ text: '', type: '' });
    const streamRef = useRef(null); // Persist stream across re-renders

    // Audio Analysis State
    const [showMicWarning, setShowMicWarning] = useState(false);
    const micWarningTimerRef = useRef(null);

    // Mic Test (Lobby)
    const [isTestingMic, setIsTestingMic] = useState(false);
    const [testResult, setTestResult] = useState(null); // { success: bool, text: string }

    // Audio Debugging State
    // Audio Debugging State (Removed Duplicate)

    const [mediaError, setMediaError] = useState(null);

    // 1. Ask for camera and mic as soon as the lobby opens.
    // Browsers hide device ids until permission is given, so ask first and list devices after.
    useEffect(() => {
        window.scrollTo(0, 0); // The setup page may have been scrolled down
        // Deferred so React StrictMode's double mount asks only once
        const startTimer = setTimeout(() => startMediaPreview(), 0);

        // Plugging in or removing a headset
        const handleDeviceChange = async () => {
            await loadDevices();
            if (!streamRef.current) return;
            if (!getLiveMicTrack()) return changeMic('');
            // The earbuds used last time were just connected
            const saved = getSavedMic();
            const devices = await navigator.mediaDevices.enumerateDevices();
            const isConnected = saved && devices.some(d => d.kind === 'audioinput' && d.deviceId === saved.deviceId);
            if (isConnected && getLiveMicTrack()?.getSettings().deviceId !== saved.deviceId) changeMic(saved.deviceId);
        };
        navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);

        return () => {
            clearTimeout(startTimer);
            navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
            mediaRequestRef.current++;
            // Cleanup media on unmount
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(t => t.stop());
                streamRef.current = null;
            }
            if (audioContextRef.current) {
                audioContextRef.current.close();
                audioContextRef.current = null;
            }
            if (requestAnimationFrameRef.current) {
                cancelAnimationFrame(requestAnimationFrameRef.current);
            }
        };
    }, []);

    const getLiveMicTrack = () => streamRef.current?.getAudioTracks().find(t => t.readyState === 'live');

    const loadDevices = async () => {
        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const mics = devices.filter(device => device.kind === 'audioinput');
            setAudioDevices(mics);
            return mics;
        } catch (err) {
            console.error("Error enumerating devices:", err);
            return [];
        }
    };

    // Re-attach stream to video element whenever view changes (Lobby <-> Active)
    useEffect(() => {
        if (userVideoRef.current && streamRef.current) {
            userVideoRef.current.srcObject = streamRef.current;
            userVideoRef.current.muted = true; // Always mute local video to prevent echo
        }
    }, [isLobby, camOn]);

    // Switch mic at any time, also during the interview
    const changeMic = async (deviceId) => {
        const isReady = await startMediaPreview(deviceId);
        if (!isReady) return;
        heardRef.current = false;
        useMicTrackRef.current = true;
        nudgesRef.current = 0;
        recognitionRef.current?.abort(); // Restarts on the new mic if it was listening
        if (answerRef.current) answerRef.current.lastSound = Date.now();
        setHint('');
    };

    const pickMic = async (deviceId) => {
        await changeMic(deviceId);
        rememberMic();
    };

    const rememberMic = async () => {
        const settings = getLiveMicTrack()?.getSettings();
        if (!settings) return;
        const devices = await navigator.mediaDevices.enumerateDevices();
        // "default" is only an alias, so save the real device behind it
        const mic = devices.find(d => d.kind === 'audioinput' && d.groupId === settings.groupId
            && !['default', 'communications'].includes(d.deviceId));
        if (mic) saveMic(mic);
    };

    // Returns true once the mic is live. The camera is optional.
    const startMediaPreview = async (deviceId = selectedAudioDevice || getSavedMic()?.deviceId) => {
        const requestId = ++mediaRequestRef.current;
        setMediaError(null); // Reset error
        try {
            // Stop previous tracks
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(t => t.stop());
                streamRef.current = null;
            }

            const openStream = async (audio) => {
                try {
                    return await navigator.mediaDevices.getUserMedia({ video: true, audio });
                } catch (err) {
                    if (err.name === 'OverconstrainedError') throw err; // This mic is not connected
                    console.warn("Camera and mic together failed, trying mic only:", err);
                    return navigator.mediaDevices.getUserMedia({ audio });
                }
            };
            let stream;
            let isMicMissing = false;
            try {
                stream = await openStream(deviceId ? { deviceId: { exact: deviceId } } : true);
            } catch (err) {
                if (err.name !== 'OverconstrainedError') throw err;
                isMicMissing = true;
                stream = await openStream(true);
            }
            if (requestId !== mediaRequestRef.current) {
                stream.getTracks().forEach(t => t.stop());
                return false;
            }
            streamRef.current = stream;

            if (userVideoRef.current) {
                userVideoRef.current.srcObject = stream;
                userVideoRef.current.muted = true;
            }
            const hasCamera = stream.getVideoTracks().length > 0;
            setCamOn(hasCamera);
            setMicOn(true);
            micOnRef.current = true;
            if (!hasCamera) {
                setMediaError("Your mic is on, but the camera could not start. Allow the camera from the icon next to the web address, or continue without it.");
            }

            const micTrack = stream.getAudioTracks()[0];
            const saved = getSavedMic();
            if (isMicMissing && saved?.deviceId === deviceId) {
                setMediaError(`Your last mic, ${saved.label}, is not connected. Now using ${micTrack.label}.`);
            }

            // Setup Audio Visualization
            setupAudioVisualizer(stream);

            setSelectedAudioDevice(micTrack?.getSettings().deviceId || '');
            const devices = await loadDevices();
            const defaultMic = devices.find(d => d.deviceId === 'default');
            canSwapMicRef.current = !defaultMic || defaultMic.groupId === micTrack?.getSettings().groupId;
            return true;

        } catch (err) {
            console.error("Media Access Error:", err);
            if (requestId !== mediaRequestRef.current) return false;
            setCamOn(false);
            setMicOn(false);

            // Set friendly error message
            if (err.name === 'NotAllowedError') {
                setMediaError("Permission denied. Please allow camera/microphone access in your browser settings.");
            } else if (err.name === 'NotFoundError') {
                setMediaError("Device not found. Please check your connection.");
            } else if (err.name === 'NotReadableError') {
                setMediaError("Hardware error. Your device might be used by another app.");
            } else {
                setMediaError(`Error accessing media: ${err.message}`);
            }
            return false;
        }
    };

    const setupAudioVisualizer = (stream) => {
        if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
        }

        const audioContext = audioContextRef.current;
        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }

        if (requestAnimationFrameRef.current) cancelAnimationFrame(requestAnimationFrameRef.current);

        const source = audioContext.createMediaStreamSource(stream);
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        let noiseLevel = 0; // Steady background sound: drops at once, rises slowly
        const updateLevel = () => {
            if (!analyserRef.current) return;
            analyserRef.current.getByteFrequencyData(dataArray);
            const average = dataArray.reduce((acc, val) => acc + val, 0) / dataArray.length;
            // Show only what rises above steady hiss, so a full bar means a real voice
            noiseLevel = Math.min(average, noiseLevel + 0.1);
            setAudioLevel(average - noiseLevel); // 0-255

            // Check for "Volume High but No Transcript" (Device Mismatch)
            if (average > 20 && !currentTranscript && aiState === 'listening') {
                if (!micWarningTimerRef.current) {
                    micWarningTimerRef.current = setTimeout(() => {
                        setShowMicWarning(true);
                    }, 4000); // If distinct talking for 4s with no text result
                }
            } else {
                if (micWarningTimerRef.current) {
                    clearTimeout(micWarningTimerRef.current);
                    micWarningTimerRef.current = null;
                }
                if (currentTranscript) setShowMicWarning(false); // Clear if text appears
            }

            requestAnimationFrameRef.current = requestAnimationFrame(updateLevel);
        };
        updateLevel();
    };

    // Start speech recognition on the mic chosen in the lobby.
    // Without a track, Chrome listens to the Windows default mic, which may be a different one.
    const startRecognition = (recognition) => {
        const track = getLiveMicTrack();
        try {
            if (useMicTrackRef.current && track) recognition.start(track);
            else recognition.start();
        } catch (err) {
            if (err.name === 'InvalidStateError') return; // Already listening
            console.warn("Could not listen to the chosen mic, using the default one:", err);
            useMicTrackRef.current = false;
            recognition.start();
        }
    };

    // Until something is heard, take turns between Chrome's two ways to open the mic.
    // The second one always uses the Windows default mic, so skip it if the user chose another mic.
    const tryOtherMic = () => {
        if (!heardRef.current && canSwapMicRef.current) useMicTrackRef.current = !useMicTrackRef.current;
    };

    const startListening = () => {
        if (!socketRef.current || !micOnRef.current || speakingRef.current || endingRef.current) return;
        if (!answerRef.current) beginAnswer();
        answerRef.current.lastSound = Date.now(); // Unmuting shouldn't count the muted time as a pause
        setHint('');
        setAiState('listening');
        startCaptions();
    };

    const startCaptions = () => {
        if (!recognitionRef.current || !answerRef.current) return;
        if (!micOnRef.current || speakingRef.current || endingRef.current) return;
        startRecognition(recognitionRef.current);
    };

    // Chrome's live subtitles decide when an answer starts and ends. Chrome ends them at each short pause,
    // so the text is collected across restarts until the user has really finished.
    // The answer is also recorded, because Groq turns speech into text more accurately.
    const beginAnswer = () => {
        const track = getLiveMicTrack();
        const answer = {
            track,
            recorder: recordAnswer(track),
            savedCaptions: '',
            captions: '',
            lastSound: Date.now(),
            checked: false // Already asked the AI about the current pause
        };
        answer.timer = setInterval(() => checkAnswer(answer), TICK_MS);
        answerRef.current = answer;
    };

    const dropAnswer = () => {
        clearInterval(answerRef.current?.timer);
        answerRef.current?.recorder?.stop();
        answerRef.current = null;
    };

    const getCaptions = (answer) => `${answer.savedCaptions} ${answer.captions}`.trim();

    // Runs while the user answers. Decides when to wait, reassure, or move on
    const checkAnswer = (answer) => {
        if (!micOnRef.current) return;
        const quietFor = Date.now() - answer.lastSound;
        if (quietFor < LISTENING_HINT_MS) return;

        if (!getCaptions(answer)) {
            if (quietFor < NUDGE_MS) setHint("I'm listening, take your time...");
            else if (nudgesRef.current < MAX_NUDGES) nudge();
            else setHint(`I can't hear you on ${getLiveMicTrack()?.label || 'this mic'}. Choose another mic at the top of your video.`);
            return;
        }

        setHint("I'm listening, take your time...");
        if (quietFor >= MAX_PAUSE_MS) {
            submitAnswer();
        } else if (quietFor >= CHECK_PAUSE_MS && !answer.checked) {
            answer.checked = true;
            checkIfFinished(answer);
        }
    };

    const nudge = () => {
        nudgesRef.current++;
        dropAnswer();
        tryOtherMic();
        speakResponse("Are you there? I'm listening, take your time.");
    };

    // The user paused for a while: does the answer sound complete, or are they still thinking?
    const checkIfFinished = async (answer) => {
        const pauseStart = answer.lastSound;
        let finished = true;
        try {
            const { data } = await api.post('/answer-finished',
                { question: lastQuestionRef.current, answer: getCaptions(answer) }, { timeout: 5000 });
            finished = data.finished;
        } catch (err) {
            console.error("Answer Check Error:", err);
        }

        // They may have started talking again while we checked
        const stillQuiet = answerRef.current === answer && answer.lastSound === pauseStart;
        if (finished && stillQuiet && micOnRef.current) submitAnswer();
    };

    // More accurate text of the recorded answer, or the live subtitles if that isn't possible
    const getFinalText = async (answer, audioPromise) => {
        const captions = getCaptions(answer);
        try {
            const audio = await audioPromise;
            // After a mic change the recording holds only part of the answer
            if (!audio || answer.track !== getLiveMicTrack()) return captions;

            const formData = new FormData();
            formData.append('audio', audio, audio.type.includes('mp4') ? 'answer.mp4' : 'answer.webm');
            formData.append('question', lastQuestionRef.current);
            formData.append('name', db.getCurrentUser()?.name || '');
            formData.append('role', jobRole || '');
            const { data } = await api.post('/transcribe', formData, { timeout: TRANSCRIBE_TIMEOUT_MS });

            const countWords = (text) => text.split(/\s+/).filter(Boolean).length;
            const isComplete = countWords(data.text) >= countWords(captions) / 2;
            return isComplete ? data.text : captions;
        } catch (err) {
            console.error("Transcription Error, using the live subtitles:", err);
            return captions;
        }
    };

    const submitAnswer = () => {
        const answer = answerRef.current;
        const captions = getCaptions(answer);
        const audioPromise = answer.recorder?.stop();
        dropAnswer();
        recognitionRef.current?.abort();
        setHint('');
        setCurrentTranscript('');
        if (!captions) return;

        setAiState('thinking');
        setSubtitle({ text: captions, type: 'user' });
        submittingRef.current = getFinalText(answer, audioPromise).then((text) => {
            submittingRef.current = null;
            if (!socketRef.current) return; // Left the page
            setSubtitle({ text, type: 'user' }); // Show what the AI received until it replies
            socketRef.current.emit('user_audio_text', { text });
        });
    };

    // Test Mic Function (Lobby)
    const handleTestMic = () => {
        if (!('webkitSpeechRecognition' in window)) {
            alert("Speech Recognition not supported in this browser.");
            return;
        }
        setIsTestingMic(true);
        setTestResult(null);

        const recognition = new window.webkitSpeechRecognition();
        recognition.lang = 'en-US'; // Same settings as the interview
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onresult = (event) => {
            const text = event.results[0][0].transcript;
            heardRef.current = true;
            rememberMic();
            setTestResult({ success: true, text: text });
            setIsTestingMic(false);
        };

        recognition.onerror = (event) => {
            console.error("Speech Recognition Error:", event.error);
            if (event.error === 'audio-capture' || event.error === 'no-speech') tryOtherMic(); // For the next test
            let errorMsg = "No speech detected.";
            if (event.error === 'not-allowed') errorMsg = "Microphone permission denied.";
            if (event.error === 'no-speech') errorMsg = "No audio detected. Check Input Connection.";
            if (event.error === 'audio-capture') errorMsg = "No microphone found.";
            if (event.error === 'network') errorMsg = "Network error (Speech API).";

            setTestResult({ success: false, text: errorMsg, code: event.error });
            setIsTestingMic(false);
        };

        recognition.onend = () => {
            // If we didn't get a result yet (silence)
            setTimeout(() => {
                setIsTestingMic(prev => {
                    if (prev) { // If still testing (means no result event fired)
                        setTestResult({ success: false, text: "No speech detected (Timeout).", code: 'timeout' });
                        return false;
                    }
                    return prev;
                });
            }, 500);
        };

        startRecognition(recognition);

        // Timeout 5s
        setTimeout(() => {
            if (isTestingMic) {
                recognition.stop();
            }
        }, 5000);
    };

    // End the session: stop talking and listening, then wait for the scored report
    const endInterview = async () => {
        const activeSocket = socketRef.current;
        if (!activeSocket?.connected || endingRef.current) return;
        endingRef.current = true;
        setIsEnding(true);
        speechSynthesis.cancel();
        // Include an answer the user was still giving
        if (answerRef.current) submitAnswer();
        await submittingRef.current;
        activeSocket.emit('end_interview');
    };

    const stopEnding = () => {
        endingRef.current = false;
        setIsEnding(false);
    };

    // 2. Join Interview Handler
    const handleJoinInterview = async () => {
        const currentUser = db.getCurrentUser();
        if (!currentUser || !jobRole) {
            navigate('/dashboard');
            return;
        }

        // The interview can't work without a mic, so stay in the lobby and show why
        if (joiningRef.current) return;
        joiningRef.current = true;
        const micReady = getLiveMicTrack() || await startMediaPreview();
        joiningRef.current = false;
        if (!micReady) return;

        // The same id is sent again after a lost connection, so the interview continues where it stopped
        const interviewId = crypto.randomUUID();
        const newSocket = io(API_URL, {
            auth: async (sendAuth) => sendAuth({ token: await getLoginToken(), interviewId })
        });
        socketRef.current = newSocket;
        setSocket(newSocket);
        setIsLobby(false); // Switch to Active View
        window.scrollTo(0, 0);

        newSocket.on('connect', () => {
            console.log("Socket connected:", newSocket.id);
            setIsConnected(true);
            newSocket.emit('start_interview', {
                studentName: currentUser.name || "Candidate",
                jobRole: jobRole,
                resumeText,
                company,
                job,
                duration
            });
        });

        newSocket.on('interview_blocked', (data) => {
            newSocket.disconnect();
            alert(data.message);
            navigate('/dashboard');
        });

        // The login was refused, so trying again won't help
        newSocket.on('connect_error', (error) => {
            if (newSocket.active) return; // Socket.IO keeps trying to connect
            alert(error.message);
            navigate('/login');
        });

        newSocket.on('interview_report_error', (data) => {
            stopEnding();
            alert(data.message);
        });

        newSocket.on('disconnect', () => {
            if (endingRef.current) {
                stopEnding();
                alert('Connection lost while your interview was being scored. Please wait a moment. If your report does not open, press End Session again.');
            }
        });

        const showReply = (text) => {
            if (endingRef.current) return;
            setAiState('speaking');
            setAiResponseText(text);
            lastQuestionRef.current = text;
            nudgesRef.current = 0;
            setHint('');
            speakResponse(text);
        };
        newSocket.on('ai_response', (data) => showReply(data.text));

        // Back after a lost connection. The interviewer may have replied meanwhile
        newSocket.on('interview_resumed', ({ lastMessage }) => {
            if (lastMessage && lastMessage !== lastQuestionRef.current) showReply(lastMessage);
        });

        newSocket.on('interview_report', async (report) => {
            newSocket.off('disconnect');
            newSocket.disconnect();

            if (!report.feedback) {
                alert("You didn't answer any questions, so there is nothing to score.");
                navigate('/dashboard');
                return;
            }

            const feedbackData = report.feedback;

            // Wait for the save, so closing the page early can't lose it. A slow connection shouldn't hide the report
            const saving = db.saveInterview({
                role: interviewTitle || "Live Interview",
                feedback: feedbackData,
                questions: report.history.filter(m => m.role === 'assistant').map(m => ({ question: m.content })),
                answers: report.history.filter(m => m.role === 'user').map(m => ({ userAnswer: m.content })),
                duration: report.duration,
                type: company ? "Company-Based" : job ? "Job-Specific" : "Live Video"
            }).catch((error) => {
                console.error('Save Interview Error:', error);
                alert('Your report is ready, but we could not save it to your dashboard. Please download it as a PDF.');
            });
            await Promise.race([saving, new Promise(resolve => setTimeout(resolve, SAVE_TIMEOUT_MS))]);

            navigate('/interview', { state: { feedback: feedbackData, role: interviewTitle || "Live Interview" } });
        });
    };

    // 3. Indian TTS Implementation
    const speakResponse = (text) => {
        if (endingRef.current) return;
        if ('speechSynthesis' in window) {
            speakingRef.current = true;
            // Stop listening while AI speaks to avoid hearing itself
            if (recognitionRef.current) recognitionRef.current.stop();

            speechSynthesis.cancel();
            clearTimeout(speechTimeoutRef.current);
            const utterance = new SpeechSynthesisUtterance(text);
            utteranceRef.current = utterance;
            utterance.rate = 1.0;

            const voices = speechSynthesis.getVoices();
            const indianVoice = voices.find(v => v.lang.includes('en-IN') || v.name.includes('India') || v.name.includes('Rishi'));
            const googleVoice = voices.find(v => v.name.includes('Google US English'));

            if (indianVoice) utterance.voice = indianVoice;
            else if (googleVoice) utterance.voice = googleVoice;

            setSubtitle({ text: text, type: 'ai' });

            const finishSpeaking = () => {
                if (utteranceRef.current !== utterance) return; // A newer reply took over
                utteranceRef.current = null;
                clearTimeout(speechTimeoutRef.current);
                speakingRef.current = false;
                setAiState('idle');
                setSubtitle({ text: '', type: '' });
                // Automatically resume listening after AI finishes
                startListening();
            };
            utterance.onend = finishSpeaking;
            utterance.onerror = finishSpeaking;
            // Chrome sometimes never reports the end of speech, which would leave the mic off
            speechTimeoutRef.current = setTimeout(() => {
                finishSpeaking();
                speechSynthesis.cancel();
            }, 5000 + text.length * 100);

            speechSynthesis.speak(utterance);
        } else {
            console.warn("TTS not supported");
            setAiState('idle');
            startListening();
        }
    };

    // 4. Web Speech API (STT) & Silence Detection
    useEffect(() => {
        if (isLobby) return; // Don't run this in Lobby

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
            const recognition = new SpeechRecognition();
            // These settings heard a real user. Continuous 'en-IN' subtitles did not, so test on a laptop before changing them
            recognition.continuous = false;
            recognition.interimResults = true;
            recognition.lang = 'en-US';

            recognition.onresult = (event) => {
                const answer = answerRef.current;
                if (!answer || speakingRef.current) return;
                answer.captions = Array.from(event.results)
                    .map(result => result[0].transcript.trim())
                    .join(' ');
                captionErrorsRef.current = 0;
                if (!heardRef.current) rememberMic();
                heardRef.current = true;
                answer.lastSound = Date.now();
                answer.checked = false;
                setHint('Hearing you...');

                const text = getCaptions(answer);
                setCurrentTranscript(text);
                setSubtitle({ text, type: 'user' }); // Live subtitles
            };

            recognition.onerror = (event) => {
                if (event.error === 'aborted') return;
                if (event.error === 'no-speech') return tryOtherMic();
                console.error("Speech Recognition Error:", event.error);
                if (event.error === 'audio-capture' && !heardRef.current) tryOtherMic();

                captionErrorsRef.current++;
                if (event.error !== 'not-allowed' && captionErrorsRef.current < MAX_CAPTION_ERRORS) return; // onend retries

                // Say what is wrong instead of appearing to listen
                const messages = {
                    'not-allowed': 'Chrome is blocking the microphone. Allow it from the icon next to the web address, then press the mic button.',
                    'audio-capture': 'No microphone found. Connect one, then press the mic button.',
                    'network': 'Chrome could not reach its speech service. Check your internet, then press the mic button.'
                };
                micOnRef.current = false;
                setMicOn(false);
                setAiState('idle');
                setHint('');
                setSubtitle({ text: messages[event.error] || `Speech recognition failed (${event.error}). Press the mic button to try again.`, type: 'system' });
            };

            recognition.onend = () => {
                // Chrome ends the subtitles at each short pause: keep the text so far and carry on
                const answer = answerRef.current;
                if (!answer) return;
                answer.savedCaptions = getCaptions(answer);
                answer.captions = '';
                setTimeout(startCaptions, captionErrorsRef.current > 0 ? 1000 : 50);
            };

            recognitionRef.current = recognition;
        } else {
            setSubtitle({ text: 'This browser cannot turn speech into text. Please use Google Chrome.', type: 'system' });
        }

        // Leaving the page: stop talking, listening and the session
        return () => {
            clearTimeout(speechTimeoutRef.current);
            utteranceRef.current = null;
            speechSynthesis.cancel();
            if (recognitionRef.current) {
                recognitionRef.current.onend = null;
                recognitionRef.current.abort();
                recognitionRef.current = null;
            }
            dropAnswer();
            socketRef.current = null;
            socket?.off('disconnect');
            socket?.disconnect();
        };
    }, [socket, isLobby]);

    // Don't interrupt AI
    const toggleMic = async () => {
        if (micOn) {
            micOnRef.current = false;
            recognitionRef.current?.stop();
            setMicOn(false);
            setAiState('idle');
            setSubtitle({ text: 'Microphone Muted', type: 'system' });
            if (streamRef.current) {
                streamRef.current.getAudioTracks().forEach(t => t.enabled = false);
            }
        } else {
            if (!getLiveMicTrack() && !(await startMediaPreview())) {
                setSubtitle({ text: 'Microphone is blocked. Allow it from the icon next to the web address, then try again.', type: 'system' });
                return;
            }
            streamRef.current.getAudioTracks().forEach(t => t.enabled = true);
            setMicOn(true);
            micOnRef.current = true;
            captionErrorsRef.current = 0;
            setSubtitle({ text: 'Microphone Active', type: 'system' });
            setTimeout(() => setSubtitle({ text: '', type: '' }), 2000);

            startListening();
        }
    };

    // Camera Toggle logic needs to persist stream but toggle track enable/disable
    const toggleCam = async () => {
        const videoTrack = streamRef.current?.getVideoTracks().find(t => t.readyState === 'live');
        if (videoTrack) {
            videoTrack.enabled = !videoTrack.enabled;
            setCamOn(videoTrack.enabled);
            return;
        }

        // The camera never started, so ask for it now
        try {
            const cameraStream = await navigator.mediaDevices.getUserMedia({ video: true });
            if (!streamRef.current) streamRef.current = new MediaStream();
            streamRef.current.getVideoTracks().forEach(t => streamRef.current.removeTrack(t));
            streamRef.current.addTrack(cameraStream.getVideoTracks()[0]);
            setMediaError(null);
            setCamOn(true);
        } catch (err) {
            console.error("Camera Error:", err);
            const text = 'The camera could not start. Allow it from the icon next to the web address, and close other apps using it.';
            setMediaError(text);
            setSubtitle({ text, type: 'system' });
        }
    };

    // 5. Timer
    useEffect(() => {
        if (isLobby) return;

        const timer = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    clearInterval(timer);
                    endInterview();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [socket, isLobby]);

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    };

    // 5. Screen Share
    const toggleScreenShare = async () => {
        try {
            if (!isScreenSharing) {
                const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
                screenShareRef.current = stream;
                setIsScreenSharing(true);

                // Show local preview of screen (Optional, but user requested Google Meet style)
                // For now, we keep the AI visible, but maybe show an indicator

                const track = stream.getVideoTracks()[0];
                track.onended = () => {
                    setIsScreenSharing(false);
                };
            } else {
                // Stop sharing
                screenShareRef.current.getTracks().forEach(track => track.stop());
                setIsScreenSharing(false);
            }
        } catch (err) {
            console.error("Screen Share Error:", err);
        }
    };

    // --- RENDER ---

    // LOBBY VIEW (Light Theme)
    if (isLobby) {
        return (
            <div className="h-screen bg-gray-50 text-gray-900 flex flex-col items-center justify-center font-display p-6 relative overflow-hidden">
                {/* Background Blobs (Lighter) */}
                <div className="absolute top-0 left-0 w-96 h-96 bg-primary/10 rounded-full blur-[100px] pointer-events-none"></div>
                <div className="absolute bottom-0 right-0 w-96 h-96 bg-purple-500/10 rounded-full blur-[100px] pointer-events-none"></div>

                <div className="w-full max-w-5xl bg-white/80 backdrop-blur-xl rounded-3xl border border-gray-200 p-8 flex flex-col md:flex-row gap-8 z-10 shadow-2xl">
                    {/* Preview Area */}
                    <div className="flex-1 flex flex-col gap-4">
                        <div className="aspect-video bg-gray-100 rounded-2xl overflow-hidden relative shadow-lg border border-gray-200 group">
                            <video ref={userVideoRef} autoPlay muted className="w-full h-full object-cover transform scale-x-[-1]" />
                            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-black/40 px-3 py-1.5 rounded-full border border-white/10 z-20 shadow-lg">
                                <button onClick={toggleMic} className={`p-2 rounded-full transition-all ${micOn ? 'bg-primary text-white' : 'bg-red-500/20 text-red-500 hover:bg-red-500/30'}`}>
                                    <span className="material-symbols-outlined text-lg">{micOn ? 'mic' : 'mic_off'}</span>
                                </button>
                                <button onClick={toggleCam} className={`p-2 rounded-full transition-all ${camOn ? 'bg-primary text-white' : 'bg-red-500/20 text-red-500 hover:bg-red-500/30'}`}>
                                    <span className="material-symbols-outlined text-lg">{camOn ? 'videocam' : 'videocam_off'}</span>
                                </button>
                            </div>
                            {!camOn && (
                                <div className="absolute inset-0 flex items-center justify-center bg-gray-100 text-gray-400 flex-col gap-2">
                                    <span className="material-symbols-outlined text-4xl">videocam_off</span>
                                    <p>Camera Off</p>
                                </div>
                            )}
                            <div className="absolute top-4 left-4 bg-red-500 px-2 py-0.5 rounded text-[10px] font-bold tracking-widest text-white animate-pulse">
                                PREVIEW
                            </div>
                        </div>

                        {/* Audio Settings & Visualizer */}
                        <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                            <div className="flex items-center justify-between mb-3">
                                <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                                    <span className="material-symbols-outlined text-lg text-primary">settings_voice</span>
                                    Select Microphone
                                </label>
                                {/* Volume Visualizer */}
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] text-gray-400 uppercase font-bold">Mic Check</span>
                                    <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-green-500 transition-all duration-75"
                                            style={{ width: `${Math.min(100, (audioLevel / 30) * 100)}%` }}
                                        />
                                    </div>
                                </div>
                            </div>

                            <select
                                value={selectedAudioDevice}
                                onChange={(e) => pickMic(e.target.value)}
                                className="w-full bg-white border border-gray-200 text-gray-900 text-sm rounded-lg p-2.5 focus:ring-primary focus:border-primary outline-none shadow-sm"
                            >
                                {audioDevices.map((device, idx) => (
                                    <option key={device.deviceId} value={device.deviceId}>
                                        {device.label || `Microphone ${idx + 1}`}
                                    </option>
                                ))}
                            </select>

                            {mediaError && (
                                <div className="mt-2 text-[10px] text-red-600 bg-red-50 p-2 rounded border border-red-100 font-bold flex items-start gap-1">
                                    <span className="material-symbols-outlined text-sm">warning</span>
                                    {mediaError}
                                </div>
                            )}

                            <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                                <span className="material-symbols-outlined text-sm">info</span>
                                Pro Tip: Select the "Headset" option, NOT "Headphones".
                            </p>

                            {/* Test Mic Button */}
                            <div className="mt-4 pt-4 border-t border-gray-200">
                                <div className="flex items-center justify-between">
                                    <button
                                        onClick={handleTestMic}
                                        disabled={isTestingMic}
                                        className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-all flex items-center gap-2 ${isTestingMic ? 'bg-red-50 text-red-500 border-red-100 animate-pulse' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}
                                    >
                                        <span className="material-symbols-outlined text-base">{isTestingMic ? 'mic' : 'check_circle'}</span>
                                        {isTestingMic ? 'Listening...' : 'Test AI Voice'}
                                    </button>

                                    {testResult && (
                                        <span className={`text-xs font-bold px-2 py-1 rounded ${testResult.success ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                            {testResult.success ? 'Success' : 'Failed'}
                                        </span>
                                    )}
                                </div>
                                {testResult && (
                                    <p className={`text-[10px] mt-2 p-2 rounded border ${testResult.success ? 'bg-green-50 text-green-700 border-green-100' : 'bg-red-50 text-red-700 border-red-100'}`}>
                                        <strong>{testResult.text}</strong>
                                        {testResult.code && <span className="block opacity-70 text-[9px] font-mono mt-0.5">Code: {testResult.code}</span>}
                                        {!testResult.success && (
                                            <span className="block mt-1 font-bold">
                                                Visualizer works but AI fails? <br />
                                                1. Check Windows Default Input.<br />
                                                2. Try using a Wired Mic to test.<br />
                                                3. "Hands-Free" profile required for Bluetooth.
                                            </span>
                                        )}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Info & Join */}
                    <div className="flex-1 flex flex-col justify-center space-y-8">
                        <div>
                            <span className="text-primary font-bold tracking-wider text-xs uppercase mb-2 block">Preparation</span>
                            <h1 className="text-4xl font-black mb-3 text-gray-900">Setup your Interview</h1>
                            <p className="text-xs text-gray-400 mb-2">Version {APP_VERSION}</p>
                            <p className="text-gray-500 leading-relaxed">Ensure your camera and microphone are working. Find a quiet spot. When you're ready, click Join to meet your AI interviewer.</p>
                        </div>

                        <div className="space-y-4">
                            <div className="flex items-center gap-4 p-4 bg-white rounded-2xl border border-gray-100 shadow-sm">
                                <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
                                    <span className="material-symbols-outlined">timer</span>
                                </div>
                                <div>
                                    <p className="font-bold text-sm text-gray-900">Duration</p>
                                    <p className="text-xs text-gray-500">{duration || 15} Minutes Session</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-4 p-4 bg-white rounded-2xl border border-gray-100 shadow-sm">
                                <div className="w-10 h-10 rounded-full bg-purple-50 flex items-center justify-center text-purple-600">
                                    <span className="material-symbols-outlined">work</span>
                                </div>
                                <div>
                                    <p className="font-bold text-sm text-gray-900">Target Role</p>
                                    <p className="text-xs text-gray-500">{jobRole}</p>
                                </div>
                            </div>
                            {company && (
                                <div className="flex items-center gap-4 p-4 bg-white rounded-2xl border border-gray-100 shadow-sm">
                                    <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center text-green-600">
                                        <span className="material-symbols-outlined">apartment</span>
                                    </div>
                                    <div>
                                        <p className="font-bold text-sm text-gray-900">Interview Style</p>
                                        <p className="text-xs text-gray-500">{company.name}, {company.difficulty.toLowerCase()} level</p>
                                    </div>
                                </div>
                            )}
                            {job && (
                                <div className="flex items-center gap-4 p-4 bg-white rounded-2xl border border-gray-100 shadow-sm">
                                    <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center text-green-600">
                                        <span className="material-symbols-outlined">checklist</span>
                                    </div>
                                    <div>
                                        <p className="font-bold text-sm text-gray-900">Based On</p>
                                        <p className="text-xs text-gray-500">Job description, {job.requirements.length} requirements</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        <button
                            onClick={handleJoinInterview}
                            className="w-full py-4 bg-primary hover:bg-primary/90 text-white font-bold text-lg rounded-xl shadow-lg shadow-primary/25 transition-all active:scale-[0.98] flex items-center justify-center gap-2 group"
                        >
                            Join Interview Now
                            <span className="material-symbols-outlined group-hover:translate-x-1 transition-transform">arrow_forward</span>
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // ACTIVE INTERVIEW VIEW (Light Theme)
    const statusText = hint || {
        speaking: 'The interviewer is speaking...',
        listening: 'Your turn. Please speak.',
        thinking: 'Thinking about your answer...'
    }[aiState];

    return (
        <div className="h-[calc(100vh-4rem)] bg-gray-50 text-gray-900 flex flex-col overflow-hidden font-display">
            {/* Top Bar */}
            <div className="h-16 shrink-0 border-b border-gray-200 flex items-center justify-between px-6 bg-white/80 backdrop-blur-sm z-30 relative shadow-sm">
                <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.5)]"></div>
                    <span className="font-bold tracking-wide text-sm md:text-base text-gray-900">LIVE SESSION</span>
                    <span className="text-[10px] uppercase bg-gray-100 border border-gray-200 text-gray-600 px-2 py-1 rounded ml-2 font-bold">{interviewTitle}</span>
                </div>
                <div className="font-mono text-xl font-bold text-primary bg-blue-50 px-4 py-1 rounded-lg border border-blue-100 shadow-inner">
                    {formatTime(timeLeft)}
                </div>
            </div>

            {/* Main Content Grid */}
            {/* min-h-0 lets the cards shrink, so the controls below always stay on screen */}
            <div className="flex-1 min-h-0 grid grid-cols-1 grid-rows-2 md:grid-cols-2 md:grid-rows-1 gap-4 p-4 md:p-6 relative">

                {/* Left: AI Avatar */}
                <div className="min-h-0 flex flex-col items-center justify-center bg-white rounded-3xl border border-gray-200 relative overflow-hidden shadow-sm">
                    {/* removed dark gradients */}
                    <AIAvatar isSpeaking={aiState === 'speaking'} isListening={aiState === 'listening'} isThinking={aiState === 'thinking'} />

                    {/* Captions / Chat Bubble */}
                    {(aiResponseText || currentTranscript || subtitle.text) && (
                        <div className="absolute bottom-6 max-h-[80%] w-[90%] md:w-3/4 flex flex-col gap-2 pointer-events-none z-30">
                            {/* Subtitles Container */}
                            <div className={`p-4 rounded-xl backdrop-blur-xl border border-white/40 shadow-xl transition-all duration-300 ${subtitle.type === 'ai' ? 'bg-blue-600/90 self-start text-left text-white' : subtitle.type === 'user' ? 'bg-gray-100/90 self-end text-right text-gray-800' : subtitle.type === 'system' ? 'bg-red-100 self-center text-center text-red-600' : 'opacity-0'}`}>
                                <p className="font-medium leading-relaxed">
                                    {/* Long answers: show the latest words, the full text is still sent */}
                                    {subtitle.type === 'user' && subtitle.text.length > 220 ? `...${subtitle.text.slice(-220)}` : subtitle.text || aiResponseText || currentTranscript}
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Right: User Video */}
                <div className={`min-h-0 flex flex-col items-center justify-center bg-black rounded-3xl border relative overflow-hidden group shadow-inner transition-all duration-300 ${audioLevel > 15 ? 'border-primary shadow-[0_0_20px_rgba(37,99,235,0.3)]' : 'border-gray-800'}`}>
                    <video
                        ref={userVideoRef}
                        autoPlay
                        muted
                        className={`absolute inset-0 w-full h-full object-cover transform scale-x-[-1] transition-opacity duration-500 ${camOn ? 'opacity-100' : 'opacity-0'}`}
                    />
                    {!camOn && (
                        <div className="absolute inset-0 flex items-center justify-center text-gray-500 flex-col gap-2 bg-gray-900">
                            <span className="material-symbols-outlined text-4xl">videocam_off</span>
                            <p>Camera Off</p>
                        </div>
                    )}

                    {/* The mic in use, so a wrong one is easy to notice and change */}
                    <label className="absolute top-4 left-4 max-w-[70%] flex items-center gap-1 bg-black/60 backdrop-blur px-2 py-1 rounded-lg text-white text-xs z-10 border border-white/10">
                        <span className="material-symbols-outlined !text-base">mic</span>
                        <select
                            value={selectedAudioDevice}
                            onChange={(e) => pickMic(e.target.value)}
                            aria-label="Microphone in use"
                            className="min-w-0 truncate bg-transparent outline-none cursor-pointer"
                        >
                            {audioDevices.map((device, idx) => (
                                <option key={device.deviceId} value={device.deviceId} className="text-gray-900">
                                    {device.label || `Microphone ${idx + 1}`}
                                </option>
                            ))}
                        </select>
                    </label>

                    {/* Self View Label */}
                    <div className="absolute top-4 right-4 bg-black/60 backdrop-blur px-3 py-1 rounded-lg text-white text-xs z-10 font-bold tracking-wider border border-white/10">YOU</div>

                    {/* Active Mic Indicator */}
                    <div className={`absolute bottom-4 left-4 flex items-center gap-2 bg-black/60 backdrop-blur px-3 py-1.5 rounded-full border border-white/10 transition-all duration-200 ${audioLevel > 10 ? 'opacity-100 scale-100' : 'opacity-0 scale-90'}`}>
                        <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
                        <div className="flex gap-0.5 items-end h-3">
                            <div className="w-1 bg-blue-400 rounded-full transition-all duration-75" style={{ height: `${Math.min(100, Math.max(20, audioLevel / 2))}%` }}></div>
                            <div className="w-1 bg-blue-400 rounded-full transition-all duration-75 delay-75" style={{ height: `${Math.min(100, Math.max(20, audioLevel / 3))}%` }}></div>
                            <div className="w-1 bg-blue-400 rounded-full transition-all duration-75" style={{ height: `${Math.min(100, Math.max(20, audioLevel / 2))}%` }}></div>
                        </div>
                    </div>

                    {/* Troubleshooting Toast */}
                    {showMicWarning && (
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3/4 bg-red-900/90 backdrop-blur border border-red-500/50 p-4 rounded-xl text-center z-30 animate-in fade-in zoom-in duration-300">
                            <div className="text-red-200 font-bold mb-1 flex items-center justify-center gap-2">
                                <span className="material-symbols-outlined">warning</span> Audio Detected but Ignored
                            </div>
                            <p className="text-white/80 text-xs leading-relaxed">
                                The browser hears you, but the AI doesn't.
                                <br /><br />
                                <strong>Fix:</strong> Go to Windows Settings &gt; System &gt; Sound &gt; Input and set your Headset as <u>Default</u>.
                            </p>
                        </div>
                    )}

                    {/* Screen Share Overlay */}
                    {isScreenSharing && (
                        <div className="absolute inset-0 bg-background-dark/90 flex flex-col items-center justify-center z-20 backdrop-blur-sm">
                            <div className="text-green-400 mb-4 animate-bounce">
                                <span className="material-symbols-outlined text-6xl">screen_share</span>
                            </div>
                            <h3 className="text-2xl font-black text-white mb-2">Screen Share Active</h3>
                            <p className="text-white/60 text-sm max-w-sm text-center">The interviewer is analyzing your screen content in real-time.</p>
                            <button
                                onClick={toggleScreenShare}
                                className="mt-6 px-6 py-2 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white border border-red-500/50 rounded-full text-sm font-bold transition-all"
                            >
                                Stop Sharing
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Bottom Controls */}
            <div className="h-24 shrink-0 bg-white border-t border-gray-200 flex items-center justify-center gap-6 relative px-8 shadow-[0_-5px_20px_rgba(0,0,0,0.05)]">
                {statusText && (
                    <div role="status" className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 z-40 w-max max-w-[90%] px-4 py-2 rounded-full bg-green-50 border border-green-200 text-green-700 text-sm font-bold shadow-lg">
                        {statusText}
                    </div>
                )}

                <button
                    onClick={toggleMic}
                    className={`p-4 rounded-full transition-all duration-300 flex items-center justify-center shadow-xl ${micOn ? 'bg-primary text-white shadow-primary/25 hover:scale-105' : 'bg-red-100 text-red-500 hover:bg-red-200'}`}
                    title={micOn ? "Mute" : "Unmute"}
                >
                    <span className="material-symbols-outlined !text-2xl">{micOn ? 'mic' : 'mic_off'}</span>
                </button>

                <button
                    onClick={toggleCam}
                    className={`p-4 rounded-full transition-all duration-300 flex items-center justify-center shadow-xl ${camOn ? 'bg-primary text-white hover:scale-105' : 'bg-red-100 text-red-500 hover:bg-red-200'}`}
                    title={camOn ? "Turn Camera Off" : "Turn Camera On"}
                >
                    <span className="material-symbols-outlined !text-2xl">{camOn ? 'videocam' : 'videocam_off'}</span>
                </button>

                {/* Audio Visualizer (Active View) - Removed in favor of Video Border */}

                <button
                    onClick={toggleScreenShare}
                    className={`p-4 rounded-full transition-all duration-300 flex items-center justify-center shadow-xl ${isScreenSharing ? 'bg-green-600 text-white hover:scale-105' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                    title="Share Screen"
                >
                    <span className="material-symbols-outlined !text-2xl">{isScreenSharing ? 'stop_screen_share' : 'screen_share'}</span>
                </button>

                {/* Explicit End Button at Bottom Right */}
                <button
                    onClick={endInterview}
                    className="absolute right-8 md:px-6 md:py-3 px-4 py-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 border border-red-100 transition-all font-bold flex items-center gap-2 group"
                >
                    <span className="material-symbols-outlined group-hover:shake">call_end</span>
                    <span className="hidden md:inline">{isEnding ? 'Scoring...' : 'End Session'}</span>
                </button>

            </div>
        </div>
    );
};

export default LiveInterview;
