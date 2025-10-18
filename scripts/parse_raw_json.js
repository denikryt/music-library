const fs = require('fs'); // модуль для работы с файловой системой
const scraper = require("../src/scraper/youtubeScraperTest.js");
const DataBase = require('../src/db/database.js');
// const { db } = require('../src/controllers/controller.js');

db = new DataBase('music');

// Загрузка данных из файла result.json
const rawData = fs.readFileSync('../result.json');
const data = JSON.parse(rawData);
const fileName = 'output.txt';

function mapMessageLinks(messages) {
  const idLinkMap = {};

  messages.forEach(message => {
    let link = '';
    if (message.text) {
      if (Array.isArray(message.text)) {
        message.text.forEach(textElement => {
          if (textElement.type === 'link') {
            link = textElement.text;
          }
        });
      } else if (message.text.type === 'link') {
        link = message.text.text;
      }
    }
    idLinkMap[message.id.toString()] = link;
  });

  return idLinkMap;
}

const messages = data.messages || [];
const idLinkMap = mapMessageLinks(messages);

const failed_links = []
const succeeded_links = []
const tracks = []
let ok

async function main(){
  await scraper.runBrowser()
  await db.connect();
  console.log('idLinkMap: ', idLinkMap)
  for (const messageId in idLinkMap) {
    console.log('messageId: ', messageId)
    console.log('idLinkMap[messageId]: ', idLinkMap[messageId])
    if (!await db.checkTrackExists(idLinkMap[messageId], 'tracks')) {
      console.log(`---------------\n${messageId.padEnd(5)}: ${idLinkMap[messageId]}`);
      trackInfo = await scraper.scrapeData(idLinkMap[messageId])
      
      if (!trackInfo) {
        console.log('FAILED')
        failed_links.push(idLinkMap[messageId])
      } else {
        succeeded_links.push(idLinkMap[messageId])
        tracks.push(trackInfo)
        }
    } else {
      console.log(`Track already exists: ${idLinkMap[messageId]}`)
    }
  }
  writeToFile(failed_links, '../failed links.txt')
  writeToFile(succeeded_links, '../succeeded links.txt')
  writeToJSON(tracks)
  await scraper.browser.close()
  db.close()
}

function writeToJSON(data){
  const jsonData = JSON.stringify(data, null, 2);
  const filePath = '../tracks.json';

  fs.writeFile(filePath, jsonData, 'utf8', (err) => {
    if (err) {
      console.error('Ошибка записи файла:', err);
      return;
    }
    console.log('Данные успешно сохранены в файл:', filePath);
  });
}

function writeToFile(array, filename) {
  const dataToWrite = array.join('\n');

  fs.writeFile(filename, dataToWrite, { flag: 'w' }, err => {
    if (err) {
      console.error('Произошла ошибка при записи в файл:', err);
    } else {
      console.log(`Данные успешно записаны в файл '${filename}'.`);
    }
  });
  };

main()
