import { defineStore } from 'pinia'
import api from '../api/axios'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem('lf_token') || '',
    user: JSON.parse(localStorage.getItem('lf_user') || 'null')
  }),
  getters: {
    isAuthenticated: (state) => Boolean(state.token && state.user),
    role: (state) => state.user?.role || 'guest',
    isStaffOrAbove: (state) => ['SuperAdmin', 'Admin', 'staff'].includes(state.user?.role),
    isAdminOrAbove: (state) => ['SuperAdmin', 'Admin'].includes(state.user?.role),
    isSuperAdmin: (state) => state.user?.role === 'SuperAdmin'
  },
  actions: {
    async login(username, password) {
      const res = await api.post('/auth/login', { username, password })
      this.token = res.data.token
      this.user = res.data.user
      localStorage.setItem('lf_token', this.token)
      localStorage.setItem('lf_user', JSON.stringify(this.user))
      return res.data
    },
    async register(payload) {
      const res = await api.post('/auth/register', payload)
      return res.data
    },
    async registerAdmin(payload) {
      const res = await api.post('/auth/register-admin', payload)
      return res.data
    },
    async fetchMe() {
      if (!this.token) return
      try {
        const res = await api.get('/auth/me')
        this.user = res.data.user
        localStorage.setItem('lf_user', JSON.stringify(this.user))
      } catch (err) {
        this.logout()
      }
    },
    updateUserLocal(user) {
      this.user = user
      localStorage.setItem('lf_user', JSON.stringify(user))
    },
    logout() {
      this.token = ''
      this.user = null
      localStorage.removeItem('lf_token')
      localStorage.removeItem('lf_user')
    }
  }
})