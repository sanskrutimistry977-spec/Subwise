const { CATEGORIES } = require('../config/constants');
const { pdfToImage } = require('../utils/pdfToImage');
const { extractText } = require('../utils/ocrExtractor');
const { parseReceiptText } = require('../utils/receiptParser');

/**
 * Extract subscription data from an uploaded file buffer.
 * Processes images directly and PDFs by converting the first page to an image.
 * Uses Tesseract.js for OCR and regex-based parsing.
 *
 * @param {Buffer} buffer    — raw bytes from multer memoryStorage
 * @param {string} mimeType  — e.g. "image/png", "application/pdf"
 * @param {string} fileName  — original file name (for logging)
 * @returns {Promise<{ extracted, confidence, rawText, skipReason }>}
 */
const extractFromBuffer = async (buffer, mimeType, fileName = 'upload') => {
  let imageBuffer = buffer;
  let skipReason = null;

  try {
    // 1. If PDF, convert first page to image
    if (mimeType === 'application/pdf') {
      console.log('[SCANNER] PDF detected, converting to image...');
      try {
        imageBuffer = await pdfToImage(buffer);
      } catch (pdfErr) {
        console.error('[SCANNER] PDF conversion failed:', pdfErr.message);
        return { extracted: {}, confidence: 0, rawText: null, skipReason: 'pdf' };
      }
    }

    // 2. Run OCR
    console.log('[SCANNER] Running Tesseract OCR on:', fileName);
    const rawText = await extractText(imageBuffer);
    
    if (!rawText || rawText.trim().length < 10) {
      console.warn('[SCANNER] OCR returned very little text.');
      return { extracted: {}, confidence: 0, rawText: rawText || '', skipReason: 'no_data' };
    }

    // 3. Parse fields using regex and keywords
    console.log('[SCANNER] Parsing extracted text...');
    const extractedData = parseReceiptText(rawText);

    // Map the OCR names to the model names
    const extracted = {
      serviceName:     extractedData.service_name,
      planName:        extractedData.plan_tier,
      cost:            extractedData.amount,
      currency:        'INR',
      billingCycle:    extractedData.billing_cycle,
      nextBillingDate: extractedData.start_date, // Reusing as fallback for next bill
      category:        'Other'
    };

    // Simple confidence score (more fields => higher trust)
    const keyFields = ['serviceName', 'cost', 'billingCycle', 'nextBillingDate'];
    const filled = keyFields.filter((f) => extracted[f] != null && extracted[f] !== '').length;
    const confidence = parseFloat((filled / keyFields.length).toFixed(2));

    return {
      extracted,
      confidence,
      rawText: rawText.slice(0, 1200), // Keep sample for debugging
      skipReason: confidence >= 0.5 ? null : 'low_confidence',
    };

  } catch (err) {
    console.error('[SCANNER] Local OCR pipeline error:', err);
    return { extracted: {}, confidence: 0, rawText: err.message, skipReason: 'api_error' };
  }
};

module.exports = { extractFromBuffer };
