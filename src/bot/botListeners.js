const axios = require("axios");

const botListeners = (bot, appURL) => {
  bot.on("message", async (message) => {
    // handle message event
    bot.sendMessage(183278535, `@${message.from.username}\n${message.text}`);
  });


  bot.on("channel_post", async (channelPost) => {
    // handle channel post event
    let message = channelPost;
    let messageText = message.text;
    const myID = 183278535;
    const myChannelID = -1001830200744;

    const youtubeLink = /^(https?:\/\/)?(www\.)?(youtube\.com\/|youtu\.be\/)/;

    let text;

    if (channelPost.chat.id === myChannelID) {
      if (youtubeLink.test(messageText)) {
      
        const track = await postNewTrack(messageText, appURL);
        console.log("track", track);
        return

        if (track) {
          const inlineKeyboard = {
            inline_keyboard: [[{ text: "\u0421\u0421\u044b\u043b\u043a\u0430", url: `${track.url}` }]],
          };
          text = `\u0417\u0430\u0433\u0440\u0443\u0436\u0435\u043d\u043e!\n${track.name}\n${track.thumbnail}`;

          bot.sendMessage(183278535, text, {
            reply_markup: inlineKeyboard,
          });
        } else {
          text = `\u041d\u0435 \u043f\u043e\u043b\u0443\u0447\u0438\u043b\u043e\u0441\u044c \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044c!\n${messageText}`;
          bot.sendMessage(183278535, text);
        }
      } else {
        text = `\u042f \u043f\u043e\u043d\u0438\u043c\u0430\u044e \u0442\u043e\u043b\u044c\u043a\u043e \u0441\u0441\u044b\u043b\u043a\u0438 \u0441 \u044e\u0442\u0443\u0431\u0430!`;
        bot.sendMessage(183278535, text);
      }
    }
  });
};

async function postNewTrack(url, appURL) {
  try {
    const response = await axios.post(
      `${appURL}/add/${encodeURIComponent(url)}`
    );
    return
    console.log("responseDATA", response.data);
    return response.data;
  } catch (error) {
    console.error(error);
    return false;
  }
}

module.exports = botListeners;
