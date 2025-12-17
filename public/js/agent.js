/**
 * kamdi24 Video Call Service - Agent Client
 */

class AgentCallService {
    constructor() {
        this.peer = null;
        this.localStream = null;
        this.currentCall = null;
        this.peerId = null;
        this.agentName = '';
        this.eventSource = null;
        this.callDurationTimer = null;
        this.callStartTime = null;
        this.isVideoEnabled = true;
        this.isAudioEnabled = true;
        this.currentCallId = null;
        this.currentCustomerPeerId = null;
        this.currentCustomerName = '';
        this.incomingCallData = null;
        this.ringtone = null;
        
        this.initElements();
        this.initEventListeners();
    }
    
    initElements() {
        // Screens
        this.loginScreen = document.getElementById('login-screen');
        this.dashboardScreen = document.getElementById('dashboard-screen');
        this.callScreen = document.getElementById('call-screen');
        
        // Login elements
        this.agentNameInput = document.getElementById('agent-name');
        this.loginBtn = document.getElementById('login-btn');
        
        // Dashboard elements
        this.agentNameDisplay = document.querySelector('.agent-name-display');
        this.currentStatusBadge = document.getElementById('current-status-badge');
        this.agentStatusSelect = document.getElementById('agent-status-select');
        
        // Stats elements
        this.statWaiting = document.getElementById('stat-waiting');
        this.statAvailable = document.getElementById('stat-available');
        this.statActive = document.getElementById('stat-active');
        this.statTotalAgents = document.getElementById('stat-total-agents');
        this.queueCount = document.getElementById('queue-count');
        this.queueList = document.getElementById('queue-list');
        
        // Incoming call elements
        this.incomingNotification = document.getElementById('incoming-call-notification');
        this.callerName = document.getElementById('caller-name');
        this.callTypeBadge = document.getElementById('call-type-badge');
        this.acceptCallBtn = document.getElementById('accept-call-btn');
        this.declineCallBtn = document.getElementById('decline-call-btn');
        
        // Call screen elements
        this.agentCallDuration = document.getElementById('agent-call-duration');
        this.currentCustomerNameEl = document.getElementById('current-customer-name');
        this.customerLabel = document.getElementById('customer-label');
        this.agentLocalVideo = document.getElementById('agent-local-video');
        this.agentRemoteVideo = document.getElementById('agent-remote-video');
        this.agentRemoteAudio = document.getElementById('agent-remote-audio');
        this.agentLocalPlaceholder = document.getElementById('agent-local-placeholder');
        this.agentRemotePlaceholder = document.getElementById('agent-remote-placeholder');
        
        // Control buttons
        this.agentToggleVideoBtn = document.getElementById('agent-toggle-video-btn');
        this.agentToggleAudioBtn = document.getElementById('agent-toggle-audio-btn');
        this.agentToggleScreenBtn = document.getElementById('agent-toggle-screen-btn');
        this.agentEndCallBtn = document.getElementById('agent-end-call-btn');
        
        // Navigation
        this.navItems = document.querySelectorAll('.nav-item');
        
        // Ringtone
        this.ringtone = document.getElementById('ringtone');
    }
    
