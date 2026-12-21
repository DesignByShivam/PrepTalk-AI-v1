import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'

const Home = () => {
    return (
        <div className="min-h-screen">
            <main className="max-w-[1280px] mx-auto px-6 lg:px-10">
                {/* Hero Section */}
                <section className="py-16 md:py-24">
                    <div className="grid lg:grid-cols-2 gap-12 items-center">
                        <div className="flex flex-col gap-8">
                            <div className="flex flex-col gap-4">
                                <h1 className="text-5xl md:text-6xl font-black leading-tight tracking-[-0.033em] text-[#111218] dark:text-white">
                                    Practice interviews.<br />Speak with <span className="text-primary">confidence.</span>
                                </h1>
                                <p className="text-lg text-[#636688] dark:text-gray-400 max-w-[540px] leading-relaxed">
                                    Overcome interview nerves and build professional confidence with our AI-powered mock interview platform tailored for early-career professionals.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-4">
                                <Link className="bg-primary text-white px-8 py-4 rounded-xl text-base font-bold flex items-center gap-2 hover:shadow-lg hover:shadow-primary/20 transition-all" to="/interview">
                                    Start Mock Interview
                                    <span className="material-symbols-outlined text-lg">arrow_forward</span>
                                </Link>
                                <button className="bg-white dark:bg-[#1e1f2e] border border-[#dcdce5] dark:border-[#2d2e3d] text-[#111218] dark:text-white px-8 py-4 rounded-xl text-base font-bold hover:bg-gray-50 dark:hover:bg-[#252636] transition-colors">
                                    How it Works
                                </button>
                            </div>
                            <div className="flex items-center gap-4 pt-4">
                                <div className="flex -space-x-3">
                                    <div className="w-10 h-10 rounded-full border-2 border-white bg-gray-200" data-alt="Student profile avatar headshot"></div>
                                    <div className="w-10 h-10 rounded-full border-2 border-white bg-gray-300" data-alt="Professional user avatar headshot"></div>
                                    <div className="w-10 h-10 rounded-full border-2 border-white bg-gray-400" data-alt="Developer profile avatar headshot"></div>
                                </div>
                                <p className="text-sm text-[#636688] dark:text-gray-400 font-medium">Joined by 2,000+ early career pros this week</p>
                            </div>
                        </div>
                        <div className="relative">
                            <div className="w-full aspect-[4/3] rounded-2xl bg-gradient-to-br from-primary/10 to-transparent p-6 border border-primary/5">
                                <div className="w-full h-full bg-white dark:bg-[#1e1f2e] rounded-xl shadow-2xl overflow-hidden border border-[#dcdce5] dark:border-[#2d2e3d] flex flex-col">
                                    {/* Mock UI Header */}
                                    <div className="p-4 border-b border-[#f0f1f4] dark:border-[#2d2e3d] flex justify-between items-center">
                                        <div className="flex gap-2">
                                            <div className="size-3 rounded-full bg-red-400"></div>
                                            <div className="size-3 rounded-full bg-yellow-400"></div>
                                            <div className="size-3 rounded-full bg-green-400"></div>
                                        </div>
                                        <div className="text-[10px] font-bold uppercase tracking-widest text-[#636688]">Interview Session Active</div>
                                    </div>
                                    {/* Mock UI Content */}
                                    <div className="flex-1 p-8 flex flex-col items-center justify-center gap-6">
                                        <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center">
                                            <span className="material-symbols-outlined text-primary text-4xl">psychology</span>
                                        </div>
                                        <div className="text-center">
                                            <div className="text-sm font-medium text-primary mb-1">AI Coach is speaking...</div>
                                            <div className="text-xl font-bold dark:text-white">"Tell me about a time you had to handle a difficult coworker."</div>
                                        </div>
                                        <div className="w-full max-w-xs h-12 bg-[#f0f1f4] dark:bg-[#2d2e3d] rounded-full flex items-center justify-center relative overflow-hidden">
                                            <div className="absolute inset-0 bg-primary/20 animate-pulse"></div>
                                            <span className="material-symbols-outlined text-primary">graphic_eq</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            {/* Decorative Elements */}
                            <div className="absolute -bottom-6 -left-6 bg-white dark:bg-[#1e1f2e] p-4 rounded-xl shadow-xl border border-[#f0f1f4] dark:border-[#2d2e3d] hidden md:block">
                                <div className="flex items-center gap-3">
                                    <div className="size-10 rounded-full bg-green-100 flex items-center justify-center text-green-600">
                                        <span className="material-symbols-outlined">check_circle</span>
                                    </div>
                                    <div>
                                        <div className="text-xs text-[#636688]">Confidence Score</div>
                                        <div className="text-lg font-bold">88% Ready</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
                {/* Features Section */}
                <section className="py-20 border-t border-[#f0f1f4] dark:border-[#2d2e3d]">
                    <div className="flex flex-col gap-4 mb-12">
                        <h2 className="text-[#111218] dark:text-white text-3xl md:text-4xl font-black leading-tight tracking-tight">
                            Tailored for your success
                        </h2>
                        <p className="text-[#636688] dark:text-gray-400 text-lg max-w-[640px]">
                            Everything you need to ace your next career-defining interview, from technical depth to behavioral polish.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        {/* Feature 1 */}
                        <div className="flex flex-col gap-4 rounded-xl border border-[#dcdce5] dark:border-[#2d2e3d] bg-white dark:bg-[#1e1f2e] p-6 hover:shadow-md transition-shadow">
                            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                                <span className="material-symbols-outlined">chat_bubble</span>
                            </div>
                            <div className="flex flex-col gap-2">
                                <h3 className="text-[#111218] dark:text-white text-lg font-bold">General Practice</h3>
                                <p className="text-[#636688] dark:text-gray-400 text-sm leading-relaxed">Master behavioral questions, body language, and essential soft skills.</p>
                            </div>
                        </div>
                        {/* Feature 2 */}
                        <div className="flex flex-col gap-4 rounded-xl border border-[#dcdce5] dark:border-[#2d2e3d] bg-white dark:bg-[#1e1f2e] p-6 hover:shadow-md transition-shadow">
                            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                                <span className="material-symbols-outlined">corporate_fare</span>
                            </div>
                            <div className="flex flex-col gap-2">
                                <h3 className="text-[#111218] dark:text-white text-lg font-bold">Company-Wise</h3>
                                <p className="text-[#636688] dark:text-gray-400 text-sm leading-relaxed">Prepare for specific questions from top tech giants and finance firms.</p>
                            </div>
                        </div>
                        {/* Feature 3 */}
                        <div className="flex flex-col gap-4 rounded-xl border border-[#dcdce5] dark:border-[#2d2e3d] bg-white dark:bg-[#1e1f2e] p-6 hover:shadow-md transition-shadow">
                            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                                <span className="material-symbols-outlined">work</span>
                            </div>
                            <div className="flex flex-col gap-2">
                                <h3 className="text-[#111218] dark:text-white text-lg font-bold">Job-Specific</h3>
                                <p className="text-[#636688] dark:text-gray-400 text-sm leading-relaxed">Targeted technical questions based on your specific role and industry.</p>
                            </div>
                        </div>
                        {/* Feature 4 */}
                        <div className="flex flex-col gap-4 rounded-xl border border-[#dcdce5] dark:border-[#2d2e3d] bg-white dark:bg-[#1e1f2e] p-6 hover:shadow-md transition-shadow">
                            <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                                <span className="material-symbols-outlined">insights</span>
                            </div>
                            <div className="flex flex-col gap-2">
                                <h3 className="text-[#111218] dark:text-white text-lg font-bold">AI Feedback</h3>
                                <p className="text-[#636688] dark:text-gray-400 text-sm leading-relaxed">Instant, detailed analytics on your tone, pace, and content quality.</p>
                            </div>
                        </div>
                    </div>
                </section>
                {/* How It Works Section */}
                <section className="py-20 bg-primary/5 dark:bg-primary/10 rounded-3xl px-8 md:px-12 my-10">
                    <h2 className="text-[#111218] dark:text-white text-3xl font-bold mb-16 text-center">Your path to success in 4 steps</h2>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-8 relative">
                        {/* Step 1 */}
                        <div className="flex flex-col items-center text-center gap-4 relative z-10">
                            <div className="w-16 h-16 rounded-full bg-white dark:bg-background-dark border-4 border-primary flex items-center justify-center text-primary shadow-lg">
                                <span className="material-symbols-outlined text-3xl">fact_check</span>
                            </div>
                            <div className="flex flex-col gap-1">
                                <p className="text-[#111218] dark:text-white text-lg font-bold">Choose type</p>
                                <p className="text-[#636688] dark:text-gray-400 text-sm">Select your interview style and target role</p>
                            </div>
                        </div>
                        {/* Step 2 */}
                        <div className="flex flex-col items-center text-center gap-4 relative z-10">
                            <div className="w-16 h-16 rounded-full bg-white dark:bg-background-dark border-4 border-primary flex items-center justify-center text-primary shadow-lg">
                                <span className="material-symbols-outlined text-3xl">upload_file</span>
                            </div>
                            <div className="flex flex-col gap-1">
                                <p className="text-[#111218] dark:text-white text-lg font-bold">Upload resume</p>
                                <p className="text-[#636688] dark:text-gray-400 text-sm">Get personalized questions based on your history</p>
                            </div>
                        </div>
                        {/* Step 3 */}
                        <div className="flex flex-col items-center text-center gap-4 relative z-10">
                            <div className="w-16 h-16 rounded-full bg-white dark:bg-background-dark border-4 border-primary flex items-center justify-center text-primary shadow-lg">
                                <span className="material-symbols-outlined text-3xl">mic_external_on</span>
                            </div>
                            <div className="flex flex-col gap-1">
                                <p className="text-[#111218] dark:text-white text-lg font-bold">Practice</p>
                                <p className="text-[#636688] dark:text-gray-400 text-sm">Talk to our AI coach in a realistic environment</p>
                            </div>
                        </div>
                        {/* Step 4 */}
                        <div className="flex flex-col items-center text-center gap-4 relative z-10">
                            <div className="w-16 h-16 rounded-full bg-white dark:bg-background-dark border-4 border-primary flex items-center justify-center text-primary shadow-lg">
                                <span className="material-symbols-outlined text-3xl">school</span>
                            </div>
                            <div className="flex flex-col gap-1">
                                <p className="text-[#111218] dark:text-white text-lg font-bold">Receive feedback</p>
                                <p className="text-[#636688] dark:text-gray-400 text-sm">Review your performance and improve</p>
                            </div>
                        </div>
                        {/* Connector Line (Desktop) */}
                        <div className="hidden md:block absolute top-8 left-[10%] right-[10%] h-0.5 bg-primary/20 -z-0"></div>
                    </div>
                </section>
            </main>
        </div>
    )
}

export default Home
