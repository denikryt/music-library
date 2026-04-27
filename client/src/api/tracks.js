import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

export const getTracks = (params) => api.get('/tracks', { params })
export const getTrackById = (id) => api.get(`/tracks/${id}`)
export const updateTrack = (id, data) => api.put(`/tracks/${id}`, data)
export const deleteTrack = (id) => api.delete(`/tracks/${id}`)
export const createTrack = (url) => api.post('/tracks', { url })
