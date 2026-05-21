import { apiClient, rootClient } from './http.js'

export const getChannels = () => apiClient.get('/discord/channels')
export const getChannelTags = (channelId) => rootClient.get(`/discord/channel/${channelId}/tags`)
export const getThreadTags = (threadId, channelId) =>
  rootClient.get(`/discord/thread/${threadId}/tags`, { params: channelId ? { channelId } : undefined })
export const postMessage = (id, data) => {
  const collection = typeof data?.collection === 'string' ? data.collection : 'track'
  const payload = { ...data }
  delete payload.collection
  return apiClient.post(`/discord/${collection}/${id}`, payload)
}
