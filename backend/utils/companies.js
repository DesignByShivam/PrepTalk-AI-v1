/**
 * Company-based mock interviews.
 * Real interview questions aren't public, so each company belongs to a tier that sets the difficulty,
 * plus a short "focus" that gives the interview its flavour.
 */
const TIERS = {
    1: {
        label: 'Top global tech',
        difficulty: 'Hard',
        style: `Expect strong, precise answers. Ask open-ended problems and probe deeply: why this approach, what were the
            trade-offs, what would change at a much larger scale, how was success measured. Ask at least one behavioural question
            about a real past situation. Politely challenge vague claims.`
    },
    2: {
        label: 'Product companies and startups',
        difficulty: 'Medium',
        style: `Expect practical, hands-on answers. Ask how the candidate would build or improve something real, how they
            choose what to do first, and how they work fast with limited resources. Look for ownership and care for the user.`
    },
    3: {
        label: 'IT services and consulting',
        difficulty: 'Foundational',
        style: `Expect clear basics, suitable for freshers. Ask about core concepts of the role in simple words, the
            candidate's academic or personal projects, teamwork and communication. Include common HR topics such as strengths,
            career goals, willingness to learn and adaptability. Be encouraging and avoid advanced theory.`
    }
};

const COMPANIES = [
    { id: 'google', name: 'Google', tier: 1, focus: 'Open-ended problem solving, thinking aloud, and working well in a team.' },
    { id: 'amazon', name: 'Amazon', tier: 1, focus: 'Behavioural questions based on Leadership Principles such as customer obsession and ownership, answered with real situations and results.' },
    { id: 'microsoft', name: 'Microsoft', tier: 1, focus: 'Problem solving, collaboration, and learning from mistakes.' },
    { id: 'meta', name: 'Meta', tier: 1, focus: 'Moving fast, measurable impact, and products used by very large numbers of people.' },
    { id: 'apple', name: 'Apple', tier: 1, focus: 'Attention to detail, craft, and simple experiences for the user.' },
    { id: 'adobe', name: 'Adobe', tier: 1, focus: 'Creative tools, strong fundamentals, and quality of work.' },

    { id: 'flipkart', name: 'Flipkart', tier: 2, focus: 'Large-scale online shopping, clean working solutions, and edge cases.' },
    { id: 'swiggy', name: 'Swiggy', tier: 2, focus: 'Delivery, logistics and real-time decisions.' },
    { id: 'zomato', name: 'Zomato', tier: 2, focus: 'Breaking down open problems about food ordering, search and delivery, and culture fit.' },
    { id: 'razorpay', name: 'Razorpay', tier: 2, focus: 'Payments, reliability, and earning the trust of businesses.' },
    { id: 'phonepe', name: 'PhonePe', tier: 2, focus: 'UPI payments, reliability, and simple experiences for a very wide audience.' },
    { id: 'cred', name: 'CRED', tier: 2, focus: 'Craft, design sensibility, and high quality of work.' },
    { id: 'meesho', name: 'Meesho', tier: 2, focus: 'Users and sellers in small towns, speed, and end-to-end ownership.' },
    { id: 'zoho', name: 'Zoho', tier: 2, focus: 'Strong fundamentals and practical problem solving for business software.' },

    { id: 'tcs', name: 'TCS', tier: 3, focus: 'Basics of the skill the candidate chose, projects, and adaptability.' },
    { id: 'infosys', name: 'Infosys', tier: 3, focus: 'Core concepts, projects, and willingness to learn.' },
    { id: 'wipro', name: 'Wipro', tier: 3, focus: 'Core concepts, communication, and teamwork.' },
    { id: 'accenture', name: 'Accenture', tier: 3, focus: 'Communication, working with clients, and problem solving.' },
    { id: 'cognizant', name: 'Cognizant', tier: 3, focus: 'Core concepts, projects, and working with clients.' },
    { id: 'capgemini', name: 'Capgemini', tier: 3, focus: 'Technical basics, followed by behavioural HR questions.' },
    { id: 'hcltech', name: 'HCLTech', tier: 3, focus: 'Technical basics, small puzzles, career goals and strengths.' },
    { id: 'deloitte', name: 'Deloitte', tier: 3, focus: 'Business situations, structured thinking, and clear communication.' }
];

/**
 * Finds the chosen company, or describes one the user typed in
 * @param {{ id?: string, name?: string, tier?: number }} choice
 * @returns {{ name: string, focus: string, tier: Object } | null} null if no company was chosen
 */
const getCompany = (choice) => {
    if (!choice) return null;

    const known = COMPANIES.find(company => company.id === choice.id);
    if (known) return { name: known.name, focus: known.focus, tier: TIERS[known.tier] };

    // A typed name goes into the AI prompt, so keep only what a company name needs
    const name = String(choice.name || '').replace(/[^\p{L}\p{M}\p{N} .,&'+-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!name) return null;
    return {
        name,
        focus: 'What this company does, if you are sure about it. Otherwise keep to the role.',
        tier: TIERS[choice.tier] || TIERS[2]
    };
};

module.exports = { TIERS, COMPANIES, getCompany };
