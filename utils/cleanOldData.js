/**
 * cleanOldData.js — Wipes old demo/test data from Atlas
 * 
 * Run ONCE to clean up:
 *   node utils/cleanOldData.js
 * 
 * This drops ALL data from the 'subwise' database.
 * Then run: node utils/seed.js --admin --plans
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');

const User = require('../models/User');
const Plan = require('../models/Plan');
const Subscription = require('../models/Subscription');

async function clean() {
  console.log('\n🧹 SubWise — Clean Old Data\n');

  try {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log(`✅ Connected to: ${mongoose.connection.name}`);

    const userCount        = await User.countDocuments();
    const planCount        = await Plan.countDocuments();
    const subCount         = await Subscription.countDocuments();

    console.log(`\n📊 Current data:`);
    console.log(`   Users:         ${userCount}`);
    console.log(`   Plans:         ${planCount}`);
    console.log(`   Subscriptions: ${subCount}`);

    if (userCount === 0 && planCount === 0 && subCount === 0) {
      console.log('\n✅ Database already clean. Nothing to delete.\n');
      process.exit(0);
    }

    console.log('\n⚠️  Deleting all data from subwise database...');
    await Subscription.deleteMany({});
    await Plan.deleteMany({});
    await User.deleteMany({});

    console.log('✅ All collections wiped.');
    console.log('\n👉 Next step: node utils/seed.js --admin --plans\n');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Error:', err.message);
    console.error('\nMake sure your MONGO_URI is correct in .env and your IP is whitelisted in Atlas.\n');
    process.exit(1);
  }
}

clean();
