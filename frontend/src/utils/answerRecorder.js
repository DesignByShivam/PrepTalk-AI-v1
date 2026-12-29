/**
 * Records one spoken answer from a mic track.
 * @param {MediaStreamTrack} track
 * @returns {{ restart: Function, stop: () => Promise<Blob|null> } | null} null if recording isn't supported
 */
export const recordAnswer = (track) => {
    if (!track || !window.MediaRecorder) return null;

    const mimeType = ['audio/webm;codecs=opus', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type));
    let recorder = null;
    let chunks = [];

    const start = () => {
        const ownChunks = [];
        chunks = ownChunks;
        recorder = new MediaRecorder(new MediaStream([track]), { mimeType, audioBitsPerSecond: 32000 });
        recorder.ondataavailable = (event) => {
            if (event.data.size > 0) ownChunks.push(event.data);
        };
        recorder.start();
    };

    try {
        start();
    } catch (err) {
        console.warn('Could not record the answer:', err);
        return null;
    }

    return {
        // Drops what was recorded so far, so a long silence isn't kept
        restart: () => {
            if (recorder.state === 'recording') recorder.stop();
            start();
        },
        stop: () => new Promise((resolve) => {
            const finish = () => resolve(chunks.length > 0 ? new Blob(chunks, { type: recorder.mimeType }) : null);
            if (recorder.state === 'inactive') return finish();
            recorder.onstop = finish;
            recorder.stop();
        })
    };
};
