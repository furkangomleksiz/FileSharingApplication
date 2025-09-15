import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { Plus, LogOut, Users, Clock } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useTransferStore } from '@/stores/transferStore';
import { apiClient } from '@/services/api';

export default function HomePage() {
  const [isCreateMode, setIsCreateMode] = useState(true);
  const [roomName, setRoomName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  
  const { user, logout } = useAuthStore();
  const { transferHistory } = useTransferStore();
  const navigate = useNavigate();

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const response = await apiClient.createRoom({ name: roomName || undefined });
      toast.success(`Room created! Code: ${response.code}`);
      navigate(`/room/${response.code}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create room');
    } finally {
      setIsLoading(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim()) {
      toast.error('Please enter a room code');
      return;
    }

    setIsLoading(true);
    try {
      await apiClient.joinRoom({ code: roomCode.toUpperCase() });
      navigate(`/room/${roomCode.toUpperCase()}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to join room');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    toast.success('Logged out successfully');
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDuration = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  };

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <h1 className="text-xl font-semibold text-slate-900">File Share</h1>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-slate-600">Welcome, {user?.email}</span>
              <button
                onClick={handleLogout}
                className="btn btn-outline btn-sm"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid md:grid-cols-2 gap-8">
          {/* Room Management */}
          <div className="card">
            <div className="flex items-center mb-6">
              <Users className="w-6 h-6 text-blue-600 mr-2" />
              <h2 className="text-xl font-semibold text-slate-900">Room Management</h2>
            </div>

            {/* Mode Toggle */}
            <div className="flex bg-slate-100 rounded-lg p-1 mb-6">
              <button
                onClick={() => setIsCreateMode(true)}
                className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                  isCreateMode
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Room
              </button>
              <button
                onClick={() => setIsCreateMode(false)}
                className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                  !isCreateMode
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Join Room
              </button>
            </div>

            {/* Create Room Form */}
            {isCreateMode ? (
              <form onSubmit={handleCreateRoom} className="space-y-4">
                <div>
                  <label htmlFor="roomName" className="block text-sm font-medium text-slate-700 mb-2">
                    Room Name (Optional)
                  </label>
                  <input
                    type="text"
                    id="roomName"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    className="input"
                    placeholder="My File Share Room"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn btn-primary btn-lg w-full"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  {isLoading ? 'Creating...' : 'Create Room'}
                </button>
              </form>
            ) : (
              /* Join Room Form */
              <form onSubmit={handleJoinRoom} className="space-y-4">
                <div>
                  <label htmlFor="roomCode" className="block text-sm font-medium text-slate-700 mb-2">
                    Room Code
                  </label>
                  <input
                    type="text"
                    id="roomCode"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    className="input"
                    placeholder="ABC123"
                    maxLength={6}
                    pattern="[A-Z0-9]{6}"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn btn-primary btn-lg w-full"
                >
                  {isLoading ? 'Joining...' : 'Join Room'}
                </button>
              </form>
            )}
          </div>

          {/* Transfer History */}
          <div className="card">
            <div className="flex items-center mb-6">
              <Clock className="w-6 h-6 text-slate-600 mr-2" />
              <h2 className="text-xl font-semibold text-slate-900">Recent Transfers</h2>
            </div>

            {transferHistory.length === 0 ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Clock className="w-8 h-8 text-slate-400" />
                </div>
                <p className="text-slate-500">No transfers yet</p>
                <p className="text-sm text-slate-400 mt-1">
                  Create or join a room to start sharing files
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {transferHistory.map((transfer) => (
                  <div
                    key={transfer.id}
                    className="flex items-center justify-between p-3 bg-slate-50 rounded-lg"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {transfer.filename}
                      </p>
                      <div className="flex items-center space-x-2 text-xs text-slate-500">
                        <span>{formatFileSize(transfer.size)}</span>
                        <span>•</span>
                        <span>{formatDuration(transfer.duration)}</span>
                        <span>•</span>
                        <span className="capitalize">{transfer.direction}</span>
                        {transfer.peerEmail && (
                          <>
                            <span>•</span>
                            <span>{transfer.peerEmail}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                        transfer.success
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {transfer.success ? 'Completed' : 'Failed'}
                      </span>
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                        false
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {'Relay'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Feature Overview */}
        <div className="mt-12 grid md:grid-cols-3 gap-6">
          <div className="text-center p-6">
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mx-auto mb-4">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
            <h3 className="text-lg font-medium text-slate-900 mb-2">Secure Rooms</h3>
            <p className="text-sm text-slate-600">
              Create private rooms with unique codes for secure file sharing
            </p>
          </div>
          
          <div className="text-center p-6">
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-slate-900 mb-2">Lightning Fast</h3>
            <p className="text-sm text-slate-600">
              Direct peer-to-peer transfers with WebRTC for maximum speed
            </p>
          </div>
          
          <div className="text-center p-6">
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-slate-900 mb-2">File Integrity</h3>
            <p className="text-sm text-slate-600">
              SHA-256 verification ensures your files arrive perfectly intact
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
