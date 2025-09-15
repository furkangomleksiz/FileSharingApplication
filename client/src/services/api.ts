import { 
  RegisterRequest, 
  LoginRequest, 
  LoginResponse,
  CreateRoomRequest,
  CreateRoomResponse,
  JoinRoomRequest,
  JoinRoomResponse,
  RoomInfoResponse,
  FileTicketRequest,
  FileTicketResponse
} from '@/types/api';

class ApiClient {
  private baseUrl: string;
  private token: string | null = null;

  constructor() {
    this.baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080';
  }

  setToken(token: string | null) {
    this.token = token;
  }

  private async fetchJson<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      // Only redirect to login if this is an authenticated request that failed
      // (i.e., we had a token but it was invalid/expired)
      // Don't redirect for login/register endpoints
      const isAuthEndpoint = endpoint.includes('/api/auth/');
      
      if (!isAuthEndpoint && this.token) {
        // Token expired or invalid for protected endpoint
        this.token = null;
        window.location.href = '/login';
        throw new Error('Session expired. Please log in again.');
      }
    }

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new Error(
        errorData?.message || `HTTP ${response.status}: ${response.statusText}`
      );
    }

    // Handle 204 No Content
    if (response.status === 204) {
      return {} as T;
    }

    return response.json();
  }

  // Auth endpoints
  async register(data: RegisterRequest): Promise<void> {
    await this.fetchJson('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async login(data: LoginRequest): Promise<LoginResponse> {
    const response = await this.fetchJson<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    
    this.setToken(response.accessToken);
    return response;
  }

  // Room endpoints
  async createRoom(data: CreateRoomRequest): Promise<CreateRoomResponse> {
    return this.fetchJson<CreateRoomResponse>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async joinRoom(data: JoinRoomRequest): Promise<JoinRoomResponse> {
    return this.fetchJson<JoinRoomResponse>('/api/rooms/join', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getRoomInfo(roomId: number): Promise<RoomInfoResponse> {
    return this.fetchJson<RoomInfoResponse>(`/api/rooms/${roomId}`);
  }

  async leaveRoom(roomId: number): Promise<void> {
    await this.fetchJson(`/api/rooms/${roomId}/leave`, {
      method: 'POST',
    });
  }

  // File endpoints
  async createFileTicket(data: FileTicketRequest): Promise<FileTicketResponse> {
    return this.fetchJson<FileTicketResponse>('/api/files/ticket', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async uploadChunk(ticketId: number, chunkData: {
    seq: number;
    total: number;
    hash: string;
    bytesBase64: string;
  }): Promise<{ success: boolean; error?: string }> {
    return this.fetchJson<{ success: boolean; error?: string }>(`/api/files/chunks/${ticketId}`, {
      method: 'POST',
      body: JSON.stringify(chunkData),
    });
  }

  async completeTransfer(ticketId: number, finalHash: string): Promise<{ success: boolean; error?: string }> {
    return this.fetchJson<{ success: boolean; error?: string }>(`/api/files/complete/${ticketId}`, {
      method: 'POST',
      body: JSON.stringify({ finalHash }),
    });
  }

  async downloadFile(ticketId: number): Promise<{ 
    success: boolean; 
    fileData?: string; 
    filename?: string;
    mimeType?: string;
    size?: number;
    error?: string 
  }> {
    return this.fetchJson<{ 
      success: boolean; 
      fileData?: string; 
      filename?: string;
      mimeType?: string;
      size?: number;
      error?: string 
    }>(`/api/files/download/${ticketId}`);
  }
}

export const apiClient = new ApiClient();
