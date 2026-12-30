import React from 'react'
import { Link } from 'react-router-dom'

const AboutUs = () => {
    return (
        <div className="bg-background-light dark:bg-background-dark flex-1">
            <main className="flex flex-col">
                {/* Hero Section */}
                <section className="px-4 md:px-40 py-10 md:py-20">
                    <div className="max-w-[960px] mx-auto">
                        <div className="relative overflow-hidden rounded-xl bg-primary/5 dark:bg-primary/10">
                            <div
                                className="flex min-h-[420px] flex-col gap-6 bg-cover bg-center bg-no-repeat items-center justify-center p-8 text-center"
                                style={{ backgroundImage: 'linear-gradient(rgba(255, 255, 255, 0.8), rgba(255, 255, 255, 0.8)), url("https://lh3.googleusercontent.com/aida-public/AB6AXuBidhmLMrbUZu25I4Hb11c3OkZ_k8_NbjKM68TBtJG2prZx6kC8Q8QbpgAwEZfX9lTPs-aliJal_-1fYeSTVNtnniWInC2j3BcJftz1liT31EizUzYYNmJgqnJfw5VaI1Av44RqCZlNxKK8UAYThqrI5Rh3ZV4LXDpMDFi_KuqrTvlZbKLWdgfOp5kT04fA70jbo5MQb9mNLaiigFPGElw7TpF3pt-9gz8ISDcJY7PTpQROzaPyoRNxD9KmJ5TrNqWN1a1aW49BNU8")' }}
                            >
                                <div className="flex flex-col gap-4 max-w-[720px]">
                                    <h1 className="text-[#131118] text-4xl font-black leading-tight tracking-[-0.033em] md:text-6xl">
                                        About PrepTalk AI
                                    </h1>
                                    <p className="text-[#6c6388] text-lg font-medium leading-relaxed md:text-xl">
                                        Bridging the Gap Between Preparation and Success. Empowering students and job seekers with AI-driven interview practice.
                                    </p>
                                </div>
                                <button className="mt-4 flex min-w-[180px] cursor-pointer items-center justify-center rounded-xl h-12 px-6 bg-primary text-white text-base font-bold leading-normal tracking-[0.015em] shadow-lg shadow-primary/25">
                                    <span className="truncate">Start Practicing</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Platform Intro & Problem Section */}
                <section className="px-4 md:px-40 py-16 bg-white dark:bg-background-dark/50">
                    <div className="max-w-[960px] mx-auto">
                        <div className="flex flex-col gap-12 @container">
                            <div className="flex flex-col gap-4">
                                <h2 className="text-primary text-sm font-bold uppercase tracking-widest">Our Mission</h2>
                                <h3 className="text-[#131118] dark:text-white text-3xl font-bold leading-tight md:text-4xl">
                                    The Story Behind the Screen
                                </h3>
                                <p className="text-[#6c6388] dark:text-gray-400 text-lg leading-relaxed max-w-[800px]">
                                    PrepTalk AI was born out of a simple observation: technical skills are rarely why people fail interviews. It's the "Interview Jitters" and the "Feedback Gap" that hold talent back.
                                </p>
                            </div>
                            <div className="grid md:grid-cols-2 gap-8">
                                <div className="flex flex-col gap-4 rounded-xl border border-[#dedce5] dark:border-white/10 bg-white dark:bg-background-dark p-8 shadow-sm">
                                    <div className="text-primary p-3 bg-primary/10 rounded-lg self-start">
                                        <span className="material-symbols-outlined text-3xl">psychology_alt</span>
                                    </div>
                                    <h4 className="text-[#131118] dark:text-white text-xl font-bold">What is PrepTalk AI?</h4>
                                    <p className="text-[#6c6388] dark:text-gray-400 text-base leading-relaxed">
                                        A comprehensive web platform designed to simulate real-world interview scenarios using advanced AI, providing a safe space for growth and experimentation.
                                    </p>
                                </div>
                                <div className="flex flex-col gap-4 rounded-xl border border-[#dedce5] dark:border-white/10 bg-white dark:bg-background-dark p-8 shadow-sm">
                                    <div className="text-primary p-3 bg-primary/10 rounded-lg self-start">
                                        <span className="material-symbols-outlined text-3xl">problem</span>
                                    </div>
                                    <h4 className="text-[#131118] dark:text-white text-xl font-bold">Why We Exist</h4>
                                    <ul className="flex flex-col gap-3">
                                        <li className="flex items-start gap-2 text-[#6c6388] dark:text-gray-400 text-sm">
                                            <span className="material-symbols-outlined text-primary text-lg">check_circle</span>
                                            <span>To eliminate the anxiety of "the first time" in a real high-stakes interview.</span>
                                        </li>
                                        <li className="flex items-start gap-2 text-[#6c6388] dark:text-gray-400 text-sm">
                                            <span className="material-symbols-outlined text-primary text-lg">check_circle</span>
                                            <span>To provide instant, actionable insights that human mock-interviews often miss.</span>
                                        </li>
                                        <li className="flex items-start gap-2 text-[#6c6388] dark:text-gray-400 text-sm">
                                            <span className="material-symbols-outlined text-primary text-lg">check_circle</span>
                                            <span>To democratize elite career coaching for every student.</span>
                                        </li>
                                    </ul>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Core Features Grid */}
                <section className="px-4 md:px-40 py-20">
                    <div className="max-w-[960px] mx-auto">
                        <div className="text-center mb-12">
                            <h2 className="text-[#131118] dark:text-white text-3xl font-bold leading-tight tracking-[-0.015em] mb-4">Core Features</h2>
                            <p className="text-[#6c6388] dark:text-gray-400">Everything you need to land your dream job.</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <div className="group flex flex-1 gap-4 rounded-xl border border-[#dedce5] dark:border-white/10 bg-white dark:bg-background-dark p-6 flex-col hover:border-primary transition-all hover:shadow-md">
                                <div className="text-primary bg-primary/10 rounded-lg p-2 self-start group-hover:bg-primary group-hover:text-white transition-colors">
                                    <span className="material-symbols-outlined text-2xl">description</span>
                                </div>
                                <div className="flex flex-col gap-2">
                                    <h3 className="text-[#131118] dark:text-white text-base font-bold leading-tight">Resume-Based</h3>
                                    <p className="text-[#6c6388] dark:text-gray-400 text-sm font-normal leading-normal">Personalized questions derived directly from your unique CV experience.</p>
                                </div>
                            </div>
                            <div className="group flex flex-1 gap-4 rounded-xl border border-[#dedce5] dark:border-white/10 bg-white dark:bg-background-dark p-6 flex-col hover:border-primary transition-all hover:shadow-md">
                                <div className="text-primary bg-primary/10 rounded-lg p-2 self-start group-hover:bg-primary group-hover:text-white transition-colors">
                                    <span className="material-symbols-outlined text-2xl">apartment</span>
                                </div>
                                <div className="flex flex-col gap-2">
                                    <h3 className="text-[#131118] dark:text-white text-base font-bold leading-tight">Company-Wise</h3>
                                    <p className="text-[#6c6388] dark:text-gray-400 text-sm font-normal leading-normal">Practice with questions tailored to specific corporate cultures and hiring patterns.</p>
                                </div>
                            </div>
                            <div className="group flex flex-1 gap-4 rounded-xl border border-[#dedce5] dark:border-white/10 bg-white dark:bg-background-dark p-6 flex-col hover:border-primary transition-all hover:shadow-md">
                                <div className="text-primary bg-primary/10 rounded-lg p-2 self-start group-hover:bg-primary group-hover:text-white transition-colors">
                                    <span className="material-symbols-outlined text-2xl">work</span>
                                </div>
                                <div className="flex flex-col gap-2">
                                    <h3 className="text-[#131118] dark:text-white text-base font-bold leading-tight">Job-Specific</h3>
                                    <p className="text-[#6c6388] dark:text-gray-400 text-sm font-normal leading-normal">Role-based technical and behavioral drills for any specialized industry.</p>
                                </div>
                            </div>
                            <div className="group flex flex-1 gap-4 rounded-xl border border-[#dedce5] dark:border-white/10 bg-white dark:bg-background-dark p-6 flex-col hover:border-primary transition-all hover:shadow-md">
                                <div className="text-primary bg-primary/10 rounded-lg p-2 self-start group-hover:bg-primary group-hover:text-white transition-colors">
                                    <span className="material-symbols-outlined text-2xl">troubleshoot</span>
                                </div>
                                <div className="flex flex-col gap-2">
                                    <h3 className="text-[#131118] dark:text-white text-base font-bold leading-tight">Resume Analyzer</h3>
                                    <p className="text-[#6c6388] dark:text-gray-400 text-sm font-normal leading-normal">Instant ATS compatibility check and formatting feedback to get you noticed.</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* How It Works (Step Process) */}
                <section className="px-4 md:px-40 py-20 bg-primary/5 dark:bg-background-dark/20">
                    <div className="max-w-[960px] mx-auto">
                        <div className="text-center mb-16">
                            <h2 className="text-[#131118] dark:text-white text-3xl font-bold mb-4">How It Works</h2>
                            <p className="text-[#6c6388] dark:text-gray-400">Master your interview in five simple steps.</p>
                        </div>
                        <div className="relative">
                            {/* Progress Line */}
                            <div className="hidden lg:block absolute top-10 left-0 w-full h-0.5 bg-primary/20 -z-10"></div>
                            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-8">
                                <div className="flex flex-col items-center text-center group">
                                    <div className="size-20 rounded-full bg-white dark:bg-background-dark border-4 border-primary/20 flex items-center justify-center mb-4 group-hover:border-primary transition-colors">
                                        <span className="material-symbols-outlined text-primary text-3xl">person_add</span>
                                    </div>
                                    <h4 className="font-bold text-[#131118] dark:text-white">1. Sign Up</h4>
                                    <p className="text-xs text-[#6c6388] mt-1">Create your professional profile.</p>
                                </div>
                                <div className="flex flex-col items-center text-center group">
                                    <div className="size-20 rounded-full bg-white dark:bg-background-dark border-4 border-primary/20 flex items-center justify-center mb-4 group-hover:border-primary transition-colors">
                                        <span className="material-symbols-outlined text-primary text-3xl">settings</span>
                                    </div>
                                    <h4 className="font-bold text-[#131118] dark:text-white">2. Choose Type</h4>
                                    <p className="text-xs text-[#6c6388] mt-1">Select company or role-specific.</p>
                                </div>
                                <div className="flex flex-col items-center text-center group">
                                    <div className="size-20 rounded-full bg-white dark:bg-background-dark border-4 border-primary/20 flex items-center justify-center mb-4 group-hover:border-primary transition-colors">
                                        <span className="material-symbols-outlined text-primary text-3xl">upload_file</span>
                                    </div>
                                    <h4 className="font-bold text-[#131118] dark:text-white">3. Upload</h4>
                                    <p className="text-xs text-[#6c6388] mt-1">Submit your latest resume.</p>
                                </div>
                                <div className="flex flex-col items-center text-center group">
                                    <div className="size-20 rounded-full bg-white dark:bg-background-dark border-4 border-primary/20 flex items-center justify-center mb-4 group-hover:border-primary transition-colors">
                                        <span className="material-symbols-outlined text-primary text-3xl">videocam</span>
                                    </div>
                                    <h4 className="font-bold text-[#131118] dark:text-white">4. Practice</h4>
                                    <p className="text-xs text-[#6c6388] mt-1">Simulate the real video call.</p>
                                </div>
                                <div className="flex flex-col items-center text-center group">
                                    <div className="size-20 rounded-full bg-white dark:bg-background-dark border-4 border-primary/20 flex items-center justify-center mb-4 group-hover:border-primary transition-colors">
                                        <span className="material-symbols-outlined text-primary text-3xl">analytics</span>
                                    </div>
                                    <h4 className="font-bold text-[#131118] dark:text-white">5. Feedback</h4>
                                    <p className="text-xs text-[#6c6388] mt-1">Get instant actionable insights.</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Why Choose Us Section */}
                <section className="px-4 md:px-40 py-20 bg-white dark:bg-background-dark">
                    <div className="max-w-[960px] mx-auto flex flex-col md:flex-row gap-12 items-center">
                        <div className="w-full md:w-1/2">
                            <div className="rounded-xl overflow-hidden aspect-video relative group shadow-2xl">
                                <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                                    <span className="material-symbols-outlined text-6xl text-white">play_circle</span>
                                </div>
                                <img alt="Student practicing interview" className="w-full h-full object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuDcYFlP5Y22k340VFksLN98X4EwhTvOtOimLCaddf3w7-Ox8b86Xe6-Qez9UnuTolO6FbNf29FrPf_Ff2m-sf87MZtVWbVAkFGuRXxCI-UtF_ci5QIGwERpIyDbO90heF94aZWmX6vKleKthwcEfwpra1UV4-WgJh4hFFtXJrnsuWe5vWH9eSVXglTIXhIFx5w_VvSmwwuXPueXnhXma20t16lqsfPm9DfJ5Iv3MybRbbQGGKrJIdd9idRbgMbxGPDBSAtfBu8Cc6A" />
                            </div>
                        </div>
                        <div className="w-full md:w-1/2 flex flex-col gap-6">
                            <h2 className="text-[#131118] dark:text-white text-3xl font-bold">Why Choose PrepTalk AI?</h2>
                            <div className="flex flex-col gap-4">
                                <div className="flex gap-4">
                                    <span className="material-symbols-outlined text-primary bg-primary/10 rounded-lg p-2 h-fit">verified_user</span>
                                    <div>
                                        <h4 class="font-bold dark:text-white">Video-Based Realism</h4>
                                        <p className="text-[#6c6388] dark:text-gray-400 text-sm">We don't just use text. Our AI analyzes your facial cues and voice modulation.</p>
                                    </div>
                                </div>
                                <div className="flex gap-4">
                                    <span className="material-symbols-outlined text-primary bg-primary/10 rounded-lg p-2 h-fit">bolt</span>
                                    <div>
                                        <h4 className="font-bold dark:text-white">Real-Time Insights</h4>
                                        <p className="text-[#6c6388] dark:text-gray-400 text-sm">No waiting days for feedback. Improve immediately after your session ends.</p>
                                    </div>
                                </div>
                                <div className="flex gap-4">
                                    <span className="material-symbols-outlined text-primary bg-primary/10 rounded-lg p-2 h-fit">hub</span>
                                    <div>
                                        <h4 className="font-bold dark:text-white">Company-Style Practice</h4>
                                        <p className="text-[#6c6388] dark:text-gray-400 text-sm">AI-written questions in the style of companies like Google, Flipkart, and TCS.</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    )
}

export default AboutUs
