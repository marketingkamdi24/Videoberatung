const express = require('express');
const { ExpressPeerServer } = require('peer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Queue Management System
const callQueue = {
  waitingCustomers: [], // Customers waiting for an agent
  availableAgents: new Map(), // Map of agent peer IDs to their info
  activeCallsMap: new Map(), // Map of call IDs to call info
  
  // Add customer to queue
  addCustomer(customerPeerId, customerName, callType) {
    const customer = {
      id: uuidv4(),
      peerId: customerPeerId,
      name: customerName || 'Customer',
      callType: callType || 'video',
      joinedAt: Date.now(),
      status: 'waiting'
    };
    this.waitingCustomers.push(customer);
    this.tryMatchCustomerToAgent();
    return customer;
  },
  
  // Remove customer from queue
  removeCustomer(customerPeerId) {
    const index = this.waitingCustomers.findIndex(c => c.peerId === customerPeerId);
    if (index !== -1) {
      return this.waitingCustomers.splice(index, 1)[0];
    }
    return null;
  },
  
  // Register agent as available
  registerAgent(agentPeerId, agentName) {
    const agent = {
      peerId: agentPeerId,
      name: agentName || 'Agent',
      status: 'available',
      registeredAt: Date.now()
    };
    this.availableAgents.set(agentPeerId, agent);
    this.tryMatchCustomerToAgent();
    return agent;
  },
  
  // Set agent status
  setAgentStatus(agentPeerId, status) {
    const agent = this.availableAgents.get(agentPeerId);
    if (agent) {
      agent.status = status;
      if (status === 'available') {
        this.tryMatchCustomerToAgent();
      }
      return agent;
    }
    return null;
  },
  
  // Remove agent
  removeAgent(agentPeerId) {
    return this.availableAgents.delete(agentPeerId);
  },
  
  // Try to match waiting customer with available agent
  tryMatchCustomerToAgent() {
    if (this.waitingCustomers.length === 0) return null;
    
    // Find first available agent
    let availableAgent = null;
    for (const [peerId, agent] of this.availableAgents) {
      if (agent.status === 'available') {
        availableAgent = agent;
        break;
      }
    }
    
    if (!availableAgent) return null;
    
    // Get first waiting customer
    const customer = this.waitingCustomers.shift();
    
    // Create active call
    const callId = uuidv4();
    const call = {
      id: callId,
      customer: customer,
      agent: availableAgent,
      startedAt: Date.now(),
      callType: customer.callType
    };
    
    this.activeCallsMap.set(callId, call);
    availableAgent.status = 'busy';
    
    return call;
  },
  
  // End call
  endCall(callId) {
    const call = this.activeCallsMap.get(callId);
    if (call) {
      this.activeCallsMap.delete(callId);
      if (call.agent) {
        call.agent.status = 'available';
        this.tryMatchCustomerToAgent();
      }
      return call;
    }
    return null;
  },
  
  // Get queue status
  getStatus() {
    const agents = [];
    for (const [peerId, agent] of this.availableAgents) {
      agents.push(agent);
    }
    return {
      waitingCustomers: this.waitingCustomers.length,
      totalAgents: this.availableAgents.size,
      availableAgents: agents.filter(a => a.status === 'available').length,
      activeCalls: this.activeCallsMap.size,
      customers: this.waitingCustomers,
      agents: agents
    };
  },
  
  // Get customer position in queue
  getCustomerPosition(customerPeerId) {
    const index = this.waitingCustomers.findIndex(c => c.peerId === customerPeerId);
    return index + 1; // 1-indexed position, 0 means not in queue
  }
};

// Store for SSE connections
const sseConnections = {
  agents: new Map(),
  customers: new Map()
};

// Broadcast to all agents
function broadcastToAgents(event, data) {
  for (const [peerId, res] of sseConnections.agents) {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  }
}

// Broadcast to specific customer
function sendToCustomer(customerPeerId, event, data) {
  const res = sseConnections.customers.get(customerPeerId);
  if (res) {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  }
}

// API Routes

// Customer joins queue
app.post('/api/queue/join', (req, res) => {
  const { peerId, name, callType } = req.body;
  if (!peerId) {
    return res.status(400).json({ error: 'Peer ID is required' });
  }
  
  const customer = callQueue.addCustomer(peerId, name, callType);
  const position = callQueue.getCustomerPosition(peerId);
  
  // Check for immediate match
  const match = callQueue.tryMatchCustomerToAgent();
  if (match && match.customer.peerId === peerId) {
    // Customer was matched immediately
    sendToCustomer(peerId, 'matched', { 
      callId: match.id,
      agent: {
        peerId: match.agent.peerId,
        name: match.agent.name
      },
      callType: match.callType
    });
    broadcastToAgents('incoming-call', {
      callId: match.id,
      customer: {
        peerId: match.customer.peerId,
        name: match.customer.name
      },
      callType: match.callType
    });
  }
  
  broadcastToAgents('queue-update', callQueue.getStatus());
  
  res.json({ 
    success: true, 
    customer,
    position,
    queueStatus: callQueue.getStatus()
  });
});

// Customer leaves queue
app.post('/api/queue/leave', (req, res) => {
  const { peerId } = req.body;
  if (!peerId) {
    return res.status(400).json({ error: 'Peer ID is required' });
  }
  
  const customer = callQueue.removeCustomer(peerId);
  broadcastToAgents('queue-update', callQueue.getStatus());
  
  res.json({ success: true, customer });
});

// Agent registers
app.post('/api/agent/register', (req, res) => {
  const { peerId, name } = req.body;
  if (!peerId) {
    return res.status(400).json({ error: 'Peer ID is required' });
  }
  
  const agent = callQueue.registerAgent(peerId, name);
  
  // Check for waiting customers
  const match = callQueue.tryMatchCustomerToAgent();
  if (match) {
    sendToCustomer(match.customer.peerId, 'matched', {
      callId: match.id,
      agent: {
        peerId: match.agent.peerId,
        name: match.agent.name
      },
      callType: match.callType
    });
    broadcastToAgents('incoming-call', {
      callId: match.id,
      customer: {
        peerId: match.customer.peerId,
        name: match.customer.name
      },
      callType: match.callType
    });
  }
  
  broadcastToAgents('queue-update', callQueue.getStatus());
  
  res.json({ 
    success: true, 
    agent,
    queueStatus: callQueue.getStatus()
  });
});

// Agent updates status
app.post('/api/agent/status', (req, res) => {
  const { peerId, status } = req.body;
  if (!peerId || !status) {
    return res.status(400).json({ error: 'Peer ID and status are required' });
  }
  
  const agent = callQueue.setAgentStatus(peerId, status);
  
  if (status === 'available') {
    const match = callQueue.tryMatchCustomerToAgent();
    if (match) {
      sendToCustomer(match.customer.peerId, 'matched', {
        callId: match.id,
        agent: {
          peerId: match.agent.peerId,
          name: match.agent.name
        },
        callType: match.callType
      });
      broadcastToAgents('incoming-call', {
        callId: match.id,
        customer: {
          peerId: match.customer.peerId,
          name: match.customer.name
        },
        callType: match.callType
      });
    }
  }
  
  broadcastToAgents('queue-update', callQueue.getStatus());
  
  res.json({ success: true, agent });
});

// Agent unregisters
app.post('/api/agent/unregister', (req, res) => {
  const { peerId } = req.body;
  if (!peerId) {
    return res.status(400).json({ error: 'Peer ID is required' });
  }
  
  callQueue.removeAgent(peerId);
  broadcastToAgents('queue-update', callQueue.getStatus());
  
  res.json({ success: true });
});

// End call
app.post('/api/call/end', (req, res) => {
  const { callId, customerPeerId } = req.body;
  
  let call = null;
  if (callId) {
    call = callQueue.endCall(callId);
  } else if (customerPeerId) {
    // Find call by customer peer ID
    for (const [id, c] of callQueue.activeCallsMap) {
      if (c.customer.peerId === customerPeerId) {
        call = callQueue.endCall(id);
        break;
      }
    }
  }
  
  if (call) {
    sendToCustomer(call.customer.peerId, 'call-ended', { callId: call.id });
    broadcastToAgents('call-ended', { callId: call.id });
    broadcastToAgents('queue-update', callQueue.getStatus());
  }
  
  res.json({ success: true, call });
});

// Get queue status
app.get('/api/queue/status', (req, res) => {
  res.json(callQueue.getStatus());
});

// Get customer position
app.get('/api/queue/position/:peerId', (req, res) => {
  const position = callQueue.getCustomerPosition(req.params.peerId);
  res.json({ position, total: callQueue.waitingCustomers.length });
});

// SSE endpoint for agents
app.get('/api/events/agent/:peerId', (req, res) => {
  const { peerId } = req.params;
  
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  
  sseConnections.agents.set(peerId, res);
  
  // Send initial status
  res.write(`event: connected\n`);
  res.write(`data: ${JSON.stringify({ peerId })}\n\n`);
  res.write(`event: queue-update\n`);
  res.write(`data: ${JSON.stringify(callQueue.getStatus())}\n\n`);
  
  req.on('close', () => {
    sseConnections.agents.delete(peerId);
  });
});

// SSE endpoint for customers
app.get('/api/events/customer/:peerId', (req, res) => {
  const { peerId } = req.params;
  
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  
  sseConnections.customers.set(peerId, res);
  
  // Send initial status
  res.write(`event: connected\n`);
  res.write(`data: ${JSON.stringify({ peerId })}\n\n`);
  
  req.on('close', () => {
    sseConnections.customers.delete(peerId);
    // Remove customer from queue if they disconnect
    callQueue.removeCustomer(peerId);
    broadcastToAgents('queue-update', callQueue.getStatus());
  });
});

// Serve main pages
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/agent', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'agent.html'));
});

// Create HTTP server
const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Customer interface: http://localhost:${PORT}`);
  console.log(`Agent dashboard: http://localhost:${PORT}/agent`);
});

// Create PeerJS server
const peerServer = ExpressPeerServer(server, {
  path: '/peerjs',
  allow_discovery: true
});

app.use('/peerjs', peerServer);

// PeerJS server events
peerServer.on('connection', (client) => {
  console.log(`Peer connected: ${client.getId()}`);
});

peerServer.on('disconnect', (client) => {
  console.log(`Peer disconnected: ${client.getId()}`);
  
  // Clean up if agent disconnects
  const peerId = client.getId();
  if (callQueue.availableAgents.has(peerId)) {
    callQueue.removeAgent(peerId);
    broadcastToAgents('queue-update', callQueue.getStatus());
  }
  
  // Clean up if customer disconnects
  callQueue.removeCustomer(peerId);
  broadcastToAgents('queue-update', callQueue.getStatus());
});
