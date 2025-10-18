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

// Allowed origins for CORS
const allowedOrigins = [
  'http://localhost:3000', // local dev
  'https://tranquil-shortbread-66b8e3.netlify.app' // Netlify frontend
];

// CORS middleware
app.use(cors({
  origin: function(origin, callback){
    // allow requests with no origin (like Postman or server-to-server)
    if(!origin) return callback(null, true);
    if(allowedOrigins.indexOf(origin) === -1){
      const msg = 'The CORS policy for this site does not allow access from the specified Origin.';
      return callback(new Error(msg), false);
    }
    return callback(null, true);
  },
  credentials: true
}));

app.use(express.json());
app.use('/api/meetings', meetingsRoutes);
app.use('/api/schedule', scheduleRoutes);

// Connect to MongoDB
connectDB(process.env.MONGODB_URI);

// Socket.IO server with CORS
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

const meetingsMap = new Map();

io.on('connection', (socket) => {
  console.log('socket connected', socket.id);

  socket.on('join-room', async ({ meetingId, userName }) => {
    console.log(`${userName} joining ${meetingId}`);
    socket.join(meetingId);

    if (!meetingsMap.has(meetingId)) meetingsMap.set(meetingId, new Map());
    meetingsMap.get(meetingId).set(socket.id, { socketId: socket.id, userName });

    socket.to(meetingId).emit('user-joined', { socketId: socket.id, userName });

    const participants = Array.from(meetingsMap.get(meetingId).values())
      .filter(p => p.socketId !== socket.id);
    socket.emit('joined-success', { participants });

    try {
      await Meeting.updateOne(
        { meetingId },
        { $addToSet: { participants: { name: userName, socketId: socket.id } } },
        { upsert: true }
      );
    } catch (e) { console.error('DB update error join', e); }
  });

  socket.on('signal', ({ to, from, data, type }) => {
    if (!to) return;
    io.to(to).emit('signal', { from, data, type });
  });

  socket.on('chat-message', async ({ meetingId, sender, message }) => {
    io.in(meetingId).emit('chat-message', { sender, message, createdAt: new Date() });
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

  socket.on('toggle-audio', ({ meetingId, socketId, muted }) => {
    socket.to(meetingId).emit('toggle-audio', { socketId, muted });
  });

  socket.on('toggle-video', ({ meetingId, socketId, videoOn }) => {
    socket.to(meetingId).emit('toggle-video', { socketId, videoOn });
  });

  socket.on('leave-room', ({ meetingId, userName }) => {
    socket.leave(meetingId);
    const map = meetingsMap.get(meetingId);
    if (map) {
      map.delete(socket.id);
      socket.to(meetingId).emit('user-left', { socketId: socket.id, userName });
      if (map.size === 0) meetingsMap.delete(meetingId);
    }
  });

  socket.on('disconnect', () => {
    console.log('socket disconnected', socket.id);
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

// Optional root route to test backend
app.get('/', (req, res) => {
  res.send('Backend is running!');
});

server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
