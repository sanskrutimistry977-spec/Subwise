const Tesseract = require('tesseract.js');

/**
 * Extracts text from an image buffer using Tesseract OCR.
 * 
 * @param {Buffer} imageBuffer - Image file buffer
 * @returns {Promise<string>} - Extracted text
 */
const extractText = async (imageBuffer) => {
  try {
    const { data: { text } } = await Tesseract.recognize(
      imageBuffer,
      'eng',
      { logger: m => console.log(`[OCR] ${m.status}: ${Math.round(m.progress * 100)}%`) }
    );
    return text;
  } catch (err) {
    console.error('[OCR_EXTRACTOR] Error during OCR:', err);
    throw err;
  }
};

module.exports = { extractText };
