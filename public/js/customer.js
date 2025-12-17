/**
 * kamdi24 Video Call Service - Customer Client
 */

class CustomerCallService {
    constructor() {
        this.peer = null;
        this.localStream = null;
        this.currentCall = null;
        this.callType = 'video';
        this.peerId = null;
        this.callId = null;
        this.agentPeerId = null;
        this.eventSource = null;
        this.callDurationTimer = null;
        this.callStartTime = null;
        this.isVideoEnabled = true;
        this.isAudioEnabled = true;
        
        this.initElements();
        this.initEventListeners();
    }
    
    initElements() {
        // Screens
        this.startScreen = document.getElementById('start-screen');
        this.waitingScreen = document.getElementById('waiting-screen');
        this.callScreen = document.getElementById('call-screen');
        this.endedScreen = document.getElementById('ended-screen');
        
        // Input elements
        this.customerNameInput = document.getElementById('customer-name');
        this.callTypeBtns = document.querySelectorAll('.call-type-btn');
        
        // Buttons
        this.startCallBtn = document.getElementById('start-call-btn');
        this.cancelCallBtn = document.getElementById('cancel-call-btn');
        this.endCallBtn = document.getElementById('end-call-btn');
        this.newCallBtn = document.getElementById('new-call-btn');
        this.toggleVideoBtn = document.getElementById('toggle-video-btn');
        this.toggleAudioBtn = document.getElementById('toggle-audio-btn');
        
        // Video elements
        this.localVideo = document.getElementById('local-video');
        this.remoteVideo = document.getElementById('remote-video');
        this.remoteAudio = document.getElementById('remote-audio');
        this.localPlaceholder = document.getElementById('local-placeholder');
        this.remotePlaceholder = document.getElementById('remote-placeholder');
        
        // Info elements
        this.queuePositionEl = document.getElementById('queue-position');
        this.waitTimeEl = document.getElementById('wait-time');
        this.callDurationEl = document.getElementById('call-duration');
        this.finalDurationEl = document.getElementById('final-duration');
        this.agentNameEl = document.getElementById('agent-name');
        this.agentLabelEl = document.getElementById('agent-label');
        
        // Modals
        this.permissionModal = document.getElementById('permission-modal');
        this.errorModal = document.getElementById('error-modal');
        this.permissionOkBtn = document.getElementById('permission-ok-btn');
        this.errorOkBtn = document.getElementById('error-ok-btn');
        this.errorTitle = document.getElementById('error-title');
        this.errorMessage = document.getElementById('error-message');
    }
    
