const { fromBuffer } = require('pdf2pic');

/**
 * Converts the first page of a PDF buffer to an image buffer.
 * Note: Requires GraphicsMagick and Ghostscript on the system.
 * 
 * @param {Buffer} buffer - PDF file buffer
 * @returns {Promise<Buffer>} - Image buffer (base64 or direct buffer)
 */
const pdfToImage = async (buffer) => {
  try {
    const options = {
      density: 100,
      saveFilename: "temp_pdf_page",
      savePath: "./tmp",
      format: "png",
      width: 1200,
      height: 1600
    };

    const convert = fromBuffer(buffer, options);
    const result = await convert(1, { responseType: "buffer" });

    return result.buffer;
  } catch (err) {
    console.error('[PDF_TO_IMAGE] Error converting PDF:', err);
    throw err;
  }
};

module.exports = { pdfToImage };
