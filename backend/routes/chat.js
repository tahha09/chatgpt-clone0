const express = require('express');
const router = express.Router();

const chatController = require('../controllers/chatController');

router.post('/new', chatController.createChat);
router.get('/:id', chatController.getChat);
router.post('/:id/message', chatController.sendMessage);

module.exports = router;
