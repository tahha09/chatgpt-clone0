const apiBaseUrl = 'http://localhost:3000/api';

let currentChatId = null;

// DOM Elements
const chatListEl = document.getElementById('chatList');
const newChatBtn = document.getElementById('newChatBtn');
const darkModeToggle = document.getElementById('darkModeToggle');
const messagesEl = document.getElementById('messages');
const messageForm = document.getElementById('messageForm');
const messageInput = document.getElementById('messageInput');

function createMessageElement(message, role) {
  if (role === 'typing') {
    const typingLoader = document.createElement('div');
    typingLoader.id = 'typingLoader';
    for (let i = 0; i < 3; i++) {
      const dot = document.createElement('div');
      dot.className = 'typingDot';
      typingLoader.appendChild(dot);
    }
    typingLoader.classList.add('message', 'assistant');
    return typingLoader;
  }
  const msgEl = document.createElement('div');
  msgEl.classList.add('message', role);
  msgEl.textContent = message;
  return msgEl;
}

function clearMessages() {
  messagesEl.innerHTML = '';
}

function scrollToBottom() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

async function loadChats() {
  try {
    const res = await fetch(apiBaseUrl + '/chats');
    const chats = await res.json();
    chatListEl.innerHTML = '';
    chats.forEach(chat => {
      const chatItem = document.createElement('div');
      chatItem.classList.add('chat-item');
      chatItem.textContent = chat.title || 'New Chat';
      chatItem.dataset.chatId = chat.id;
      chatItem.addEventListener('click', () => selectChat(chat.id, chatItem));
      if (chat.id == currentChatId) {
        chatItem.classList.add('active');
      }
      chatListEl.appendChild(chatItem);
    });
  } catch (error) {
    alert('Failed to load chats');
    console.error(error);
  }
}

async function selectChat(chatId, chatItemEl) {
  currentChatId = chatId;
  Array.from(chatListEl.children).forEach(child => child.classList.remove('active'));
  chatItemEl.classList.add('active');
  clearMessages();
  try {
    const res = await fetch(apiBaseUrl + `/chat/${chatId}`);
    const messages = await res.json();
    messages.forEach(msg => {
      const msgEl = createMessageElement(msg.content, msg.role);
      messagesEl.appendChild(msgEl);
    });
    scrollToBottom();
  } catch (error) {
    alert('Failed to load chat messages');
    console.error(error);
  }
}

async function createNewChat() {
  const firstMessage = prompt('Enter your first message for new chat:');
  if (!firstMessage) return;

  try {
    const res = await fetch(apiBaseUrl + '/chat/new', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: firstMessage }),
    });
    const data = await res.json();
    if (data.chat_id) {
      currentChatId = data.chat_id;
      await loadChats();
      const chatItems = Array.from(chatListEl.children);
      const currentChatItem = chatItems.find(item => item.dataset.chatId == currentChatId);
      if (currentChatItem) {
        currentChatItem.classList.add('active');
      }
      await selectChat(currentChatId, currentChatItem);
    } else {
      alert('Failed to create new chat');
    }
  } catch (error) {
    alert('Failed to create new chat');
    console.error(error);
  }
}

async function sendMessage(message) {
  if (!currentChatId) {
    alert('Please create or select a chat first.');
    return;
  }
  if (!message.trim()) return;

  // Add user message to UI
  const userMsgEl = createMessageElement(message, 'user');
  messagesEl.appendChild(userMsgEl);
  scrollToBottom();

  // Add typing loader
  const typingEl = createMessageElement('', 'typing');
  messagesEl.appendChild(typingEl);
  scrollToBottom();

  try {
    const res = await fetch(apiBaseUrl + `/chat/${currentChatId}/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    });
    const data = await res.json();

    // Remove typing loader
    messagesEl.removeChild(typingEl);

    if (data.reply) {
      const assistantMsgEl = createMessageElement(data.reply, 'assistant');
      messagesEl.appendChild(assistantMsgEl);
      scrollToBottom();
    } else {
      alert('Failed to get assistant reply');
    }
  } catch (error) {
    alert('Failed to send message');
    console.error(error);
  }
}

// Event Listeners
newChatBtn.addEventListener('click', createNewChat);

messageForm.addEventListener('submit', e => {
  e.preventDefault();
  const message = messageInput.value;
  sendMessage(message);
  messageInput.value = '';
});

darkModeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
});

// Initial load
loadChats();
