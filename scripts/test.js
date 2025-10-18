const DataBase = require('../src/db/database.js');
db = new DataBase('music');

async function main() {
    await db.connect();

  await db.checkTrackExists('https://youtu.be/H969C3B0gu4?si=zTbTWyYTnKRwE-5y', 'tracks').then((track) => {
    if (track) {
        console.log("Track already exists");
    } else {
        console.log("Track doesn't exist");
    }
}).catch((error) => {
    console.log(error);
});

db.close();

}

main();
