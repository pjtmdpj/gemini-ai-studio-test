import React from 'react';
import { ConnectionState } from '../types';

interface ControlBarProps {
  connectionState: ConnectionState;
  onToggleConnection: () => void;
  audioLevel: number;
}

export const ControlBar: React.FC<ControlBarProps> = ({ connectionState, onToggleConnection, audioLevel }) => {
  const isConnected = connectionState === ConnectionState.CONNECTED;
  const isConnecting = connectionState === ConnectionState.CONNECTING;

  // Calculate visual rings based on audio level
  const scale = 1 + Math.min(audioLevel * 1.5, 1); // Cap expansion

  return (
    <div className="h-24 md:h-28 bg-background border-t border-secondary/20 flex items-center justify-center relative">
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background to-transparent pointer-events-none" />
      
      <div className="relative z-10 flex flex-col items-center">
        <button
          onClick={onToggleConnection}
          disabled={isConnecting}
          className={`
            relative flex items-center justify-center w-16 h-16 rounded-full transition-all duration-300 shadow-lg
            ${isConnected ? 'bg-red-500/10 hover:bg-red-500/20 text-red-400' : 'bg-primary text-background hover:bg-primary/90'}
            ${isConnecting ? 'opacity-50 cursor-wait' : ''}
          `}
        >
            {/* Visualizer Rings (Only when connected) */}
            {isConnected && (
                <>
                    <div className="absolute inset-0 rounded-full border border-primary/30 animate-ping opacity-20" style={{ transform: `scale(${scale})` }}></div>
                    <div className="absolute inset-0 rounded-full bg-primary/10 transition-transform duration-75" style={{ transform: `scale(${scale * 0.9})` }}></div>
                </>
            )}

            {isConnected ? (
                // Stop Icon
                <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24"><path d="M6 6h12v12H6z" /></svg>
            ) : isConnecting ? (
                // Spinner
                <svg className="w-6 h-6 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
            ) : (
                // Mic Icon
                <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/><path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/></svg>
            )}
        </button>
        <span className="mt-3 text-xs font-medium text-gray-500 tracking-wider uppercase">
            {isConnected ? 'Listening' : isConnecting ? 'Connecting...' : 'Tap to speak'}
        </span>
      </div>
    </div>
  );
};
