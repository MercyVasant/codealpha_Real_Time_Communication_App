const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const Room = require('../models/Room');
const { protect } = require('../middleware/auth');

// @route   POST /api/rooms
// @desc    Create a new room
// @access  Private
router.post('/', protect, async (req, res) => {
  try {
    const { name } = req.body;

    if (!name) {
      return res.status(400).json({ message: 'Room name is required' });
    }

    const roomId = uuidv4().slice(0, 8).toUpperCase();

    const room = await Room.create({
      roomId,
      name,
      host: req.user._id,
      participants: [req.user._id],
    });

    res.status(201).json({
      _id: room._id,
      roomId: room.roomId,
      name: room.name,
      host: req.user.username,
    });
  } catch (error) {
    console.error('Create room error:', error);
    res.status(500).json({ message: 'Server error creating room' });
  }
});

// @route   GET /api/rooms/:roomId
// @desc    Get room info by roomId
// @access  Private
router.get('/:roomId', protect, async (req, res) => {
  try {
    const room = await Room.findOne({ roomId: req.params.roomId }).populate(
      'host',
      'username email'
    );

    if (!room) {
      return res.status(404).json({ message: 'Room not found' });
    }

    if (!room.isActive) {
      return res.status(410).json({ message: 'This room has ended' });
    }

    res.json({
      _id: room._id,
      roomId: room.roomId,
      name: room.name,
      host: room.host,
      participantCount: room.participants.length,
    });
  } catch (error) {
    console.error('Get room error:', error);
    res.status(500).json({ message: 'Server error fetching room' });
  }
});

// @route   GET /api/rooms
// @desc    Get all active rooms (for dashboard)
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const rooms = await Room.find({ isActive: true })
      .populate('host', 'username')
      .sort({ createdAt: -1 })
      .limit(20);

    res.json(rooms);
  } catch (error) {
    console.error('List rooms error:', error);
    res.status(500).json({ message: 'Server error listing rooms' });
  }
});

module.exports = router;
