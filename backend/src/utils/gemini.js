const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Sends a prompt to the Gemini API and returns the generated text response.
 *
 * Loads the API key from process.env.GEMINI_API_KEY.
 * Uses the gemini-1.5-flash model.
 *
 * @param {string} prompt - The full prompt string to send to Gemini
 * @returns {Promise<string>} The text content of the AI response
 * @throws {Error} If the API key is missing or the API call fails
 */
async function askGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is not set');
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: 'gemini-flash-latest' });

  try {
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (err) {
    throw new Error(`Gemini API call failed: ${err.message}`);
  }
}

module.exports = { askGemini };
