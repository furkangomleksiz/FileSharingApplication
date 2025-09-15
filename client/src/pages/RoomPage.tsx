import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { ArrowLeft, Copy, Users, Send } from 'lucide-react';
import { useRoomStore } from '@/stores/roomStore';
import { useAuthStore } from '@/stores/authStore';
import { useTransferStore } from '@/stores/transferStore';
import { apiClient } from '@/services/api';
import { webSocketService } from '@/services/webSocket';
import { fileTransferService } from '@/services/fileTransfer';
import FilePicker from '@/components/FilePicker';
import TransferItem from '@/components/TransferItem';
import { WebSocketMessage } from '@/types/websocket';

export default function RoomPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  
  const { user } = useAuthStore();
  const { 
    currentRoom, 
    participants, 
    setRoom, 
    leaveRoom,
    setConnectionState,
    addParticipant,
    removeParticipant
  } = useRoomStore();
  const { activeTransfers } = useTransferStore();

  useEffect(() => {
    if (!code) {
      navigate('/');
      return;
    }

    let isComponentMounted = true;
    let cleanupExecuted = false;
    
    const runInitialization = async () => {
      try {
        await initializeRoom();
      } catch (error) {
        if (isComponentMounted) {
          toast.error(error instanceof Error ? error.message : 'Failed to join room');
          navigate('/');
        }
      }
    };
    
    runInitialization();
    
    return () => {
      isComponentMounted = false;
      if (!cleanupExecuted) {
        cleanupExecuted = true;
        cleanup();
      }
    };
  }, [code]);

  const initializeRoom = async () => {
    setConnectionState('connecting');
    
    // Connect to WebSocket
    await webSocketService.connect();
    webSocketService.onMessage(handleWebSocketMessage);
    
    // Join room via API to get the roomId
    const joinResponse = await apiClient.joinRoom({ code: code! });
    
    // Get detailed room info
    const roomInfo = await apiClient.getRoomInfo(joinResponse.roomId);
    setRoom(roomInfo);

    // Join the room via WebSocket
    webSocketService.send({
      type: 'JOIN_ROOM',
      roomId: joinResponse.roomId,
    });

    setConnectionState('connected');
    toast.success(`Joined room ${code}`);
    setIsLoading(false);
  };

  const handleWebSocketMessage = async (message: WebSocketMessage) => {
    console.log('Received WebSocket message:', message);
    
    const activeRoom = currentRoom;
    
    if (!activeRoom && !['PRESENCE', 'TEST', 'FILE_AVAILABLE'].includes(message.type)) {
      console.warn('Received message but no room available:', message);
      return;
    }

    try {
      switch (message.type) {
        case 'PRESENCE':
          if (message.payload.state === 'JOIN') {
            addParticipant({
              id: message.payload.userId,
              email: message.payload.email,
              joinedAt: new Date().toISOString(),
              active: true,
            });
            toast(`${message.payload.email} joined the room`);
          } else {
            removeParticipant(message.payload.userId);
            toast(`${message.payload.email} left the room`);
          }
          break;
          
        case 'TEST':
          console.log('Received TEST message:', message);
          break;
          
          
        case 'FILE_AVAILABLE':
          console.log('File available for download:', message.payload);
          handleFileAvailable(message.payload.ticketId);
          break;
      }
    } catch (error) {
      console.error('Error handling WebSocket message:', error);
    }
  };

  const cleanup = () => {
    webSocketService.disconnect();
    leaveRoom();
  };

  const handleLeaveRoom = async () => {
    if (!currentRoom) return;
    
    try {
      // Send leave message via WebSocket
      webSocketService.send({
        type: 'LEAVE_ROOM',
        roomId: currentRoom.roomId,
      });
    } catch (error) {
      console.error('Error leaving room:', error);
    }
    
    navigate('/');
  };

  const handleFileAvailable = async (ticketId: number) => {
    const startTime = new Date();
    let transferId: string | null = null;
    
    try {
      console.log('Downloading file for ticket:', ticketId);
      toast('File download starting...', { icon: '⬇️' });
      
      const response = await apiClient.downloadFile(ticketId);
      
      if (response.success && response.fileData && response.filename) {
        // Create transfer record for received file
        transferId = `receive-${ticketId}-${Date.now()}`;
        const file = new File([], response.filename, { type: response.mimeType });
        
        const { addTransfer, updateTransfer } = useTransferStore.getState();
        addTransfer({
          id: transferId,
          ticketId,
          file,
          direction: 'receive',
          status: 'transferring',
          progress: 50, // Downloading...
          speed: 0,
          startTime,
          chunks: [],
        });
        
        // Convert base64 to blob and download
        const binaryString = atob(response.fileData);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        
        // Create blob with correct MIME type
        const mimeType = response.mimeType || 'application/octet-stream';
        const blob = new Blob([bytes], { type: mimeType });
        const fileWithData = new File([blob], response.filename, { type: mimeType });
        
        // Update transfer as completed
        updateTransfer(transferId, {
          status: 'completed',
          progress: 100,
          endTime: new Date(),
          file: fileWithData,
        });
        
        // Trigger download
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = response.filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        toast.success(`Downloaded: ${response.filename}`);
      } else {
        if (transferId) {
          useTransferStore.getState().updateTransfer(transferId, {
            status: 'failed',
            endTime: new Date(),
            error: response.error || 'Download failed',
          });
        }
        toast.error('Failed to download file: ' + (response.error || 'Unknown error'));
      }
    } catch (error) {
      if (transferId) {
        useTransferStore.getState().updateTransfer(transferId, {
          status: 'failed',
          endTime: new Date(),
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
      console.error('Error downloading file:', error);
      toast.error('Failed to download file');
    }
  };

  const handleCopyCode = () => {
    if (code) {
      navigator.clipboard.writeText(code);
      toast.success('Room code copied!');
    }
  };

  const handleFileSelect = async (files: File[]) => {
    if (!currentRoom) {
      toast.error('No room available');
      return;
    }

    const otherParticipants = participants.filter(p => p.id !== user?.id);
    if (otherParticipants.length === 0) {
      toast.error('No other participants in room');
      return;
    }

    try {
      for (const file of files) {
        console.log(`Starting file transfer: ${file.name}`);
        await fileTransferService.sendFile(file, currentRoom.roomId);
        toast.success(`Started sending ${file.name}`);
      }
    } catch (error) {
      console.error('File transfer error:', error);
      toast.error('Failed to start file transfer');
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Joining room...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center space-x-4">
            <button
              onClick={handleLeaveRoom}
              className="flex items-center space-x-2 text-slate-600 hover:text-slate-800 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Back</span>
            </button>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Room {code}</h1>
              <p className="text-slate-600">{currentRoom?.name || 'File Sharing Room'}</p>
            </div>
          </div>
          
          <div className="flex items-center space-x-4">
            <button
              onClick={handleCopyCode}
              className="flex items-center space-x-2 px-3 py-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <Copy className="w-4 h-4" />
              <span>Copy Code</span>
            </button>
            <button
              onClick={handleLeaveRoom}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              Leave Room
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Participants */}
            <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
              <div className="flex items-center space-x-2 mb-4">
                <Users className="w-5 h-5 text-slate-600" />
                <h2 className="text-lg font-semibold">
                  Participants ({participants.filter(p => p.id !== user?.id).length + 1})
                </h2>
              </div>
              
              <div className="space-y-2">
                {/* Current user */}
                <div className="flex items-center space-x-3 p-3 bg-blue-50 rounded-lg">
                  <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                    <span className="text-white text-sm font-medium">
                      {user?.email.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <p className="font-medium text-slate-900">{user?.email}</p>
                    <p className="text-sm text-blue-600">You {currentRoom?.owner.id === user?.id ? '(Owner)' : ''}</p>
                  </div>
                </div>
                
                {/* Other participants (exclude current user) */}
                {participants
                  .filter(participant => participant.id !== user?.id)
                  .map((participant) => (
                    <div key={participant.id} className="flex items-center space-x-3 p-3 bg-slate-50 rounded-lg">
                      <div className="w-8 h-8 bg-slate-400 rounded-full flex items-center justify-center">
                        <span className="text-white text-sm font-medium">
                          {participant.email.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium text-slate-900">{participant.email}</p>
                        <p className="text-sm text-slate-500">
                          {currentRoom?.owner.id === participant.id ? 'Owner' : 'Participant'}
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* File Picker */}
            <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
              <div className="flex items-center space-x-2 mb-4">
                <Send className="w-5 h-5 text-slate-600" />
                <h2 className="text-lg font-semibold">Send Files</h2>
              </div>
              
              <FilePicker
                onFilesSelected={handleFileSelect}
                disabled={participants.filter(p => p.id !== user?.id).length === 0}
              />
              
              {participants.filter(p => p.id !== user?.id).length === 0 && (
                <p className="text-sm text-slate-500 mt-4 text-center">
                  Waiting for other participants to join...
                </p>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Transfer Status */}
            <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
              <h3 className="text-lg font-semibold mb-4">File Transfers</h3>
              
              {activeTransfers.length === 0 ? (
                <p className="text-slate-500 text-center py-8">No active transfers</p>
              ) : (
                <div className="space-y-3">
                  {activeTransfers.map((transfer) => (
                    <TransferItem 
                      key={transfer.id} 
                      transfer={transfer} 
                      onCancel={() => fileTransferService.cancelTransfer(transfer.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}