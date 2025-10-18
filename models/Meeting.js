const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  senderName: String,
  text: String,
  createdAt: { type: Date, default: Date.now },
});

const MeetingSchema = new mongoose.Schema({
  meetingId: { type: String, required: true, unique: true },
  title: String,
  creatorName: String,
  createdAt: { type: Date, default: Date.now },
  participants: [{ name: String, socketId: String }], 
  messages: [MessageSchema],
  isLocked: { type: Boolean, default: false }, 
});

module.exports = mongoose.model('Meeting', MeetingSchema);