    initEventListeners() {
        // Login
        this.loginBtn.addEventListener('click', () => this.login());
        this.agentNameInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.login();
        });
        
        // Status change
        this.agentStatusSelect.addEventListener('change', (e) => {
            this.updateStatus(e.target.value);
        });
        
        // Navigation
        this.navItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const section = item.dataset.section;
                if (section === 'dashboard') {
                    this.showScreen('dashboard-screen');
                } else if (section === 'calls' && this.currentCall) {
                    this.showScreen('call-screen');
                }
            });
        });
        
        // Accept/Decline call
        this.acceptCallBtn.addEventListener('click', () => this.acceptCall());
        this.declineCallBtn.addEventListener('click', () => this.declineCall());
        
        // Call controls
        this.agentToggleVideoBtn.addEventListener('click', () => this.toggleVideo());
        this.agentToggleAudioBtn.addEventListener('click', () => this.toggleAudio());
        this.agentToggleScreenBtn.addEventListener('click', () => this.toggleScreenShare());
        this.agentEndCallBtn.addEventListener('click', () => this.endCall());
    }
    
    showScreen(screenId) {
        [this.loginScreen, this.dashboardScreen, this.callScreen].forEach(screen => {
            screen.classList.remove('active');
        });
        document.getElementById(screenId).classList.add('active');
        
        // Update nav
        this.navItems.forEach(item => {
            item.classList.remove('active');
            if (screenId === 'dashboard-screen' && item.dataset.section === 'dashboard') {
                item.classList.add('active');
            } else if (screenId === 'call-screen' && item.dataset.section === 'calls') {
                item.classList.add('active');
            }
        });
    }
    
    async login() {
        const name = this.agentNameInput.value.trim();
        if (!name) {
            alert('Please enter your name');
            return;
        }
        
        this.agentName = name;
        this.agentNameDisplay.textContent = name;
        
        // Initialize peer and register
        await this.initPeer();
    }
    
    async initPeer() {
        try {
            // Get media stream
            this.localStream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: true
            });
            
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
                this.registerAgent();
            });
            
            this.peer.on('call', (call) => {
                console.log('Receiving call from:', call.peer);
                this.handleIncomingPeerCall(call);
            });
            
            this.peer.on('error', (err) => {
                console.error('PeerJS error:', err);
                if (err.type === 'network' || err.type === 'server-error') {
                    alert('Connection error. Please refresh the page and try again.');
                }
            });
            
            this.peer.on('disconnected', () => {
                console.log('Disconnected from PeerJS server');
            });
            
        } catch (error) {
            console.error('Error initializing:', error);
            alert('Failed to access camera/microphone. Please allow access and try again.');
        }
    }
    
    async registerAgent() {
        try {
            const response = await fetch('/api/agent/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    peerId: this.peerId,
                    name: this.agentName
                })
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showScreen('dashboard-screen');
                this.updateStats(data.queueStatus);
                this.connectToEventSource();
            } else {
                alert('Failed to register. Please try again.');
            }
        } catch (error) {
            console.error('Error registering:', error);
            alert('Failed to connect to server. Please try again.');
        }
    }
    
    connectToEventSource() {
        this.eventSource = new EventSource(`/api/events/agent/${this.peerId}`);
        
        this.eventSource.addEventListener('connected', (event) => {
            console.log('Connected to event stream');
        });
        
        this.eventSource.addEventListener('queue-update', (event) => {
            const data = JSON.parse(event.data);
            this.updateStats(data);
            this.updateQueueList(data.customers);
        });
        
        this.eventSource.addEventListener('incoming-call', (event) => {
            const data = JSON.parse(event.data);
            console.log('Incoming call notification:', data);
            this.showIncomingCall(data);
        });
        
        this.eventSource.addEventListener('call-ended', (event) => {
            const data = JSON.parse(event.data);
            console.log('Call ended notification:', data);
            if (data.callId === this.currentCallId) {
                this.handleCallEnded();
            }
        });
        
        this.eventSource.onerror = (error) => {
            console.error('EventSource error:', error);
        };
    }
    
    updateStats(stats) {
        this.statWaiting.textContent = stats.waitingCustomers || 0;
        this.statAvailable.textContent = stats.availableAgents || 0;
        this.statActive.textContent = stats.activeCalls || 0;
        this.statTotalAgents.textContent = stats.totalAgents || 0;
        this.queueCount.textContent = `${stats.waitingCustomers || 0} waiting`;
    }
    
    updateQueueList(customers) {
        if (!customers || customers.length === 0) {
            this.queueList.innerHTML = `
                <div class="empty-queue">
                    <i class="fas fa-inbox"></i>
                    <p>No customers waiting</p>
                </div>
            `;
            return;
        }
        
        this.queueList.innerHTML = customers.map((customer, index) => {
            const waitTime = Math.round((Date.now() - customer.joinedAt) / 60000);
            return `
                <div class="queue-item">
                    <div class="queue-item-info">
                        <div class="queue-item-avatar">
                            <i class="fas fa-user"></i>
                        </div>
                        <div class="queue-item-details">
                            <h4>${customer.name || 'Customer'}</h4>
                            <span>${customer.callType === 'video' ? '📹 Video' : '📞 Voice'} call</span>
                        </div>
                    </div>
                    <div class="queue-item-time">
                        ${waitTime > 0 ? `${waitTime}m ago` : 'Just now'}
                    </div>
                </div>
            `;
        }).join('');
    }
    
    showIncomingCall(data) {
        this.incomingCallData = data;
        this.callerName.textContent = data.customer.name || 'Customer';
        this.callTypeBadge.innerHTML = data.callType === 'video' ? 
            '<i class="fas fa-video"></i> Video Call' : 
            '<i class="fas fa-phone"></i> Voice Call';
        
        this.incomingNotification.classList.remove('hidden');
        
        // Play ringtone
        if (this.ringtone) {
            this.ringtone.play().catch(e => console.log('Could not play ringtone:', e));
        }
    }
    
    hideIncomingCall() {
        this.incomingNotification.classList.add('hidden');
        this.incomingCallData = null;
        
        // Stop ringtone
        if (this.ringtone) {
            this.ringtone.pause();
            this.ringtone.currentTime = 0;
        }
    }
    
    async acceptCall() {
        if (!this.incomingCallData) return;
        
        this.currentCallId = this.incomingCallData.callId;
        this.currentCustomerPeerId = this.incomingCallData.customer.peerId;
        this.currentCustomerName = this.incomingCallData.customer.name || 'Customer';
        
        this.currentCustomerNameEl.textContent = this.currentCustomerName;
        this.customerLabel.textContent = this.currentCustomerName;
        
        this.hideIncomingCall();
        
        // Show local video
        this.agentLocalVideo.srcObject = this.localStream;
        this.agentLocalPlaceholder.classList.add('hidden');
        
        // Update status to busy
        this.agentStatusSelect.value = 'busy';
        this.updateStatusBadge('busy');
        
        // Call the customer
        this.callCustomer(this.currentCustomerPeerId);
    }
    
    callCustomer(customerPeerId) {
        console.log('Calling customer:', customerPeerId);
        
        const callOptions = {
            metadata: {
                callId: this.currentCallId,
                agentName: this.agentName,
                callType: this.incomingCallData?.callType || 'video'
            }
        };
        
        this.currentCall = this.peer.call(customerPeerId, this.localStream, callOptions);
        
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
            this.handleCallEnded();
        });
    }
    
    handleIncomingPeerCall(call) {
        console.log('Handling incoming peer call');
        
        // Get call metadata
        const metadata = call.metadata || {};
        this.currentCallId = metadata.callId;
        this.currentCustomerName = metadata.customerName || 'Customer';
        
        this.currentCustomerNameEl.textContent = this.currentCustomerName;
        this.customerLabel.textContent = this.currentCustomerName;
        
        // Show local video
        this.agentLocalVideo.srcObject = this.localStream;
        this.agentLocalPlaceholder.classList.add('hidden');
        
        // Store reference to current call
        this.currentCall = call;
        
        // Answer the call with local stream
        call.answer(this.localStream);
        
        call.on('stream', (remoteStream) => {
            console.log('Received remote stream');
            this.handleRemoteStream(remoteStream);
            this.showScreen('call-screen');
            this.startCallDurationTimer();
            
            // Update status to busy
            this.agentStatusSelect.value = 'busy';
            this.updateStatusBadge('busy');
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
        const videoTracks = stream.getVideoTracks();
        const audioTracks = stream.getAudioTracks();
        
        if (videoTracks.length > 0) {
            this.agentRemoteVideo.srcObject = stream;
            this.agentRemotePlaceholder.classList.add('hidden');
        } else {
            this.agentRemotePlaceholder.classList.remove('hidden');
        }
        
        if (audioTracks.length > 0) {
            this.agentRemoteAudio.srcObject = stream;
        }
    }
    
    async declineCall() {
        this.hideIncomingCall();
        
        // Notify server that call was declined
        if (this.incomingCallData) {
            try {
                await fetch('/api/call/end', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ callId: this.incomingCallData.callId })
                });
            } catch (error) {
                console.error('Error declining call:', error);
            }
        }
    }
    
    async updateStatus(status) {
        try {
            await fetch('/api/agent/status', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    peerId: this.peerId,
                    status: status
                })
            });
            
            this.updateStatusBadge(status);
        } catch (error) {
            console.error('Error updating status:', error);
        }
    }
    
    updateStatusBadge(status) {
        this.currentStatusBadge.className = 'status-badge ' + status;
        this.currentStatusBadge.textContent = status.charAt(0).toUpperCase() + status.slice(1);
    }
    
    startCallDurationTimer() {
        this.callStartTime = Date.now();
        this.callDurationTimer = setInterval(() => {
            const elapsed = Date.now() - this.callStartTime;
            const minutes = Math.floor(elapsed / 60000);
            const seconds = Math.floor((elapsed % 60000) / 1000);
            const formatted = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            this.agentCallDuration.textContent = formatted;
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
            
            this.agentToggleVideoBtn.classList.toggle('active', !this.isVideoEnabled);
            this.agentToggleVideoBtn.innerHTML = this.isVideoEnabled ? 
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
            
            this.agentToggleAudioBtn.classList.toggle('active', !this.isAudioEnabled);
            this.agentToggleAudioBtn.innerHTML = this.isAudioEnabled ? 
                '<i class="fas fa-microphone"></i>' : 
                '<i class="fas fa-microphone-slash"></i>';
        }
    }
    
    async toggleScreenShare() {
        try {
            if (this.agentToggleScreenBtn.classList.contains('active')) {
                // Stop screen share and revert to camera
                const newStream = await navigator.mediaDevices.getUserMedia({
                    video: true,
                    audio: true
                });
                
                // Replace video track
                const videoTrack = newStream.getVideoTracks()[0];
                const sender = this.currentCall?.peerConnection?.getSenders().find(s => 
                    s.track?.kind === 'video'
                );
                if (sender) {
                    sender.replaceTrack(videoTrack);
                }
                
                // Update local video
                this.agentLocalVideo.srcObject = newStream;
                this.localStream = newStream;
                
                this.agentToggleScreenBtn.classList.remove('active');
            } else {
                // Start screen share
                const screenStream = await navigator.mediaDevices.getDisplayMedia({
                    video: true
                });
                
                const screenTrack = screenStream.getVideoTracks()[0];
                const sender = this.currentCall?.peerConnection?.getSenders().find(s => 
                    s.track?.kind === 'video'
                );
                if (sender) {
                    sender.replaceTrack(screenTrack);
                }
                
                // Update local video to show screen
                this.agentLocalVideo.srcObject = screenStream;
                
                // Handle screen share stop
                screenTrack.onended = () => {
                    this.toggleScreenShare(); // Revert to camera
                };
                
                this.agentToggleScreenBtn.classList.add('active');
            }
        } catch (error) {
            console.error('Screen share error:', error);
        }
    }
    
    async endCall() {
        try {
            await fetch('/api/call/end', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ callId: this.currentCallId })
            });
        } catch (error) {
            console.error('Error ending call:', error);
        }
        
        this.handleCallEnded();
    }
    
    handleCallEnded() {
        this.stopCallDurationTimer();
        
        // Close current call
        if (this.currentCall) {
            this.currentCall.close();
            this.currentCall = null;
        }
        
        // Clear video elements
        this.agentRemoteVideo.srcObject = null;
        this.agentRemoteAudio.srcObject = null;
        
        // Reset placeholders
        this.agentRemotePlaceholder.classList.remove('hidden');
        
        // Reset state
        this.currentCallId = null;
        this.currentCustomerPeerId = null;
        this.currentCustomerName = '';
        this.callStartTime = null;
        
        // Reset buttons
        this.agentToggleVideoBtn.classList.remove('active');
        this.agentToggleVideoBtn.innerHTML = '<i class="fas fa-video"></i>';
        this.agentToggleAudioBtn.classList.remove('active');
        this.agentToggleAudioBtn.innerHTML = '<i class="fas fa-microphone"></i>';
        this.agentToggleScreenBtn.classList.remove('active');
        
        // Update status to available
        this.agentStatusSelect.value = 'available';
        this.updateStatusBadge('available');
        this.updateStatus('available');
        
        // Reset duration display
        this.agentCallDuration.textContent = '00:00';
        
        // Show dashboard
        this.showScreen('dashboard-screen');
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.agentService = new AgentCallService();
});
