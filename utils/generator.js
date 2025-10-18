// simple meeting id generator (readable)
const { v4: uuidv4 } = require('uuid');

function generateMeetingId() {
  // return short id (first 8 chars of uuid)
  return uuidv4().split('-')[0];
}

module.exports = generateMeetingId;
