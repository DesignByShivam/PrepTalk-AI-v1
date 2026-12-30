const KEY = 'preferredMic';

/**
 * The mic that worked, or was chosen, last time. Browsers go back to the Windows default mic on every visit.
 * @returns {{ deviceId: string, label: string } | null}
 */
export const getSavedMic = () => {
    try {
        return JSON.parse(localStorage.getItem(KEY));
    } catch {
        return null;
    }
};

export const saveMic = ({ deviceId, label }) => {
    localStorage.setItem(KEY, JSON.stringify({ deviceId, label }));
};
