import React, { useRef, useState } from 'react';
import { Upload, X, File } from 'lucide-react';
import { toast } from 'react-hot-toast';

interface FilePickerProps {
  onFilesSelected: (files: File[]) => void;
  maxFiles?: number;
  maxFileSize?: number; // in bytes
  acceptedTypes?: string[];
  disabled?: boolean;
}

export default function FilePicker({
  onFilesSelected,
  maxFiles = 10,
  maxFileSize = parseInt(import.meta.env.VITE_MAX_FILE_SIZE_MB || '100') * 1024 * 1024, // Default 100MB, configurable
  acceptedTypes = [],
  disabled = false,
}: FilePickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);

  const validateFile = (file: File): boolean => {
    if (file.size > maxFileSize) {
      toast.error(`File "${file.name}" is too large. Maximum size is ${formatFileSize(maxFileSize)}`);
      return false;
    }

    if (acceptedTypes.length > 0 && !acceptedTypes.includes(file.type)) {
      toast.error(`File type "${file.type}" is not supported`);
      return false;
    }

    return true;
  };

  const handleFileSelect = (files: FileList | null) => {
    if (!files) return;

    const fileArray = Array.from(files);
    
    if (fileArray.length > maxFiles) {
      toast.error(`Maximum ${maxFiles} files allowed`);
      return;
    }

    const validFiles = fileArray.filter(validateFile);
    setSelectedFiles(validFiles);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    
    if (disabled) return;
    
    const files = e.dataTransfer.files;
    handleFileSelect(files);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!disabled) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileSelect(e.target.files);
  };

  const removeFile = (index: number) => {
    const updatedFiles = selectedFiles.filter((_, i) => i !== index);
    setSelectedFiles(updatedFiles);
  };

  const handleSendFiles = () => {
    if (selectedFiles.length === 0) {
      toast.error('Please select files to send');
      return;
    }
    
    onFilesSelected(selectedFiles);
    setSelectedFiles([]);
    
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="space-y-4">
      {/* Drop Zone */}
      <div
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          isDragOver
            ? 'border-blue-400 bg-blue-50'
            : disabled
            ? 'border-slate-200 bg-slate-50'
            : 'border-slate-300 hover:border-blue-400'
        } ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => !disabled && fileInputRef.current?.click()}
      >
        <Upload className={`w-12 h-12 mx-auto mb-4 ${disabled ? 'text-slate-400' : 'text-slate-500'}`} />
        <p className={`text-lg font-medium mb-2 ${disabled ? 'text-slate-400' : 'text-slate-700'}`}>
          {isDragOver ? 'Drop files here' : 'Choose files or drag and drop'}
        </p>
        <p className={`text-sm ${disabled ? 'text-slate-300' : 'text-slate-500'}`}>
          Maximum {maxFiles} files, up to {formatFileSize(maxFileSize)} each
        </p>
        
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleInputChange}
          accept={acceptedTypes.join(',')}
          disabled={disabled}
        />
      </div>

      {/* Selected Files */}
      {selectedFiles.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-slate-700">Selected Files</h3>
          <div className="space-y-2">
            {selectedFiles.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                className="flex items-center justify-between p-3 bg-slate-50 rounded-lg"
              >
                <div className="flex items-center space-x-3">
                  <File className="w-5 h-5 text-slate-500" />
                  <div>
                    <p className="text-sm font-medium text-slate-900 truncate max-w-xs">
                      {file.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatFileSize(file.size)} • {file.type || 'Unknown type'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFile(index);
                  }}
                  className="p-1 text-slate-400 hover:text-red-500 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
          
          <div className="flex space-x-3">
            <button
              onClick={handleSendFiles}
              disabled={disabled}
              className="btn btn-primary btn-md"
            >
              Send {selectedFiles.length} File{selectedFiles.length !== 1 ? 's' : ''}
            </button>
            <button
              onClick={() => setSelectedFiles([])}
              disabled={disabled}
              className="btn btn-outline btn-md"
            >
              Clear All
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
