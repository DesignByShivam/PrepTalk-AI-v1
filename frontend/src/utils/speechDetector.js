/**
 * Detects human speech in a mic stream with the Silero model, which runs in the browser.
 * Unlike a volume check, it isn't fooled by fans or room noise.
 * @param {MediaStream} stream
 * @param {(probability: number) => void} onFrame - Called about 30 times a second, 0 to 1
 * @returns {Promise<{ stop: Function }>}
 */
export const detectSpeech = async (stream, onFrame) => {
    const { MicVAD } = await import('@ricky0123/vad-web');
    // Served from node_modules by viteStaticCopy, see vite.config.js
    const assetPath = `${import.meta.env.BASE_URL}vad/`;

    const detector = await MicVAD.new({
        model: 'v5',
        baseAssetPath: assetPath,
        onnxWASMBasePath: assetPath,
        startOnLoad: true,
        // The page owns the mic, so the detector must not stop it
        getStream: async () => stream,
        pauseStream: async () => {},
        resumeStream: async () => stream,
        onFrameProcessed: ({ isSpeech }) => onFrame(isSpeech)
    });
    return { stop: () => detector.destroy() };
};
