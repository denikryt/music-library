# Music Library

A personal music library app with three runtime collections:
- `tracks` for approved tracks
- `albums` for approved albums
- `review` for items that still need review

![Music Library UI](docs/UI.png)

The public UI is read-only across all three collections. The admin account can:
- add and edit tracks
- edit review items
- approve review items into `tracks` or `albums`
- publish approved items to Discord

## Features

- Gallery and table views for tracks, albums, and review items
- Tag-based filtering with color-coded tags
- Auto-scraping of track metadata from YouTube URLs
- Per-item detail screens with shared read-only and admin edit layouts
- Per-track editing: lyrics, notes, album info, Spotify embed
- Review approve flow for promoting queue items into working collections
- Discord publishing with channel/thread tag selection
- Published status tracking
- Session-based admin authentication

## Running locally

Requires Node.js and MongoDB. Create a `.env` file with your MongoDB URI and Discord bot token.

```bash
npm install && cd client && npm install && cd ..

npm run dev      # starts API (port 5000) + frontend (port 5173) concurrently
npm run build    # build frontend for production
npm start        # production mode, serves everything on port 5000
```

## Collection model

The runtime app expects these MongoDB collections:
- `tracks`
- `albums`
- `review`
- `users`
- `sessions`

Migration and audit tooling lives in `scripts/migrations/`. Those scripts are
historical one-time tooling, not part of the normal runtime request path.
