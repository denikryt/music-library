import { apiClient } from './http.js'

export const getAlbums = (params) => apiClient.get('/albums', { params })
export const getAlbumById = (id) => apiClient.get(`/albums/${id}`)
export const getAlbumByUrl = (url) => apiClient.get('/albums/by-url', { params: { url } })
export const updateAlbum = (id, data) => apiClient.put(`/albums/${id}`, data)
export const deleteAlbum = (id) => apiClient.delete(`/albums/${id}`)
