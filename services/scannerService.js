const { CATEGORIES } = require('../config/constants');
const pdfParse = require('pdf-parse');
const { extractText } = require('../utils/ocrExtractor');
const { parseReceiptText } = require('../utils/receiptParser');

/**
 * Extract subscription data from an uploaded file buffer.
 * Processes images via OCR and PDFs via native text extraction.
 *
 * @param {Buffer} buffer    — raw bytes from multer memoryStorage
 * @param {string} mimeType  — e.g. "image/png", "application/pdf"
 * @param {string} fileName  — original file name (for logging)
 * @returns {Promise<{ extracted, confidence, rawText, skipReason }>}
 */
const extractFromBuffer = async (buffer, mimeType, fileName = 'upload') => {
  let rawText = '';
  let skipReason = null;

  try {
    // 1. Extract text based on file format
    if (mimeType === 'application/pdf') {
      console.log('[SCANNER] PDF detected, extracting text natively...');
      try {
        const pdinfo = await pdfParse(buffer);
        rawText = pdinfo.text;
      } catch (pdfErr) {
        console.error('[SCANNER] PDF parsing failed:', pdfErr.message);
      }

      // Fallback: If native text extraction returned very little,
      // the PDF is likely an image-only scan — convert to image and OCR
      if (!rawText || rawText.trim().length < 20) {
        console.log('[SCANNER] PDF has little/no text — trying image conversion + OCR...');
        try {
          const { pdfToImage } = require('../utils/pdfToImage');
          const imageBuffer = await pdfToImage(buffer);
          if (imageBuffer) {
            rawText = await extractText(imageBuffer);
            console.log('[SCANNER] OCR on converted PDF image successful, got', rawText?.length || 0, 'chars');
          }
        } catch (convertErr) {
          console.warn('[SCANNER] PDF-to-image conversion failed:', convertErr.message);
          // Still continue — user can fill in manually
        }
      }

      if (!rawText || rawText.trim().length < 10) {
        return { extracted: {}, confidence: 0, rawText: rawText || '', skipReason: 'no_data' };
      }
    } else {
      console.log('[SCANNER] Image detected, running Tesseract OCR on:', fileName);
      rawText = await extractText(buffer);
    }
    
    if (!rawText || rawText.trim().length < 10) {
      console.warn('[SCANNER] Extractor returned very little text. (Image might be blank or PDF might be an image-only scan)');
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

    // Simple confidence score
    const keyFields = ['serviceName', 'cost'];
    const filled = keyFields.filter(f => extracted[f] != null).length;
    const confidence = parseFloat((filled / keyFields.length).toFixed(2));

    return { 
      extracted, 
      confidence, 
      rawText: rawText.slice(0, 1000), // Keep a sample for debugging
      skipReason: confidence > 0 ? null : 'low_confidence' 
    };

  } catch (err) {
    console.error('[SCANNER] Local OCR pipeline error:', err);
    return { extracted: {}, confidence: 0, rawText: err.message, skipReason: 'api_error' };
  }
};

module.exports = { extractFromBuffer };
