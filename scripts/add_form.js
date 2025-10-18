const mongoose = require("mongoose");
const fs = require("fs");
const DataBase = require("../src/db/database.js");
require('dotenv').config();

// Read the JSON file
fs.readFile("../tracks.json", "utf8", async (err, data) => {
  if (err) {
    console.error("Error reading file:", err);
    return;
  }
  const db = new DataBase('music')
  await db.connect();
  // await db.dropCollection('tracks');

  try {
    const tracksData = JSON.parse(data);

    for (let element of tracksData) {
        console.log(element)
        await db.createNewTrack(element);
        console.log("Track saved:", element.name);
    }
    await db.close() // Close the connection after saving

  } catch (error) {
    console.error("Error parsing JSON or saving tracks:", error);
    await db.close(); // Close the connection in case of error
      }
    });
$(document).ready(function () {
  function addData() {
    var inputData = $("#input-field").val();
    if (inputData) {
      var encodedData = encodeURIComponent(inputData);
      $.post("/add/" + encodedData, function () {
        console.log("DATA", inputData, encodedData);
        // Success callback
        alert("Data added successfully!");
        // window.location.href = "/update";
      }).fail(function () {
        console.log("inputData", inputData);
        // Error callback
        alert("Error adding data!");
        // window.location.href = "/";
      });
    } else {
      alert("Please enter some data!");
    }
  }

  $("#add-link").click(function (event) {
    event.preventDefault();
    addData();
  });

  $("#input-field").keyup(function (event) {
    if (event.keyCode === 13) {
      addData();
    }
  });
});
