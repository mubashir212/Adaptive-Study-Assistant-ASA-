import React, { useState, useRef, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { streamGeminiResponse, fileToPart } from './services/geminiService';
import { ChatMessage, Role, TeachingStyle, SubscriptionTier, Attachment } from './types';
import { ChatBubble } from './components/ChatBubble';
import { Button } from './components/Button';
import { PricingModal } from './components/PricingModal';

const COLORS = ['indigo', 'blue', 'emerald', 'rose', 'amber', 'violet', 'cyan', 'fuchsia'];

const App: React.FC = () => {
  // State
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: Role.MODEL,
      text: "Hello! I'm ASA, your Adaptive Study Assistant. I can explain topics, help with homework images, or review code. What are we learning today?",
      timestamp: Date.now()
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [teachingStyle, setTeachingStyle] = useState<TeachingStyle>(TeachingStyle.FORMAL);
  const [subscriptionTier, setSubscriptionTier] = useState<SubscriptionTier>(SubscriptionTier.FREE);
  const [isPricingOpen, setIsPricingOpen] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Theme State
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [accentColor, setAccentColor] = useState('indigo');

  // Recording State
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Effects
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  // Dark Mode toggle effect
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Handlers
  const handleSendMessage = async () => {
    if ((!inputText.trim() && attachments.length === 0) || isTyping) return;

    // Gate Pro Features
    if (attachments.length > 0 && subscriptionTier === SubscriptionTier.FREE) {
        setIsPricingOpen(true);
        return;
    }

    const newUserMsg: ChatMessage = {
      id: uuidv4(),
      role: Role.USER,
      text: inputText,
      attachments: [...attachments],
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, newUserMsg]);
    setInputText('');
    setAttachments([]);
    setIsTyping(true);

    const botMsgId = uuidv4();
    const initialBotMsg: ChatMessage = {
      id: botMsgId,
      role: Role.MODEL,
      text: '', // Start empty
      timestamp: Date.now()
    };
    setMessages(prev => [...prev, initialBotMsg]);

    try {
      let accumulatedText = '';
      
      await streamGeminiResponse(
        messages, 
        newUserMsg.text, 
        newUserMsg.attachments || [], 
        teachingStyle,
        (chunk) => {
          accumulatedText += chunk;
          setMessages(prev => prev.map(msg => 
            msg.id === botMsgId ? { ...msg, text: accumulatedText } : msg
          ));
        },
        (base64, mimeType) => {
          setMessages(prev => prev.map(msg => 
            msg.id === botMsgId 
              ? { 
                  ...msg, 
                  attachments: [...(msg.attachments || []), { mimeType, data: base64, fileName: "Generated Image" }] 
                } 
              : msg
          ));
        }
      );

    } catch (error) {
      console.error("Chat Error", error);
      setMessages(prev => prev.map(msg => 
        msg.id === botMsgId ? { ...msg, text: "I'm sorry, I encountered an error. Please try again.", isError: true } : msg
      ));
    } finally {
      setIsTyping(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    const reader = new FileReader();

    reader.onloadend = () => {
      const base64String = reader.result as string;
      const base64Data = base64String.split(',')[1];
      
      const newAttachment: Attachment = {
        mimeType: file.type,
        data: base64Data,
        fileName: file.name
      };
      setAttachments(prev => [...prev, newAttachment]);
    };

    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const startRecording = async () => {
    try {
      // Check for Pro tier if we want to gate audio
      if (subscriptionTier === SubscriptionTier.FREE) {
        setIsPricingOpen(true);
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const mimeType = mediaRecorder.mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = () => {
          const base64String = reader.result as string;
          const base64Data = base64String.split(',')[1];
          const newAttachment: Attachment = {
            mimeType: mimeType,
            data: base64Data,
            fileName: 'Voice Note.webm'
          };
          setAttachments(prev => [...prev, newAttachment]);
        };
        // Stop all tracks to release mic
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error("Error accessing microphone:", error);
      alert("Could not access microphone. Please ensure permissions are granted.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleMicClick = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const clearChat = () => {
    setMessages([{
      id: uuidv4(),
      role: Role.MODEL,
      text: "Chat cleared. I'm ready for a new topic!",
      timestamp: Date.now()
    }]);
    setSidebarOpen(false);
  };

  const randomizeTheme = () => {
    const randomColor = COLORS[Math.floor(Math.random() * COLORS.length)];
    const randomMode = Math.random() < 0.5;
    setAccentColor(randomColor);
    setIsDarkMode(randomMode);
  };

  return (
    <div className={`flex h-screen overflow-hidden bg-gray-50 dark:bg-gray-900 transition-colors duration-200`}>
      
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-20 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed md:static inset-y-0 left-0 z-30
        w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 transform transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        flex flex-col
      `}>
        <div className="p-4 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between">
          <div className={`flex items-center space-x-2 text-${accentColor}-600 dark:text-${accentColor}-400`}>
             <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
             </svg>
             <span className="font-bold text-xl tracking-tight">ASA</span>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="md:hidden text-gray-500 dark:text-gray-400">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto space-y-6">
          
          {/* Theme Selector */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">Theme</label>
            <div className="flex gap-2 mb-3">
              <button 
                onClick={() => setIsDarkMode(false)}
                className={`flex-1 py-1.5 px-2 rounded-md text-xs font-medium border ${!isDarkMode ? `bg-${accentColor}-50 border-${accentColor}-200 text-${accentColor}-700 dark:bg-gray-700 dark:text-${accentColor}-300` : 'bg-white dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300'}`}
              >
                Light
              </button>
              <button 
                onClick={() => setIsDarkMode(true)}
                className={`flex-1 py-1.5 px-2 rounded-md text-xs font-medium border ${isDarkMode ? `bg-gray-700 border-${accentColor}-500 text-white` : 'bg-white dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300'}`}
              >
                Dark
              </button>
            </div>
            <button 
              onClick={randomizeTheme}
              className={`w-full py-1.5 px-2 rounded-md text-xs font-medium border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center justify-center gap-2`}
            >
               <span>🎲 Randomize Colors</span>
            </button>
          </div>

          {/* Teaching Style Selector */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">Teaching Style</label>
            <div className="space-y-2">
              {Object.values(TeachingStyle).map((style) => (
                <button
                  key={style}
                  onClick={() => setTeachingStyle(style)}
                  className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                    teachingStyle === style 
                      ? `bg-${accentColor}-50 text-${accentColor}-700 font-medium dark:bg-gray-700 dark:text-${accentColor}-300`
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          {/* Subscription Status */}
          <div>
            <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">Plan</label>
            <div className={`p-3 rounded-lg border ${subscriptionTier === SubscriptionTier.PRO ? `bg-${accentColor}-900 border-${accentColor}-700 text-white` : 'bg-gray-100 dark:bg-gray-700 border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-200'}`}>
              <div className="flex justify-between items-center mb-2">
                <span className="font-semibold">{subscriptionTier} Tier</span>
                {subscriptionTier === SubscriptionTier.FREE && (
                   <span className="px-1.5 py-0.5 rounded text-[10px] bg-gray-200 dark:bg-gray-600 text-gray-600 dark:text-gray-300">Basic</span>
                )}
                {subscriptionTier === SubscriptionTier.PRO && (
                   <span className={`px-1.5 py-0.5 rounded text-[10px] bg-${accentColor}-500 text-white font-bold`}>PRO</span>
                )}
              </div>
              <Button 
                variant={subscriptionTier === SubscriptionTier.PRO ? 'secondary' : 'primary'} 
                size="sm" 
                className="w-full text-xs"
                onClick={() => setIsPricingOpen(true)}
                accentColor={accentColor}
              >
                {subscriptionTier === SubscriptionTier.PRO ? 'Manage Plan' : 'Upgrade to Pro'}
              </Button>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-gray-200 dark:border-gray-700">
          <button 
            onClick={clearChat}
            className="flex items-center text-sm text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors w-full"
          >
            <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            Clear Conversation
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        {/* Header (Mobile Only) */}
        <header className="md:hidden bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-4 flex items-center justify-between z-10">
          <button onClick={() => setSidebarOpen(true)} className="text-gray-600 dark:text-gray-300">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <span className="font-semibold text-gray-800 dark:text-white">ASA</span>
          <div className="w-6"></div> {/* Spacer */}
        </header>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.map((msg) => (
            <ChatBubble key={msg.id} message={msg} accentColor={accentColor} />
          ))}
          {isTyping && (
             <div className="flex items-start space-x-2 animate-pulse">
                <div className="w-8 h-8 rounded-full bg-gray-600 dark:bg-gray-500 flex items-center justify-center text-white text-xs">ASA</div>
                <div className="bg-gray-200 dark:bg-gray-700 rounded-lg rounded-tl-none px-4 py-3">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-gray-500 dark:bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-500 dark:bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                    <div className="w-2 h-2 bg-gray-500 dark:bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                  </div>
                </div>
             </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 p-4">
          <div className="max-w-3xl mx-auto">
            {/* Attachment Previews */}
            {attachments.length > 0 && (
              <div className="flex gap-3 mb-3 overflow-x-auto pb-2">
                {attachments.map((att, idx) => (
                  <div key={idx} className="relative group shrink-0">
                    {att.mimeType.startsWith('image/') ? (
                      <img src={`data:${att.mimeType};base64,${att.data}`} alt="preview" className="h-20 w-20 object-cover rounded-lg border border-gray-300 dark:border-gray-600" />
                    ) : att.mimeType.startsWith('audio/') ? (
                      <div className={`h-20 w-20 flex flex-col items-center justify-center rounded-lg border border-gray-300 dark:border-gray-600 bg-red-50 dark:bg-red-900/20`}>
                        <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-800 flex items-center justify-center mb-1">
                          <svg className="w-4 h-4 text-red-500 dark:text-red-300" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clipRule="evenodd" /></svg>
                        </div>
                        <span className="text-[10px] text-gray-500 dark:text-gray-400">Audio</span>
                      </div>
                    ) : (
                      <div className="h-20 w-20 bg-gray-100 dark:bg-gray-700 rounded-lg flex items-center justify-center border border-gray-300 dark:border-gray-600">
                        <span className="text-xs text-gray-500 dark:text-gray-400 break-all px-1 text-center">{att.fileName}</span>
                      </div>
                    )}
                    <button 
                      onClick={() => setAttachments(prev => prev.filter((_, i) => i !== idx))}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-0.5 shadow hover:bg-red-600"
                    >
                       <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className={`flex gap-4 items-end bg-gray-50 dark:bg-gray-900 rounded-xl p-2 border border-gray-200 dark:border-gray-700 focus-within:ring-2 focus-within:ring-${accentColor}-500 focus-within:border-transparent transition-all shadow-sm`}>
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileUpload} 
                className="hidden" 
                accept="image/*,text/*,application/json,.js,.ts,.py,.java,.cpp" // Basic multimodal types
              />
              <button 
                onClick={() => fileInputRef.current?.click()}
                className={`p-2 rounded-lg transition-colors ${subscriptionTier === SubscriptionTier.FREE ? 'text-gray-400 dark:text-gray-500 hover:text-amber-500' : `text-gray-500 dark:text-gray-400 hover:text-${accentColor}-600 hover:bg-gray-200 dark:hover:bg-gray-800`}`}
                title={subscriptionTier === SubscriptionTier.FREE ? "Upgrade to Pro to upload images" : "Upload Image or Code"}
              >
                 <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                 </svg>
                 {subscriptionTier === SubscriptionTier.FREE && (
                   <span className="absolute top-1 right-1 text-xs text-amber-500">🔒</span>
                 )}
              </button>
              
              {/* Mic Button */}
              <button 
                onClick={handleMicClick}
                className={`p-2 rounded-lg transition-colors ${
                  isRecording 
                    ? 'text-red-500 bg-red-100 dark:bg-red-900/30 animate-pulse' 
                    : `text-gray-500 dark:text-gray-400 hover:text-${accentColor}-600 hover:bg-gray-200 dark:hover:bg-gray-800`
                } ${subscriptionTier === SubscriptionTier.FREE ? 'opacity-50' : ''}`}
                title={subscriptionTier === SubscriptionTier.FREE ? "Upgrade to Pro for Voice Mode" : (isRecording ? "Stop Recording" : "Record Audio")}
              >
                 <svg className="w-6 h-6" fill={isRecording ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor">
                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                 </svg>
                 {subscriptionTier === SubscriptionTier.FREE && !isRecording && (
                   <span className="absolute top-1 right-1 text-xs text-amber-500">🔒</span>
                 )}
              </button>

              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isRecording ? "Recording..." : "Ask anything..."}
                className="flex-1 max-h-32 bg-transparent border-none focus:ring-0 resize-none py-3 text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                rows={1}
                style={{ minHeight: '44px' }}
                disabled={isRecording}
              />

              <button 
                onClick={handleSendMessage}
                disabled={(!inputText.trim() && attachments.length === 0) || isTyping || isRecording}
                className={`p-2 rounded-lg mb-1 transition-all ${
                  (!inputText.trim() && attachments.length === 0) || isTyping || isRecording
                    ? 'bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-500' 
                    : `bg-${accentColor}-600 text-white hover:bg-${accentColor}-700 shadow-sm`
                }`}
              >
                <svg className="w-5 h-5 transform rotate-90" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                </svg>
              </button>
            </div>
            <div className="text-center mt-2">
              <p className="text-[10px] text-gray-400 dark:text-gray-500">ASA can make mistakes. Check important info. Gemini 2.5 Flash.</p>
            </div>
          </div>
        </div>
      </main>

      <PricingModal 
        isOpen={isPricingOpen} 
        onClose={() => setIsPricingOpen(false)}
        currentTier={subscriptionTier}
        onUpgrade={(tier) => {
          setSubscriptionTier(tier);
          setIsPricingOpen(false);
          // Add a system message celebrating the upgrade
          setMessages(prev => [...prev, {
            id: uuidv4(),
            role: Role.MODEL,
            text: `🎉 Welcome to **ASA Pro**! You now have access to unlimited chats, image/code analysis, and more. Try uploading a homework problem!`,
            timestamp: Date.now()
          }]);
        }}
        accentColor={accentColor}
      />
    </div>
  );
};

export default App;