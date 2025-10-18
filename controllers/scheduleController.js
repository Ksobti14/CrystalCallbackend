const ScheduledMeeting = require('../models/ScheduledMeeting');
const generateMeetingId = require('../utils/generator');
exports.scheduleMeeting = async (req, res) => {
  try {
    const { title, creatorName, scheduledAt, description } = req.body;
    const meetingId = generateMeetingId();

    const scheduled = new ScheduledMeeting({
      meetingId,
      title,
      creatorName,
      scheduledAt,
      description,
    });
    await scheduled.save();
    res.status(201).json(scheduled);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.listScheduledMeetings = async (req, res) => {
  try {
    const meetings = await ScheduledMeeting.find({}).sort({ scheduledAt: 1 });
    res.json(meetings);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};
