import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import db from '../utils/db'; // Adjust path if necessary depending on where components folder is

const GUEST_LINKS = [
    { to: '/', label: 'Home' },
    { to: '/about', label: 'About' },
    { to: '/interview', label: 'Interview' }
];

const USER_LINKS = [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/interview', label: 'Interview' },
    { to: '/resume-analyzer', label: 'Resume Checker' }
];

const Navbar = () => {
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef(null);

    // Initial user check
    useEffect(() => {
        const checkUser = () => {
            setUser(db.getCurrentUser());
        };

        checkUser();

        // Listen for storage events (if user logs in/out in another tab or component updates it)
        window.addEventListener('storage', checkUser);

        // Custom event for immediate updates within the same window
        window.addEventListener('auth-change', checkUser);

        return () => {
            window.removeEventListener('storage', checkUser);
            window.removeEventListener('auth-change', checkUser);
        };
    }, []);

    // Click outside listener
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsDropdownOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const handleLogout = () => {
        db.logout();
        setUser(null);
        setIsDropdownOpen(false);
        // Dispatch event to update navbar immediately
        window.dispatchEvent(new Event('auth-change'));
        navigate('/');
    };

    return (
        <header className="sticky top-0 z-50 w-full border-b border-[#e5e7eb] dark:border-[#2d2e3d] bg-white/80 dark:bg-background-dark/80 backdrop-blur-md">
            <div className="max-w-[1280px] mx-auto px-6 lg:px-10 h-16 flex items-center justify-between">
                {/* Logo Area */}
                <div className="flex items-center gap-2">
                    <Link to="/" className="flex items-center gap-2">
                        <div className="size-8 bg-primary rounded-lg flex items-center justify-center text-white">
                            <span className="material-symbols-outlined text-xl">forum</span>
                        </div>
                        <h2 className="text-[#111218] dark:text-white text-xl font-bold leading-tight tracking-tight">PrepTalk AI</h2>
                    </Link>
                </div>

                {/* Center Navigation */}
                <nav className="hidden md:flex items-center gap-10">
                    {(user ? USER_LINKS : GUEST_LINKS).map(({ to, label }) => (
                        <Link key={to} className="text-sm font-medium hover:text-primary transition-colors" to={to}>{label}</Link>
                    ))}
                </nav>

                {/* Right Side Actions */}
                <div className="flex items-center gap-3">
                    {user ? (
                        <div className="relative" ref={dropdownRef}>
                            <button
                                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                className="flex items-center gap-2 bg-primary/10 text-primary px-4 py-2 rounded-lg font-bold hover:bg-primary/20 transition-colors"
                            >
                                {user.photo ? (
                                    <img src={user.photo} alt="Profile" className="size-6 rounded-full object-cover border border-primary/20" />
                                ) : (
                                    <div className="size-6 rounded-full bg-primary text-white flex items-center justify-center text-xs">
                                        {user.name ? user.name[0].toUpperCase() : 'U'}
                                    </div>
                                )}
                                Profile
                                <span className="material-symbols-outlined text-sm">
                                    {isDropdownOpen ? 'expand_less' : 'expand_more'}
                                </span>
                            </button>

                            {isDropdownOpen && (
                                <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-[#1e1f2e] rounded-xl shadow-lg border border-[#e5e7eb] dark:border-[#2d2e3d] py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
                                    <div className="px-4 py-2 border-b border-[#f0f1f4] dark:border-[#2d2e3d]">
                                        <p className="text-sm font-bold text-[#111218] dark:text-white truncate">{user.name}</p>
                                        <p className="text-xs text-[#636688] dark:text-gray-400 truncate">{user.email}</p>
                                    </div>
                                    <div className="p-1">
                                        <Link
                                            to="/dashboard"
                                            className="flex items-center gap-2 px-3 py-2 text-sm text-[#636688] dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#252636] hover:text-primary rounded-lg transition-colors"
                                            onClick={() => setIsDropdownOpen(false)}
                                        >
                                            <span className="material-symbols-outlined text-lg">dashboard</span>
                                            Dashboard
                                        </Link>
                                        <Link
                                            to="/settings"
                                            className="flex items-center gap-2 px-3 py-2 text-sm text-[#636688] dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-[#252636] hover:text-primary rounded-lg transition-colors"
                                            onClick={() => setIsDropdownOpen(false)}
                                        >
                                            <span className="material-symbols-outlined text-lg">settings</span>
                                            Settings
                                        </Link>
                                    </div>
                                    <div className="h-px bg-[#f0f1f4] dark:bg-[#2d2e3d] my-1"></div>
                                    <div className="p-1">
                                        <button
                                            onClick={handleLogout}
                                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-lg transition-colors"
                                        >
                                            <span className="material-symbols-outlined text-lg">logout</span>
                                            Logout
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <>
                            <Link className="px-4 py-2 text-sm font-bold hover:text-primary transition-colors" to="/login">Login</Link>
                            <Link className="bg-primary text-white px-5 py-2 rounded-lg text-sm font-bold hover:opacity-90 transition-opacity" to="/signup">
                                Sign Up
                            </Link>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
};

export default Navbar;
