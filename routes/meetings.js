const express = require('express');
const router = express.Router();
const meetingsController = require('../controllers/meetingsController');

router.post('/', meetingsController.createMeeting);
router.get('/:meetingId', meetingsController.getMeeting);
router.post('/:meetingId/messages', meetingsController.postMessage);
router.get('/:meetingId/messages', meetingsController.getMessages);

module.exports = router;
