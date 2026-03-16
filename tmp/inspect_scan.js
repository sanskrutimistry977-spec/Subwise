const mongoose = require('mongoose');
require('dotenv').config();
const ScannedDocument = require('../models/ScannedDocument');

const inspectScan = async (scanId) => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB');

    const scan = await ScannedDocument.findById(scanId).lean();
    if (!scan) {
      console.log('Scan not found');
      return;
    }

    console.log('--- SCAN RECORD ---');
    console.log('ID:', scan._id);
    console.log('Status:', scan.status);
    console.log('Confidence:', scan.confidence);
    console.log('Extracted:', JSON.stringify(scan.extracted, null, 2));
    console.log('Raw Text:', scan.rawText);
    console.log('Error Message:', scan.errorMessage);
    console.log('-------------------');

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await mongoose.disconnect();
  }
};

const scanId = '69b3e3ff865918cb914476de';
inspectScan(scanId);
