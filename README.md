# File Share

A minimal, production-ready file sharing application with HTTP-based file transfer and server relay.

## Architecture

- **Server**: Spring Boot 3 (Java 21) with WebSocket signaling and JWT authentication
- **Client**: React + TypeScript + Vite with HTTP file transfer
- **Database**: PostgreSQL with dev/prod environments
- **Transport**: HTTP-based file transfer with chunked uploads

## Features

### MVP Features ✅
- User registration and JWT authentication
- Room creation and joining with short codes
- WebSocket signaling for room management
- HTTP-based file transfer with chunked uploads (64KB chunks)
- Server-mediated file transfer via HTTP API with base64 encoding
- File integrity verification (SHA-256)
- Transfer progress tracking with pause/resume
- Local transfer history

### Security
- JWT authentication with access tokens
- File validation (name, size, MIME type)
- Configurable file size limits
- CORS protection
- Rate limiting for room creation and signaling

### File Transfer
- **Chunk Size**: 64 KiB for optimal HTTP performance
- **Integrity**: SHA-256 verification per chunk and overall file
- **Transport**: HTTP POST requests with base64-encoded chunks
- **Server Storage**: Files temporarily stored on server for download
- **Multiple Files**: Support for batch file transfers
- **Resume**: Pause and resume transfers (future enhancement)

## Quick Start

### Prerequisites
- Java 21+ (for server)
- Node.js 18+ (for client)
- pnpm (recommended) or npm

### 1. Clone and Setup
```bash
git clone <repository-url>
cd FileShare
```

### 2. Server Setup
```bash
cd server

# On Linux/macOS
chmod +x gradlew
./gradlew bootRun

# On Windows
gradlew.bat bootRun
```
Server runs on http://localhost:8080

### 3. Client Setup
```bash
cd client

# Install dependencies
pnpm install
# or: npm install

# Copy environment file
cp env.example .env.local

# Start development server
pnpm dev
# or: npm run dev
```
Client runs on http://localhost:5173

### 4. Access the Application
1. Open http://localhost:5173 in two different browser tabs
2. Register/login with different email addresses
3. Create a room in one tab and join with the room code in the other
4. Start transferring files!

### Testing HTTP vs WebSocket
- **HTTP Transfer**: Files transfer via HTTP API with chunked uploads
- **WebSocket Signaling**: Room management and notifications via WebSocket
- **To Test Different Networks**: Use different networks or disable HTTP/2

## Environment Configuration

### Server (.env or application.properties)
```properties
# JWT Configuration
JWT_SECRET=your-secret-key-here-minimum-256-bits
JWT_EXPIRATION_MS=3600000

# File Transfer Limits
MAX_FILE_MB=100
MAX_FILES_PER_TRANSFER=10

# CORS
CORS_ALLOWED_ORIGINS=http://localhost:5173

# Database (PostgreSQL)
SPRING_PROFILES_ACTIVE=dev
DATABASE_URL=jdbc:postgresql://localhost:5432/p2p_dev
DATABASE_USERNAME=p2p_user
DATABASE_PASSWORD=p2p_password
```

### Client (.env.local)
```env
VITE_API_URL=http://localhost:8080
VITE_WS_URL=ws://localhost:8080/ws
VITE_MAX_FILE_SIZE_MB=100
```

> **Note**: Copy from `env.example` to `.env.local` for local development

## API Documentation

### REST Endpoints

#### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login and get JWT token

#### Rooms
- `POST /api/rooms` - Create new room
- `POST /api/rooms/join` - Join room by code
- `GET /api/rooms/{id}` - Get room info and participants

#### Files
- `POST /api/files/ticket` - Create file transfer ticket
- `POST /api/files/chunks/{ticketId}` - Upload file chunk
- `POST /api/files/complete/{ticketId}` - Complete file transfer
- `GET /api/files/download/{ticketId}` - Download completed file

### WebSocket Messages

Connected at `/ws` with JWT token in Authorization header.

Message types:
- `JOIN_ROOM` / `LEAVE_ROOM` - Room membership
- `PRESENCE` - User join/leave notifications
- `FILE_AVAILABLE` - File ready for download notifications
- `TRANSFER_COMPLETE` - File transfer completion notifications

## Development

### Server Structure
```
server/src/main/java/com/example/fileshare/
├── entity/          # JPA entities
├── dto/             # Data Transfer Objects
├── repository/      # Data access layer
├── service/         # Business logic
├── controller/      # REST endpoints
├── websocket/       # WebSocket handlers
├── config/          # Configuration classes
└── security/        # Security filters and JWT
```

### Client Structure
```
client/src/
├── components/      # React components
├── stores/          # Zustand state management
├── services/        # API client and WebSocket logic
├── types/           # TypeScript type definitions
├── utils/           # Utility functions
└── pages/           # Route components
```

### Building for Production
```bash
# Server
cd server
./gradlew build

# Client
cd client
pnpm build
```

## Troubleshooting

### Common Issues

**1. HTTP Connection Issues**
```bash
# Check if server is accessible
curl http://localhost:8080/api/auth/login

# Browser console should show HTTP requests
# Look for successful 200 responses
```
- Verify firewall allows HTTP traffic
- Check CORS configuration
- Ensure server is running on correct port

**2. File Transfer Slow**
- HTTP transfers depend on server bandwidth
- Check network bandwidth to server
- Monitor browser DevTools → Network tab
- Verify chunk size (64KB default is optimal)

