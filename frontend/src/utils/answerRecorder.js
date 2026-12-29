/**
 * Records a spoken answer from a mic track, in one or more parts.
 * @param {MediaStreamTrack} track
 * @returns {{ split: () => Promise<Blob|null>, stop: () => Promise<Blob|null> } | null} null if recording isn't supported
 */
export const recordAnswer = (track) => {
    if (!track || !window.MediaRecorder) return null;

    const mimeType = ['audio/webm;codecs=opus', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type));

    const startPart = () => {
        const recorder = new MediaRecorder(new MediaStream([track]), { mimeType, audioBitsPerSecond: 32000 });
        const chunks = [];
        recorder.ondataavailable = (event) => {
            if (event.data.size > 0) chunks.push(event.data);
        };
        recorder.start();
        return { recorder, chunks };
    };

    const finishPart = ({ recorder, chunks }) => new Promise((resolve) => {
        const finish = () => resolve(chunks.length > 0 ? new Blob(chunks, { type: recorder.mimeType }) : null);
        if (recorder.state === 'inactive') return finish();
        recorder.onstop = finish;
        recorder.stop();
    });

    let part;
    try {
        part = startPart();
    } catch (err) {
        console.warn('Could not record the answer:', err);
        return null;
    }

    return {
        // Returns what was recorded so far and keeps recording without a gap
        split: () => {
            const finished = part;
            if (track.readyState === 'live') part = startPart();
            return finishPart(finished);
        },
        stop: () => finishPart(part)
    };
};
