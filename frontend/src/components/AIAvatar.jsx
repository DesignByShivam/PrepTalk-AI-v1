import React from 'react';
import avatarImage from '../assets/ai-avatar.png';

const AIAvatar = ({ isSpeaking, isListening, isThinking }) => {
    return (
        <div className="relative flex items-center justify-center w-36 h-36 md:w-[clamp(8rem,calc(100vh-25rem),20rem)] md:h-[clamp(8rem,calc(100vh-25rem),20rem)] transition-all duration-300">
            {/* Outer Pulse Ring - Speaking */}
            {isSpeaking && (
                <div className="absolute w-full h-full rounded-full bg-primary/20 animate-ping opacity-75"></div>
            )}

            {/* Middle Ring - Listening */}
            <div className={`absolute w-[105%] h-[105%] rounded-full border-2 border-primary/30 transition-all duration-500 ${isListening ? 'scale-110 border-primary/60' : 'scale-100 opacity-50'}`}></div>

            {/* Core Avatar Image Container */}
            <div className="relative w-full h-full rounded-full overflow-hidden border-4 border-gray-800 shadow-2xl z-10 group">
                <img
                    src={avatarImage}
                    alt="AI Interviewer"
                    className={`w-full h-full object-cover transition-transform duration-700 ${isSpeaking ? 'scale-110' : 'scale-100'}`}
                />

                {/* Overlay for "Thinking/Processing" state */}
                {!isSpeaking && !isListening && (
                    <div className="absolute inset-0 bg-black/20 backdrop-blur-[1px]"></div>
                )}
            </div>

            {/* Waveform Visualization (Overlay at bottom) */}
            {isSpeaking && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-end justify-center space-x-1 z-20 h-12">
                    {[1, 2, 3, 4, 5].map((i) => (
                        <div
                            key={i}
                            className="w-1.5 bg-blue-400/80 rounded-full animate-pulse"
                            style={{
                                height: `${Math.random() * 60 + 20}%`,
                                animationDuration: `${0.3 + Math.random() * 0.5}s`
                            }}
                        ></div>
                    ))}
                </div>
            )}

            {/* Status Label */}
            <div className={`absolute -bottom-12 px-4 py-1 rounded-full text-xs font-bold uppercase tracking-widest border transition-all ${isSpeaking ? 'bg-primary text-white border-primary' : isListening ? 'bg-green-500/10 text-green-400 border-green-500/20' : 'bg-gray-800 text-gray-400 border-gray-700'}`}>
                {isSpeaking ? 'Speaking...' : isListening ? 'Listening...' : isThinking ? 'Thinking...' : 'AI Ready'}
            </div>
        </div>
    );
};

export default AIAvatar;
