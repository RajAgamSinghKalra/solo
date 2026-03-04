import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Terminal, Send, Bot, User as UserIcon } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@ui/components/Card';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

// Stub AI responses for MVP
const STUB_RESPONSES: Record<string, string> = {
  default:
    "I'm your Solo Console AI assistant. I can help you organize tasks, suggest priorities, and plan your day. Try asking me to 'plan my day' or 'categorize my tasks'.",
  plan: "Based on your current quests, I'd suggest:\n\n🌅 Morning: Focus on your highest priority tasks\n☀️ Afternoon: Tackle medium-difficulty quests\n🌙 Evening: Complete quick E-rank tasks\n\nThis optimizes your energy levels for maximum XP gain!",
  help: "Available commands:\n• 'plan my day' — Get AI scheduling suggestions\n• 'categorize tasks' — Auto-organize your backlog\n• 'suggest difficulty' — Get difficulty ratings\n• 'motivate me' — Get a productivity boost\n\nMore AI features coming with local ONNX inference!",
  motivate:
    "🗡️ 'I alone level up.'\n\nYou've got quests waiting, Hunter. Every task completed is XP earned. Every day consistent builds your streak. The system rewards those who persist.\n\nArise. Complete your quests.",
};

function getStubResponse(input: string): string {
  const lower = input.toLowerCase();
  if (lower.includes('plan')) return STUB_RESPONSES.plan;
  if (lower.includes('help')) return STUB_RESPONSES.help;
  if (lower.includes('motivate') || lower.includes('inspire')) return STUB_RESPONSES.motivate;
  return STUB_RESPONSES.default;
}

export const AiConsoleWidget: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '0',
      role: 'assistant',
      content: "Solo Console AI initialized. Type 'help' for available commands. 🗡️",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    const text = input.trim();
    if (!text) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    // Simulate AI response delay
    setTimeout(
      () => {
        const response: Message = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: getStubResponse(text),
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, response]);
        setIsTyping(false);
      },
      800 + Math.random() * 700
    );
  };

  return (
    <Card glow className="flex h-full flex-col">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Terminal size={16} className="text-neon-cyan" />
          <CardTitle>AI Console</CardTitle>
        </div>
        <span className="bg-neon-green/10 text-neon-green rounded px-2 py-0.5 font-mono text-[10px] text-gray-600">
          STUB MODE
        </span>
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col">
        {/* Messages area */}
        <div ref={scrollRef} className="mb-3 flex-1 space-y-3 overflow-y-auto pr-1">
          <AnimatePresence>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : ''}`}
              >
                {msg.role === 'assistant' && (
                  <div className="bg-neon-cyan/10 border-neon-cyan/20 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border">
                    <Bot size={12} className="text-neon-cyan" />
                  </div>
                )}

                <div
                  className={`max-w-[80%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${
                    msg.role === 'user'
                      ? 'bg-neon-purple/15 border-neon-purple/20 border text-gray-200'
                      : 'border border-white/5 bg-white/[0.03] text-gray-300'
                  } `}
                >
                  {msg.content}
                </div>

                {msg.role === 'user' && (
                  <div className="bg-neon-purple/10 border-neon-purple/20 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border">
                    <UserIcon size={12} className="text-neon-purple" />
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {isTyping && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex items-center gap-2"
            >
              <div className="bg-neon-cyan/10 border-neon-cyan/20 flex h-6 w-6 items-center justify-center rounded-lg border">
                <Bot size={12} className="text-neon-cyan" />
              </div>
              <div className="flex gap-1 px-3 py-2">
                <span className="bg-neon-cyan/60 h-1.5 w-1.5 animate-bounce rounded-full [animation-delay:-0.3s]" />
                <span className="bg-neon-cyan/60 h-1.5 w-1.5 animate-bounce rounded-full [animation-delay:-0.15s]" />
                <span className="bg-neon-cyan/60 h-1.5 w-1.5 animate-bounce rounded-full" />
              </div>
            </motion.div>
          )}
        </div>

        {/* Input area */}
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Type a command..."
            className="console-input flex-1 rounded-lg px-3 py-2 text-sm"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim()}
            className="bg-neon-cyan/10 border-neon-cyan/20 text-neon-cyan hover:bg-neon-cyan/20 rounded-lg border p-2.5 transition-colors disabled:opacity-30"
          >
            <Send size={16} />
          </button>
        </div>
      </CardContent>
    </Card>
  );
};
