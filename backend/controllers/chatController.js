const db = require('../db');
const OpenAI = require('openai');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Helper to get last N messages for context (default 10)
const getLastMessages = (chat_id, limit = 10) => {
  return new Promise((resolve, reject) => {
    db.all(
      `SELECT role, content FROM messages WHERE chat_id = ? ORDER BY created_at DESC LIMIT ?`,
      [chat_id, limit],
      (err, rows) => {
        if (err) return reject(err);
        // Reverse to get chronological order
        resolve(rows.reverse());
      }
    );
  });
};

// Generate chat title using OpenAI from first user message content
const generateChatTitle = async (firstMessage) => {
  try {
    const prompt = `Generate a concise chat title for the following message:\n\n${firstMessage}`;
    const response = await openai.createChatCompletion({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      max_tokens: 10,
    });
    const title = response.data.choices[0].message.content.trim();
    return title;
  } catch (error) {
    console.error("Error generating chat title: ", error);
    return "New Chat";
  }
};

exports.createChat = async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }
    const title = await generateChatTitle(message);

    db.run(
      `INSERT INTO chats (title) VALUES (?)`,
      [title],
      function (err) {
        if (err) {
          console.error(err);
          return res.status(500).json({ error: "Failed to create chat" });
        }
        const chat_id = this.lastID;
        // Insert the initial user message
        db.run(
          `INSERT INTO messages (chat_id, role, content) VALUES (?, ?, ?)`,
          [chat_id, 'user', message],
          (err2) => {
            if (err2) {
              console.error(err2);
              return res.status(500).json({ error: "Failed to save message" });
            }
            res.json({ chat_id, title });
          }
        );
      }
    );
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};

exports.getChat = (req, res) => {
  const chat_id = req.params.id;
  db.all(
    `SELECT id, role, content, created_at FROM messages WHERE chat_id = ? ORDER BY created_at ASC`,
    [chat_id],
    (err, rows) => {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: "Failed to get chat history" });
      }
      res.json(rows);
    }
  );
};

exports.sendMessage = async (req, res) => {
  const chat_id = req.params.id;
  const { message } = req.body;

  if (!message) {
    return res.status(400).json({ error: "Message content is required" });
  }

  try {
    // Save user's message first
    await new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO messages (chat_id, role, content) VALUES (?, 'user', ?)`,
        [chat_id, message],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });

    // Get last 10 messages for context including the new one
    const history = await getLastMessages(chat_id, 10);

    // Prepare messages for OpenAI API call
    const messages = history.map(m => ({ role: m.role, content: m.content }));
    messages.push({ role: "user", content: message });

    // Call OpenAI chat completion API
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages,
      temperature: 0.7,
    });

    const assistantReply = completion.choices[0].message.content.trim();

    // Save assistant reply
    await new Promise((resolve, reject) => {
      db.run(
        `INSERT INTO messages (chat_id, role, content) VALUES (?, 'assistant', ?)`,
        [chat_id, assistantReply],
        (err) => {
          if (err) reject(err);
          else resolve();
        }
      );
    });

    res.json({ reply: assistantReply });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to process message" });
  }
};
