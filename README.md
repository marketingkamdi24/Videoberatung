# kamdi24 Video & Voice Call Service

A real-time video and voice call service for kamdi24 customer support. Built with PeerJS (WebRTC) for peer-to-peer communication.

![kamdi24 Logo](https://img.shields.io/badge/kamdi24-Customer%20Support-red)
![Node.js](https://img.shields.io/badge/Node.js-18+-green)
![PeerJS](https://img.shields.io/badge/PeerJS-WebRTC-blue)

## Features

- 🎥 **Video Calls** - High-quality video calls directly from the browser
- 📞 **Voice Calls** - Audio-only calls for customers who prefer voice
- 🚀 **No Registration Required** - Customers can call instantly without signup
- 👥 **Queue Management** - Automatic queue with assignment to available agents
- 📊 **Agent Dashboard** - Real-time statistics and queue monitoring
- 🔒 **Secure** - WebRTC encryption for all calls
- 📱 **Responsive** - Works on desktop and mobile browsers

## Architecture

```
┌─────────────────┐     ┌─────────────────┐
│   Customer UI   │────▶│   PeerJS        │
│   (Browser)     │◀────│   Server        │
└─────────────────┘     └────────┬────────┘
                                 │
┌─────────────────┐     ┌────────▼────────┐
│   Agent UI      │────▶│   Express       │
│   (Browser)     │◀────│   Backend       │
└─────────────────┘     └─────────────────┘
                                 │
                        ┌────────▼────────┐
                        │ Queue Manager   │
                        │ (In-Memory)     │
                        └─────────────────┘
```

## Quick Start

### Prerequisites

- Node.js 18 or higher
- Modern browser with WebRTC support (Chrome, Firefox, Safari, Edge)

### Setup Command

```bash
npm install
```

### Run Command

```bash
npm start
```

The application will start on `http://localhost:3000`

- **Customer Interface**: http://localhost:3000
- **Agent Dashboard**: http://localhost:3000/agent

### Development Mode

```bash
npm run dev
```

Uses nodemon for automatic restarts on file changes.

## Deployment on Render

### Automatic Deployment (Blueprint)

1. Push this repository to GitHub
2. Create a new project on [Render](https://render.com)
3. Select "Blueprint" and connect your GitHub repository
4. Render will automatically detect and use `render.yaml` configuration

### Manual Deployment

1. Create a new "Web Service" on Render
2. Connect your GitHub repository
3. Configure:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Environment**: Node
4. Deploy!

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `3000` |
| `NODE_ENV` | Environment | `development` |

## Usage

### For Customers

1. Open the customer interface in your browser
2. Enter your name (optional)
3. Choose Video or Voice call
4. Click "Start Call"
5. Allow camera/microphone access when prompted
6. Wait in queue until an agent is available
7. Talk with the agent
8. End call when finished

### For Agents

1. Open the agent dashboard (`/agent`)
2. Enter your name and click "Start Working"
3. Allow camera/microphone access
4. Set your status to "Available"
5. Wait for incoming calls
6. Accept calls from the queue
7. After each call, status returns to "Available"

## API Endpoints

### Queue Management

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/queue/join` | POST | Customer joins queue |
| `/api/queue/leave` | POST | Customer leaves queue |
| `/api/queue/status` | GET | Get queue status |
| `/api/queue/position/:peerId` | GET | Get customer position |

### Agent Management

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/agent/register` | POST | Agent registers |
| `/api/agent/status` | POST | Update agent status |
| `/api/agent/unregister` | POST | Agent unregisters |

### Call Management

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/call/end` | POST | End active call |

### Server-Sent Events (SSE)

| Endpoint | Description |
|----------|-------------|
| `/api/events/agent/:peerId` | Agent event stream |
| `/api/events/customer/:peerId` | Customer event stream |

## Technology Stack

- **Backend**: Node.js, Express.js
- **Real-time Communication**: PeerJS (WebRTC)
- **Event Streaming**: Server-Sent Events (SSE)
- **Frontend**: Vanilla JavaScript, CSS3
- **Icons**: Font Awesome
- **Fonts**: Inter (Google Fonts)

## Browser Support

| Browser | Version | Support |
|---------|---------|---------|
| Chrome | 80+ | ✅ Full |
| Firefox | 75+ | ✅ Full |
| Safari | 14+ | ✅ Full |
| Edge | 80+ | ✅ Full |
| Mobile Chrome | Latest | ✅ Full |
| Mobile Safari | Latest | ✅ Full |

## Project Structure

```
kamdi24-video-call/
├── server.js           # Express server + PeerJS server
├── package.json        # Dependencies
├── render.yaml         # Render deployment config
├── README.md           # Documentation
└── public/
    ├── index.html      # Customer interface
    ├── agent.html      # Agent dashboard
    ├── css/
    │   ├── style.css   # Main styles
    │   └── agent.css   # Agent-specific styles
    └── js/
        ├── customer.js # Customer client logic
        └── agent.js    # Agent client logic
```

## Queue System

The queue system automatically:
- Adds customers to a FIFO queue when they request a call
- Matches customers with available agents
- Notifies both parties when matched
- Updates queue positions in real-time
- Handles disconnections gracefully

## Security Considerations

- All WebRTC traffic is encrypted end-to-end
- No personal data is stored (stateless)
- HTTPS required in production (handled by Render)
- STUN servers used for NAT traversal (Google's public servers)

## Troubleshooting

### Camera/Microphone Not Working

1. Check browser permissions
2. Ensure HTTPS (required for WebRTC in production)
3. Try a different browser
4. Check if another application is using the camera

### Call Not Connecting

1. Check internet connection
2. Ensure both parties allow media access
3. Try refreshing the page
4. Check firewall settings

### Queue Not Updating

1. Check if server is running
2. Verify SSE connection in browser console
3. Refresh the page

## License

MIT License - See LICENSE file for details

## Support

For issues or questions, please contact kamdi24 technical support.

---

Made with ❤️ for kamdi24
