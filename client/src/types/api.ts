// Auth Types
export interface RegisterRequest {
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  user: {
    id: number;
    email: string;
  };
}

// Room Types
export interface CreateRoomRequest {
  name?: string;
}

export interface CreateRoomResponse {
  roomId: number;
  code: string;
}

export interface JoinRoomRequest {
  code: string;
}

export interface JoinRoomResponse {
  roomId: number;
  code: string;
}

export interface RoomInfoResponse {
  roomId: number;
  code: string;
  name?: string;
  createdAt: string;
  active: boolean;
  owner: {
    id: number;
    email: string;
  };
  participants: Array<{
    id: number;
    email: string;
    joinedAt: string;
    active: boolean;
  }>;
}

// File Types
export interface FileTicketRequest {
  roomId: number;
  filename: string;
  size: number;
  mime: string;
}

export interface FileTicketResponse {
  ticketId: number;
}
