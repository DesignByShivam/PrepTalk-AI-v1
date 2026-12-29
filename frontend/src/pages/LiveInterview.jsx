import React, { useEffect, useState, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import io from 'socket.io-client';
import axios from 'axios';
import AIAvatar from '../components/AIAvatar';
import db from '../utils/db';
import { recordAnswer } from '../utils/answerRecorder';
import { detectSpeech } from '../utils/speechDetector';

const ENDPOINT = "http://localhost:5005"; // Adjust if deployed

// Shown on the setup page, so it's clear which version is running. Keep in step with backend/server.js
const APP_VERSION = '1.6';

// People pause to think, so silence alone doesn't end an answer:
const LISTENING_HINT_MS = 2500; // show "I'm listening"
const CHECK_PAUSE_MS = 5500; // ask the AI if the answer sounds finished
const MAX_PAUSE_MS = 12000; // move on even if it sounds unfinished
// Voice needed before we treat sound as speech, so clicks and coughs don't count
const MIN_VOICE_MS = 500;
const TICK_MS = 100;
const MAX_CAPTION_ERRORS = 3;

const LiveInterview = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const { jobRole, resumeText, duration } = location.state || {};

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
    const submittingRef = useRef(null); // Promise while an answer is being transcribed and sent
    const lastQuestionRef = useRef('');
    const [hint, setHint] = useState(''); // Small message while the user pauses
    const detectorRef = useRef(null); // Speech detector for the current mic, or null if unavailable
    const speechChanceRef = useRef(0); // Highest speech probability since the last check
    const captionErrorsRef = useRef(0);
    const captionsOnRef = useRef(true); // Off if Chrome's live captions fail; recording still works
    const speakingRef = useRef(false);
    const micOnRef = useRef(false);
    micOnRef.current = micOn;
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
        // Deferred so React StrictMode's double mount asks only once
        const startTimer = setTimeout(() => startMediaPreview(), 0);

        // Plugging in or removing a headset
        const handleDeviceChange = async () => {
            await loadDevices();
            if (streamRef.current && !getLiveMicTrack()) startMediaPreview('');
        };
        navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);

        return () => {
            clearTimeout(startTimer);
            navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
            mediaRequestRef.current++;
            // Cleanup media on unmount
            stopSpeechDetector();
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
            setAudioDevices(devices.filter(device => device.kind === 'audioinput'));
        } catch (err) {
            console.error("Error enumerating devices:", err);
        }
    };

    // Re-attach stream to video element whenever view changes (Lobby <-> Active)
    useEffect(() => {
        if (userVideoRef.current && streamRef.current) {
            userVideoRef.current.srcObject = streamRef.current;
            userVideoRef.current.muted = true; // Always mute local video to prevent echo
        }
    }, [isLobby, camOn]);

    // Returns true once the mic is live. The camera is optional.
    const startMediaPreview = async (deviceId = selectedAudioDevice) => {
        const requestId = ++mediaRequestRef.current;
        setMediaError(null); // Reset error
        try {
            // Stop previous tracks
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(t => t.stop());
                streamRef.current = null;
            }

            const audio = deviceId ? { deviceId: { exact: deviceId } } : true;
            let stream;
            try {
                stream = await navigator.mediaDevices.getUserMedia({ video: true, audio });
            } catch (err) {
                console.warn("Camera and mic together failed, trying mic only:", err);
                stream = await navigator.mediaDevices.getUserMedia({ audio });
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

            // Setup Audio Visualization
            setupAudioVisualizer(stream);
            startSpeechDetector(stream);

            setSelectedAudioDevice(stream.getAudioTracks()[0]?.getSettings().deviceId || '');
            await loadDevices();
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

    const stopSpeechDetector = () => {
        detectorRef.current?.stop();
        detectorRef.current = null;
    };

    const startSpeechDetector = async (stream) => {
        stopSpeechDetector();
        try {
            const detector = await detectSpeech(stream, (probability) => {
                speechChanceRef.current = Math.max(speechChanceRef.current, probability);
            });
            // The user may have switched mics or left while it loaded
            if (streamRef.current !== stream) return detector.stop();
            detectorRef.current = detector;
        } catch (err) {
            console.error("Speech detector could not start, using simpler checks:", err);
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

        const updateLevel = () => {
            if (!analyserRef.current) return;
            analyserRef.current.getByteFrequencyData(dataArray);
            const average = dataArray.reduce((acc, val) => acc + val, 0) / dataArray.length;
            setAudioLevel(average); // 0-255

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

    const startListening = () => {
        if (!socketRef.current || !micOnRef.current || speakingRef.current || endingRef.current) return;
        if (!answerRef.current) beginAnswer();
        answerRef.current.lastSound = Date.now(); // Unmuting shouldn't count the muted time as a pause
        speechChanceRef.current = 0;
        setHint('');
        setAiState('listening');
        startCaptions();
    };

    const startCaptions = () => {
        if (!recognitionRef.current || !captionsOnRef.current || !answerRef.current) return;
        if (!micOnRef.current || endingRef.current) return;
        startRecognition(recognitionRef.current);
    };

    const getMicLevel = () => {
        const analyser = analyserRef.current;
        if (!analyser) return 0;
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        return data.reduce((sum, value) => sum + value, 0) / data.length;
    };

    // Records the whole answer. Chrome's captions stop at every short pause and miss words,
    // so they are only shown live and used as a backup.
    const beginAnswer = () => {
        audioContextRef.current?.resume();
        const track = getLiveMicTrack();
        const answer = {
            track,
            recorder: recordAnswer(track),
            recordingSince: Date.now(),
            savedCaptions: '',
            captions: '',
            voiceMs: 0,
            noiseLevel: 4,
            lastSound: Date.now(),
            parts: [], // Promises of transcribed text, in order
            unsentVoiceMs: 0, // Voice recorded since the last part
            hasNewCaptions: false,
            checked: false // Already asked the AI about the current pause
        };
        answer.timer = setInterval(() => checkAnswer(answer), TICK_MS);
        answerRef.current = answer;
    };

    const getCaptions = (answer) => `${answer.savedCaptions} ${answer.captions}`.trim();
    const hasSpeech = (answer) => answer.voiceMs >= MIN_VOICE_MS || getCaptions(answer).length > 0;
    const hasUnsentSpeech = (answer) => answer.unsentVoiceMs >= 200 || answer.hasNewCaptions;

    const markSound = (answer) => {
        answer.lastSound = Date.now();
        answer.checked = false;
        setHint('Hearing you...');
    };

    const hasVoice = (answer) => {
        if (detectorRef.current) {
            const chance = speechChanceRef.current;
            speechChanceRef.current = 0;
            return chance > 0.6;
        }
        if (captionsOnRef.current) return false; // The captions show when the user speaks

        // Last resort: louder than the room's background noise, which drops at once and rises slowly
        const level = getMicLevel();
        const isLoud = level > Math.max(12, answer.noiseLevel * 1.8);
        answer.noiseLevel = Math.min(level, answer.noiseLevel * 1.01 + 0.02);
        return isLoud;
    };

    // Runs while the user answers. Decides when to wait, reassure, or move on
    const checkAnswer = (answer) => {
        if (!micOnRef.current) return;
        const now = Date.now();

        const isVoice = hasVoice(answer);
        if (isVoice) {
            answer.voiceMs += TICK_MS;
            answer.unsentVoiceMs += TICK_MS;
            markSound(answer);
            return;
        }

        const quietFor = now - answer.lastSound;
        if (quietFor >= LISTENING_HINT_MS) setHint("I'm listening, take your time...");

        if (hasSpeech(answer)) {
            if (quietFor >= MAX_PAUSE_MS) {
                submitAnswer();
            } else if (quietFor >= CHECK_PAUSE_MS && !answer.checked) {
                answer.checked = true;
                if (hasUnsentSpeech(answer)) checkIfFinished(answer);
            }
        } else if (now - answer.recordingSince > 15000) {
            // Still thinking: don't keep recording the silence
            answer.recorder?.split();
            answer.recordingSince = now;
            answer.voiceMs = 0;
            answer.unsentVoiceMs = 0;
        }
    };

    // The user paused for a while: does the answer sound complete, or are they still thinking?
    const checkIfFinished = async (answer) => {
        const pauseStart = answer.lastSound;
        addPart(answer, answer.recorder?.split());
        const text = await getAnswerText(answer);
        if (answerRef.current !== answer) return;
        if (!text) {
            // It was only noise
            Object.assign(answer, { voiceMs: answer.unsentVoiceMs, parts: [] });
            return;
        }

        let finished = true;
        try {
            const { data } = await axios.post(`${ENDPOINT}/api/answer-finished`,
                { question: lastQuestionRef.current, answer: text }, { timeout: 8000 });
            finished = data.finished;
        } catch (err) {
            console.error("Answer Check Error:", err);
        }

        // They may have started talking again while we checked
        const stillQuiet = answerRef.current === answer && answer.lastSound === pauseStart;
        if (finished && stillQuiet && micOnRef.current) submitAnswer();
    };

    // Sends recorded audio to the backend and keeps its text as the next part of the answer
    const addPart = (answer, audioPromise) => {
        answer.unsentVoiceMs = 0;
        answer.hasNewCaptions = false;
        answer.parts.push((async () => {
            const audio = await audioPromise;
            // A mic that was unplugged midway only recorded part of the answer
            if (!audio || answer.track.readyState !== 'live') return null;
            try {
                const formData = new FormData();
                formData.append('audio', audio, audio.type.includes('mp4') ? 'answer.mp4' : 'answer.webm');
                formData.append('question', lastQuestionRef.current);
                const { data } = await axios.post(`${ENDPOINT}/api/transcribe`, formData, { timeout: 20000 });
                return data.text;
            } catch (err) {
                console.error("Transcription Error:", err);
                return null;
            }
        })());
    };

    // The transcribed text, or Chrome's captions if any part could not be transcribed
    const getAnswerText = async (answer) => {
        const parts = await Promise.all(answer.parts);
        const captions = getCaptions(answer);
        answer.usedBackup = parts.includes(null);
        if (answer.usedBackup) return captions || parts.filter(Boolean).join(' ');
        return parts.filter(Boolean).join(' ') || captions;
    };

    const submitAnswer = () => {
        const answer = answerRef.current;
        answerRef.current = null;
        clearInterval(answer.timer);
        recognitionRef.current?.abort();
        setHint('');
        setAiState('thinking');

        const lastPart = answer.recorder?.stop();
        if (hasSpeech(answer) && hasUnsentSpeech(answer)) addPart(answer, lastPart);

        submittingRef.current = getAnswerText(answer).then((text) => {
            submittingRef.current = null;
            setCurrentTranscript('');
            // Don't send empty or very short noise
            if (text.trim().length > 1) {
                socketRef.current?.emit('user_audio_text', { text });
                setSubtitle({ text, type: 'user' }); // Show what the AI received until it replies
                if (answer.usedBackup) setHint('Voice service problem: using backup captions, which are less accurate.');
                return;
            }
            if (answer.usedBackup) setSubtitle({ text: 'Your answer could not be processed. Please say it again.', type: 'system' });
            startListening();
        });
    };

    // "Done answering" button: no need to wait for the pause
    const handleDoneAnswering = () => {
        if (answerRef.current && hasSpeech(answerRef.current)) submitAnswer();
        else setHint("I haven't heard an answer yet. Please go ahead.");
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
        recognition.lang = 'en-IN';
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onresult = (event) => {
            const text = event.results[0][0].transcript;
            setTestResult({ success: true, text: text });
            setIsTestingMic(false);
        };

        recognition.onerror = (event) => {
            console.error("Speech Recognition Error:", event.error);
            if (event.error === 'audio-capture') useMicTrackRef.current = false; // Next test uses the default mic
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

        const newSocket = io(ENDPOINT);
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
                resumeText: resumeText || "No resume provided."
            });
        });

        newSocket.on('interview_report_error', (data) => {
            stopEnding();
            alert(data.message);
        });

        newSocket.on('disconnect', () => {
            if (endingRef.current) {
                stopEnding();
                alert('Connection lost before your interview could be scored.');
            }
        });

        newSocket.on('ai_response', (data) => {
            if (endingRef.current) return;
            setAiState('speaking');
            setAiResponseText(data.text);
            lastQuestionRef.current = data.text;
            setHint('');
            speakResponse(data.text);
        });

        newSocket.on('interview_report', (report) => {
            console.log("Interview Ended:", report);
            newSocket.off('disconnect');
            newSocket.disconnect();

            if (!report.feedback) {
                alert("You didn't answer any questions, so there is nothing to score.");
                navigate('/dashboard');
                return;
            }

            const feedbackData = report.feedback;

            db.saveInterview({
                role: jobRole || "Live Interview",
                feedback: feedbackData,
                questions: report.history.filter(m => m.role === 'assistant').map(m => ({ question: m.content })),
                answers: report.history.filter(m => m.role === 'user').map(m => ({ userAnswer: m.content })),
                duration: report.duration,
                type: "Live Video"
            });

            navigate('/interview', { state: { feedback: feedbackData, role: jobRole || "Live Interview" } });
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
            recognition.continuous = true; // Keep going through short pauses
            recognition.interimResults = true;
            recognition.lang = 'en-IN';

            recognition.onresult = (event) => {
                const answer = answerRef.current;
                if (!answer) return;
                answer.captions = Array.from(event.results)
                    .map(result => result[0].transcript.trim())
                    .join(' ');
                captionErrorsRef.current = 0;
                answer.hasNewCaptions = true;
                markSound(answer);

                const text = getCaptions(answer);
                setCurrentTranscript(text);
                setSubtitle({ text, type: 'user' }); // Live subtitles
            };

            recognition.onerror = (event) => {
                if (event.error === 'no-speech' || event.error === 'aborted') return;
                console.error("Speech Recognition Error:", event.error);
                if (event.error === 'audio-capture' && useMicTrackRef.current) {
                    useMicTrackRef.current = false; // onend retries with the default mic
                    return;
                }
                // Retry a few times. The recording captures the answer even without captions
                captionErrorsRef.current++;
                if (event.error === 'not-allowed' || captionErrorsRef.current >= MAX_CAPTION_ERRORS) {
                    captionsOnRef.current = false;
                }
            };

            recognition.onend = () => {
                // Chrome ends captions now and then: keep the text so far and carry on
                const answer = answerRef.current;
                if (!answer) return;
                answer.savedCaptions = getCaptions(answer);
                answer.captions = '';
                setTimeout(startCaptions, 250);
            };

            recognitionRef.current = recognition;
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
            if (answerRef.current) {
                clearInterval(answerRef.current.timer);
                answerRef.current.recorder?.stop();
                answerRef.current = null;
            }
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
                const imageCapture = new ImageCapture(track);

                // Setup interval
                const intervalId = setInterval(async () => {
                    if (stream.active) {
                        try {
                            const bitmap = await imageCapture.grabFrame();
                            // Convert to base64 (canvas hack)
                            const canvas = document.createElement('canvas');
                            canvas.width = bitmap.width;
                            canvas.height = bitmap.height;
                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(bitmap, 0, 0);
                            const base64 = canvas.toDataURL('image/jpeg', 0.5);

                            socket.emit('screen_frame', { imageBase64: base64 });
                        } catch (e) {
                            console.warn("Frame capture skipped", e);
                        }
                    } else {
                        clearInterval(intervalId);
                    }
                }, 5000); // Pulse every 5s

                track.onended = () => {
                    setIsScreenSharing(false);
                    clearInterval(intervalId);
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
                                onChange={(e) => startMediaPreview(e.target.value)}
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
                    <span className="text-[10px] uppercase bg-gray-100 border border-gray-200 text-gray-600 px-2 py-1 rounded ml-2 font-bold">{jobRole}</span>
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
                                    {subtitle.text || aiResponseText || currentTranscript}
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

                {aiState === 'listening' && (
                    <button
                        onClick={handleDoneAnswering}
                        className="absolute left-8 md:px-6 md:py-3 px-4 py-2 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20 transition-all font-bold flex items-center gap-2"
                    >
                        <span className="material-symbols-outlined">check</span>
                        <span className="hidden md:inline">Done Answering</span>
                    </button>
                )}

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
