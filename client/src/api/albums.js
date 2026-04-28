import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

export const getAlbums = (params) => api.get('/albums', { params })
export const getAlbumById = (id) => api.get(`/albums/${id}`)
export const getAlbumByUrl = (url) => api.get('/albums/by-url', { params: { url } })
export const updateAlbum = (id, data) => api.put(`/albums/${id}`, data)
export const deleteAlbum = (id) => api.delete(`/albums/${id}`)
