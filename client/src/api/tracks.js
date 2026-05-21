import { apiClient } from './http.js'

export const getTracks = (params) => apiClient.get('/tracks', { params })
export const getTrackById = (id) => apiClient.get(`/tracks/${id}`)
export const updateTrack = (id, data) => apiClient.put(`/tracks/${id}`, data)
export const deleteTrack = (id) => apiClient.delete(`/tracks/${id}`)
export const createTrack = (url) => apiClient.post('/tracks', { url })
