import { apiClient, rootClient } from './http.js'

export const getChannels = () => apiClient.get('/discord/channels')
export const getChannelTags = (channelId) => rootClient.get(`/discord/channel/${channelId}/tags`)
export const getThreadTags = (threadId, channelId) =>
  rootClient.get(`/discord/thread/${threadId}/tags`, { params: channelId ? { channelId } : undefined })
export const postMessage = (id, data) => apiClient.post(`/discord/${id}`, data)
