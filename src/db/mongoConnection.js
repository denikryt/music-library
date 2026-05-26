const mongoose = require('mongoose');
const config = require('../../config.js');

// Set strictQuery to false to prepare for Mongoose 7
mongoose.set('strictQuery', false);

class MongoConnection {
  constructor() {
    this.connected = false;
  }

  async connect(dbName) {
    if (this.connected) return mongoose.connection;
    // Mongoose 9 no longer accepts the legacy parser/topology flags; the
    // connection should only declare the target database name.
    await mongoose.connect(config.MONGODB_URI, { dbName });
    this.connected = true;
    return mongoose.connection;
  }

  async close() {
    if (!this.connected) return;
    await mongoose.disconnect();
    this.connected = false;
  }
}

module.exports = new MongoConnection();
