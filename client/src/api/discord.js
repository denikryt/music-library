import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

export const getChannels = () => api.get('/discord/channels')
export const postMessage = (id, data) => api.post(`/discord/${id}`, data)
