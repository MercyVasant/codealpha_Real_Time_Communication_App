# WeMeet

A real-time video conferencing and collaboration platform built with WebRTC, Socket.io, React, and Node.js.

## Features

- **Video Calling** — Multi-user peer-to-peer video and audio using WebRTC
- **Screen Sharing** — Share your screen with everyone in the room
- **Collaborative Whiteboard** — Draw together in real time on a shared canvas
- **File Sharing** — Send files directly between users (peer-to-peer, no server storage)
- **Live Chat** — In-room text messaging
- **Authentication** — Secure login and registration with JWT and Bcrypt

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React (Vite), CSS |
| Backend | Node.js, Express.js |
| Real-Time | Socket.io, WebRTC |
| Database | MongoDB (Mongoose) |
| Auth | JWT, Bcrypt |

## Project Structure

```
├── backend/
│   ├── config/          # Database connection
│   ├── middleware/      # JWT authentication middleware
│   ├── models/          # Mongoose schemas (User, Room)
│   ├── routes/          # REST API routes (auth, rooms)
│   └── server.js        # Express + Socket.io entry point
│
└── frontend/
    └── src/
        ├── api/         # Axios HTTP client
        ├── context/     # Auth and Socket context providers
        ├── hooks/       # useWebRTC, useWhiteboard
        ├── components/  # UI components
        └── pages/       # Login, Register, Dashboard, Room
```

## Getting Started

### Prerequisites

- Node.js v18+
- MongoDB running locally on port 27017

### Installation

```bash
# Clone the repo
git clone https://github.com/your-username/wemeet.git
cd wemeet

# Install all dependencies (root + backend + frontend)
npm run install:all
```

### Configuration

Create a `.env` file inside the `backend/` folder:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/rtcapp
JWT_SECRET=your_secret_key_here
CLIENT_URL=http://localhost:5173
```

### Run in Development

```bash
npm run dev
```

This starts both the backend (port 5000) and frontend (port 5173) concurrently.

Open `http://localhost:5173` in your browser.

## Usage

1. Register an account on the Register page
2. On the Dashboard, click **New Meeting** to create a room
3. Share the 8-character room code with others
4. Others can join via **Join Meeting** on their Dashboard
5. Use the controls bar to toggle mic, camera, screen share, chat, whiteboard, and file sharing

## License

MIT
