import { create } from 'zustand';
import { FileTransfer, TransferHistory } from '@/types/transfer';

interface TransferStore {
  activeTransfers: FileTransfer[];
  transferHistory: TransferHistory[];
  
  addTransfer: (transfer: FileTransfer) => void;
  updateTransfer: (id: string, updates: Partial<FileTransfer>) => void;
  removeTransfer: (id: string) => void;
  addToHistory: (historyItem: TransferHistory) => void;
  clearHistory: () => void;
  
  // Progress tracking
  getTotalProgress: () => number;
  getActiveTransfersCount: () => number;
}

export const useTransferStore = create<TransferStore>((set, get) => ({
  activeTransfers: [],
  transferHistory: [],
  
  addTransfer: (transfer) => {
    set((state) => ({
      activeTransfers: [...state.activeTransfers, transfer],
    }));
  },
  
  updateTransfer: (id, updates) => {
    set((state) => {
      const updatedTransfers = state.activeTransfers.map((transfer) =>
        transfer.id === id ? { ...transfer, ...updates } : transfer
      );
      
      // Auto-move completed/failed transfers to history
      const completedTransfer = updatedTransfers.find(
        t => t.id === id && (t.status === 'completed' || t.status === 'failed')
      );
      
      if (completedTransfer && !state.transferHistory.find(h => h.id === id)) {
        const historyItem: TransferHistory = {
          id: completedTransfer.id,
          filename: completedTransfer.file.name,
          size: completedTransfer.file.size,
          direction: completedTransfer.direction,
          success: completedTransfer.status === 'completed',
          duration: completedTransfer.endTime ? 
            completedTransfer.endTime.getTime() - completedTransfer.startTime.getTime() : 0,
          timestamp: completedTransfer.endTime || new Date(),
          transferType: 'relay',
          peerEmail: undefined, // Could be enhanced later
        };
        
        // Add to history and remove from active transfers
        return {
          activeTransfers: updatedTransfers.filter(t => t.id !== id),
          transferHistory: [historyItem, ...state.transferHistory.slice(0, 9)],
        };
      }
      
      return { activeTransfers: updatedTransfers };
    });
  },
  
  removeTransfer: (id) => {
    set((state) => ({
      activeTransfers: state.activeTransfers.filter((transfer) => transfer.id !== id),
    }));
  },
  
  addToHistory: (historyItem) => {
    set((state) => ({
      transferHistory: [historyItem, ...state.transferHistory.slice(0, 9)], // Keep last 10
    }));
  },
  
  clearHistory: () => {
    set({ transferHistory: [] });
  },
  
  getTotalProgress: () => {
    const { activeTransfers } = get();
    if (activeTransfers.length === 0) return 0;
    
    const totalProgress = activeTransfers.reduce((sum, transfer) => sum + transfer.progress, 0);
    return totalProgress / activeTransfers.length;
  },
  
  getActiveTransfersCount: () => {
    const { activeTransfers } = get();
    return activeTransfers.filter(t => 
      t.status === 'transferring'
    ).length;
  },
}));
