import axios from 'axios'

const api = axios.create({ baseURL: '/api' })
const root = axios.create({ baseURL: '/' })

export const getChannels = () => api.get('/discord/channels')
export const getChannelTags = (channelId) => root.get(`/discord/channel/${channelId}/tags`)
export const getThreadTags = (threadId, channelId) =>
  root.get(`/discord/thread/${threadId}/tags`, { params: channelId ? { channelId } : undefined })
export const postMessage = (id, data) => api.post(`/discord/${id}`, data)
