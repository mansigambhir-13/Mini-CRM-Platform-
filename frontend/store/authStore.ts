import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import axios from 'axios'
import { API_URL, ENDPOINTS } from '@/lib/config'

interface User {
  id: string
  name: string
  email: string
  avatar?: string
  role: string
}

interface AuthState {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  loginWithGoogle: () => void
  logout: () => void
  checkAuth: () => Promise<void>
  setAuth: (user: User, token: string) => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email: string, password: string) => {
        set({ isLoading: true })
        try {
          const response = await axios.post(`${API_URL}${ENDPOINTS.LOGIN}`, {
            email,
            password,
          })
          const { user, token } = response.data
          set({
            user: user,
            token,
            isAuthenticated: true,
            isLoading: false,
          })
          
          // Set default axios header
          axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
        } catch (error) {
          set({ isLoading: false })
          throw error
        }
      },

      register: async (name: string, email: string, password: string) => {
        set({ isLoading: true })
        try {
          const response = await axios.post(`${API_URL}${ENDPOINTS.REGISTER}`, {
            name,
            email,
            password,
          })
          const { user, token } = response.data
          set({
            user: user,
            token,
            isAuthenticated: true,
            isLoading: false,
          })
          
          // Set default axios header
          axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
        } catch (error) {
          set({ isLoading: false })
          throw error
        }
      },

      loginWithGoogle: () => {
        window.location.href = `${API_URL}${ENDPOINTS.GOOGLE_AUTH}`
      },

      logout: () => {
        set({
          user: null,
          token: null,
          isAuthenticated: false,
        })
        delete axios.defaults.headers.common['Authorization']
        
        // Call logout endpoint
        axios.post(`${API_URL}${ENDPOINTS.LOGOUT}`).catch(() => {})
      },

      checkAuth: async () => {
        const token = get().token
        if (!token) {
          set({ isAuthenticated: false })
          return
        }

        try {
          const response = await axios.get(`${API_URL}${ENDPOINTS.ME}`, {
            headers: { Authorization: `Bearer ${token}` },
          })
          set({
            user: response.data.user,
            isAuthenticated: true,
          })
        } catch (error) {
          set({
            user: null,
            token: null,
            isAuthenticated: false,
          })
        }
      },

      setAuth: (user: User, token: string) => {
        set({
          user,
          token,
          isAuthenticated: true,
        })
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`
      },
    }),
    {
      name: 'auth-storage',
    }
  )
)