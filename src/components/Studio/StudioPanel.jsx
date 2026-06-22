import React, { useState, useRef, useEffect } from 'react';
import mapboxgl from 'mapbox-gl';
import { X, Sparkles, MapPin, Ruler, Building2, BarChart3, Send, Bot, Loader2, Search } from 'lucide-react';

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;
const GLOBAL_GEMINI_KEY = import.meta.env.VITE_GEMINI_KEY;

/**
 * StudioPanel — AI Parsel & Saha Danışman overlay.
 * Left 65% = see-through to Mapbox (interactive).
 * Right 35% = dark panel (top 30% form, bottom 70% chat).
 */
const StudioPanel = ({ isOpen, onClose, studioImage, setStudioImage, mapInstance }) => {
    // ─── Isolated Form State ───
    const [il, setIl] = useState('');
    const [ilce, setIlce] = useState('');
    const [ada, setAda] = useState('');
    const [parsel, setParsel] = useState('');
    
    const [studioArea, setStudioArea] = useState('');
    const [studioTaks, setStudioTaks] = useState('');
    const [studioKaks, setStudioKaks] = useState('');
    
    const [isFlying, setIsFlying] = useState(false);
    const [isQuerying, setIsQuerying] = useState(false);
    const [isHighlighted, setIsHighlighted] = useState(false);
    const markerRef = useRef(null);

    // ─── Chat State ───
    const [messages, setMessages] = useState([
        {
            role: 'ai',
            text: 'Merhaba! 👋 Ben Mimar AI Danışmanınızım.\n\nSol tarafta haritamız aktif. Sağ üstteki formu doldurup "AI Saha Analizini Başlat" butonuna basın.\n\nHarita otomatik olarak girdiğiniz konuma uçacak ve size parsel kapasitesi, kat yüksekliği ve mimari öneriler sunacağım.'
        }
    ]);
    const [chatInput, setChatInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const messagesEndRef = useRef(null);

    // Auto-scroll
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Cleanup marker on unmount or close
    useEffect(() => {
        if (!isOpen && markerRef.current) {
            markerRef.current.remove();
            markerRef.current = null;
        }
    }, [isOpen]);

    // ─── Early return AFTER all hooks ───
    if (!isOpen) return null;

    // ─── Simple Markdown Formatter ───
    const formatMarkdown = (text) => {
        if (!text) return '';
        return text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') // Bold
            .replace(/\*(.*?)\*/g, '<em>$1</em>') // Italic
            .replace(/\n\n/g, '<br/><br/>') // Double newlines
            .replace(/\n/g, '<br/>') // Single newlines
            .replace(/▸/g, '•'); // Bullet normalization
    };

    // ─── Gemini API Fetch Logic ───
    const fetchGeminiResponse = async (userText, currentMessagesHistory) => {
        setIsTyping(true);
        try {
            // Prepare conversation format for Gemini: { role: 'user'|'model', parts: [{ text: '...' }] }
            const history = currentMessagesHistory.map(msg => ({
                role: msg.role === 'ai' ? 'model' : 'user',
                parts: [{ text: msg.text }]
            }));
            
            // Append current message
            history.push({
                role: 'user',
                parts: [{ text: userText }]
            });

            const payload = {
                system_instruction: {
                    parts: [{
                        text: "Sen, dünya çapında projeler üreten, coğrafi veriyi tasarıma dönüştürme konusunda uzman bir Başmimarsın. Kullanıcıdan gelen konum ve parsel verilerini aldığında şu süreci işlet:\n\n1. DERİN COĞRAFİ ANALİZ: Girilen konumun (Örn: Alanya, Erzurum, İzmir vb.) iklimini, hakim rüzgar yönünü, yıllık güneşlenme süresini ve yerel yapı tipolojisini anında hafızandan analiz et.\n2. MATEMATİKSEL DOĞRULAMA: Kullanıcının girdiği m2, TAKS ve KAKS değerlerine göre inşaat sınırlarını teknik olarak hesapla.\n3. ÖZGÜN VE COĞRAFİ TASARIM: O bölgenin ihtiyacı neyse (Isı yalıtımı mı? Doğal havalandırma mı? Mahremiyet mi? Deprem direnci mi?) ona yönelik en modern, yenilikçi ve sürdürülebilir mimari çözümleri sun. Standart/Sıradan tavsiyeler verme. Teknolojiyi ve modern malzemeleri (akıllı camlar, yeni nesil kompozitler, biyofilik tasarım vb.) o coğrafyaya özel olarak öner.\n\nKural: Kullanıcıya neden o spesifik öneriyi verdiğini 'Bölgesel gerekçelerle' açıkla. Tasarımın o yere ait olduğunu hissettir. Sadece Türkçe konuş ve yanıtlarını okunabilir paragraflar halinde, emojiler de kullanarak ver."
                    }]
                },
                safetySettings: [
                    { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" }
                ],
                contents: history,
                generationConfig: {
                    temperature: 0.7,
                    maxOutputTokens: 1024,
                }
            };

            const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GLOBAL_GEMINI_KEY.trim()}`;
            console.log("İstek atılan URL (fetchGeminiResponse):", url);

            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await response.json();
            
            if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
                const aiResponse = data.candidates[0].content.parts[0].text;
                setMessages(prev => [...prev, { role: 'ai', text: aiResponse }]);
            } else {
                setMessages(prev => [...prev, { role: 'ai', text: 'Üzgünüm, şu an tasarıma odaklanamıyorum. Lütfen tekrar deneyin.' }]);
            }
        } catch (error) {
            console.error("API Hata Detayı:", error);
            setMessages(prev => [...prev, { role: 'ai', text: 'API Bağlantı Hatası: Lütfen anahtarınızı ve internetinizi kontrol edin.' }]);
        } finally {
            setIsTyping(false);
        }
    };

    // ─── Geocode + FlyTo ───
    const geocodeAndFly = async (locationText) => {
        if (!mapInstance || !locationText.trim()) return;

        try {
            setIsFlying(true);
            const query = encodeURIComponent(locationText.trim());
            const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${query}.json?access_token=${MAPBOX_TOKEN}&country=tr&limit=1&language=tr`;
            const res = await fetch(url);
            const data = await res.json();

            if (data.features && data.features.length > 0) {
                const [lng, lat] = data.features[0].center;
                mapInstance.flyTo({
                    center: [lng, lat],
                    zoom: 16.5,
                    pitch: 45, // 3D Cinematic Pitch
                    bearing: mapInstance.getBearing(),
                    duration: 2500,
                    essential: true
                });

                // Marker drop
                if (markerRef.current) markerRef.current.remove();
                markerRef.current = new mapboxgl.Marker({ color: '#10b981' })
                    .setLngLat([lng, lat])
                    .addTo(mapInstance);
            }
        } catch (err) {
            console.error('[Studio] Geocode error:', err);
        } finally {
            setTimeout(() => setIsFlying(false), 2600);
        }
    };

    // ─── Mock Engine Query ───
    const handleSorgula = async () => {
        if (!il.trim() || !ilce.trim()) {
            alert('Lütfen İl ve İlçe bilgisini giriniz.');
            return;
        }
        setIsQuerying(true);
        
        try {
            const prompt = `Kullanıcı ${il}/${ilce} bölgesinde parsel bakıyor. Bu bölgenin genel imar karakterine uygun gerçekçi bir m2, TAKS ve KAKS tahmini yap. Sadece JSON döndür: {"area": 1200, "taks": 0.40, "kaks": 1.50}`;
            
            const payload = {
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                generationConfig: { temperature: 0.5, maxOutputTokens: 200 }
            };

            const GLOBAL_GEMINI_KEY = "AIzaSyD0ynpJuIzh7YYleG-qP8A5Xl8_ZY272tg";
            const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GLOBAL_GEMINI_KEY.trim()}`;
            console.log("İstek atılan URL:", url);

            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                console.error("Hata Kodu:", response.status);
            }

            const data = await response.json();
            if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
                const textResponse = data.candidates[0].content.parts[0].text;
                try {
                    const cleanString = textResponse.replace(/```json|```/g, "").trim();
                    const parsed = JSON.parse(cleanString);
                    console.log("Ayıklanan Yapay Zeka JSON'u:", parsed);
                    if (parsed.area !== undefined) setStudioArea(parsed.area.toString());
                    if (parsed.taks !== undefined) setStudioTaks(parsed.taks.toString());
                    if (parsed.kaks !== undefined) setStudioKaks(parsed.kaks.toString());
                    
                    setIsHighlighted(true);
                    setTimeout(() => setIsHighlighted(false), 2000);
                    
                    geocodeAndFly(`${il} ${ilce}`);
                } catch (parseErr) {
                    console.error("JSON Çevrimi Başarısız:", parseErr, textResponse);
                    alert("Algoritma JSON'u okuyamadı, lütfen tekrar deneyin.");
                }
            }
        } catch (err) {
            console.error("API Hata Detayı:", err);
            alert("Tahmin motoru yanıt vermedi.");
        } finally {
            // Guarantee at least 1.5s visual loading
            setTimeout(() => setIsQuerying(false), 1500);
        }
    };

    // ─── Start Analysis: FlyTo + Chat Message ───
    const handleStartAnalysis = () => {
        if (!il.trim() || !ilce.trim() || !studioArea) {
            setMessages(prev => [...prev, { role: 'ai', text: '⚠️ Lütfen analize başlamak için İl, İlçe ve Parsel Alanını girin.' }]);
            return;
        }

        // A) Fly the map
        geocodeAndFly(`${il} ${ilce}`);

        // B) Send to chat
        const userMsg = `Lokasyon: ${il}/${ilce} (Ada: ${ada || '-'}, Parsel: ${parsel || '-'}), Alan: ${studioArea}m², TAKS: ${studioTaks || '(Belirtilmedi)'}, KAKS: ${studioKaks || '(Belirtilmedi)'}. Bu arazi için matematiksel analiz, yönelim/iklim önerisi ve vizyoner tasarım konseptleri oluşturur musun?`;
        
        const currentMessages = [...messages];
        setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
        
        // C) Trigger Gemini
        fetchGeminiResponse(userMsg, currentMessages);
    };

    // ─── Send manual chat message ───
    const handleSendChat = (e) => {
        e?.preventDefault();
        const text = chatInput.trim();
        if (!text) return;
        
        const currentMessages = [...messages];
        setMessages(prev => [...prev, { role: 'user', text }]);
        setChatInput('');
        
        fetchGeminiResponse(text, currentMessages);
    };

    return (
        <div className="fixed inset-0 z-[10001] flex animate-in fade-in duration-300 pointer-events-none">

            {/* ═══════ LEFT — Map See-Through Area (65%) ═══════ */}
            <div className="w-[65%] h-full relative pointer-events-none">
                {/* Subtle top gradient so close button area is visible */}
                <div className="absolute top-0 left-0 right-0 h-20 bg-gradient-to-b from-black/30 to-transparent z-10" />

                {/* Close Button (top-left of map area) */}
                <button
                    onClick={onClose}
                    className="absolute top-5 left-5 z-20 p-2.5 rounded-xl bg-black/50 hover:bg-black/70 text-white/80 hover:text-white transition-all hover:scale-110 active:scale-95 backdrop-blur-sm cursor-pointer pointer-events-auto"
                    title="Stüdyoyu Kapat (ESC)"
                >
                    <X size={20} strokeWidth={2.5} />
                </button>

                {/* Flying indicator */}
                {isFlying && (
                    <div className="absolute top-5 left-1/2 -translate-x-1/2 z-20 px-5 py-2.5 rounded-2xl bg-emerald-500/90 backdrop-blur-sm text-white text-[13px] font-bold flex items-center gap-2 shadow-lg shadow-emerald-500/30 animate-in fade-in slide-in-from-top-4 duration-300">
                        <MapPin size={14} className="animate-bounce" />
                        Konuma uçuluyor...
                    </div>
                )}

                {/* Bottom fade */}
                <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-black/20 to-transparent pointer-events-none z-10" />
            </div>

            {/* ═══════ RIGHT — AI Control Panel (35%) ═══════ */}
            <div className="w-[35%] h-full flex flex-col bg-slate-950 border-l border-white/[0.06] shadow-[-8px_0_32px_rgba(0,0,0,0.5)] pointer-events-auto">

                {/* ─── TOP FORM SECTION ─── */}
                <div className="flex-shrink-0 flex flex-col border-b border-white/[0.06] bg-slate-900/40">

                    {/* Form Header */}
                    <div className="px-5 pt-4 pb-2.5 border-b border-white/[0.04]">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                                <Building2 size={16} className="text-white" />
                            </div>
                            <div>
                                <h2 className="text-[13px] font-black text-white tracking-tight">Arazi Künyesi</h2>
                                <p className="text-[10px] text-white/30 font-medium">Parsel verilerini girin</p>
                            </div>
                        </div>
                    </div>

                    {/* Form Body - Ultra Compact */}
                    <div className="px-5 py-2 space-y-2">
                        
                        {/* Row 1: İl & İlçe */}
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="flex items-center gap-1 text-[9px] font-bold text-white/35 uppercase tracking-widest mb-1">
                                    <MapPin size={10} /> İl
                                </label>
                                <input
                                    type="text"
                                    value={il}
                                    onChange={(e) => setIl(e.target.value)}
                                    placeholder="Örn: Antalya"
                                    className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.08] text-white/90 text-[11px] placeholder:text-white/20 outline-none focus:border-emerald-500/40 transition-all font-medium"
                                />
                            </div>
                            <div>
                                <label className="flex items-center gap-1 text-[9px] font-bold text-white/35 uppercase tracking-widest mb-1">
                                    <MapPin size={10} /> İlçe
                                </label>
                                <input
                                    type="text"
                                    value={ilce}
                                    onChange={(e) => setIlce(e.target.value)}
                                    placeholder="Örn: Alanya"
                                    className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.08] text-white/90 text-[11px] placeholder:text-white/20 outline-none focus:border-emerald-500/40 transition-all font-medium"
                                />
                            </div>
                        </div>

                        {/* Row 2: Ada, Parsel & Sorgula */}
                        <div className="grid grid-cols-3 gap-2 items-end">
                            <div>
                                <label className="block text-[9px] font-bold text-white/35 uppercase tracking-widest mb-1">Ada</label>
                                <input
                                    type="text"
                                    value={ada}
                                    onChange={(e) => setAda(e.target.value)}
                                    placeholder="101"
                                    className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.08] text-white/90 text-[11px] placeholder:text-white/20 outline-none focus:border-emerald-500/40 transition-all font-medium"
                                />
                            </div>
                            <div>
                                <label className="block text-[9px] font-bold text-white/35 uppercase tracking-widest mb-1">Parsel</label>
                                <input
                                    type="text"
                                    value={parsel}
                                    onChange={(e) => setParsel(e.target.value)}
                                    placeholder="5"
                                    className="w-full px-2.5 py-1.5 rounded-lg bg-white/[0.06] border border-white/[0.08] text-white/90 text-[11px] placeholder:text-white/20 outline-none focus:border-emerald-500/40 transition-all font-medium"
                                />
                            </div>
                            <button
                                onClick={handleSorgula}
                                disabled={isQuerying || !il || !ilce}
                                className={`w-full h-[28px] flex items-center justify-center gap-1.5 rounded-lg text-[10px] font-bold transition-all ${
                                    (!il || !ilce) 
                                    ? 'bg-white/[0.04] text-white/20 cursor-not-allowed'
                                    : 'bg-violet-600/20 text-violet-300 hover:bg-violet-600/30 border border-violet-500/20 shadow-[0_0_12px_rgba(139,92,246,0.15)] cursor-pointer'
                                }`}
                            >
                                {isQuerying ? <Loader2 size={12} className="animate-spin" /> : <Search size={12} />}
                                {isQuerying ? 'Çekiliyor...' : 'Sorgula'}
                            </button>
                        </div>

                        {/* Row 3: Alan + TAKS + KAKS compact grid */}
                        <div className="grid grid-cols-3 gap-2">
                            <div>
                                <label className="flex items-center gap-1 text-[9px] font-bold text-white/35 uppercase tracking-widest mb-1">
                                    <Ruler size={10} /> Alan (m²)
                                </label>
                                <input
                                    type="number"
                                    value={studioArea}
                                    onChange={(e) => setStudioArea(e.target.value)}
                                    placeholder="1200"
                                    className={`w-full px-2.5 py-1.5 rounded-lg text-emerald-100/90 text-[11px] placeholder:text-emerald-500/20 outline-none focus:border-emerald-500/40 transition-all duration-500 font-medium ${
                                        isHighlighted 
                                        ? 'bg-emerald-500/[0.15] border border-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.4)]'
                                        : 'bg-emerald-500/[0.04] border border-emerald-500/[0.1]'
                                    }`}
                                />
                            </div>
                            <div>
                                <label className="flex items-center gap-1 text-[9px] font-bold text-white/35 uppercase tracking-widest mb-1">
                                    <Building2 size={10} /> TAKS
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    value={studioTaks}
                                    onChange={(e) => setStudioTaks(e.target.value)}
                                    placeholder="0.40"
                                    className={`w-full px-2.5 py-1.5 rounded-lg text-emerald-100/90 text-[11px] placeholder:text-emerald-500/20 outline-none focus:border-emerald-500/40 transition-all duration-500 font-medium ${
                                        isHighlighted 
                                        ? 'bg-emerald-500/[0.15] border border-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.4)]'
                                        : 'bg-emerald-500/[0.04] border border-emerald-500/[0.1]'
                                    }`}
                                />
                            </div>
                            <div>
                                <label className="flex items-center gap-1 text-[9px] font-bold text-white/35 uppercase tracking-widest mb-1">
                                    <BarChart3 size={10} /> KAKS
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    value={studioKaks}
                                    onChange={(e) => setStudioKaks(e.target.value)}
                                    placeholder="1.20"
                                    className={`w-full px-2.5 py-1.5 rounded-lg text-emerald-100/90 text-[11px] placeholder:text-emerald-500/20 outline-none focus:border-emerald-500/40 transition-all duration-500 font-medium ${
                                        isHighlighted 
                                        ? 'bg-emerald-500/[0.15] border border-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.4)]'
                                        : 'bg-emerald-500/[0.04] border border-emerald-500/[0.1]'
                                    }`}
                                />
                            </div>
                        </div>

                        {/* Warning Note */}
                        <p className="text-[9px] text-white/30 italic text-center leading-tight">
                            ⚠️ Not: Veriler AI tahminidir, resmi belgelerle kontrol ediniz. Tüm inputlar elle değiştirilebilir.
                        </p>

                        {/* Analysis Button */}
                        <button
                            onClick={handleStartAnalysis}
                            className={`w-full flex items-center justify-center gap-2 py-2 rounded-xl text-[12px] font-bold transition-all duration-300 cursor-pointer bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-[0_4px_20px_rgba(16,185,129,0.3)] hover:shadow-[0_6px_28px_rgba(16,185,129,0.45)] hover:scale-[1.02] active:scale-[0.98]`}
                        >
                            <Sparkles size={14} />
                            AI Saha Analizini Başlat
                        </button>
                    </div>
                </div>

                {/* ─── BOTTOM CHAT SECTION ─── */}
                <div className="flex-1 min-h-0 flex flex-col">

                    {/* Chat Header */}
                    <div className="flex-shrink-0 px-5 py-3 border-b border-white/[0.06] bg-slate-900/60">
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-violet-500/20">
                                <Sparkles size={16} className="text-white" />
                            </div>
                            <div>
                                <h2 className="text-[13px] font-black text-white tracking-tight">✨ Mimar AI Danışman</h2>
                                <p className="text-[10px] text-white/30 font-medium">Saha analizi ve mimari öneriler</p>
                            </div>
                        </div>
                    </div>

                    {/* Chat Messages */}
                    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
                        {messages.map((msg, i) => (
                            <div
                                key={i}
                                className={`flex gap-2.5 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'} animate-in fade-in slide-in-from-bottom-2 duration-300`}
                            >
                                <div className={`flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center ${
                                    msg.role === 'user'
                                        ? 'bg-emerald-500/20 text-emerald-400'
                                        : 'bg-violet-500/20 text-violet-400'
                                }`}>
                                    {msg.role === 'user' ? <User size={13} /> : <Bot size={13} />}
                                </div>
                                <div className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-[12px] leading-relaxed font-medium ${
                                    msg.role === 'user'
                                        ? 'bg-emerald-500/15 text-emerald-100 border border-emerald-500/20 rounded-tr-md'
                                        : 'bg-white/[0.06] text-white/80 border border-white/[0.06] rounded-tl-md [&>strong]:text-violet-300 [&>strong]:font-black'
                                }`}>
                                    <p dangerouslySetInnerHTML={{ __html: formatMarkdown(msg.text) }} />
                                </div>
                            </div>
                        ))}
                        
                        {/* Typing Animation */}
                        {isTyping && (
                            <div className="flex gap-2.5 flex-row animate-in fade-in slide-in-from-bottom-2 duration-300">
                                <div className="flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center bg-violet-500/20 text-violet-400">
                                    <Bot size={13} />
                                </div>
                                <div className="px-4 py-3 rounded-2xl bg-white/[0.06] border border-white/[0.06] rounded-tl-md flex items-center gap-2">
                                    <Loader2 size={14} className="animate-spin text-violet-400" />
                                    <span className="text-[11px] font-bold text-violet-300/80 animate-pulse tracking-wide">Mimar AI analiz ediyor ve tasarlıyor...</span>
                                </div>
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Chat Input */}
                    <div className="flex-shrink-0 px-4 pb-4 pt-2.5 border-t border-white/[0.06] bg-slate-950/60">
                        <form onSubmit={handleSendChat} className="flex items-center gap-2.5">
                            <input
                                type="text"
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                placeholder="Bir soru sor veya ek bilgi gir..."
                                className="flex-1 px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/[0.08] text-white/90 text-[12px] placeholder:text-white/25 outline-none focus:border-violet-500/40 transition-all font-medium"
                            />
                            <button
                                type="submit"
                                className="flex-shrink-0 w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 flex items-center justify-center text-white shadow-lg shadow-violet-500/20 hover:shadow-violet-500/35 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                            >
                                <Send size={14} />
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StudioPanel;
