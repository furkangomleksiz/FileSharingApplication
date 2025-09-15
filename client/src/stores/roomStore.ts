import { create } from 'zustand';
import { RoomInfoResponse } from '@/types/api';

interface RoomStore {
  currentRoom: RoomInfoResponse | null;
  participants: RoomInfoResponse['participants'];
  isConnected: boolean;
  connectionState: 'disconnected' | 'connecting' | 'connected' | 'failed';
  
  setRoom: (room: RoomInfoResponse) => void;
  updateParticipants: (participants: RoomInfoResponse['participants']) => void;
  addParticipant: (participant: RoomInfoResponse['participants'][0]) => void;
  removeParticipant: (userId: number) => void;
  setConnectionState: (state: RoomStore['connectionState']) => void;
  leaveRoom: () => void;
}

export const useRoomStore = create<RoomStore>((set, get) => ({
  currentRoom: null,
  participants: [],
  isConnected: false,
  connectionState: 'disconnected',
  
  setRoom: (room) => {
    set({
      currentRoom: room,
      participants: room.participants,
      isConnected: true,
      connectionState: 'connected',
    });
  },
  
  updateParticipants: (participants) => {
    set({ participants });
  },
  
  addParticipant: (participant) => {
    const { participants } = get();
    const exists = participants.find(p => p.id === participant.id);
    if (!exists) {
      set({ participants: [...participants, participant] });
    }
  },
  
  removeParticipant: (userId) => {
    const { participants } = get();
    set({ participants: participants.filter(p => p.id !== userId) });
  },
  
  setConnectionState: (connectionState) => {
    set({ 
      connectionState,
      isConnected: connectionState === 'connected'
    });
  },
  
  leaveRoom: () => {
    set({
      currentRoom: null,
      participants: [],
      isConnected: false,
      connectionState: 'disconnected',
    });
  },
}));
