import * as tracksApi from '../api/tracks.js'
import * as albumsApi from '../api/albums.js'
import * as reviewApi from '../api/review.js'

/**
 * Static collection definitions shared across client routing, data loading, and
 * mutation orchestration.
 *
 * The registry is intentionally explicit: every collection declares its own
 * API and path contract so views stop branching on ad hoc string checks.
 */
export const COLLECTION_DEFINITIONS = {
  track: {
    type: 'track',
    detailRoutes: {
      guest: (id) => `/view/track/${id}`,
      admin: (id) => `/edit/track/${id}`,
    },
    postRoute: (id) => `/post/track/${id}`,
    fetchItemById: (id) => tracksApi.getTrackById(id),
    updateItem: (id, data) => tracksApi.updateTrack(id, data),
    deleteItem: (id) => tracksApi.deleteTrack(id),
  },
  album: {
    type: 'album',
    detailRoutes: {
      guest: (id) => `/view/album/${id}`,
      admin: (id) => `/edit/album/${id}`,
    },
    postRoute: (id) => `/post/album/${id}`,
    fetchItemById: (id) => albumsApi.getAlbumById(id),
    updateItem: (id, data) => albumsApi.updateAlbum(id, data),
    deleteItem: (id) => albumsApi.deleteAlbum(id),
  },
  review: {
    type: 'review',
    detailRoutes: {
      guest: (id) => `/review/${id}`,
      admin: (id) => `/review/${id}`,
    },
    fetchItemById: (id) => reviewApi.getReviewItemById(id),
    updateItem: (id, data) => reviewApi.updateReviewItem(id, data),
  },
}

/**
 * Normalize one collection string to a known collection key.
 */
export function normalizeCollectionType(collection) {
  return COLLECTION_DEFINITIONS[collection] ? collection : 'track'
}

/**
 * Resolve one collection definition for runtime callers.
 */
export function getCollectionDefinition(collection) {
  return COLLECTION_DEFINITIONS[normalizeCollectionType(collection)]
}

/**
 * Build one runtime registry over the active Pinia stores.
 */
export function createCollectionRegistry({ tracksStore, albumsStore, reviewStore }) {
  return {
    track: {
      store: tracksStore,
      fetch() {
        return tracksStore.fetchTracks('track')
      },
      toggleTag(tag) {
        tracksStore.toggleSelectedTag(tag)
      },
      resetPage() {
        tracksStore.page = 1
      },
    },
    album: {
      store: albumsStore,
      fetch() {
        return albumsStore.fetchAlbums()
      },
      toggleTag(tag) {
        albumsStore.toggleSelectedTag(tag)
      },
      resetPage() {
        albumsStore.page = 1
      },
    },
    review: {
      store: reviewStore,
      fetch() {
        return reviewStore.fetchReview()
      },
      toggleTag(tag) {
        reviewStore.toggleSelectedTag(tag)
      },
      resetPage() {
        reviewStore.page = 1
      },
    },
  }
}
