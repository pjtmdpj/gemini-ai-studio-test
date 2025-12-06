import React, { useRef, useEffect } from 'react';
import { Message } from '../types';

interface ChatInterfaceProps {
  messages: Message[];
  toggleSidebar: () => void;
}

export const ChatInterface: React.FC<ChatInterfaceProps> = ({ messages, toggleSidebar }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="flex-1 flex flex-col h-full bg-background relative overflow-hidden">
      {/* Header */}
      <div className="h-14 border-b border-secondary/20 flex items-center px-4 bg-background/50 backdrop-blur-sm sticky top-0 z-10">
        <button onClick={toggleSidebar} className="md:hidden mr-4 text-gray-400">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <div className="flex items-center space-x-2">
          <span className="text-primary font-medium">Gemini 2.5 Flash</span>
          <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold uppercase tracking-wide">Live</span>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center text-gray-500 space-y-4">
             <div className="w-16 h-16 rounded-full bg-secondary/30 flex items-center justify-center mb-2">
                <svg className="w-8 h-8 opacity-50" fill="currentColor" viewBox="0 0 24 24"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/><path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/></svg>
             </div>
             <p className="text-lg font-medium">Start a conversation</p>
             <p className="max-w-md text-sm">Tap the microphone below to begin a hands-free voice chat with Gemini.</p>
          </div>
        )}
        
        {messages.map((msg) => (
          <div key={msg.id} className={`flex w-full ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] md:max-w-[70%] rounded-2xl px-5 py-3 ${
              msg.role === 'user' 
                ? 'bg-secondary/40 text-gray-100 rounded-br-none' 
                : 'bg-transparent text-gray-100 pl-0'
            }`}>
              {msg.role === 'model' && (
                 <div className="flex items-center space-x-2 mb-1">
                    <div className="w-4 h-4 rounded-sm bg-gradient-to-br from-blue-400 to-purple-500"></div>
                    <span className="text-xs font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-300 to-purple-300">Gemini</span>
                 </div>
              )}
              <div className="prose prose-invert prose-sm leading-relaxed">
                {msg.text}
                {!msg.isFinal && <span className="inline-block w-1.5 h-4 ml-1 align-middle bg-primary/70 animate-pulse"></span>}
              </div>
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  );
};
