const DataBase = require('../src/db/database.js');
const db = new DataBase('music');
const fs = require('fs');

async function main() {
    await db.connect();
    const tracks = await db.getAllTracks('tracks');
    console.log(tracks);
    await db.close();
    await saveToFile('output.json', tracks);
}
//function to save to json file with readable format
async function saveToFile(fileName, data) {
    try {
        await fs.writeFile(fileName, JSON.stringify(data, null, 2), (err) => {
            if (err) {
                console.error('Error writing to file:', err);
                return;
            }
            console.log('Data saved to file:', fileName);
        });
    }
    catch (error) {
        console.error('Error saving to file:', error);
    }
}

main()
