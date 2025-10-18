const Meeting = require('../models/Meeting');
const Message = require('../models/Message');
const generateMeetingId = require('../utils/generator');

exports.createMeeting = async (req, res) => {
  try {
    const { title, creatorName } = req.body;
    const meetingId = generateMeetingId();

    const meeting = new Meeting({
      meetingId,
      title,
      creatorName,
      participants: [],
      messages: [],
    });

    await meeting.save();
    res.status(201).json({ meetingId, title, creatorName });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};
exports.getMeeting = async (req, res) => {
  try {
    const { meetingId } = req.params;
    const meeting = await Meeting.findOne({ meetingId });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });
    res.json(meeting);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};
exports.postMessage = async (req, res) => {
  try {
    const { meetingId } = req.params;
    const { senderName, text } = req.body;
    const msg = new Message({ meetingId, senderName, text });
    await msg.save();

    await Meeting.updateOne(
      { meetingId },
      { $push: { messages: { senderName, text } } }
    );
    res.status(201).json(msg);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};
exports.getMessages = async (req, res) => {
  try {
    const { meetingId } = req.params;
    const messages = await Message.find({ meetingId }).sort({ createdAt: 1 });
    res.json(messages);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};
