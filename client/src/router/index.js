import { createRouter, createWebHistory } from 'vue-router'
import ArtistsView from '../views/ArtistsView.vue'
import DiscordPostView from '../views/DiscordPostView.vue'
import GalleryView from '../views/GalleryView.vue'
import EditView from '../views/EditView.vue'
import LoginView from '../views/LoginView.vue'
import TableView from '../views/TableView.vue'
import { createAuthRouteGuard } from '../utils/authRouteGuard.js'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/tracks' },
    { path: '/login', component: LoginView, meta: { guestOnly: true } },
    { path: '/admin', redirect: '/tracks' },
    { path: '/tracks', component: GalleryView, props: { type: 'track' } },
    { path: '/albums', component: GalleryView, props: { type: 'album' } },
    { path: '/review', component: GalleryView, props: { type: 'review' } },
    { path: '/list/tracks', component: TableView, props: { type: 'track' } },
    { path: '/list/albums', component: TableView, props: { type: 'album' } },
    { path: '/list/review', component: TableView, props: { type: 'review' } },
    { path: '/view/:collection/:id', component: EditView, props: (route) => ({ readOnly: true, collection: route.params.collection }) },
    { path: '/edit/:collection/:id', component: EditView, props: (route) => ({ readOnly: false, collection: route.params.collection }), meta: { adminOnly: true } },
    { path: '/review/:id', component: EditView, props: { readOnly: false, collection: 'review' } },
    { path: '/post/:collection/:id', component: DiscordPostView, props: (route) => ({ collection: route.params.collection }), meta: { adminOnly: true } },
    { path: '/artists', component: ArtistsView },
  ],
})

/**
 * Keep SPA route access aligned with the backend session state.
 *
 * The guard hydrates auth once and then reuses the cached state so navigation
 * does not flip between guest/admin because of repeated session checks.
 */
router.beforeEach(createAuthRouteGuard())

export default router
