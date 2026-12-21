/**
 * Simulated Database Service
 * Uses localStorage to persist user data and session.
 */

const DB_KEYS = {
    USERS: 'users',
    CURRENT_USER: 'currentUser'
};

const db = {
    /**
     * Get all registered users
     * @returns {Array} List of users
     */
    getUsers: () => {
        const users = localStorage.getItem(DB_KEYS.USERS);
        return users ? JSON.parse(users) : [];
    },

    /**
     * Save the list of users
     * @param {Array} users 
     */
    saveUsers: (users) => {
        try {
            localStorage.setItem(DB_KEYS.USERS, JSON.stringify(users));
        } catch (e) {
            console.error("Storage limit exceeded or write error", e);
            alert("Storage full! Failed to save user data.");
        }
    },

    /**
     * Create a new user
     * @param {Object} user { email, password }
     * @returns {Object} Result { success, message, user }
     */
    createUser: (userData) => {
        const users = db.getUsers();
        if (users.find(u => u.email === userData.email)) {
            return { success: false, message: 'This email is already registered. Please Log In instead.' };
        }

        // Add basic profile info if not present
        const newUser = {
            id: Date.now().toString(),
            name: userData.email.split('@')[0], // Default name from email
            ...userData,
            createdAt: new Date().toISOString()
        };

        users.push(newUser);
        db.saveUsers(users);
        return { success: true, user: newUser };
    },

    /**
     * Authenticate a user
     * @param {string} email 
     * @param {string} password 
     * @returns {Object} Result { success, message, user }
     */
    authenticateUser: (email, password) => {
        const users = db.getUsers();
        const user = users.find(u => u.email === email);

        if (!user) {
            return { success: false, message: 'No account found with this email. Please Sign Up to create one.' };
        }

        if (user.password !== password) {
            return { success: false, message: 'Invalid password.' };
        }

        db.setCurrentUser(user);
        return { success: true, user };
    },

    /**
     * Get the currently logged-in user
     * @returns {Object|null} User object or null
     */
    getCurrentUser: () => {
        const user = localStorage.getItem(DB_KEYS.CURRENT_USER);
        return user ? JSON.parse(user) : null;
    },

    /**
     * Set the currently logged-in user (Login)
     * @param {Object} user 
     */
    setCurrentUser: (user) => {
        try {
            localStorage.setItem(DB_KEYS.CURRENT_USER, JSON.stringify(user));
        } catch (e) {
            console.error("Storage limit exceeded or write error", e);
            // Don't alert here to avoid spamming, saveUsers usually alerts first
        }
    },

    /**
     * Login or Register with Google
     * @param {Object} googleUser 
     * @returns {Object} Result { success, user }
     */
    loginWithGoogle: (googleUser) => {
        const users = db.getUsers();
        let user = users.find(u => u.email === googleUser.email);

        if (user) {
            // User exists, just log them in (Trusting Google's verification)
            // Optionally update their photo or name if needed, but for now just login
            db.setCurrentUser(user);
            return { success: true, user };
        } else {
            // New user, create them
            return db.createUser(googleUser);
        }
    },

    /**
     * Log out the current user
     */
    logout: () => {
        localStorage.removeItem(DB_KEYS.CURRENT_USER);
    },

    /**
     * Save an interview result
     * @param {Object} interviewData
     * @returns {Object} Saved interview
     */
    saveInterview: (interviewData) => {
        const interviews = JSON.parse(localStorage.getItem('interviews') || '[]');
        const newInterview = {
            id: Date.now().toString(),
            date: new Date().toISOString(),
            ...interviewData
        };
        interviews.push(newInterview);
        localStorage.setItem('interviews', JSON.stringify(interviews));
        return newInterview;
    },

    /**
     * Get interviews for a specific user
     * @param {string} userId (Optional, currently gets all or filters if implemented)
     * @returns {Array} List of interviews
     */
    getUserInterviews: () => {
        // In a real app, filtering by user ID would be key. 
        // For this demo, assuming single user or local storage isolation.
        return JSON.parse(localStorage.getItem('interviews') || '[]');
    },

    /**
     * Update user details
     * @param {Object} updates - Fields to update
     * @returns {Object} Updated user
     */
    updateUser: (updates) => {
        const currentUser = db.getCurrentUser();
        if (!currentUser) return null;

        const users = db.getUsers();
        const updatedUser = { ...currentUser, ...updates };

        // Find user index - robust check
        let index = users.findIndex(u => u.email.toLowerCase() === currentUser.email.toLowerCase());

        // Fallback to ID check if email check fails (e.g. if email changed in previous session but session was stale?)
        if (index === -1 && currentUser.id) {
            index = users.findIndex(u => u.id === currentUser.id);
        }

        if (index !== -1) {
            users[index] = updatedUser;
            db.saveUsers(users); // Persist to permanent storage
        } else {
            console.error("Critical: Could not find user to update in DB");
        }

        // Update current session
        db.setCurrentUser(updatedUser);

        // Dispatch event so other components (Navbar) update immediately
        window.dispatchEvent(new Event('auth-change'));

        return updatedUser;
    },

    /**
     * Get saved theme preference
     * @returns {string} 'light' or 'dark'
     */
    getTheme: () => {
        return localStorage.getItem('theme') || 'light';
    },

    /**
     * Save theme preference
     * @param {string} theme 
     */
    saveTheme: (theme) => {
        localStorage.setItem('theme', theme);
        if (theme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }
};

export default db;
