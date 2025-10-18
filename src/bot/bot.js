const TelegramBot = require("node-telegram-bot-api");
const botListeners = require("./botListeners.js");
const ngrok = require("ngrok");
require('dotenv').config();

const botOptions = {
  webHook: false,
  polling: true,
};

class Bot {
  constructor() {
    this.token = process.env.BOT_TOKEN;
    this.bot = null;
    this.url = process.env.LOCAL_URL;
  }

  async listen() {
    if (!this.token) {
      console.warn('BOT_TOKEN not set  Telegram bot will not start.');
      return;
    }

    if (!this.bot) {
      try {
        this.bot = new TelegramBot(this.token, botOptions);
      } catch (err) {
        console.error('Failed to create Telegram bot:', err.message || err);
        return;
      }
    }

    botListeners(this.bot, this.url);
  }
}

module.exports = new Bot();