**3. Authentication Issues**
```bash
# Backend should show JWT secret in logs
./gradlew bootRun

# Check application.yml for JWT configuration
```
- Verify JWT secret is configured
- Ensure CORS origins include client URL
- Check browser network tab for 401 errors

**4. Server Won't Start**
```bash
# Check Java version
java -version  # Should be 21+

# Verify port 8080 is available
netstat -an | grep 8080
```

**5. Database Connection Issues**
```bash
# Check PostgreSQL is running
psql -U postgres -c "SELECT version();"

# Verify database exists
psql -U postgres -c "\l" | grep p2p_dev

# Run setup script if needed
cd server
./setup-postgres.sh  # Linux/macOS
# or: setup-postgres.bat  # Windows
```

**6. Client Build Issues**
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install

# Check Node.js version
node --version  # Should be 18+
```

### Performance Tips
- Use HTTP API for reliable file transfers
- Large files (>100MB) benefit most from chunking
- Monitor HTTP upload progress in DevTools
- Consider pause/resume for very large transfers

### Browser Compatibility
- **Chrome 80+** ✅ Best performance
- **Firefox 75+** ✅ Good performance  
- **Safari 14+** ✅ Good performance
- **Edge 80+** ✅ Good performance

### Security Notes
- JWT tokens are stored in memory only (not localStorage)
- File chunks verified with SHA-256 hashing
- CORS configured for localhost development
- Production deployment requires HTTPS for secure transfers

## Architecture Overview

```
┌─────────────────┐    HTTP API     ┌─────────────────┐
│   Browser A     │◄───────────────►│   Server        │
│                 │                 │                 │
│ React Client    │                 │ Spring Boot     │
└─────────┬───────┘                 └─────────┬───────┘
          │                                   │
          │ HTTP/WebSocket                    │
          │                                   │
          └─────────────┐         ┌─────────────┘
                        │         │
                   ┌────▼─────────▼────┐
                   │                   │
                   │ Spring Boot       │
                   │ Server            │
                   │                   │
                   │ • JWT Auth        │
                   │ • WebSocket       │
                   │ • File Storage    │
                   │ • PostgreSQL DB   │
                   └───────────────────┘
```

### Data Flow
1. **Authentication**: JWT tokens for secure API access
2. **Room Management**: Users create/join rooms with unique codes
3. **WebSocket Signaling**: Room management and notifications via WebSocket
4. **HTTP Transfer**: File chunks uploaded via HTTP API with base64 encoding
5. **Server Storage**: Files stored temporarily on server for download
6. **Integrity Check**: SHA-256 verification of chunks and files

## Development Notes

### Server Technology Stack
- **Spring Boot 3**: Modern Java framework with auto-configuration
- **WebSocket**: Real-time signaling for room management and notifications
- **JWT**: Stateless authentication with configurable expiration
- **PostgreSQL**: Production-ready database with dev/prod environments
- **Gradle**: Build tool with dependency management

### Client Technology Stack
- **React 18**: Component-based UI with hooks
- **TypeScript**: Type safety and better developer experience
- **Zustand**: Lightweight state management
- **TailwindCSS**: Utility-first styling
- **Vite**: Fast build tool and dev server

### HTTP File Transfer Implementation
- **Chunked Upload**: Files split into 64KB chunks for optimal HTTP performance
- **Base64 Encoding**: Chunks encoded for JSON transport
- **Server Storage**: Files temporarily stored on server for download
- **Integrity Verification**: SHA-256 hash verification for each chunk and final file

### Security Considerations
- **Memory-only tokens**: JWT stored in app state, not localStorage
- **CORS**: Configured for development, requires HTTPS in production
- **File validation**: Size limits, MIME type filtering
- **Hash verification**: SHA-256 integrity checks prevent corruption

## Deployment

### Production Considerations
1. **HTTPS Required**: Secure file transfers require HTTPS in production
2. **Server Resources**: Ensure adequate storage and bandwidth for file transfers
3. **Database**: Configure production PostgreSQL instance
4. **File Limits**: Adjust based on server resources
5. **Rate Limiting**: Prevent abuse of room creation and signaling

### Docker Deployment (Future)
```dockerfile
# Server Dockerfile
FROM openjdk:21-jdk-slim
COPY build/libs/app.jar app.jar
EXPOSE 8080
CMD ["java", "-jar", "app.jar"]

# Client Dockerfile
FROM nginx:alpine
COPY dist/ /usr/share/nginx/html/
EXPOSE 80
```

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Make changes and test thoroughly
4. Commit with descriptive messages
5. Push and create a pull request

### Code Style
- **Server**: Follow Java conventions, use Lombok for boilerplate
- **Client**: Use TypeScript strict mode, follow React best practices
- **Testing**: Write unit tests for services, integration tests for APIs

## Future Enhancements (Post-MVP)

- [ ] **TURN Server Integration**: Setup coturn for NAT traversal
- [ ] **Multi-peer Rooms**: Support 1-to-many file broadcasting
- [ ] **Guest Mode**: Anonymous file sharing with ephemeral tokens
- [ ] **Virus Scanning**: Server-side malware detection using ClamAV
- [ ] **Resume Transfers**: Checkpoint and resume interrupted transfers
- [ ] **End-to-End Encryption**: WebCrypto-based file encryption
- [ ] **Drag & Drop**: Enhanced file selection UX
- [ ] **Folder Transfer**: Zip compression in browser workers
- [ ] **Mobile Support**: Progressive Web App features
- [ ] **Transfer Analytics**: Bandwidth usage and performance metrics

## License

MIT License - see LICENSE file for details.

---

**Built with ❤️ for secure, fast HTTP-based file sharing**
