const Tesseract = require('tesseract.js');
const sharp = require('sharp');

const preprocessImage = async (imageBuffer) => {
  try {
    return await sharp(imageBuffer)
      .resize({ width: 1600, height: 1600, fit: 'inside' })
      .grayscale()
      .normalise()
      .sharpen()
      .toBuffer();
  } catch (err) {
    console.warn('[OCR_EXTRACTOR] Preprocessing failed, using original image:', err.message);
    return imageBuffer;
  }
};

/**
 * Extracts text from an image buffer using Tesseract OCR.
 * 
 * @param {Buffer} imageBuffer - Image file buffer
 * @returns {Promise<string>} - Extracted text
 */
const extractText = async (imageBuffer) => {
  try {
    const processedBuffer = await preprocessImage(imageBuffer);

    const { data: { text } } = await Tesseract.recognize(
      processedBuffer,
      'eng',
      {
        logger: m => console.log(`[OCR] ${m.status}: ${Math.round(m.progress * 100)}%`),
        tessedit_pageseg_mode: Tesseract.PSM.AUTO,
        tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789₹$:.,/-\n ',
      }
    );

    return text;
  } catch (err) {
    console.error('[OCR_EXTRACTOR] Error during OCR:', err);
    throw err;
  }
};

module.exports = { extractText };
