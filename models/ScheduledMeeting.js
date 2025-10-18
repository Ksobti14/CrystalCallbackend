const mongoose = require('mongoose');

const ScheduledMeetingSchema = new mongoose.Schema({
  meetingId: { type: String, required: true, unique: true },
  title: String,
  creatorName: String,
  scheduledAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
  description: String,
});

module.exports = mongoose.model('ScheduledMeeting', ScheduledMeetingSchema);
