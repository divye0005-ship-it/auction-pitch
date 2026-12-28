import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquare, Send, X, Zap } from 'lucide-react';
import { Message } from '../types';
import { dbService } from '../services/dbService';

interface ChatPanelProps {
  roomId: string;
  userId: string;
  userName: string;
  hasOtherHumans?: boolean;
}

const ChatPanel: React.FC<ChatPanelProps> = ({ roomId, userId, userName, hasOtherHumans = true }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [reactions, setReactions] = useState<{ id: number, emoji: string }[]>([]);
  const [previewMessage, setPreviewMessage] = useState<Message | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  const userIdRef = useRef(userId);
  userIdRef.current = userId;

  const hasInitializedRef = useRef(false);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  const previewTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reactionTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const isLocalRoomId = roomId.startsWith('solo_') || roomId.startsWith('local_');
  const shouldListen = isLocalRoomId || hasOtherHumans || isOpen;

  useEffect(() => {
    hasInitializedRef.current = false;
    seenMessageIdsRef.current = new Set();
    setUnreadCount(0);
    setPreviewMessage(null);
  }, [roomId]);

  useEffect(() => {
    if (!shouldListen) return;

    const unsubscribe = dbService.subscribeToMessages(roomId, (msgs) => {
      if (!hasInitializedRef.current) {
        hasInitializedRef.current = true;
        msgs.forEach((m, idx) => {
          seenMessageIdsRef.current.add(m.id || `${m.userId}_${idx}_${m.text}`);
        });
        setMessages(msgs);
        return;
      }

      const newlyArrived: Message[] = [];
      msgs.forEach((m, idx) => {
        const key = m.id || `${m.userId}_${idx}_${m.text}`;
        if (!seenMessageIdsRef.current.has(key)) {
          seenMessageIdsRef.current.add(key);
          newlyArrived.push(m);
        }
      });

      const fromOthers = newlyArrived.filter((m) => m.userId !== userIdRef.current);
      if (fromOthers.length > 0 && !isOpenRef.current) {
        const latestMsg = fromOthers[fromOthers.length - 1];
        setUnreadCount((prev) => prev + fromOthers.length);
        setPreviewMessage(latestMsg);
        if (previewTimeoutRef.current) clearTimeout(previewTimeoutRef.current);
        previewTimeoutRef.current = setTimeout(() => setPreviewMessage(null), 3000);
      }

      setMessages(msgs);
    });
    return () => {
      unsubscribe();
      if (previewTimeoutRef.current) clearTimeout(previewTimeoutRef.current);
      reactionTimeoutsRef.current.forEach(clearTimeout);
      reactionTimeoutsRef.current = [];
    };
  }, [roomId, shouldListen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = inputText.trim().slice(0, 499);
    if (!trimmed) return;

    const newMessage: Message = {
      userId,
      userName,
      text: trimmed,
      timestamp: null,
    };

    setInputText('');
    try {
      await dbService.sendMessage(roomId, newMessage);
    } catch {
      setInputText(trimmed);
    }
  };

  const handleReaction = (emoji: string) => {
    const id = Date.now() + Math.random();
    setReactions(prev => [...prev, { id, emoji }]);
    const tid = setTimeout(() => {
      setReactions(prev => prev.filter(r => r.id !== id));
    }, 2000);
    reactionTimeoutsRef.current.push(tid);
  };

  const emojis = ['🔥', '😱', '💰', '👑', '😂', '⚡'];

  return (
    <>
      {/* Floating Reactions */}
      <div className="fixed bottom-24 right-4 z-50 pointer-events-none">
        <AnimatePresence>
          {reactions.map(r => (
            <motion.div
              key={r.id}
              initial={{ y: 0, opacity: 1, scale: 0.5 }}
              animate={{ y: -300, opacity: 0, scale: 3, rotate: Math.random() * 40 - 20 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.5, ease: "easeOut" }}
              className="text-5xl absolute bottom-0 right-0 drop-shadow-[0_0_15px_rgba(255,255,255,0.5)]"
            >
              {r.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Message Preview Toast */}
      <AnimatePresence>
        {!isOpen && previewMessage && (
          <motion.div
            initial={{ opacity: 0, y: 20, x: 20, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.2 } }}
            className="fixed bottom-24 right-6 z-[60] max-w-[200px]"
          >
            <div className="bg-cyan-500 text-black px-4 py-2 rounded-full shadow-[0_0_20px_rgba(34,211,238,0.4)] border border-cyan-400/50 flex items-center gap-2 overflow-hidden">
              <div className="flex flex-col min-w-0">
                <span className="text-[8px] font-black uppercase tracking-tighter opacity-70 truncate">{previewMessage.userName}</span>
                <p className="text-[10px] font-bold truncate leading-tight">{previewMessage.text}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chat Toggle Button */}
      <AnimatePresence>
        {!isOpen && (
          <motion.button
            type="button"
            aria-label={unreadCount > 0 ? `Open Chat (${unreadCount} unread messages)` : 'Open Chat'}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            onClick={() => {
              setIsOpen(true);
              setUnreadCount(0);
              setPreviewMessage(null);
            }}
            className={`fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-50 w-14 h-14 rounded-full glass-dark text-cyan-400 shadow-[0_0_30px_rgba(34,211,238,0.22)] flex flex-col items-center justify-center gap-0.5 hover:scale-110 active:scale-95 transition-all group cursor-pointer border ${
              unreadCount > 0 ? 'border-red-500/70 shadow-[0_0_28px_rgba(239,68,68,0.4)]' : 'border-cyan-400/35'
            }`}
          >
            <span className="absolute inset-0 rounded-full overflow-hidden pointer-events-none">
              <span className="absolute inset-0 bg-gradient-to-br from-cyan-400/10 to-purple-600/10 opacity-0 group-hover:opacity-100 transition-opacity" />
            </span>
            <MessageSquare className="w-5 h-5 relative z-10" />
            <span className="text-[9px] font-black uppercase tracking-wider leading-none text-cyan-300 relative z-10">
              Chat
            </span>
            {unreadCount > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="absolute -top-1 -right-1 z-20 flex items-center justify-center"
              >
                <span className="animate-ping absolute inline-flex h-5 w-5 rounded-full bg-red-500 opacity-75" />
                <span className="relative bg-red-500 text-white text-[10px] font-black min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center border-2 border-slate-950 shadow-[0_0_10px_rgba(239,68,68,0.9)]">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              </motion.span>
            )}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Chat Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed inset-y-0 right-0 w-full max-w-sm bg-[#0a0f1a]/95 backdrop-blur-xl border-l border-white/15 z-[70] flex flex-col shadow-[0_0_50px_rgba(0,0,0,0.8)]"
          >
            <div className="p-6 border-b border-white/10 flex items-center justify-between bg-white/5">
              <div className="flex flex-col">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-[0.3em] mb-1">Real-time</span>
                <h3 className="text-white font-black uppercase tracking-widest flex items-center gap-2 text-sm">
                  <Zap className="w-4 h-4 text-cyan-400" />
                  Live Chat
                </h3>
              </div>
              <button type="button" aria-label="Close Live Chat" onClick={() => setIsOpen(false)} className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
              {messages.map((msg, idx) => (
                <div key={msg.id || `${msg.userId}_${idx}`} className={`flex flex-col ${msg.userId === userId ? 'items-end' : 'items-start'}`}>
                  <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2 px-1">{msg.userName}</span>
                  <div className={`px-4 py-3 rounded-2xl max-w-[90%] text-sm font-medium leading-relaxed shadow-lg ${
                    msg.userId === userId 
                      ? 'bg-gradient-to-br from-cyan-400 to-cyan-600 text-black rounded-tr-none' 
                      : 'bg-white/10 text-white border border-white/5 rounded-tl-none'
                  }`}>
                    {msg.text}
                  </div>
                </div>
              ))}
              {messages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-4 opacity-50">
                  <MessageSquare className="w-12 h-12" />
                  <p className="text-xs font-black uppercase tracking-widest">No messages yet</p>
                </div>
              )}
            </div>

            <div className="p-6 border-t border-white/10 bg-white/5">
              <div className="flex gap-3 mb-6 justify-center">
                {emojis.map(e => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => handleReaction(e)}
                    className="text-2xl hover:scale-150 active:scale-90 transition-transform duration-200"
                  >
                    {e}
                  </button>
                ))}
              </div>
              <form onSubmit={handleSendMessage} className="flex gap-3">
                <input
                  type="text"
                  maxLength={499}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1 bg-white/5 border border-white/10 rounded-2xl px-5 py-3 text-sm text-white focus:outline-none focus:border-cyan-400/50 transition-colors placeholder:text-slate-600"
                />
                <button
                  type="submit"
                  aria-label="Send message"
                  className="w-12 h-12 rounded-2xl bg-cyan-400 text-black flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-[0_0_20px_rgba(34,211,238,0.3)] cursor-pointer"
                >
                  <Send className="w-5 h-5" />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default ChatPanel;
