import React, { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import db from '../utils/db'

const WRONG_LOGIN = 'Wrong email or password. If you signed up with Google, please use the Google button.';
const ERROR_MESSAGES = {
    'auth/email-already-in-use': 'This email is already registered. Please Log In instead.',
    'auth/invalid-credential': WRONG_LOGIN,
    'auth/wrong-password': WRONG_LOGIN,
    'auth/user-not-found': WRONG_LOGIN,
    'auth/user-disabled': 'This account has been turned off.',
    'auth/too-many-requests': 'Too many tries. Please wait a few minutes and try again.',
    'auth/network-request-failed': 'We could not connect. Please check your internet.',
    'auth/popup-blocked': 'Your browser blocked the Google window. Please allow pop-ups for this site.',
    'auth/unauthorized-domain': 'Google login is not turned on for this website address yet.'
};
// The user closed the Google window
const IGNORED_ERRORS = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

const Login = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const isSignup = location.pathname === '/signup';

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [emailError, setEmailError] = useState('');
    const [passwordError, setPasswordError] = useState('');
    const [generalError, setGeneralError] = useState('');
    const [notice, setNotice] = useState('');
    const [isBusy, setIsBusy] = useState(false);
    const [isVerifyStep, setIsVerifyStep] = useState(false);

    const validateEmail = (email) => {
        const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return re.test(email);
    };

    const validatePassword = (password) => {
        // Min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special char
        const re = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
        return re.test(password);
    };

    // Runs a login step and shows a clear message if it fails
    const run = async (step) => {
        setGeneralError('');
        setNotice('');
        setIsBusy(true);
        try {
            await step();
        } catch (error) {
            console.error('Login Error:', error);
            if (!IGNORED_ERRORS.includes(error.code)) setGeneralError(ERROR_MESSAGES[error.code] || 'Something went wrong. Please try again.');
        } finally {
            setIsBusy(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setEmailError(validateEmail(email) ? '' : 'Please enter a valid email address.');
        // Only new passwords must follow the rules. Firebase checks existing ones
        const isPasswordValid = isSignup ? validatePassword(password) : password.length > 0;
        const passwordMessage = isSignup
            ? 'Password must be at least 8 characters, include an uppercase letter, a number, and a special character.'
            : 'Please enter your password.';
        setPasswordError(isPasswordValid ? '' : passwordMessage);
        if (!validateEmail(email) || !isPasswordValid) return;

        run(async () => {
            if (isSignup) {
                await db.signUp(email, password);
                setIsVerifyStep(true);
            } else if (await db.logIn(email, password)) {
                navigate('/interview');
            } else {
                setIsVerifyStep(true);
            }
        });
    };

    const handleGoogle = () => run(async () => {
        await db.logInWithGoogle();
        navigate('/interview');
    });

    const handleForgotPassword = () => {
        if (!validateEmail(email)) return setEmailError('Please type your email first, then click Forgot Password.');
        setEmailError('');
        run(async () => {
            await db.resetPassword(email);
            setNotice('If this email has an account, we have sent a link to reset the password. Please check your spam folder too.');
        });
    };

    const handleVerified = () => run(async () => {
        if (await db.checkEmailVerified()) navigate('/interview');
        else setGeneralError('Your email is not verified yet. Please open the link in the email first.');
    });

    const handleResend = () => run(async () => {
        await db.resendVerification();
        setNotice('We sent the email again.');
    });

    const handleChangeEmail = () => run(async () => {
        await db.logOut();
        setIsVerifyStep(false);
    });

    return (
        <div className="flex h-screen w-full bg-[#f8f9fb] dark:bg-background-dark font-display relative overflow-hidden">
            {/* Email verification */}
            {isVerifyStep && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
                    <div role="dialog" aria-label="Verify your email" className="bg-white dark:bg-[#1c1829] p-8 rounded-3xl shadow-2xl max-w-md w-full border border-[#dedce5] dark:border-white/10 animate-fade-in-up">
                        <div className="text-center mb-6">
                            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4 text-primary">
                                <span className="material-symbols-outlined !text-3xl">mail_lock</span>
                            </div>
                            <h3 className="text-2xl font-bold text-[#131118] dark:text-white">Verify Your Email</h3>
                            <p className="text-[#6c6388] dark:text-white/60 mt-2">
                                We sent a link to <span className="font-bold text-[#131118] dark:text-white">{email}</span>. Open it, then come back here. If you can't find the email, check your spam folder.
                            </p>
                        </div>

                        {generalError && <p className="text-red-500 text-sm text-center mb-4 font-medium">{generalError}</p>}
                        {notice && <p className="text-green-600 text-sm text-center mb-4 font-medium">{notice}</p>}

                        <button
                            onClick={handleVerified}
                            disabled={isBusy}
                            className="w-full py-4 rounded-xl bg-primary text-white font-bold text-lg shadow-lg hover:bg-primary/90 transition-all active:scale-95 disabled:opacity-70"
                        >
                            I've Verified My Email
                        </button>
                        <div className="flex justify-between mt-3">
                            <button onClick={handleResend} disabled={isBusy} className="py-2 text-primary text-sm font-semibold hover:underline">Send Again</button>
                            <button onClick={handleChangeEmail} disabled={isBusy} className="py-2 text-[#6c6388] dark:text-white/40 text-sm font-semibold hover:text-[#131118] dark:hover:text-white transition-colors">Change Email</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Left Side - Form */}
            <div className="w-full lg:w-1/2 flex flex-col justify-center px-8 md:px-16 lg:px-24 h-full relative z-10 bg-white dark:bg-[#1c1829] shadow-2xl lg:shadow-none">
                <div className="mb-10">
                    <div className="flex items-center gap-2 mb-8">
                        <span className="material-symbols-outlined text-primary !text-4xl">rocket_launch</span>
                        <span className="text-2xl font-black tracking-tighter text-[#131118] dark:text-white">PrepTalk<span className="text-primary">.ai</span></span>
                    </div>
                    <h1 className="text-4xl md:text-5xl font-black text-[#131118] dark:text-white mb-3 tracking-tight">
                        {isSignup ? "Create Account" : "Welcome Back"}
                    </h1>
                    <p className="text-lg text-[#6c6388] dark:text-gray-400 font-medium">
                        {isSignup ? "Start your journey to interview mastery." : "Enter your details to access your dashboard."}
                    </p>
                </div>

                {generalError && !isVerifyStep && (
                    <div className="mb-6 p-4 rounded-xl bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400 border border-red-100 dark:border-red-500/20 text-sm font-bold flex items-center gap-2">
                        <span className="material-symbols-outlined !text-xl">error</span>
                        {generalError}
                    </div>
                )}

                {notice && !isVerifyStep && (
                    <div className="mb-6 p-4 rounded-xl bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400 border border-green-100 dark:border-green-500/20 text-sm font-bold">{notice}</div>
                )}

                <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[#6c6388] dark:text-gray-400 mb-2">Email Address</label>
                        <div className="relative group">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 material-symbols-outlined text-[#6c6388] group-focus-within:text-primary transition-colors">mail</span>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full bg-[#f8f9fb] dark:bg-white/5 border border-[#e1e0e6] dark:border-white/10 rounded-xl py-4 pl-12 pr-4 text-[#131118] dark:text-white font-semibold outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all placeholder:text-gray-400"
                                placeholder="name@example.com"
                            />
                        </div>
                        {emailError && <p className="text-red-500 text-xs mt-2 font-bold ml-1">{emailError}</p>}
                    </div>

                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-[#6c6388] dark:text-gray-400 mb-2">Password</label>
                        <div className="relative group">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 material-symbols-outlined text-[#6c6388] group-focus-within:text-primary transition-colors">lock</span>
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full bg-[#f8f9fb] dark:bg-white/5 border border-[#e1e0e6] dark:border-white/10 rounded-xl py-4 pl-12 pr-4 text-[#131118] dark:text-white font-semibold outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all placeholder:text-gray-400"
                                placeholder="••••••••"
                            />
                        </div>
                        {passwordError && <p className="text-red-500 text-xs mt-2 font-bold ml-1">{passwordError}</p>}
                    </div>

                    {!isSignup && (
                        <div className="flex justify-end">
                            <button type="button" onClick={handleForgotPassword} className="text-sm font-bold text-primary hover:underline">Forgot Password?</button>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={isBusy}
                        className={`mt-2 w-full bg-[#131118] dark:bg-white text-white dark:text-[#131118] font-bold py-4 rounded-xl shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all flex items-center justify-center gap-2 ${isBusy ? 'opacity-70 cursor-wait' : ''}`}
                    >
                        {isBusy ? 'Please wait...' : (isSignup ? 'Sign Up' : 'Log In')}
                        {!isBusy && <span className="material-symbols-outlined">arrow_forward</span>}
                    </button>
                </form>

                <div className="my-8 flex items-center gap-4">
                    <div className="h-px bg-[#e1e0e6] dark:bg-white/10 flex-1"></div>
                    <span className="text-[#6c6388] dark:text-gray-500 text-sm font-bold uppercase">Or continue with</span>
                    <div className="h-px bg-[#e1e0e6] dark:bg-white/10 flex-1"></div>
                </div>

                <button
                    onClick={handleGoogle}
                    disabled={isBusy}
                    className="w-full bg-white dark:bg-white/5 border border-[#e1e0e6] dark:border-white/10 text-[#131118] dark:text-white font-bold py-4 rounded-xl hover:bg-gray-50 dark:hover:bg-white/10 transition-all flex items-center justify-center gap-3"
                >
                    <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-6 h-6" alt="Google" />
                    Google Account
                </button>

                <div className="mt-8 text-center">
                    <p className="text-[#6c6388] dark:text-gray-400 font-medium">
                        {isSignup ? "Already have an account?" : "Don't have an account?"}
                        <Link to={isSignup ? "/login" : "/signup"} className="text-primary font-bold ml-1 hover:underline">
                            {isSignup ? "Log In" : "Sign Up"}
                        </Link>
                    </p>
                </div>
            </div>

            {/* Right Side - Visuals */}
            <div className="hidden lg:flex w-1/2 relative bg-primary overflow-hidden items-center justify-center p-12">
                <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1557804506-669a67965ba0?ixlib=rb-4.0.3&auto=format&fit=crop&w=1567&q=80')] bg-cover bg-center opacity-20 mix-blend-overlay"></div>
                <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-3xl -mr-20 -mt-20"></div>
                <div className="absolute bottom-0 left-0 w-96 h-96 bg-black/10 rounded-full blur-3xl -ml-20 -mb-20"></div>

                <div className="relative z-10 max-w-lg text-center text-white">
                    <h2 className="text-5xl font-black mb-6 leading-tight">Master Your Next Interview.</h2>
                    <p className="text-xl text-white/90 font-medium leading-relaxed mb-8">
                        Practice real interviews by voice and video, and get AI feedback after every session.
                    </p>
                </div>
            </div>
        </div>
    )
}

export default Login
