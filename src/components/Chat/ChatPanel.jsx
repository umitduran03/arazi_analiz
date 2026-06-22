import React, { useRef, useEffect } from 'react';
import { Send, Sparkles, Bot, User } from 'lucide-react';

const ChatPanel = ({ messages, onSendMessage }) => {
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    // Auto-scroll to bottom when new messages arrive
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    const handleSubmit = (e) => {
        e.preventDefault();
        const text = inputRef.current?.value?.trim();
        if (!text) return;
        onSendMessage(text);
        inputRef.current.value = '';
    };

    return (
        <div className="w-full h-full flex flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 border-l border-white/[0.06]">

            {/* ─── Header ─── */}
            <div className="flex-shrink-0 px-6 py-5 border-b border-white/[0.06] bg-slate-900/60 backdrop-blur-xl">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-violet-500/25">
                        <Sparkles size={20} className="text-white" />
                    </div>
                    <div>
                        <h2 className="text-[15px] font-black text-white tracking-tight">✨ Mimar AI Danışman</h2>
                        <p className="text-[11px] text-white/35 font-medium">Parsel analizi ve mimari öneriler</p>
                    </div>
                </div>
            </div>

            {/* ─── Messages ─── */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                {messages.map((msg, i) => (
                    <div
                        key={i}
                        className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'} animate-in fade-in slide-in-from-bottom-2 duration-300`}
                    >
                        {/* Avatar */}
                        <div className={`flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center ${
                            msg.role === 'user'
                                ? 'bg-emerald-500/20 text-emerald-400'
                                : 'bg-violet-500/20 text-violet-400'
                        }`}>
                            {msg.role === 'user' ? <User size={15} /> : <Bot size={15} />}
                        </div>

                        {/* Bubble */}
                        <div className={`max-w-[80%] px-4 py-3 rounded-2xl text-[13px] leading-relaxed font-medium ${
                            msg.role === 'user'
                                ? 'bg-emerald-500/15 text-emerald-100 border border-emerald-500/20 rounded-tr-md'
                                : 'bg-white/[0.06] text-white/85 border border-white/[0.06] rounded-tl-md'
                        }`}>
                            <p className="whitespace-pre-line">{msg.content}</p>
                        </div>
                    </div>
                ))}
                <div ref={messagesEndRef} />
            </div>

            {/* ─── Input Bar ─── */}
            <div className="flex-shrink-0 px-5 pb-5 pt-3 border-t border-white/[0.06] bg-slate-950/60 backdrop-blur-xl">
                <form onSubmit={handleSubmit} className="flex items-center gap-3">
                    <input
                        ref={inputRef}
                        type="text"
                        placeholder="Bir soru sor veya ek bilgi gir..."
                        className="flex-1 px-4 py-3 rounded-2xl bg-white/[0.06] border border-white/[0.08] text-white/90 text-[13px] placeholder:text-white/25 outline-none focus:border-violet-500/40 focus:bg-white/[0.08] transition-all font-medium"
                    />
                    <button
                        type="submit"
                        className="flex-shrink-0 w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 flex items-center justify-center text-white shadow-lg shadow-violet-500/25 hover:shadow-violet-500/40 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                    >
                        <Send size={16} />
                    </button>
                </form>
            </div>
        </div>
    );
};

export default ChatPanel;
