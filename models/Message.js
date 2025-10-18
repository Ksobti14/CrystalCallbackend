const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  meetingId: { type: String, required: true },
  senderName: String,
  text: String,
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Message', MessageSchema);
