# Music Library

A personal music library app. Paste a YouTube link — it scrapes the title, artist, and cover art automatically. Organize tracks with tags, edit metadata, and publish to a Discord forum channel.

## Features

- Gallery and table views for tracks and albums
- Tag-based filtering with color-coded tags
- Auto-scraping of track metadata from YouTube URLs
- Per-track editing: lyrics, notes, album info, Spotify embed
- Discord publishing with channel/thread tag selection
- Published status tracking

## Running locally

Requires Node.js and MongoDB. Create a `.env` file with your MongoDB URI and Discord bot token.

```bash
npm install && cd client && npm install && cd ..

npm run dev      # starts API (port 5000) + frontend (port 5173) concurrently
npm run build    # build frontend for production
npm start        # production mode, serves everything on port 5000
```
