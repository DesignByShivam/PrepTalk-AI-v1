/**
 * Records one spoken answer from a mic track.
 * @param {MediaStreamTrack} track
 * @returns {{ stop: () => Promise<Blob|null> } | null} null if recording isn't possible
 */
export const recordAnswer = (track) => {
    if (!track || !window.MediaRecorder) return null;

    const mimeType = ['audio/webm;codecs=opus', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type));
    const chunks = [];
    let recorder;
    try {
        recorder = new MediaRecorder(new MediaStream([track]), { mimeType, audioBitsPerSecond: 32000 });
        recorder.ondataavailable = (event) => {
            if (event.data.size > 0) chunks.push(event.data);
        };
        recorder.start();
    } catch (err) {
        console.warn('Could not record the answer:', err);
        return null;
    }

    return {
        stop: () => new Promise((resolve) => {
            const finish = () => resolve(chunks.length > 0 ? new Blob(chunks, { type: recorder.mimeType }) : null);
            if (recorder.state === 'inactive') return finish();
            recorder.onstop = finish;
            recorder.stop();
        })
    };
};
