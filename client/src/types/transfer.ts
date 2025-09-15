export interface FileTransfer {
  id: string;
  ticketId?: number;
  file: File;
  direction: 'send' | 'receive';
  status: TransferStatus;
  progress: number;
  speed: number; // bytes per second
  startTime: Date;
  endTime?: Date;
  error?: string;
  sha256?: string;
  chunks: ChunkState[];
}

export type TransferStatus = 
  | 'pending'
  | 'transferring'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface ChunkState {
  seq: number;
  size: number;
  status: 'pending' | 'sent' | 'verified' | 'failed';
}

export interface TransferHistory {
  id: string;
  filename: string;
  size: number;
  direction: 'send' | 'receive';
  success: boolean;
  duration: number; // milliseconds
  timestamp: Date;
  transferType: 'relay';
  peerEmail?: string;
}


// Chunk processing
export interface ChunkData {
  ticketId: number;
  seq: number;
  total: number;
  hash: string;
  data: Uint8Array;
}

export const CHUNK_SIZE = 8 * 1024; // 8KB - Drastically reduced to ensure JSON messages stay under 15KB
