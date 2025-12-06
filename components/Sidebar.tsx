import React from 'react';
import { Conversation } from '../types';

interface SidebarProps {
  isOpen: boolean;
  toggleSidebar: () => void;
}

const MOCK_HISTORY: Conversation[] = [
  { id: '1', title: 'Quantum Physics Expl...', date: new Date() },
  { id: '2', title: 'React Performance Tips', date: new Date(Date.now() - 86400000) },
  { id: '3', title: 'Dinner Recipes', date: new Date(Date.now() - 172800000) },
];

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, toggleSidebar }) => {
  return (
    <div className={`${isOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 fixed md:relative z-20 w-64 h-full bg-surface border-r border-secondary/20 transition-transform duration-300 ease-in-out flex flex-col`}>
      <div className="p-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold tracking-tight text-gray-200">Murmur</h1>
        <button onClick={toggleSidebar} className="md:hidden text-gray-400 hover:text-white">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2">
        <div className="text-xs font-medium text-gray-500 mb-2 px-2 uppercase tracking-wider">Recent</div>
        {MOCK_HISTORY.map((conv) => (
          <button key={conv.id} className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/5 group transition-colors">
            <div className="text-sm text-gray-300 font-medium truncate group-hover:text-white">{conv.title}</div>
            <div className="text-xs text-gray-500 mt-0.5">{conv.date.toLocaleDateString()}</div>
          </button>
        ))}
      </div>

      <div className="p-4 border-t border-secondary/20">
        <button className="flex items-center space-x-2 text-sm text-gray-400 hover:text-white transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          <span>Settings</span>
        </button>
      </div>
    </div>
  );
};
