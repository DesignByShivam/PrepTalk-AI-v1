import React, { useState, useEffect } from 'react'
import db from '../utils/db'

const Settings = () => {
    const [activeTab, setActiveTab] = useState('profile')
    const [user, setUser] = useState(null)
    const [theme, setTheme] = useState('light')

    // Profile Form State
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        role: 'Software Engineer', // Default/Placeholder
        bio: 'Passionate developer building great things.',
        photo: null
    })
    const [isEditing, setIsEditing] = useState(false)
    const [notification, setNotification] = useState(null)

    useEffect(() => {
        // Load initial data
        const currentUser = db.getCurrentUser()
        const savedTheme = db.getTheme()

        if (currentUser) {
            setUser(currentUser)
            setFormData(prev => ({
                ...prev,
                name: currentUser.name || '',
                email: currentUser.email || '',
                photo: currentUser.photo || null
            }))
        }
        setTheme(savedTheme)
    }, [])

    const handleThemeToggle = (newTheme) => {
        setTheme(newTheme)
        db.saveTheme(newTheme)
    }

    // Helper to compress image
    const compressImage = (file) => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (event) => {
                const img = new Image();
                img.src = event.target.result;
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const MAX_WIDTH = 300; // Small enough for localstorage
                    const scaleSize = MAX_WIDTH / img.width;
                    canvas.width = MAX_WIDTH;
                    canvas.height = img.height * scaleSize;

                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL(file.type)); // Compress
                };
            };
        });
    };

    const handlePhotoUpload = async (e) => {
        const file = e.target.files[0]
        if (file) {
            try {
                // Compress before setting state
                const compressedBase64 = await compressImage(file);
                setFormData(prev => ({ ...prev, photo: compressedBase64 }))
                // Removing auto-save: user must click "Save Changes"
                showNotification("Photo selected! Click 'Save Changes' to apply.")
            } catch (err) {
                console.error("Compression failed", err)
                showNotification("Failed to process image.")
            }
        }
    }

    const handleSaveProfile = () => {
        if (!user) return

        const updated = db.updateUser({
            name: formData.name,
            email: formData.email,
            photo: formData.photo // Explicitly saving photo now
        })

        if (updated) {
            setUser(updated)
            setIsEditing(false)
            showNotification("Profile details saved successfully.")
        } else {
            showNotification("Failed to save. Image might be too large.")
        }
    }

    const showNotification = (msg) => {
        setNotification(msg)
        setTimeout(() => setNotification(null), 3000)
    }

    const renderProfile = () => (
        <div className="space-y-8 animate-fade-in">
            {/* Header */}
            <div className="flex flex-col md:flex-row gap-6 items-start md:items-center">
                <div className="relative group">
                    <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-white dark:border-white/10 shadow-lg bg-gray-100 dark:bg-white/5 flex items-center justify-center">
                        {formData.photo ? (
                            <img src={formData.photo} alt="Profile" className="w-full h-full object-cover" />
                        ) : (
                            <span className="text-3xl font-bold text-gray-400">{formData.name?.charAt(0) || 'U'}</span>
                        )}
                    </div>
                    {isEditing && (
                        <label className="absolute bottom-0 right-0 p-2 bg-primary text-white rounded-full shadow-md cursor-pointer hover:bg-primary/90 transition-all hover:scale-110">
                            <span className="material-symbols-outlined text-sm">edit</span>
                            <input type="file" className="hidden" accept="image/*" onChange={handlePhotoUpload} />
                        </label>
                    )}
                </div>
                <div>
                    <h2 className="text-2xl font-black text-slate-900 dark:text-white">{user?.name || 'User'}</h2>
                    <p className="text-slate-500 dark:text-slate-400">{user?.email || 'email@example.com'}</p>
                </div>
            </div>

            {/* Form */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-300">Full Name</label>
                    <input
                        type="text"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        disabled={!isEditing}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed transition-all"
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-300">Email Address</label>
                    <input
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        disabled={!isEditing}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed transition-all"
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-300">Target Role</label>
                    <input
                        type="text"
                        value={formData.role}
                        onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                        disabled={!isEditing}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed transition-all"
                    />
                </div>
                <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 dark:text-slate-300">Experience Level</label>
                    <select
                        disabled={!isEditing}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed transition-all"
                    >
                        <option>Junior (0-2 years)</option>
                        <option>Mid-Level (3-5 years)</option>
                        <option>Senior (5+ years)</option>
                    </select>
                </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                {isEditing ? (
                    <>
                        <button
                            onClick={() => setIsEditing(false)}
                            className="px-6 py-2 rounded-lg font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSaveProfile}
                            className="px-6 py-2 rounded-lg font-bold bg-primary text-white hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
                        >
                            Save Changes
                        </button>
                    </>
                ) : (
                    <button
                        onClick={() => setIsEditing(true)}
                        className="px-6 py-2 rounded-lg font-bold bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-white hover:bg-slate-50 dark:hover:bg-white/20 transition-all flex items-center gap-2"
                    >
                        <span className="material-symbols-outlined text-sm">edit</span>
                        Edit Profile
                    </button>
                )}
            </div>
        </div>
    )

    const renderAppearance = () => (
        <div className="space-y-8 animate-fade-in">
            <div>
                <h2 className="text-2xl font-black text-slate-900 dark:text-white mb-2">Appearance</h2>
                <p className="text-slate-500 dark:text-slate-400">Customize how PrepTalk AI looks on your device.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Light Mode */}
                <button
                    onClick={() => handleThemeToggle('light')}
                    className={`group relative p-4 rounded-2xl border-2 transition-all text-left ${theme === 'light' ? 'border-primary bg-primary/5' : 'border-slate-200 dark:border-slate-700 hover:border-primary/50'}`}
                >
                    <div className="aspect-video rounded-xl bg-[#f6f6f8] border border-slate-200 mb-4 overflow-hidden relative">
                        {/* Mock UI */}
                        <div className="absolute top-0 left-0 right-0 h-4 bg-white border-b border-slate-200"></div>
                        <div className="absolute top-8 left-4 w-16 h-2 bg-slate-200 rounded"></div>
                        <div className="absolute top-12 left-4 w-10 h-10 bg-white border border-slate-200 rounded-full"></div>
                    </div>
                    <div className="flex items-center justify-between">
                        <span className={`font-bold ${theme === 'light' ? 'text-primary' : 'text-slate-700 dark:text-white'}`}>Light Mode</span>
                        {theme === 'light' && <span className="material-symbols-outlined text-primary">check_circle</span>}
                    </div>
                </button>

                {/* Dark Mode */}
                <button
                    onClick={() => handleThemeToggle('dark')}
                    className={`group relative p-4 rounded-2xl border-2 transition-all text-left ${theme === 'dark' ? 'border-primary bg-primary/5' : 'border-slate-200 dark:border-slate-700 hover:border-primary/50'}`}
                >
                    <div className="aspect-video rounded-xl bg-[#111221] border border-slate-700 mb-4 overflow-hidden relative">
                        {/* Mock UI */}
                        <div className="absolute top-0 left-0 right-0 h-4 bg-[#1c1829] border-b border-slate-700"></div>
                        <div className="absolute top-8 left-4 w-16 h-2 bg-slate-700 rounded"></div>
                        <div className="absolute top-12 left-4 w-10 h-10 bg-[#1c1829] border border-slate-700 rounded-full"></div>
                    </div>
                    <div className="flex items-center justify-between">
                        <span className={`font-bold ${theme === 'dark' ? 'text-primary' : 'text-slate-700 dark:text-white'}`}>Dark Mode</span>
                        {theme === 'dark' && <span className="material-symbols-outlined text-primary">check_circle</span>}
                    </div>
                </button>
            </div>
        </div>
    )

    return (
        <div className="bg-background-light dark:bg-background-dark min-h-screen font-display pb-20">
            {/* Notification Toast */}
            {notification && (
                <div className="fixed bottom-6 right-6 bg-slate-900 text-white px-6 py-3 rounded-lg shadow-2xl z-50 animate-fade-in-up flex items-center gap-3">
                    <span className="material-symbols-outlined text-green-400">check_circle</span>
                    {notification}
                </div>
            )}

            <main className="max-w-[1200px] mx-auto px-6 py-10">
                <h1 className="text-4xl font-black tracking-tight text-slate-900 dark:text-white mb-2">Settings</h1>
                <p className="text-slate-500 dark:text-slate-400 mb-10">Manage your profile and preferences.</p>

                <div className="flex flex-col lg:flex-row gap-10">
                    {/* Sidebar */}
                    <aside className="w-full lg:w-64 flex-shrink-0">
                        <nav className="space-y-2">
                            {[
                                { id: 'profile', icon: 'person', label: 'Profile Information' },
                                { id: 'appearance', icon: 'palette', label: 'Appearance' },
                                { id: 'account', icon: 'settings', label: 'Account Settings' },
                                { id: 'notifications', icon: 'notifications', label: 'Notifications' },
                            ].map(item => (
                                <button
                                    key={item.id}
                                    onClick={() => setActiveTab(item.id)}
                                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${activeTab === item.id
                                        ? 'bg-primary/10 text-primary'
                                        : 'text-slate-500 dark:text-slate-400 hover:bg-white dark:hover:bg-white/5'
                                        }`}
                                >
                                    <span className="material-symbols-outlined filled">{item.icon}</span>
                                    {item.label}
                                </button>
                            ))}
                        </nav>
                    </aside>

                    {/* Content Area */}
                    <div className="flex-1 bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-200 dark:border-slate-800 shadow-sm min-h-[600px]">
                        {activeTab === 'profile' && renderProfile()}
                        {activeTab === 'appearance' && renderAppearance()}
                        {(activeTab === 'account' || activeTab === 'notifications') && (
                            <div className="h-full flex flex-col items-center justify-center text-center opacity-40">
                                <span className="material-symbols-outlined text-6xl mb-4">construction</span>
                                <h3 className="text-xl font-bold">Coming Soon</h3>
                                <p>This section is under development.</p>
                            </div>
                        )}
                    </div>
                </div>
            </main>
        </div>
    )
}

export default Settings
