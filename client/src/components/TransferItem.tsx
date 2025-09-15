import React from 'react';
import { 
  FileText, 
  X, 
  CheckCircle, 
  AlertCircle,
  Clock,
  Server
} from 'lucide-react';
import { FileTransfer, TransferStatus } from '@/types/transfer';

interface TransferItemProps {
  transfer: FileTransfer;
  onCancel: (id: string) => void;
}

export default function TransferItem({ transfer, onCancel }: TransferItemProps) {
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatSpeed = (bytesPerSecond: number): string => {
    return `${formatFileSize(bytesPerSecond)}/s`;
  };

  const formatDuration = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}:${minutes % 60}:${seconds % 60}`;
    } else if (minutes > 0) {
      return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
    } else {
      return `${seconds}s`;
    }
  };

  const getEstimatedTimeRemaining = (): string => {
    if (transfer.speed === 0 || transfer.status !== 'transferring') return 'Unknown';
    
    const remainingBytes = transfer.file.size * (1 - transfer.progress / 100);
    const estimatedMs = (remainingBytes / transfer.speed) * 1000;
    
    return formatDuration(estimatedMs);
  };

  const getStatusIcon = (): React.ReactNode => {
    switch (transfer.status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'failed':
      case 'cancelled':
        return <AlertCircle className="w-5 h-5 text-red-600" />;
      case 'transferring':
        return <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />;
      default:
        return <Clock className="w-5 h-5 text-slate-400" />;
    }
  };

  const getStatusColor = (status: TransferStatus): string => {
    switch (status) {
      case 'completed':
        return 'text-green-600';
      case 'failed':
      case 'cancelled':
        return 'text-red-600';
      case 'transferring':
        return 'text-blue-600';
      default:
        return 'text-slate-500';
    }
  };

  const renderTransferActions = (): React.ReactNode => {
    if (transfer.status === 'completed' || transfer.status === 'failed' || transfer.status === 'cancelled') {
      return null;
    }

    return (
      <button
        onClick={() => onCancel(transfer.id)}
        className="p-1 text-slate-400 hover:text-red-600 transition-colors"
        title="Cancel"
      >
        <X className="w-4 h-4" />
      </button>
    );
  };

  const getDuration = (): number => {
    const endTime = transfer.endTime || new Date();
    return endTime.getTime() - transfer.startTime.getTime();
  };

  return (
    <div className="p-4 bg-white border border-slate-200 rounded-lg shadow-sm">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-start space-x-3">
          <FileText className="w-5 h-5 text-slate-500 mt-0.5" />
          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-medium text-slate-900 truncate">
              {transfer.file.name}
            </h4>
            <div className="flex items-center space-x-2 text-xs text-slate-500 mt-1">
              <span>{formatFileSize(transfer.file.size)}</span>
              <span>•</span>
              <span className="capitalize">{transfer.direction}</span>
              <span>•</span>
              <div className="flex items-center space-x-1">
                <Server className="w-3 h-3" />
                <span>HTTP</span>
              </div>
            </div>
          </div>
        </div>
        
        <div className="flex items-center space-x-3">
          {getStatusIcon()}
          {renderTransferActions()}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-3">
        <div className="progress-bar">
          <div 
            className="progress-fill"
            style={{ width: `${transfer.progress}%` }}
          />
        </div>
      </div>

      {/* Transfer Details */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <div className="flex items-center space-x-4">
          <span className={`font-medium ${getStatusColor(transfer.status)}`}>
            {transfer.status.charAt(0).toUpperCase() + transfer.status.slice(1)}
          </span>
          <span>{Math.round(transfer.progress)}%</span>
          
          {transfer.status === 'transferring' && transfer.speed > 0 && (
            <>
              <span>•</span>
              <span>{formatSpeed(transfer.speed)}</span>
              <span>•</span>
              <span>ETA: {getEstimatedTimeRemaining()}</span>
            </>
          )}
          
          {(transfer.status === 'completed' || transfer.status === 'failed') && (
            <>
              <span>•</span>
              <span>Duration: {formatDuration(getDuration())}</span>
            </>
          )}
        </div>
        
        {transfer.sha256 && (
          <div className="flex items-center space-x-1">
            <CheckCircle className="w-3 h-3 text-green-600" />
            <span className="text-green-600">Verified</span>
          </div>
        )}
      </div>

      {/* Chunk Progress (for debugging) */}
      {transfer.chunks.length > 0 && (
        <div className="mt-3 pt-3 border-t border-slate-100">
          <div className="text-xs text-slate-500 mb-2">
            Chunks: {transfer.chunks.filter(c => c.status === 'sent' || c.status === 'verified').length} / {transfer.chunks.length}
          </div>
          <div className="flex flex-wrap gap-1">
            {transfer.chunks.slice(0, 50).map((chunk, index) => (
              <div
                key={index}
                className={`w-2 h-2 rounded-sm ${
                  chunk.status === 'verified' ? 'bg-green-500' :
                  chunk.status === 'sent' ? 'bg-blue-500' :
                  chunk.status === 'failed' ? 'bg-red-500' :
                  'bg-slate-200'
                }`}
                title={`Chunk ${chunk.seq}: ${chunk.status}`}
              />
            ))}
            {transfer.chunks.length > 50 && (
              <span className="text-xs text-slate-400 ml-2">
                +{transfer.chunks.length - 50} more
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
