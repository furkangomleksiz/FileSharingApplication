import { create } from 'zustand';
import { LoginResponse } from '@/types/api';
import { apiClient } from '@/services/api';

interface AuthStore {
  token: string | null;
  user: LoginResponse['user'] | null;
  isAuthenticated: boolean;
  setAuth: (data: LoginResponse) => void;
  logout: () => void;
  isLoading: boolean;
  setLoading: (loading: boolean) => void;
}

const storedToken = localStorage.getItem('auth_token');
if (storedToken) {
  apiClient.setToken(storedToken);
}

export const useAuthStore = create<AuthStore>((set) => ({
  token: storedToken,
  user: localStorage.getItem('auth_user') ? JSON.parse(localStorage.getItem('auth_user')!) : null,
  isAuthenticated: !!storedToken,
  isLoading: false,
  
  setAuth: (data) => {
    console.log('Setting auth data:', data);
    apiClient.setToken(data.accessToken);
    localStorage.setItem('auth_token', data.accessToken);
    localStorage.setItem('auth_user', JSON.stringify(data.user));
    set({
      token: data.accessToken,
      user: data.user,
      isAuthenticated: true,
    });
  },
  
  logout: () => {
    console.log('Logging out user');
    apiClient.setToken(null);
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    set({
      token: null,
      user: null,
      isAuthenticated: false,
    });
  },
  
  setLoading: (loading) => {
    set({ isLoading: loading });
  },
}));
