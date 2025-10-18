const express = require('express');
const router = express.Router();
const scheduleController = require('../controllers/scheduleController');
router.post('/', scheduleController.scheduleMeeting);
router.get('/', scheduleController.listScheduledMeetings);

module.exports = router;
