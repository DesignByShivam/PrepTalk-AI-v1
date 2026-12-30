const LEVELS = ['Fresher', 'Junior', 'Mid-level', 'Senior'];

// These values go into AI prompts, so keep them short and on one line
const clean = (value, maxLength) => (typeof value === 'string' ? value : '').replace(/\s+/g, ' ').trim().slice(0, maxLength);

/**
 * Tidies the job details found in a job description, which come from the AI or the browser
 * @param {Object} data
 * @returns {{ title: string, level: string, requirements: { name: string, detail: string }[], responsibilities: string[] } | null}
 *   null if there is no usable job
 */
const getJob = (data) => {
    if (!data || !Array.isArray(data.requirements)) return null;

    const requirements = data.requirements
        .map(item => ({ name: clean(item?.name, 80), detail: clean(item?.detail, 200) }))
        .filter(item => item.name)
        .slice(0, 8);
    const title = clean(data.title, 80);
    if (!title || requirements.length === 0) return null;

    return {
        title,
        level: LEVELS.includes(data.level) ? data.level : 'Not stated',
        requirements,
        responsibilities: (Array.isArray(data.responsibilities) ? data.responsibilities : [])
            .map(item => clean(item, 160))
            .filter(Boolean)
            .slice(0, 6)
    };
};

module.exports = { LEVELS, getJob };
