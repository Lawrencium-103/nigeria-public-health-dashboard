'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Bot, User, Loader2, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  formattedData?: string | null;
}

interface ChatPanelProps {
  selectedState: string | null;
  selectedIndicator: string;
  selectedYear: number;
}

const SUGGESTED_QUERIES = [
  'What is the maternal mortality rate in Kano?',
  'Which state has the highest HIV prevalence?',
  'Show trends for immunization in Lagos',
  'Compare zones for malaria prevalence',
  'National average for antenatal care',
];

// Speech Recognition type for TypeScript
interface SpeechRecognitionEvent {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onstart: (() => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition: new () => SpeechRecognitionInstance;
  }
}

export default function ChatPanel({
  selectedState,
  selectedIndicator,
  selectedYear,
}: ChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: `Welcome to the Nigeria Health Dashboard AI Assistant! I can help you explore health data across Nigeria's 37 states. Ask me about specific indicators, state comparisons, trends, or zone averages.\n\nYou can type your question or tap the microphone to speak. I'll respond both in text and voice!\n\nTry asking: "What is the maternal mortality rate in Kano?" or "Compare zones for malaria prevalence".`,
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Voice state
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMsgIndex, setSpeakingMsgIndex] = useState<number | null>(null);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [sttSupported, setSttSupported] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const synthRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Check browser support on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setSttSupported(
        !!(window.SpeechRecognition || window.webkitSpeechRecognition)
      );
      setVoiceSupported('speechSynthesis' in window);
    }
  }, []);

  // Cleanup speech on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Speak text aloud
  const speak = useCallback((text: string, msgIndex: number) => {
    if (!('speechSynthesis' in window)) return;

    // Stop any current speech
    window.speechSynthesis.cancel();
    setSpeakingMsgIndex(msgIndex);
    setIsSpeaking(true);

    // Clean the text for speech (remove special chars, formatted data etc.)
    const cleanText = text
      .replace(/[%)(/]/g, '')
      .replace(/\d+\.\s/g, '')
      .replace(/\n{2,}/g, '. ');

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 0.9;

    // Try to pick a good English voice
    const voices = window.speechSynthesis.getVoices();
    const englishVoice = voices.find(
      (v) => v.lang.startsWith('en') && v.name.includes('Google')
    ) || voices.find(
      (v) => v.lang.startsWith('en-')
    ) || voices.find(
      (v) => v.lang.startsWith('en')
    );
    if (englishVoice) {
      utterance.voice = englishVoice;
    }

    utterance.onend = () => {
      setIsSpeaking(false);
      setSpeakingMsgIndex(null);
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      setSpeakingMsgIndex(null);
    };

    synthRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  }, []);

  // Stop speaking
  const stopSpeaking = useCallback(() => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSpeakingMsgIndex(null);
  }, []);

  // Start voice recognition (speech-to-text)
  const startListening = useCallback(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    // Cancel any ongoing speech
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          transcript += result[0].transcript;
        }
      }
      if (transcript) {
        setInput(transcript);
        setIsListening(false);
        recognition.stop();
      } else {
        // Show interim results
        const lastResult = event.results[event.results.length - 1];
        if (lastResult) {
          setInput(lastResult[0].transcript);
        }
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, []);

  // Stop voice recognition
  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.abort();
    }
    setIsListening(false);
  }, []);

  // Toggle mic
  const toggleMic = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Auto-speak when a new assistant message arrives
  useEffect(() => {
    if (autoSpeak && messages.length > 1) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg.role === 'assistant' && voiceSupported) {
        // Small delay so user sees the text first
        const timer = setTimeout(() => {
          speak(lastMsg.content, messages.length - 1);
        }, 500);
        return () => clearTimeout(timer);
      }
    }
  }, [messages.length, autoSpeak, voiceSupported, speak]);

  const handleSend = async (query?: string) => {
    const text = query || input.trim();
    if (!text || isLoading) return;

    // Stop speaking when user sends a new message
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSpeakingMsgIndex(null);

    const userMessage: Message = { role: 'user', content: text };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, userMessage].map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      if (!response.ok) throw new Error('Failed to fetch response');

      const data = await response.json();
      const assistantMessage: Message = {
        role: 'assistant',
        content: data.content || 'No response available.',
        formattedData: data.formattedData || null,
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch {
      const errorMessage: Message = {
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSuggestion = (query: string) => {
    handleSend(query);
  };

  // Context-aware suggested query
  const contextQuery = selectedState
    ? `What is ${selectedIndicator} in ${selectedState}?`
    : `Compare zones for ${selectedIndicator} in ${selectedYear}`;

  return (
    <div className="flex flex-col h-full bg-white rounded-lg" role="region" aria-label="AI chat assistant">
      {/* Header */}
      <div className="px-3 sm:px-4 py-2.5 border-b border-gray-100 bg-gradient-to-r from-emerald-50 to-white shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-emerald-600" aria-hidden="true" />
            <h3 className="text-xs sm:text-sm font-semibold text-gray-700">
              AI Health Data Assistant
            </h3>
            {isSpeaking && (
              <span className="flex items-center gap-1 text-[10px] text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full" aria-live="polite">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" aria-hidden="true" />
                Speaking...
              </span>
            )}
          </div>
          {/* Auto-speak toggle */}
          {voiceSupported && (
            <button
              onClick={() => setAutoSpeak(!autoSpeak)}
              className={`flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-full transition-colors ${
                autoSpeak
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-gray-50 text-gray-400 border border-gray-200'
              }`}
              aria-label={autoSpeak ? 'Disable auto-speak' : 'Enable auto-speak'}
              aria-pressed={autoSpeak}
            >
              {autoSpeak ? <Volume2 className="w-3 h-3" aria-hidden="true" /> : <VolumeX className="w-3 h-3" aria-hidden="true" />}
              <span className="hidden sm:inline">Voice {autoSpeak ? 'ON' : 'OFF'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div
        className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0 scroll-smooth"
        role="log"
        aria-label="Chat messages"
        aria-live="polite"
      >
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex gap-2 ${
              msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                msg.role === 'user'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-gray-100 text-gray-600'
              }`}
              aria-hidden="true"
            >
              {msg.role === 'user' ? (
                <User className="w-4 h-4" />
              ) : (
                <Bot className="w-4 h-4" />
              )}
            </div>
            <div className="flex flex-col min-w-0 max-w-[85%] sm:max-w-[80%]">
              <div
                className={`rounded-lg px-3 py-2 text-sm leading-relaxed break-words ${
                  msg.role === 'user'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-gray-50 text-gray-700 border border-gray-100'
                }`}
                role="article"
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>
                {msg.formattedData && (
                  <pre className="mt-2 text-[10px] sm:text-xs bg-white/50 rounded p-2 overflow-x-auto whitespace-pre max-w-full">
                    {msg.formattedData}
                  </pre>
                )}
              </div>
              {/* Speaker button for assistant messages */}
              {msg.role === 'assistant' && voiceSupported && i > 0 && (
                <div className="flex items-center mt-1 ml-1">
                  <button
                    onClick={() => {
                      if (speakingMsgIndex === i) {
                        stopSpeaking();
                      } else {
                        speak(msg.content, i);
                      }
                    }}
                    className={`flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full transition-all ${
                      speakingMsgIndex === i
                        ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                        : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50 border border-transparent'
                    }`}
                    aria-label={speakingMsgIndex === i ? 'Stop speaking' : 'Read response aloud'}
                  >
                    {speakingMsgIndex === i ? (
                      <>
                        <Volume2 className="w-3 h-3 animate-pulse" aria-hidden="true" />
                        Stop
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3 h-3" aria-hidden="true" />
                        Listen
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex gap-2" role="status" aria-label="Assistant is typing">
            <div className="w-7 h-7 rounded-full flex items-center justify-center bg-gray-100 text-gray-600" aria-hidden="true">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-gray-50 border border-gray-100 rounded-lg px-4 py-3">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick suggestions */}
      {messages.length <= 1 && (
        <div className="px-3 pb-2 shrink-0">
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_QUERIES.slice(0, 2).map((q, i) => (
              <button
                key={i}
                onClick={() => handleSuggestion(q)}
                className="text-[10px] sm:text-[11px] px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors border border-emerald-100 truncate max-w-full"
              >
                {q.length > 35 ? q.substring(0, 33) + '…' : q}
              </button>
            ))}
            <button
              onClick={() => handleSuggestion(contextQuery)}
              className="text-[10px] sm:text-[11px] px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors border border-emerald-100 truncate max-w-full"
            >
              {selectedState ? `About ${selectedState}` : 'Zone comparison'}
            </button>
          </div>
        </div>
      )}

      {/* Input — sticky at bottom */}
      <div className="p-2.5 sm:p-3 border-t border-gray-100 shrink-0 bg-white">
        <div className="flex gap-2 items-center">
          {/* Microphone button */}
          {sttSupported && (
            <button
              onClick={toggleMic}
              disabled={isLoading}
              className={`p-2.5 rounded-lg transition-all shrink-0 min-w-[44px] min-h-[44px] flex items-center justify-center ${
                isListening
                  ? 'bg-red-500 text-white animate-pulse shadow-lg shadow-red-200'
                  : 'bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-700 border border-gray-200'
              }`}
              aria-label={isListening ? 'Stop listening' : 'Start voice input'}
              aria-pressed={isListening}
            >
              {isListening ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>
          )}
          <label htmlFor="chat-input" className="sr-only">Type your question</label>
          <input
            id="chat-input"
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isListening
                ? 'Listening...'
                : 'Ask about health data...'
            }
            className={`flex-1 px-3 py-2.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent placeholder:text-gray-400 min-h-[44px] ${
              isListening
                ? 'border-red-300 bg-red-50 text-red-700'
                : 'border-gray-200 bg-gray-50'
            }`}
            disabled={isLoading}
            autoComplete="off"
          />
          <button
            onClick={() => handleSend()}
            disabled={!input.trim() || isLoading}
            className="px-3 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        {/* Listening indicator */}
        {isListening && (
          <div className="mt-2 flex items-center gap-2 px-1" aria-live="assertive">
            <div className="flex items-center gap-1" aria-hidden="true">
              <span className="w-1 h-3 bg-red-400 rounded-full animate-pulse" style={{ animationDelay: '0ms' }} />
              <span className="w-1 h-4 bg-red-500 rounded-full animate-pulse" style={{ animationDelay: '150ms' }} />
              <span className="w-1 h-3 bg-red-400 rounded-full animate-pulse" style={{ animationDelay: '300ms' }} />
              <span className="w-1 h-5 bg-red-600 rounded-full animate-pulse" style={{ animationDelay: '450ms' }} />
              <span className="w-1 h-3 bg-red-400 rounded-full animate-pulse" style={{ animationDelay: '600ms' }} />
            </div>
            <span className="text-[11px] text-red-600 font-medium">
              Listening — speak now...
            </span>
            <button
              onClick={stopListening}
              className="ml-auto text-[10px] text-red-500 hover:text-red-700 underline"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
