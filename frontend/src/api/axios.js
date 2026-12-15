import axios from 'axios'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5050/api'
export const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api$/, '')

const api = axios.create({
  baseURL: API_BASE_URL
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('lf_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export function getImageUrl(path) {
  if (!path) return null
  if (path.startsWith('http') || path.startsWith('data:image')) return path
  return `${BACKEND_ORIGIN}${path}`
}

export default api
