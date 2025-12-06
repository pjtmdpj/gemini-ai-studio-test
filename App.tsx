import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { ChatInterface } from './components/ChatInterface';
import { ControlBar } from './components/ControlBar';
import { Message, ConnectionState } from './types';
import { LiveClient } from './services/liveClient';

const App: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const [messages, setMessages] = useState<Message[]>([]);
  const [audioLevel, setAudioLevel] = useState(0);
  
  const liveClientRef = useRef<LiveClient | null>(null);

  // Initialize Client
  useEffect(() => {
    liveClientRef.current = new LiveClient({
      onConnectionStateChange: (state) => setConnectionState(state),
      onAudioData: (level) => setAudioLevel(level),
      onError: (err) => console.error(err),
      onTranscription: (text, role, isFinal) => {
        setMessages(prev => {
          const lastMsg = prev[prev.length - 1];
          const isStreamingUpdate = lastMsg && lastMsg.role === role && !lastMsg.isFinal;
          
          if (isStreamingUpdate) {
            const updated = [...prev];
            updated[updated.length - 1] = {
              ...lastMsg,
              text,
              isFinal
            };
            return updated;
          } else {
             // Avoid empty messages
             if (!text || !text.trim()) return prev;

             // Heuristic: If new message is identical to last final message, ignore it to prevent dupes
             // This sometimes happens if the API sends a final confirmation for an already finalized turn
             if (lastMsg && lastMsg.isFinal && lastMsg.role === role && lastMsg.text === text) {
                return prev;
             }

             const newMsg: Message = {
                id: Date.now().toString() + Math.random().toString(36).substring(7),
                role,
                text,
                timestamp: new Date(),
                isFinal
             };
             return [...prev, newMsg];
          }
        });
      }
    });

    return () => {
      liveClientRef.current?.disconnect();
    };
  }, []);

  const handleToggleConnection = useCallback(async () => {
    if (!liveClientRef.current) return;

    if (connectionState === ConnectionState.CONNECTED) {
      await liveClientRef.current.disconnect();
      setConnectionState(ConnectionState.DISCONNECTED);
    } else {
      await liveClientRef.current.connect();
    }
  }, [connectionState]);

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  return (
    <div className="flex h-screen w-full bg-background text-white overflow-hidden">
      {/* Overlay for mobile sidebar */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-10 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      
      <Sidebar isOpen={isSidebarOpen} toggleSidebar={toggleSidebar} />
      
      <main className="flex-1 flex flex-col relative w-full h-full transition-all duration-300">
        <ChatInterface 
          messages={messages} 
          toggleSidebar={toggleSidebar}
        />
        <ControlBar 
          connectionState={connectionState} 
          onToggleConnection={handleToggleConnection}
          audioLevel={audioLevel}
        />
      </main>
    </div>
  );
};

export default App;