const mongoose = require('mongoose');

const connectDB = async (mongoUri) => {
  const uri = mongoUri || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/collaborative_task_manager';
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri);
  return conn;
};

module.exports = { connectDB };
