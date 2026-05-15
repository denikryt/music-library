import { createRouter, createWebHistory } from 'vue-router'
import axios from 'axios'
import ArtistsView from '../views/ArtistsView.vue'
import DiscordPostView from '../views/DiscordPostView.vue'
import GalleryView from '../views/GalleryView.vue'
import EditView from '../views/EditView.vue'
import LoginView from '../views/LoginView.vue'
import TableView from '../views/TableView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/tracks' },
    { path: '/login', component: LoginView, meta: { guestOnly: true } },
    { path: '/admin', redirect: '/tracks' },
    { path: '/tracks', component: GalleryView, props: { type: 'track' } },
    { path: '/albums', component: GalleryView, props: { type: 'album' } },
    { path: '/list/tracks', component: TableView, props: { type: 'track' } },
    { path: '/list/albums', component: TableView, props: { type: 'album' } },
    { path: '/edit/:id', component: EditView, meta: { adminOnly: true } },
    { path: '/post/:id', component: DiscordPostView, meta: { adminOnly: true } },
    { path: '/artists', component: ArtistsView },
  ],
})

/**
 * Keep SPA route access aligned with the backend session state.
 *
 * The client avoids showing protected routes to guests, but the backend still
 * remains the enforcement point for every write action.
 */
router.beforeEach(async (to) => {
  let authenticated = false
  try {
    const { data } = await axios.get('/api/auth/session')
    authenticated = Boolean(data?.authenticated)
  } catch {
    authenticated = false
  }

  if (to.meta?.guestOnly && authenticated) {
    return '/tracks'
  }

  if (to.meta?.adminOnly && !authenticated) {
    return { path: '/login', query: { next: to.fullPath } }
  }

  return true
})

export default router
