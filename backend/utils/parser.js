// const pdf = require('pdf-parse');
const mammoth = require('mammoth');

/**
 * Parses resume based on file extension
 * @param {Buffer} buffer 
 * @param {string} ext 
 * @returns {Promise<string>} text content
 */
async function parseResume(buffer, ext) {
    try {
        if (ext === '.pdf') {
            return "PDF parsing disabled for testing.";
        } else if (ext === '.docx' || ext === '.doc') {
            const data = await mammoth.extractRawText({ buffer: buffer });
            return data.value;
        } else {
            throw new Error('Unsupported file format. Please upload PDF or DOCX.');
        }
    } catch (error) {
        console.error('Parsing Error:', error);
        return null;
    }
}

module.exports = { parseResume };
