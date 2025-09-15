import { FileTransfer, ChunkData, CHUNK_SIZE } from '@/types/transfer';
import { useTransferStore } from '@/stores/transferStore';
import { webSocketService } from './webSocket';
import { apiClient } from './api';

export class FileTransferService {
  private static instance: FileTransferService;
  
  static getInstance(): FileTransferService {
    if (!FileTransferService.instance) {
      FileTransferService.instance = new FileTransferService();
    }
    return FileTransferService.instance;
  }

  async sendFile(file: File, roomId: number): Promise<string> {
    // Create file ticket
    const ticketResponse = await apiClient.createFileTicket({
      roomId,
      filename: file.name,
      size: file.size,
      mime: file.type,
    });

    // Create transfer record
    const transferId = this.generateTransferId();
    const transfer: FileTransfer = {
      id: transferId,
      ticketId: ticketResponse.ticketId,
      file,
      direction: 'send',
      status: 'pending',
      progress: 0,
      speed: 0,
      startTime: new Date(),
      chunks: [],
    };

    useTransferStore.getState().addTransfer(transfer);

    // Send via HTTP relay (much more reliable than WebSocket)
    await this.sendFileHttp(transferId, file, ticketResponse.ticketId, roomId);

    return transferId;
  }

  private async sendFileHttp(transferId: string, file: File, ticketId: number, roomId: number): Promise<void> {
    const chunks = await this.createChunks(file, ticketId);
    const store = useTransferStore.getState();
    
    store.updateTransfer(transferId, {
      status: 'transferring',
      chunks: chunks.map((_, index) => ({
        seq: index,
        size: chunks[index].data.length,
        status: 'pending',
      })),
    });

    const startTime = Date.now();
    let sentBytes = 0;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      
      try {
        // Send chunk via HTTP API (much more reliable)
        const response = await apiClient.uploadChunk(ticketId, {
          seq: chunk.seq,
          total: chunk.total,
          hash: chunk.hash,
          bytesBase64: this.arrayBufferToBase64(chunk.data),
        });

        if (!response.success) {
          throw new Error(response.error || 'Chunk upload failed');
        }

        sentBytes += chunk.data.length;
        const progress = (sentBytes / file.size) * 100;
        const elapsed = Date.now() - startTime;
        const speed = elapsed > 0 ? (sentBytes / elapsed) * 1000 : 0;

        store.updateTransfer(transferId, {
          progress,
          speed,
        });

        // Update chunk status
        const transfer = store.activeTransfers.find(t => t.id === transferId);
        if (transfer) {
          const updatedChunks = [...transfer.chunks];
          updatedChunks[i] = { ...updatedChunks[i], status: 'sent' };
          store.updateTransfer(transferId, { chunks: updatedChunks });
        }

        console.log(`Successfully uploaded chunk ${i + 1}/${chunks.length} via HTTP`);
        
      } catch (error) {
        console.error(`Failed to upload chunk ${i} via HTTP:`, error);
        
        store.updateTransfer(transferId, {
          status: 'failed',
          endTime: new Date(),
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        
        throw error;
      }
    }

    // Send completion via HTTP
    const finalHash = await this.calculateFileHash(file);
    
    try {
      const response = await apiClient.completeTransfer(ticketId, finalHash);
      
      if (!response.success) {
        throw new Error(response.error || 'Transfer completion failed');
      }

      store.updateTransfer(transferId, {
        status: 'completed',
        progress: 100,
        endTime: new Date(),
        sha256: finalHash,
      });

      // Notify via WebSocket that transfer is complete
      if (webSocketService.isConnected()) {
        webSocketService.send({
          type: 'TRANSFER_COMPLETE',
          roomId,
          payload: { ticketId, finalHash },
        });
      }

    } catch (error) {
      console.error('Failed to complete transfer:', error);
      store.updateTransfer(transferId, {
        status: 'failed',
        endTime: new Date(),
        error: error instanceof Error ? error.message : 'Completion failed',
      });
      throw error;
    }
  }


  private async createChunks(file: File, ticketId: number): Promise<ChunkData[]> {
    const chunks: ChunkData[] = [];
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
    
    for (let i = 0; i < totalChunks; i++) {
      const start = i * CHUNK_SIZE;
      const end = Math.min(start + CHUNK_SIZE, file.size);
      const blob = file.slice(start, end);
      const arrayBuffer = await blob.arrayBuffer();
      const data = new Uint8Array(arrayBuffer);
      const hash = await this.calculateChunkHash(data);
      
      chunks.push({
        ticketId,
        seq: i,
        total: totalChunks,
        hash,
        data,
      });
    }
    
    return chunks;
  }

  private async calculateChunkHash(data: Uint8Array): Promise<string> {
    const hashBuffer = await crypto.subtle.digest('SHA-256', data.buffer as ArrayBuffer);
    return this.arrayBufferToBase64(new Uint8Array(hashBuffer));
  }

  private async calculateFileHash(file: File): Promise<string> {
    const arrayBuffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
    return this.arrayBufferToBase64(new Uint8Array(hashBuffer));
  }

  private arrayBufferToBase64(buffer: Uint8Array): string {
    let binary = '';
    for (let i = 0; i < buffer.byteLength; i++) {
      binary += String.fromCharCode(buffer[i]);
    }
    return btoa(binary);
  }

  private generateTransferId(): string {
    return `transfer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }



  cancelTransfer(transferId: string): void {
    useTransferStore.getState().updateTransfer(transferId, {
      status: 'cancelled',
      endTime: new Date(),
    });
  }
}

export const fileTransferService = FileTransferService.getInstance();
