require('dotenv').config();
const express = require('express');
const cors = require('cors');

const path = require('path');
const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Serve frontend static files
app.use(express.static(path.join(__dirname, '../frontend')));

// Routes
const chatRoutes = require('./routes/chat');
app.use('/api/chat', chatRoutes);

// Endpoint to get all chat titles
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./chat.db');

app.get('/api/chats', (req, res) => {
  db.all('SELECT id, title, created_at FROM chats ORDER BY created_at DESC', [], (err, rows) => {
    if (err) {
      console.error(err.message);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(rows);
  });
});

// Redirect root requests to frontend index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Start server
app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
