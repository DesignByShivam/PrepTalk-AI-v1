import React from 'react'
import axios from 'axios'

// Pieces shared by the setup pages of the company and job-specific interviews

export const selectStyle = 'w-full h-14 rounded-xl border border-[#dedce5] dark:border-white/10 bg-white dark:bg-background-dark text-[#131118] dark:text-white px-4 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all outline-none disabled:cursor-not-allowed disabled:bg-gray-100 dark:disabled:bg-white/5'
export const optionStyle = (selected) => `rounded-xl border-2 font-bold transition-all ${selected ? 'border-primary bg-primary/5 dark:bg-primary/20 text-primary' : 'border-[#dedce5] dark:border-white/10 hover:border-primary/50 text-[#6c6388] dark:text-white/60'}`

export const StepTitle = ({ icon, children }) => (
    <h3 className="text-[#131118] dark:text-white text-lg font-bold mb-4 flex items-center gap-2">
        <span className="material-symbols-outlined text-primary">{icon}</span>
        {children}
    </h3>
)

/**
 * @param {File|null} file
 * @returns {Promise<string>} The resume's text, or empty if there is no file
 */
export const readResume = async (file) => {
    if (!file) return ''
    const formData = new FormData()
    formData.append('resume', file)
    const { data } = await axios.post('http://localhost:5005/api/read-resume', formData)
    return data.resumeText
}

export const ResumeStep = ({ title, file, onChange }) => (
    <section>
        <StepTitle icon="description">{title}</StepTitle>
        <div className="flex items-center gap-3">
            <label className={`flex-1 min-w-0 flex items-center gap-3 rounded-xl border-2 border-dashed px-5 py-4 cursor-pointer transition-all hover:border-primary/50 focus-within:border-primary ${file ? 'border-primary bg-primary/5' : 'border-[#dedce5] dark:border-white/10'}`}>
                <span className={`material-symbols-outlined ${file ? 'text-primary' : 'text-[#6c6388]'}`}>{file ? 'task' : 'upload_file'}</span>
                <span className="text-sm font-medium truncate">{file ? file.name : 'Add your resume to get questions about your own work (PDF or DOCX)'}</span>
                <input
                    type="file"
                    accept=".pdf,.docx"
                    className="sr-only"
                    onChange={(e) => {
                        if (e.target.files[0]) onChange(e.target.files[0])
                        e.target.value = '' // Lets the same file be chosen again after removing it
                    }}
                />
            </label>
            {file && (
                <button onClick={() => onChange(null)} className="text-sm font-bold text-[#6c6388] dark:text-white/60 hover:text-red-500">Remove</button>
            )}
        </div>
    </section>
)

export const DurationStep = ({ title, value, onChange }) => (
    <section>
        <StepTitle icon="schedule">{title}</StepTitle>
        <div className="grid grid-cols-3 gap-3">
            {[[10, 'Quick'], [15, 'Standard'], [30, 'In-depth']].map(([mins, label]) => (
                <button
                    key={mins}
                    onClick={() => onChange(mins)}
                    aria-pressed={value === mins}
                    className={`flex flex-col items-center gap-1 p-3 ${optionStyle(value === mins)}`}
                >
                    <span className="text-[10px] uppercase tracking-wider">{label}</span>
                    <span className="text-sm font-black">{mins} min</span>
                </button>
            ))}
        </div>
    </section>
)