    initEventListeners() {
        // Call type selection
        this.callTypeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                this.callTypeBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.callType = btn.dataset.type;
            });
        });
        
        // Start call
        this.startCallBtn.addEventListener('click', () => this.startCall());
        
        // Cancel call
        this.cancelCallBtn.addEventListener('click', () => this.cancelCall());
        
        // End call
        this.endCallBtn.addEventListener('click', () => this.endCall());
        
        // New call
        this.newCallBtn.addEventListener('click', () => this.resetToStart());
        
        // Toggle video
        this.toggleVideoBtn.addEventListener('click', () => this.toggleVideo());
        
        // Toggle audio
        this.toggleAudioBtn.addEventListener('click', () => this.toggleAudio());
        
        // Modal buttons
        this.permissionOkBtn.addEventListener('click', () => {
            this.permissionModal.classList.remove('active');
            this.initMediaAndPeer();
        });
        
        this.errorOkBtn.addEventListener('click', () => {
            this.errorModal.classList.remove('active');
        });
    }
    
    showScreen(screenId) {
        [this.startScreen, this.waitingScreen, this.callScreen, this.endedScreen].forEach(screen => {
            screen.classList.remove('active');
        });
        document.getElementById(screenId).classList.add('active');
    }
    
    showError(title, message) {
        this.errorTitle.textContent = title;
        this.errorMessage.textContent = message;
        this.errorModal.classList.add('active');
    }
    
    async startCall() {
        this.permissionModal.classList.add('active');
    }
    
    async initMediaAndPeer() {
        try {
            // Get media stream
            const constraints = {
                video: this.callType === 'video',
                audio: true
            };
            
            this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
            
            // Show local video
            if (this.callType === 'video') {
                this.localVideo.srcObject = this.localStream;
                this.localPlaceholder.classList.add('hidden');
            } else {
                this.localPlaceholder.classList.remove('hidden');
            }
            
            // Initialize PeerJS
            this.initPeer();
        } catch (error) {
            console.error('Media access error:', error);
            this.showError('Media Access Denied', 'Please allow access to your camera and microphone to start a call.');
        }
    }
    
    initPeer() {
        // Determine PeerJS server configuration
        const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
        const peerConfig = {
            host: window.location.hostname,
            port: isLocalhost ? (window.location.port || 3000) : 443,
            path: '/peerjs/',
            secure: window.location.protocol === 'https:',
            debug: 2,
            config: {
                iceServers: [
                    { urls: 'stun:stun.l.google.com:19302' },
                    { urls: 'stun:stun1.l.google.com:19302' },
                    { urls: 'stun:stun2.l.google.com:19302' }
                ]
            }
        };
        
        this.peer = new Peer(peerConfig);
        
        this.peer.on('open', (id) => {
            console.log('Connected to PeerJS server with ID:', id);
            this.peerId = id;
            this.joinQueue();
        });
        
        this.peer.on('call', (call) => {
            console.log('Receiving call from:', call.peer);
            this.handleIncomingCall(call);
        });
        
        this.peer.on('error', (err) => {
            console.error('PeerJS error:', err);
            if (err.type === 'network' || err.type === 'server-error') {
                this.showError('Connection Error', 'Failed to connect to the server. Please try again.');
                this.resetToStart();
            }
        });
        
        this.peer.on('disconnected', () => {
            console.log('Disconnected from PeerJS server');
        });
    }
    
    async joinQueue() {
        try {
            const customerName = this.customerNameInput.value.trim() || 'Customer';
            
            const response = await fetch('/api/queue/join', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    peerId: this.peerId,
                    name: customerName,
                    callType: this.callType
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showScreen('waiting-screen');
                this.updateQueuePosition(data.position);
                this.connectToEventSource();
            } else {
                this.showError('Queue Error', 'Failed to join the queue. Please try again.');
            }
        } catch (error) {
            console.error('Error joining queue:', error);
            this.showError('Connection Error', 'Failed to connect to the server. Please try again.');
        }
    }
    
    connectToEventSource() {
        this.eventSource = new EventSource(`/api/events/customer/${this.peerId}`);
        
        this.eventSource.addEventListener('connected', (event) => {
            console.log('Connected to event stream');
        });
        
        this.eventSource.addEventListener('matched', (event) => {
            const data = JSON.parse(event.data);
            console.log('Matched with agent:', data);
            this.callId = data.callId;
            this.agentPeerId = data.agent.peerId;
            this.agentNameEl.textContent = data.agent.name;
            this.agentLabelEl.textContent = data.agent.name;
            
            // Call the agent
            this.callAgent(data.agent.peerId);
        });
        
        this.eventSource.addEventListener('call-ended', (event) => {
            console.log('Call ended by server');
            this.handleCallEnded();
        });
        
        this.eventSource.onerror = (error) => {
            console.error('EventSource error:', error);
        };
    }
    
    updateQueuePosition(position) {
        if (position > 0) {
            this.queuePositionEl.textContent = `You are number ${position} in the queue.`;
            const estimatedMinutes = position * 2; // Estimate 2 minutes per customer
            this.waitTimeEl.textContent = `Estimated wait: ~${estimatedMinutes} minute${estimatedMinutes > 1 ? 's' : ''}`;
        } else {
            this.queuePositionEl.textContent = 'Connecting you to an agent...';
            this.waitTimeEl.textContent = 'Almost there!';
        }
    }
    
    callAgent(agentPeerId) {
        console.log('Calling agent:', agentPeerId);
        
        const callOptions = {
            metadata: {
                callId: this.callId,
                customerName: this.customerNameInput.value.trim() || 'Customer',
                callType: this.callType
            }
        };
        
        this.currentCall = this.peer.call(agentPeerId, this.localStream, callOptions);
        
        this.currentCall.on('stream', (remoteStream) => {
            console.log('Received remote stream');
            this.handleRemoteStream(remoteStream);
            this.showScreen('call-screen');
            this.startCallDurationTimer();
        });
        
        this.currentCall.on('close', () => {
            console.log('Call closed');
            this.handleCallEnded();
        });
        
        this.currentCall.on('error', (err) => {
            console.error('Call error:', err);
            this.showError('Call Error', 'An error occurred during the call.');
            this.handleCallEnded();
        });
    }
    
    handleIncomingCall(call) {
        console.log('Handling incoming call');
        this.currentCall = call;
        
        // Answer the call with local stream
        call.answer(this.localStream);
        
        call.on('stream', (remoteStream) => {
            console.log('Received remote stream from incoming call');
            this.handleRemoteStream(remoteStream);
            this.showScreen('call-screen');
            this.startCallDurationTimer();
        });
        
        call.on('close', () => {
            console.log('Incoming call closed');
            this.handleCallEnded();
        });
        
        call.on('error', (err) => {
            console.error('Incoming call error:', err);
        });
    }
    
    handleRemoteStream(stream) {
        // Check if video track exists
        const videoTracks = stream.getVideoTracks();
        const audioTracks = stream.getAudioTracks();
        
        if (videoTracks.length > 0) {
            this.remoteVideo.srcObject = stream;
            this.remotePlaceholder.classList.add('hidden');
        } else {
            this.remotePlaceholder.classList.remove('hidden');
        }
        
        // Also set audio
        if (audioTracks.length > 0) {
            this.remoteAudio.srcObject = stream;
        }
    }
    
    startCallDurationTimer() {
        this.callStartTime = Date.now();
        this.callDurationTimer = setInterval(() => {
            const elapsed = Date.now() - this.callStartTime;
            const minutes = Math.floor(elapsed / 60000);
            const seconds = Math.floor((elapsed % 60000) / 1000);
            const formatted = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            this.callDurationEl.textContent = formatted;
        }, 1000);
    }
    
    stopCallDurationTimer() {
        if (this.callDurationTimer) {
            clearInterval(this.callDurationTimer);
            this.callDurationTimer = null;
        }
    }
    
    toggleVideo() {
        if (this.localStream) {
            const videoTracks = this.localStream.getVideoTracks();
            videoTracks.forEach(track => {
                track.enabled = !track.enabled;
                this.isVideoEnabled = track.enabled;
            });
            
            this.toggleVideoBtn.classList.toggle('active', !this.isVideoEnabled);
            this.toggleVideoBtn.innerHTML = this.isVideoEnabled ? 
                '<i class="fas fa-video"></i>' : 
                '<i class="fas fa-video-slash"></i>';
        }
    }
    
    toggleAudio() {
        if (this.localStream) {
            const audioTracks = this.localStream.getAudioTracks();
            audioTracks.forEach(track => {
                track.enabled = !track.enabled;
                this.isAudioEnabled = track.enabled;
            });
            
            this.toggleAudioBtn.classList.toggle('active', !this.isAudioEnabled);
            this.toggleAudioBtn.innerHTML = this.isAudioEnabled ? 
                '<i class="fas fa-microphone"></i>' : 
                '<i class="fas fa-microphone-slash"></i>';
        }
    }
    
    async cancelCall() {
        try {
            await fetch('/api/queue/leave', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ peerId: this.peerId })
            });
        } catch (error) {
            console.error('Error leaving queue:', error);
        }
        
        this.cleanup();
        this.resetToStart();
    }
    
    async endCall() {
        try {
            await fetch('/api/call/end', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    callId: this.callId,
                    customerPeerId: this.peerId 
                })
            });
        } catch (error) {
            console.error('Error ending call:', error);
        }
        
        this.handleCallEnded();
    }
    
    handleCallEnded() {
        this.stopCallDurationTimer();
        
        // Calculate final duration
        if (this.callStartTime) {
            const elapsed = Date.now() - this.callStartTime;
            const minutes = Math.floor(elapsed / 60000);
            const seconds = Math.floor((elapsed % 60000) / 1000);
            this.finalDurationEl.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
        }
        
        this.cleanup();
        this.showScreen('ended-screen');
    }
    
    cleanup() {
        // Close current call
        if (this.currentCall) {
            this.currentCall.close();
            this.currentCall = null;
        }
        
        // Stop local stream
        if (this.localStream) {
            this.localStream.getTracks().forEach(track => track.stop());
            this.localStream = null;
        }
        
        // Close event source
        if (this.eventSource) {
            this.eventSource.close();
            this.eventSource = null;
        }
        
        // Destroy peer
        if (this.peer) {
            this.peer.destroy();
            this.peer = null;
        }
        
        // Clear video elements
        this.localVideo.srcObject = null;
        this.remoteVideo.srcObject = null;
        this.remoteAudio.srcObject = null;
        
        // Reset state
        this.peerId = null;
        this.callId = null;
        this.agentPeerId = null;
        this.callStartTime = null;
    }
    
    resetToStart() {
        this.cleanup();
        
        // Reset placeholders
        this.localPlaceholder.classList.remove('hidden');
        this.remotePlaceholder.classList.remove('hidden');
        
        // Reset buttons
        this.toggleVideoBtn.classList.remove('active');
        this.toggleVideoBtn.innerHTML = '<i class="fas fa-video"></i>';
        this.toggleAudioBtn.classList.remove('active');
        this.toggleAudioBtn.innerHTML = '<i class="fas fa-microphone"></i>';
        
        // Reset media state
        this.isVideoEnabled = true;
        this.isAudioEnabled = true;
        
        // Show start screen
        this.showScreen('start-screen');
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.customerService = new CustomerCallService();
});
