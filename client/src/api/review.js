import { apiClient } from './http.js'

/**
 * Review queue API bindings.
 *
 * Stage 2 keeps review traffic explicit so the client can distinguish
 * collection-specific editing and approval flows from tracks/albums runtime.
 */
export const getReview = (params) => apiClient.get('/review', { params })
export const getReviewItemById = (id) => apiClient.get(`/review/${id}`)
export const updateReviewItem = (id, data) => apiClient.put(`/review/${id}`, data)
export const approveReviewAsTrack = (id) => apiClient.post(`/review/${id}/approve-track`)
export const approveReviewAsAlbum = (id) => apiClient.post(`/review/${id}/approve-album`)
