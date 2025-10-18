require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const connectDB = require('./config/database');
const meetingsRoutes = require('./routes/meetings');
const scheduleRoutes = require('./routes/schedule');

const Meeting = require('./models/Meeting');

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;
const FRONTEND_ORIGIN = process.env.FRONTEND_URL || 'http://localhost:3000';

app.use(cors({ origin: FRONTEND_ORIGIN }));
app.use(express.json());
app.use('/api/meetings', meetingsRoutes);
app.use('/api/schedule', scheduleRoutes);
connectDB(process.env.MONGODB_URI);
const io = new Server(server, {
  cors: {
    origin: FRONTEND_ORIGIN,
    methods: ['GET', 'POST']
  }
});
const meetingsMap = new Map();

io.on('connection', (socket) => {
  console.log('socket connected', socket.id);
  socket.on('join-room', async ({ meetingId, userName }) => {
    console.log(`${userName} joining ${meetingId}`);
    socket.join(meetingId);

    // add to meetingsMap
    if (!meetingsMap.has(meetingId)) meetingsMap.set(meetingId, new Map());
    meetingsMap.get(meetingId).set(socket.id, { socketId: socket.id, userName });

    // notify existing participants about new user (so they can create offer)
    socket.to(meetingId).emit('user-joined', { socketId: socket.id, userName });

    // reply with list of existing participants (so new user can create offers to them)
    const participants = Array.from(meetingsMap.get(meetingId).values()).filter(p => p.socketId !== socket.id);
    socket.emit('joined-success', { participants });

    // update DB meeting participants (best-effort)
    try {
      await Meeting.updateOne(
        { meetingId },
        { $addToSet: { participants: { name: userName, socketId: socket.id } } },
        { upsert: true }
      );
    } catch (e) { console.error('DB update error join', e); }
  });

  // signaling: offer, answer, ice-candidate
  // forward to targetSocketId
  socket.on('signal', ({ to, from, data, type }) => {
    // type can be 'offer'|'answer'|'ice-candidate'
    if (!to) return;
    io.to(to).emit('signal', { from, data, type });
  });

  // chat message broadcast within meeting
  // { meetingId, senderName, text }
  
socket.on('chat-message', async ({ meetingId, sender, message }) => {
  // broadcast to everyone in room
  io.in(meetingId).emit('chat-message', { sender, message, createdAt: new Date() });

  // persist in DB
  try {
    const Message = require('./models/Message');
    const msg = new Message({ meetingId, senderName: sender, text: message });
    await msg.save();
    await Meeting.updateOne(
      { meetingId },
      { $push: { messages: { senderName: sender, text: message } } }
    );
  } catch (e) {
    console.error('Error saving chat message', e);
  }
});

  // screen-share events, mute/unmute notifications can be simple broadcasts
  socket.on('toggle-audio', ({ meetingId, socketId, muted }) => {
    socket.to(meetingId).emit('toggle-audio', { socketId, muted });
  });

  socket.on('toggle-video', ({ meetingId, socketId, videoOn }) => {
    socket.to(meetingId).emit('toggle-video', { socketId, videoOn });
  });

  // leave room
  socket.on('leave-room', ({ meetingId, userName }) => {
    socket.leave(meetingId);
    const map = meetingsMap.get(meetingId);
    if (map) {
      map.delete(socket.id);
      socket.to(meetingId).emit('user-left', { socketId: socket.id, userName });
      if (map.size === 0) {
        meetingsMap.delete(meetingId);
      }
    }
  });

  socket.on('disconnect', () => {
    console.log('socket disconnected', socket.id);
    // find which meeting(s) this socket was in and notify others
    for (const [meetingId, map] of meetingsMap.entries()) {
      if (map.has(socket.id)) {
        const info = map.get(socket.id);
        map.delete(socket.id);
        socket.to(meetingId).emit('user-left', { socketId: socket.id, userName: info.userName });
        if (map.size === 0) meetingsMap.delete(meetingId);
      }
    }
  });
});

server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
