import React, { useState } from 'react';
import { Bot, Database, Send, User } from 'lucide-react';
import { api } from '../../services/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  sources?: Record<string, unknown[]>;
  model?: string;
}

const SUGGESTED_QUESTIONS = [
  'Dosen mana yang paling sering tidak hadir?',
  'Berapa SKS tertinggal dosen Arpan?',
  'Mata kuliah mana yang belum mencapai 17 pertemuan?',
  'Tampilkan jadwal pengganti yang ada saat ini.',
  'Berapa persentase kehadiran dosen?',
  'Apakah hari Senin terdapat ruangan kosong?',
];

export function AiAssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Halo! Saya AI Academic Assistant yang terhubung langsung ke database Smart Academic AI. Ajukan pertanyaan mengenai jadwal roster, kehadiran dosen, SKS tertinggal, ketersediaan ruangan, atau progres 17 pertemuan.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [openSourceId, setOpenSourceId] = useState<string | null>(null);

  const sendQuestion = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await api.post<{
        answer: string;
        sources: Record<string, unknown[]>;
        model: string;
      }>('/ai/assistant/ask', { question: trimmed });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.data.answer,
          sources: res.data.sources,
          model: res.data.model,
        },
      ]);
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Gagal memperoleh jawaban dari AI Academic Assistant.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Main Chat Container */}
      <div className="flex h-[calc(100vh-11rem)] flex-col rounded-lg border border-slate-200 bg-white lg:col-span-8">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-blue-600" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">AI Academic Assistant</h2>
              <p className="text-[11px] text-slate-500">
                Jawaban ditelusuri langsung dari database akademik aktual
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.role !== 'user' && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-blue-600">
                  <Bot className="h-4 w-4" />
                </div>
              )}

              <div
                className={`max-w-[82%] rounded-lg px-4 py-3 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : m.role === 'error'
                      ? 'border border-red-200 bg-red-50 text-red-700'
                      : 'border border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                <div className="whitespace-pre-wrap">{m.text}</div>

                {m.sources && (
                  <div className="mt-2.5 border-t border-slate-200 pt-2">
                    <button
                      type="button"
                      onClick={() => setOpenSourceId(openSourceId === m.id ? null : m.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline"
                    >
                      <Database className="h-3 w-3" />
                      <span>
                        {openSourceId === m.id
                          ? 'Sembunyikan Sumber Data Database'
                          : 'Lihat Sumber Data Database'}
                      </span>
                    </button>

                    {openSourceId === m.id && (
                      <pre className="mt-2 max-h-48 overflow-auto rounded border border-slate-200 bg-white p-2.5 font-mono text-[10px] text-slate-700">
                        {JSON.stringify(m.sources, null, 2)}
                      </pre>
                    )}
                  </div>
                )}
              </div>

              {m.role === 'user' && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-600 text-white">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Bot className="h-4 w-4 text-blue-600" />
              <span>Mengambil data database dan menyusun jawaban...</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="border-t border-slate-200 p-3.5">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tanyakan tentang jadwal, kehadiran dosen, SKS tertinggal, atau ruangan..."
              className="flex-1 rounded-md border border-slate-300 px-3.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Kirim</span>
            </button>
          </div>
        </form>
      </div>

      {/* Suggested Questions Panel */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4">
        <h3 className="mb-2 text-sm font-semibold text-slate-900">Pertanyaan Cepat</h3>
        <p className="mb-4 text-xs text-slate-500">
          Klik pertanyaan di bawah untuk langsung menanyakan ke data akademik aktual.
        </p>
        <div className="space-y-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => sendQuestion(q)}
              className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
