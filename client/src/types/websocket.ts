// WebSocket Message Types
export type WebSocketMessage =
  | JoinRoomMessage
  | LeaveRoomMessage
  | PresenceMessage
  | TransferCompleteMessage
  | FileAvailableMessage
  | PingMessage
  | TestMessage;

export interface BaseMessage {
  type: string;
  roomId: number | null;
}

export interface JoinRoomMessage extends BaseMessage {
  type: 'JOIN_ROOM';
}

export interface LeaveRoomMessage extends BaseMessage {
  type: 'LEAVE_ROOM';
}

export interface PresenceMessage extends BaseMessage {
  type: 'PRESENCE';
  payload: {
    userId: number;
    email: string;
    state: 'JOIN' | 'LEAVE';
  };
}


export interface TransferCompleteMessage extends BaseMessage {
  type: 'TRANSFER_COMPLETE';
  payload: {
    ticketId: number;
    finalHash: string;
  };
}

export interface FileAvailableMessage extends BaseMessage {
  type: 'FILE_AVAILABLE';
  payload: {
    ticketId: number;
    senderUserId: number;
  };
}

export interface PingMessage extends BaseMessage {
  type: 'PING';
  roomId: null;
}

export interface TestMessage extends BaseMessage {
  type: 'TEST';
  payload?: any;
}
