import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { AlertCircle, Loader2, Send } from 'lucide-react';
import type { ChatMessage } from '../types.ts';

interface GeminiAssistantProps {
  externalPromptTrigger: { id: number; prompt: string } | null;
}

const SUGGESTED_PROMPTS = [
  '¿Qué funciones de animación están registradas?',
  '¿Qué película de la cartelera externa se ajusta a mis preferencias?',
  '¿Cuál es la función más económica en una sala cultural y dónde queda?',
];

function renderInlineFormatting(line: string): ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|https?:\/\/[^\s)]+)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[#171614]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#9A3412] underline break-all hover:text-[#7C2D12]"
        >
          {part}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function FormattedReply({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-[#292524]">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="text-[#9A3412] mt-1">•</span>
              <span className="flex-1">{renderInlineFormatting(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineFormatting(trimmed)}</p>;
      })}
    </div>
  );
}

export function GeminiAssistant({ externalPromptTrigger }: GeminiAssistantProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hola. Soy el asistente inteligente de CineRadar AI. Puedo consultar en tiempo real las salas, horarios, precios y funciones locales registradas en el sistema, así como recomendarte títulos de la cartelera externa internacional. ¿En qué te ayudo hoy?',
      timestamp: new Date().toLocaleTimeString('es-PY', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  async function sendQuestion(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString('es-PY', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages.map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(
          data.error || 'No se pudo obtener respuesta del asistente inteligente.',
        );
      }

      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        timestamp: new Date().toLocaleTimeString('es-PY', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error de comunicación con el servicio de Gemini AI.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (externalPromptTrigger && externalPromptTrigger.prompt) {
      void sendQuestion(externalPromptTrigger.prompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPromptTrigger]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendQuestion(input);
  }

  return (
    <section id="asistente" className="py-16 bg-[#F2EFE9] border-t border-[#E6E2DA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left column: Guidance & quick prompts */}
          <div className="lg:col-span-4 space-y-5">
            <div>
              <p className="text-xs font-medium tracking-wider uppercase text-[#9A3412] mb-2">
                Asistente inteligente · Gemini API
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#171614] tracking-tight">
                Consulta abierta sobre la cartelera
              </h2>
              <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
                Conectado al catálogo vivo del servidor y a la cartelera externa internacional. Responde preguntas abiertas sobre géneros, horarios, precios, ubicaciones y recomendaciones personalizadas.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#44403C]">
                Consultas sugeridas:
              </p>
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={loading}
                  onClick={() => void sendQuestion(prompt)}
                  className="w-full text-left px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[#171614] bg-white border border-[#D6D0C4] rounded-lg hover:bg-[#FAF8F4] hover:border-[#9A3412] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Right column: Chat interface */}
          <div className="lg:col-span-8 bg-white border border-[#E6E2DA] rounded-xl overflow-hidden flex flex-col h-[520px]">
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#FAF8F4]/50"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[78%] rounded-xl px-4 py-3 ${
                      msg.role === 'user'
                        ? 'bg-[#171614] text-[#FAF8F4]'
                        : 'bg-white border border-[#E6E2DA] text-[#171614]'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <p className="text-sm leading-relaxed">{msg.text}</p>
                    ) : (
                      <FormattedReply text={msg.text} />
                    )}
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#78716C] mt-1 px-1">
                    {msg.role === 'user' ? 'Tú' : 'CineRadar AI'} · {msg.timestamp}
                  </span>
                </div>
              ))}

              {loading && (
                <div className="flex items-start">
                  <div className="bg-white border border-[#E6E2DA] rounded-xl px-4 py-3 flex items-center gap-2 text-sm text-[#57534E]">
                    <Loader2 className="w-4 h-4 text-[#9A3412] animate-spin" />
                    <span>Consultando datos del sistema y redactando respuesta...</span>
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div className="px-4 py-2.5 bg-[#DC2626]/10 border-t border-[#DC2626]/20 flex items-center gap-2 text-xs text-[#DC2626]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="p-3.5 bg-white border-t border-[#E6E2DA] flex items-center gap-2.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Pregunta sobre funciones de animación, horarios, precios o estrenos externos..."
                className="flex-1 px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#D6D0C4] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#9A3412]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#FAF8F4] bg-[#9A3412] rounded-lg hover:bg-[#7C2D12] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Enviar</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
