import React, { useState, useEffect, useRef } from 'react';
import { socket } from '../services/socket';
import { MessageCircle, X, Send } from 'lucide-react';
import { ChatMessage, Player } from '../types';
import { translations, Language } from '../utils/translations';

interface ChatBoxProps {
  roomId: string;
  players: Record<string, Player>;
  uiLanguage: Language;
}

export const ChatBox: React.FC<ChatBoxProps> = ({ roomId, players, uiLanguage }) => {
  const t = translations[uiLanguage];
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleNewMessage = (msg: ChatMessage) => {
      setMessages((prev) => [...prev.slice(-99), msg]);
      if (!isOpen) {
        setUnreadCount((prev) => prev + 1);
      }
    };

    socket.on('chat_message_received', handleNewMessage);
    return () => {
      socket.off('chat_message_received', handleNewMessage);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setUnreadCount(0);
    }
  }, [messages, isOpen]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    socket.emit('send_chat_message', { roomId, message: inputValue.trim() }, (res: { success: boolean; error?: string }) => {
      if (!res.success && res.error) {
        // Optional: show error toast or message
        console.warn('Chat Error:', res.error);
      }
    });

    setInputValue('');
  };

  return (
    <div style={{ position: 'fixed', bottom: '16px', right: '12px', zIndex: 1000, display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
      {isOpen ? (
        <div className="glass-card" style={{ 
          width: 'min(360px, calc(100vw - 24px))', 
          height: 'min(400px, 65vh)', 
          display: 'flex', 
          flexDirection: 'column',
          marginBottom: '10px',
          padding: 0,
          overflow: 'hidden',
          boxShadow: 'none',
          border: '1px solid var(--border-color)',
        }}>
          {/* Header */}
          <div style={{ 
            padding: '8px 12px 8px 16px', 
            borderBottom: '1px solid var(--border-color)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: 'var(--bg-primary)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'bold' }}>
              <MessageCircle size={18} color="var(--color-accent)" />
              {t.chat || 'Sohbet'}
            </div>
            <button 
              aria-label={uiLanguage === 'TR' ? 'Sohbeti kapat' : 'Close chat'}
              onClick={() => setIsOpen(false)}
              style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', minWidth: '40px', minHeight: '40px', borderRadius: '8px' }}
            >
              <X size={20} />
            </button>
          </div>

          {/* Messages Area */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px', backgroundColor: 'var(--bg-secondary)' }}>
            {messages.length === 0 ? (
              <div style={{ margin: 'auto', color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center' }}>
                İlk mesajı sen gönder!
              </div>
            ) : (
              messages.map(msg => {
                const myNickname = socket.id ? players[socket.id]?.nickname : undefined;
                const isMe = msg.playerId === socket.id || (Boolean(myNickname) && msg.nickname === myNickname);
                const player = players[msg.playerId];
                const playerName = player?.nickname || msg.nickname || (uiLanguage === 'TR' ? 'Oyuncu' : 'Player');
                const playerColor = player ? player.color : '#9ca3af';

                return (
                  <div key={msg.id} style={{ 
                    alignSelf: isMe ? 'flex-end' : 'flex-start',
                    maxWidth: '85%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isMe ? 'flex-end' : 'flex-start',
                    gap: '2px'
                  }}>
                    {!isMe && (
                      <span style={{ fontSize: '0.75rem', color: playerColor, fontWeight: 'bold', marginLeft: '2px' }}>
                        {playerName}
                      </span>
                    )}
                    <div style={{
                      backgroundColor: isMe ? 'var(--color-accent)' : 'var(--bg-tile-empty)',
                      color: isMe ? '#fff' : 'var(--text-primary)',
                      padding: '8px 12px',
                      borderRadius: '4px',
                      borderBottomRightRadius: isMe ? '2px' : '12px',
                      borderBottomLeftRadius: !isMe ? '2px' : '12px',
                      fontSize: '0.9rem',
                      wordBreak: 'break-word',
                      border: isMe ? 'none' : '1px solid var(--border-color)',
                      boxShadow: 'none',
                    }}>
                      {msg.message}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <form onSubmit={handleSendMessage} style={{ 
            padding: '10px', 
            borderTop: '1px solid var(--border-color)',
            display: 'flex',
            gap: '8px',
            backgroundColor: 'var(--bg-primary)'
          }}>
            <input
              type="text"
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              placeholder={t.chatPlaceholder || 'Mesaj yaz...'}
              maxLength={150}
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: '4px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-tile-empty)',
                color: 'var(--text-primary)',
                outline: 'none',
                fontSize: '0.9rem'
              }}
            />
            <button 
              type="submit"
              aria-label={t.chatSend}
              disabled={!inputValue.trim()}
              style={{
                backgroundColor: inputValue.trim() ? 'var(--color-accent)' : 'var(--bg-tile-empty)',
                color: inputValue.trim() ? '#fff' : 'var(--text-muted)',
                border: 'none',
                borderRadius: '4px',
                padding: '8px 12px',
                cursor: inputValue.trim() ? 'pointer' : 'not-allowed',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s'
              }}
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      ) : (
        <button
          aria-label={uiLanguage === 'TR' ? 'Sohbeti aç' : 'Open chat'}
              onClick={() => setIsOpen(true)}
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            backgroundColor: 'var(--color-accent)',
            color: '#fff',
            border: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: 'none',
            transition: 'transform 0.2s',
            position: 'relative'
          }}
          onMouseOver={(e) => (e.currentTarget.style.transform = 'scale(1.05)')}
          onMouseOut={(e) => (e.currentTarget.style.transform = 'scale(1)')}
        >
          <MessageCircle size={24} />
          {unreadCount > 0 && (
            <div style={{
              position: 'absolute',
              top: '-4px',
              right: '-4px',
              backgroundColor: '#ef4444',
              color: '#fff',
              fontSize: '0.75rem',
              fontWeight: 'bold',
              borderRadius: '50%',
              width: '24px',
              height: '24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'none',
            }}>
              {unreadCount > 9 ? '9+' : unreadCount}
            </div>
          )}
        </button>
      )}
    </div>
  );
};
