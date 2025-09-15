import { WebSocketMessage } from '@/types/websocket';
import { useAuthStore } from '@/stores/authStore';

export class WebSocketService {
  private ws: WebSocket | null = null;
  private wsUrl: string;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectInterval = 3000;
  private messageHandlers: ((message: WebSocketMessage) => void)[] = [];
  private connectionHandlers: ((connected: boolean) => void)[] = [];
  private keepAliveInterval: NodeJS.Timeout | null = null;
  private lastActivity = Date.now();

  constructor() {
    this.wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:8080/ws';
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      // If already connected, resolve immediately
      if (this.isConnected()) {
        console.log('WebSocket already connected');
        resolve();
        return;
      }

      // If connecting, wait for existing connection
      if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
        console.log('WebSocket already connecting, waiting...');
        this.ws.addEventListener('open', () => {
          console.log('WebSocket connection completed');
          resolve();
        });
        this.ws.addEventListener('error', (error) => {
          console.error('WebSocket connection failed while waiting:', error);
          reject(error);
        });
        return;
      }

      const token = useAuthStore.getState().token;
      const user = useAuthStore.getState().user;
      console.log('WebSocket connecting with token:', token ? 'present' : 'missing', 'user:', user?.email);
      
      if (!token) {
        reject(new Error('No authentication token'));
        return;
      }

      try {
        // Close existing connection if any
        if (this.ws) {
          this.ws.close();
        }

        console.log('Connecting to WebSocket:', `${this.wsUrl}?token=${token.substring(0, 20)}...`);
        this.ws = new WebSocket(`${this.wsUrl}?token=${token}`);
        
        this.ws.onopen = () => {
          console.log('WebSocket connected');
          this.reconnectAttempts = 0;
          this.lastActivity = Date.now();
          this.startKeepAlive();
          this.notifyConnectionHandlers(true);
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            this.lastActivity = Date.now();
            console.log('Raw WebSocket message received:', event.data);
            const message: WebSocketMessage = JSON.parse(event.data);
            console.log('Parsed WebSocket message:', message);
            this.notifyMessageHandlers(message);
          } catch (error) {
            console.error('Failed to parse WebSocket message:', error, 'Raw data:', event.data);
          }
        };

        this.ws.onclose = (event) => {
          console.log('WebSocket disconnected:', event.code, event.reason);
          this.stopKeepAlive();
          this.notifyConnectionHandlers(false);
          
          // Log specific close codes for debugging
          if (event.code === 1009) {
            console.error('WebSocket closed due to message too large (code 1009)');
          } else if (event.code === 1006) {
            console.error('WebSocket closed abnormally (code 1006)');
          }
          
          // Only reconnect if it wasn't a clean close and we haven't exceeded attempts
          if (!event.wasClean && event.code !== 1000 && this.reconnectAttempts < this.maxReconnectAttempts) {
            // Exponential backoff for reconnection
            const backoffDelay = Math.min(this.reconnectInterval * Math.pow(1.5, this.reconnectAttempts), 30000);
            console.log(`Reconnecting in ${backoffDelay}ms (attempt ${this.reconnectAttempts + 1}/${this.maxReconnectAttempts})`);
            
            setTimeout(() => {
              this.reconnectAttempts++;
              console.log(`Reconnection attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);
              this.connect().catch((error) => {
                console.error('Reconnection failed:', error);
                // If this was the final attempt, notify user
                if (this.reconnectAttempts >= this.maxReconnectAttempts) {
                  console.error('Max reconnection attempts reached. Connection permanently lost.');
                }
              });
            }, backoffDelay);
          } else if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.error('WebSocket connection permanently lost after maximum retry attempts');
          }
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          reject(error);
        };

      } catch (error) {
        reject(error);
      }
    });
  }

  disconnect() {
    this.stopKeepAlive();
    if (this.ws) {
      this.ws.close(1000, 'Client disconnect');
      this.ws = null;
    }
  }

  send(message: WebSocketMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        const messageStr = JSON.stringify(message);
        
        // Log large message warnings
        if (messageStr.length > 50000) { // 50KB
          console.warn('Sending large WebSocket message:', message.type, 'size:', messageStr.length);
        }
        
        this.lastActivity = Date.now();
        this.ws.send(messageStr);
        console.log('Sent WebSocket message:', message.type, 'size:', messageStr.length);
      } catch (error) {
        console.error('Failed to send WebSocket message:', error);
        // If it's a buffer full error, the connection might be overwhelmed
        if (error instanceof Error && error.message.includes('buffer')) {
          console.warn('WebSocket buffer full, connection may be overwhelmed');
        }
        throw error;
      }
    } else {
      const state = this.ws ? this.ws.readyState : 'null';
      console.error(`WebSocket is not connected. State: ${state}`);
      throw new Error(`WebSocket is not connected. State: ${state}`);
    }
  }

  onMessage(handler: (message: WebSocketMessage) => void) {
    this.messageHandlers.push(handler);
    return () => {
      const index = this.messageHandlers.indexOf(handler);
      if (index > -1) {
        this.messageHandlers.splice(index, 1);
      }
    };
  }

  onConnection(handler: (connected: boolean) => void) {
    this.connectionHandlers.push(handler);
    return () => {
      const index = this.connectionHandlers.indexOf(handler);
      if (index > -1) {
        this.connectionHandlers.splice(index, 1);
      }
    };
  }

  private notifyMessageHandlers(message: WebSocketMessage) {
    this.messageHandlers.forEach(handler => {
      try {
        handler(message);
      } catch (error) {
        console.error('Error in message handler:', error);
      }
    });
  }

  private notifyConnectionHandlers(connected: boolean) {
    this.connectionHandlers.forEach(handler => {
      try {
        handler(connected);
      } catch (error) {
        console.error('Error in connection handler:', error);
      }
    });
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  forceReconnect(): Promise<void> {
    console.log('Forcing WebSocket reconnection...');
    this.disconnect();
    this.reconnectAttempts = 0; // Reset reconnection attempts
    return this.connect();
  }

  getConnectionState(): string {
    if (!this.ws) return 'null';
    switch (this.ws.readyState) {
      case WebSocket.CONNECTING: return 'connecting';
      case WebSocket.OPEN: return 'open';
      case WebSocket.CLOSING: return 'closing';
      case WebSocket.CLOSED: return 'closed';
      default: return 'unknown';
    }
  }

  private startKeepAlive() {
    this.stopKeepAlive();
    this.keepAliveInterval = setInterval(() => {
      if (this.isConnected()) {
        // Send ping if no activity for 30 seconds
        const timeSinceActivity = Date.now() - this.lastActivity;
        if (timeSinceActivity > 30000) {
          try {
            this.send({
              type: 'PING',
              roomId: null,
            });
          } catch (error) {
            console.error('Failed to send keep-alive ping:', error);
          }
        }
      }
    }, 15000); // Check every 15 seconds
  }

  private stopKeepAlive() {
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }
  }
}

export const webSocketService = new WebSocketService();
