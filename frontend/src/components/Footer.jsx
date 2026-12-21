import React from 'react'

const Footer = () => {
    return (
        <footer className="bg-white dark:bg-[#111221] border-t border-[#f0f1f4] dark:border-[#2d2e3d] py-16">
            <div className="max-w-[1280px] mx-auto px-6 lg:px-10">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
                    <div className="flex flex-col gap-6">
                        <div className="flex items-center gap-2">
                            <div className="size-6 bg-primary rounded flex items-center justify-center text-white">
                                <span className="material-symbols-outlined text-sm">forum</span>
                            </div>
                            <h2 className="text-[#111218] dark:text-white text-lg font-bold">PrepTalk AI</h2>
                        </div>
                        <p className="text-[#636688] dark:text-gray-400 text-sm leading-relaxed max-w-xs">
                            The modern AI interview platform designed to help the next generation of professionals land their dream jobs.
                        </p>
                    </div>
                    <div className="grid grid-cols-1 gap-8">
                        {/* Company Section (Product section removed) */}
                        <div className="flex flex-col gap-4">
                            <h4 className="text-sm font-bold uppercase tracking-wider text-[#111218] dark:text-white">Company</h4>
                            <nav className="flex flex-col gap-3">
                                <a className="text-sm text-[#636688] hover:text-primary transition-colors" href="#">About Us</a>
                                <a className="text-sm text-[#636688] hover:text-primary transition-colors" href="#">Contact</a>
                                <a className="text-sm text-[#636688] hover:text-primary transition-colors" href="#">Careers</a>
                            </nav>
                        </div>
                    </div>
                    <div className="flex flex-col gap-4">
                        <h4 className="text-sm font-bold uppercase tracking-wider text-[#111218] dark:text-white">Stay Updated</h4>
                        <p className="text-sm text-[#636688] dark:text-gray-400">Join our newsletter for interview tips and platform updates.</p>
                        <div className="flex gap-2">
                            <input className="flex-1 px-4 py-2 rounded-lg border border-[#dcdce5] dark:border-[#2d2e3d] dark:bg-[#1e1f2e] text-sm focus:outline-none focus:ring-2 focus:ring-primary/20" placeholder="Email address" type="email" />
                            <button className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-bold">Join</button>
                        </div>
                    </div>
                </div>
                <div className="mt-16 pt-8 border-t border-[#f0f1f4] dark:border-[#2d2e3d] flex flex-col md:flex-row justify-between items-center gap-4">
                    <p className="text-xs text-[#636688] dark:text-gray-500">© 2024 PrepTalk AI. All rights reserved.</p>
                    <div className="flex gap-6">
                        <a className="text-xs text-[#636688] hover:text-primary" href="#">Privacy Policy</a>
                        <a className="text-xs text-[#636688] hover:text-primary" href="#">Terms of Service</a>
                        <a className="text-xs text-[#636688] hover:text-primary" href="#">Cookie Policy</a>
                    </div>
                </div>
            </div>
        </footer>
    )
}

export default Footer
