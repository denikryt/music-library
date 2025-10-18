const Tracks = require("../../src/models/track.js");
const mongoose = require("mongoose");
const path = require("path");
const fs = require("fs");
const puppeteer = require("puppeteer");
const youtubeScraper = require("../scraper/youtubeScraperTest.js");
const DataBase = require("../../src/db/database.js");

class formController {
  constructor() {
    this.createNewTrack = this.createNewTrack.bind(this);
    this.all_tracks = this.all_tracks.bind(this);
    this.db = new DataBase('music');
    this.db.connect();
    this.getAllTracks = this.db.getAllTracks.bind(this);
  }

  async all_tracks(req, res) {
    console.log("ALL TRACKS");
    try {
      const tracks = await this.db.getAllTracks("tracks");

      res.render("list_view", {
        body: tracks.reverse(),
      });
    } catch (e) {}
  }

  async songs_render(req, res) {
    try {
      const tracks = await Tracks.find({
        type: { $in: ["track", "Track"] },
      })
        .sort({ name: 1 })
        .lean();
      console.log("TRACKS ", tracks);

      res.render("list_view", {
        title: "Audio",
        isAdd: true,
        tracks,
      });
    } catch (e) {
      console.log(e);
    }
  }

  async artists_render(req, res) {
    try {
      let artists = await Tracks.distinct("artist");
      artists = artists.filter((artist) => artist !== "");
      artists.sort();

      console.log("ARTISTS ", artists);

      res.render("artists_view", {
        title: "Audio",
        isAdd: true,
        artists,
      });
    } catch (e) {
      console.log(e);
    }
  }

  async albums_render(req, res) {
    try {
      const tracks = await Tracks.find({
        type: { $in: ["album", "Album"] },
      })
        .sort({ name: 1 })
        .lean();
      console.log("ALBUMS TRACKS", tracks);

      res.render("albums_view", {
        title: "Audio",
        isAdd: true,
        tracks,
      });
    } catch (e) {
      console.log(e);
    }
  }

  async form_render(req, res) {
    try {
      const id = req.params.id;
      const objectId = mongoose.Types.ObjectId(id);
      const element = await Tracks.findById(objectId);

      res.render("form_view", {
        _id: element._id,
        url: element.url,
        thumbnail: element.thumbnail,
        type: element.type,
        tag: element.tag,
        artist: element.artist,
        album: element.album,
        name: element.name,
      });
      return;
    } catch (e) {
      console.log(e);
    }
  }

  async update(req, res) {
    try {
      console.log("UPDATEING" + req.body.type);
      let element = req.body;
      const { id } = req.params;

      await Tracks.findByIdAndUpdate(id, {
        url: element.url,
        type: element.type,
        tag: element.tag,
        artist: element.artist,
        album: element.album,
        name: element.name,
      });
      res.redirect("/");
    } catch (e) {
      console.log(e);
    }
  }

  async deleteTrack(req, res) {
    const { id } = req.params;

    await Tracks.findByIdAndDelete(id);
    console.log("DELETED");
    res.redirect("/");
  }

  async createNewTrack(req, res) {
    console.log("CREATE NEW TRACK");
    res.send(null)
    return
  }

  async scrapeData(url) {
    const data = youtubeScraper.scrapeData(url)
    return data
  }

  async serveCSS(req, res) {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, "../../public", filename);
    fs.readFile(filePath, (err, data) => {
      if (err) {
        console.error(err);
        return;
      }
      res.setHeader("Content-Type", "text/css");
      res.send(data.toString("utf-8"));
    });
  }

  async serveScripts(req, res) {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, "../../scripts", filename);
    fs.readFile(filePath, (err, data) => {
      if (err) {
        console.error(err);
        return;
      }
      res.setHeader("Content-Type", "text/javascript");
      res.send(data.toString("utf-8"));
    });
  }
}

module.exports = new formController();
