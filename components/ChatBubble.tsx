import React from 'react';
import ReactMarkdown from 'react-markdown';
import { ChatMessage, Role } from '../types';

interface ChatBubbleProps {
  message: ChatMessage;
  accentColor?: string;
}

export const ChatBubble: React.FC<ChatBubbleProps> = ({ message, accentColor = 'indigo' }) => {
  const isUser = message.role === Role.USER;

  return (
    <div className={`flex w-full ${isUser ? 'justify-end' : 'justify-start'} mb-4 animate-fade-in`}>
      <div className={`flex max-w-[85%] md:max-w-[70%] ${isUser ? 'flex-row-reverse' : 'flex-row'} gap-2`}>
        {/* Avatar */}
        <div className={`flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center ${isUser ? `bg-${accentColor}-600` : 'bg-gray-600 dark:bg-gray-500'} text-white text-xs font-bold`}>
          {isUser ? 'U' : 'ASA'}
        </div>

        {/* Message Content */}
        <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
          <div
            className={`px-4 py-3 rounded-2xl text-sm shadow-sm transition-colors ${
              isUser
                ? `bg-${accentColor}-600 text-white rounded-tr-none`
                : 'bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 border border-gray-200 dark:border-gray-700 rounded-tl-none'
            }`}
          >
            {/* Attachments */}
            {message.attachments && message.attachments.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {message.attachments.map((att, idx) => (
                  <div key={idx} className="relative group">
                    {att.mimeType.startsWith('image/') ? (
                      <img 
                        src={`data:${att.mimeType};base64,${att.data}`} 
                        alt="attachment" 
                        className="max-h-48 rounded-lg border border-white/20"
                      />
                    ) : att.mimeType.startsWith('audio/') ? (
                      <div className={`min-w-[200px] p-2 rounded-lg ${isUser ? 'bg-white/10' : 'bg-gray-100 dark:bg-gray-700'}`}>
                         <div className={`flex items-center gap-2 mb-1 ${isUser ? 'text-white/80' : 'text-gray-500 dark:text-gray-400'}`}>
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                            </svg>
                            <span className="text-xs">Voice Message</span>
                        </div>
                        <audio controls src={`data:${att.mimeType};base64,${att.data}`} className="w-full h-8 rounded" />
                      </div>
                    ) : (
                      <div className="p-2 bg-gray-100 dark:bg-gray-700 rounded text-xs text-gray-800 dark:text-gray-200 flex items-center">
                         <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                         File attachment
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Text */}
            <div className={`prose ${isUser ? 'prose-invert' : 'prose-slate dark:prose-invert'} max-w-none prose-sm prose-p:my-1 prose-pre:my-2 prose-pre:bg-gray-900 prose-pre:text-gray-50`}>
              <ReactMarkdown>{message.text}</ReactMarkdown>
            </div>
            
            {message.isError && (
              <p className="text-red-200 text-xs mt-2 italic">Failed to send message. Please try again.</p>
            )}
          </div>
          <span className="text-[10px] text-gray-400 mt-1 px-1">
            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </div>
    </div>
  );
};