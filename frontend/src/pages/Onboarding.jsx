import React from 'react'

const Onboarding = () => {
    return (
        <div className="bg-background-light dark:bg-background-dark min-h-screen transition-colors duration-300 font-display">
            <div className="flex flex-col min-h-screen">
                {/* Top Navigation */}
                <header className="flex items-center justify-between whitespace-nowrap border-b border-solid border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 px-6 lg:px-40 py-3 sticky top-0 z-50">
                    <div className="flex items-center gap-4 text-gray-900 dark:text-white">
                        <div className="size-6 text-primary">
                            <svg fill="none" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
                                <path d="M42.4379 44C42.4379 44 36.0744 33.9038 41.1692 24C46.8624 12.9336 42.2078 4 42.2078 4L7.01134 4C7.01134 4 11.6577 12.932 5.96912 23.9969C0.876273 33.9029 7.27094 44 7.27094 44L42.4379 44Z" fill="currentColor"></path>
                            </svg>
                        </div>
                        <h2 className="text-lg font-bold leading-tight tracking-tight">PrepTalk AI</h2>
                    </div>
                    <button className="flex min-w-[84px] cursor-pointer items-center justify-center rounded-lg h-10 px-4 bg-primary text-white text-sm font-bold transition-opacity hover:opacity-90">
                        <span className="truncate">Help Center</span>
                    </button>
                </header>
                <main className="flex-1 flex flex-col items-center justify-center p-6 sm:p-12">
                    {/* Onboarding Card */}
                    <div className="w-full max-w-[860px] bg-white dark:bg-gray-900 rounded-xl shadow-sm border border-gray-100 dark:border-gray-800 overflow-hidden">
                        {/* Progress Indicator */}
                        <div className="flex flex-col gap-2 p-6 pb-0">
                            <div className="flex justify-between items-center mb-1">
                                <p className="text-gray-500 dark:text-gray-400 text-xs font-semibold uppercase tracking-wider">Step 1 of 1</p>
                                <p className="text-primary text-xs font-bold">Initial Setup</p>
                            </div>
                            <div className="h-1.5 w-full bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                                <div className="h-full bg-primary rounded-full" style={{ width: "100%" }}></div>
                            </div>
                        </div>
                        <div className="p-8 lg:p-12">
                            {/* Headline Section */}
                            <div className="text-center mb-12">
                                <h1 className="text-gray-900 dark:text-white text-3xl font-bold tracking-tight mb-3">Let’s personalize your interview practice</h1>
                                <p className="text-gray-600 dark:text-gray-400 text-base">Tell us a bit about yourself so we can tailor the AI to your career goals.</p>
                            </div>
                            {/* Section 1: Area of Focus */}
                            <div className="mb-10">
                                <h3 className="text-gray-900 dark:text-white text-lg font-bold mb-4">What is your area of focus?</h3>
                                <div className="flex flex-wrap gap-3">
                                    <button className="px-5 py-2.5 rounded-full border-2 border-primary bg-primary/5 text-primary text-sm font-semibold transition-all">Software Development</button>
                                    <button className="px-5 py-2.5 rounded-full border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-sm font-medium hover:border-primary/50 transition-all">UX/UI Design</button>
                                    <button className="px-5 py-2.5 rounded-full border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-sm font-medium hover:border-primary/50 transition-all">Data Science</button>
                                    <button className="px-5 py-2.5 rounded-full border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-sm font-medium hover:border-primary/50 transition-all">Product Management</button>
                                    <button className="px-5 py-2.5 rounded-full border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-sm font-medium hover:border-primary/50 transition-all">Marketing</button>
                                    <button className="px-5 py-2.5 rounded-full border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 text-sm font-medium hover:border-primary/50 transition-all">Sales</button>
                                </div>
                            </div>
                            {/* Section 2: Experience Level */}
                            <div className="mb-10">
                                <h3 className="text-gray-900 dark:text-white text-lg font-bold mb-4">What is your experience level?</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div className="cursor-pointer group p-6 border border-gray-200 dark:border-gray-700 rounded-lg text-center hover:border-primary hover:bg-primary/[0.02] transition-all">
                                        <span className="material-symbols-outlined text-4xl text-gray-400 group-hover:text-primary mb-3">school</span>
                                        <p className="text-gray-900 dark:text-white font-bold text-sm">Fresher / Student</p>
                                        <p className="text-gray-500 text-xs mt-1">Starting my journey</p>
                                    </div>
                                    <div className="cursor-pointer group p-6 border-2 border-primary bg-primary/5 rounded-lg text-center transition-all">
                                        <span className="material-symbols-outlined text-4xl text-primary mb-3">trending_up</span>
                                        <p className="text-gray-900 dark:text-white font-bold text-sm">1-3 Years</p>
                                        <p className="text-gray-500 text-xs mt-1">Junior / Mid Level</p>
                                    </div>
                                    <div className="cursor-pointer group p-6 border border-gray-200 dark:border-gray-700 rounded-lg text-center hover:border-primary hover:bg-primary/[0.02] transition-all">
                                        <span className="material-symbols-outlined text-4xl text-gray-400 group-hover:text-primary mb-3">star_half</span>
                                        <p className="text-gray-900 dark:text-white font-bold text-sm">3+ Years</p>
                                        <p className="text-gray-500 text-xs mt-1">Senior / Lead Role</p>
                                    </div>
                                </div>
                            </div>
                            {/* Section 3: Your Goal */}
                            <div className="mb-12">
                                <h3 className="text-gray-900 dark:text-white text-lg font-bold mb-4">What is your primary goal?</h3>
                                <div className="flex flex-col gap-3">
                                    <div className="flex items-center gap-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg cursor-pointer hover:border-primary/50 transition-all">
                                        <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                                            <span className="material-symbols-outlined text-primary">psychology</span>
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-gray-900 dark:text-white font-bold text-sm">Build Confidence</p>
                                            <p className="text-gray-500 text-xs">Improve public speaking and articulation</p>
                                        </div>
                                        <span className="material-symbols-outlined text-gray-300">radio_button_unchecked</span>
                                    </div>
                                    <div className="flex items-center gap-4 p-4 border-2 border-primary bg-primary/5 rounded-lg cursor-pointer transition-all">
                                        <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center">
                                            <span className="material-symbols-outlined text-primary">event_upcoming</span>
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-gray-900 dark:text-white font-bold text-sm">Prepare for Upcoming Interviews</p>
                                            <p className="text-gray-500 text-xs">Practicing for a specific role or date</p>
                                        </div>
                                        <span className="material-symbols-outlined text-primary">check_circle</span>
                                    </div>
                                    <div className="flex items-center gap-4 p-4 border border-gray-200 dark:border-gray-700 rounded-lg cursor-pointer hover:border-primary/50 transition-all">
                                        <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                                            <span className="material-symbols-outlined text-primary">corporate_fare</span>
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-gray-900 dark:text-white font-bold text-sm">Target Company</p>
                                            <p className="text-gray-500 text-xs">Ace the process at your dream company</p>
                                        </div>
                                        <span className="material-symbols-outlined text-gray-300">radio_button_unchecked</span>
                                    </div>
                                </div>
                            </div>
                            {/* Actions */}
                            <div className="flex flex-col items-center gap-4">
                                <button className="w-full max-w-[320px] h-14 bg-primary text-white text-lg font-bold rounded-lg shadow-lg shadow-primary/20 hover:shadow-xl hover:translate-y-[-1px] transition-all flex items-center justify-center">
                                    Continue to Home
                                </button>
                                <button className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 text-sm font-medium transition-colors">
                                    Skip for now
                                </button>
                            </div>
                        </div>
                    </div>
                </main>
                {/* Footer Decoration (Optional) */}
                <footer className="py-10 text-center">
                    <p className="text-gray-400 text-sm">© 2024 PrepTalk AI. Your data is encrypted and private.</p>
                </footer>
            </div>
        </div>
    )
}

export default Onboarding
