import { createRouter, createWebHistory } from 'vue-router'
import GalleryView from '../views/GalleryView.vue'
import TableView from '../views/TableView.vue'
import EditView from '../views/EditView.vue'
import DiscordPostView from '../views/DiscordPostView.vue'
import ArtistsView from '../views/ArtistsView.vue'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/tracks' },
    { path: '/tracks', component: GalleryView, props: { type: 'track' } },
    { path: '/albums', component: GalleryView, props: { type: 'album' } },
    { path: '/list/tracks', component: TableView, props: { type: 'track' } },
    { path: '/list/albums', component: TableView, props: { type: 'album' } },
    { path: '/edit/:id', component: EditView },
    { path: '/post/:id', component: DiscordPostView },
    { path: '/artists', component: ArtistsView },
  ],
})
