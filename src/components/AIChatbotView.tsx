import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  Eye,
  Info,
  MessageSquareText,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import {
  clearDocumentChatHistory,
  fetchDocumentChatHistory,
  sendDocumentChatMessage,
} from '../services/api';
import { formatFileSize } from '../utils/documentLogic';
import type { AppLanguage, ChatMessage, DocumentRecord } from '../types';

interface AIChatbotViewProps {
  documents: DocumentRecord[];
  selectedDocId: string;
  defaultLanguage: AppLanguage;
  onSelectDoc: (id: string) => void;
  onPreview: (doc: DocumentRecord) => void;
  onGoToUpload: () => void;
}

const STARTER_PROMPTS: Record<AppLanguage, string[]> = {
  English: [
    'What are the key obligations and deadlines in this document?',
    'Who are the parties named and what are their roles?',
    'Are there any termination, renewal, or penalty clauses?',
    'What important items appear missing or require follow-up?',
  ],
  Hindi: [
    'इस दस्तावेज़ में मुख्य दायित्व और अंतिम तिथियाँ क्या हैं?',
    'इसमें कौन-कौन से पक्ष शामिल हैं और उनकी भूमिका क्या है?',
    'क्या इसमें समाप्ति (termination) या जुर्माने से जुड़ी कोई शर्त है?',
    'इस दस्तावेज़ में किन महत्वपूर्ण बातों की समीक्षा आवश्यक है?',
  ],
};

function formatMessageTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function AIChatbotView({
  documents,
  selectedDocId,
  defaultLanguage,
  onSelectDoc,
  onPreview,
  onGoToUpload,
}: AIChatbotViewProps) {
  const [language, setLanguage] = useState<AppLanguage>(defaultLanguage);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLanguage(defaultLanguage);
  }, [defaultLanguage]);

  const selectedDoc =
    documents.find((d) => d.id === selectedDocId) ?? documents[0] ?? null;

  useEffect(() => {
    if (!selectedDoc) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    setLoadingHistory(true);
    setError(null);
    setConfirmClear(false);

    void fetchDocumentChatHistory(selectedDoc.id)
      .then((history) => {
        if (!cancelled) {
          setMessages(history);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load conversation history.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingHistory(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedDoc?.id]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, sending]);

  async function submitQuestion(questionText: string) {
    if (!selectedDoc || sending) return;
    const trimmed = questionText.trim();
    if (!trimmed) return;

    setSending(true);
    setError(null);
    setInput('');
    setConfirmClear(false);

    try {
      const { messages: updatedHistory } = await sendDocumentChatMessage(
        selectedDoc.id,
        {
          message: trimmed,
          language,
        }
      );
      setMessages(updatedHistory);
    } catch (err) {
      setInput(trimmed);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to get a response from the AI assistant.'
      );
    } finally {
      setSending(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void submitQuestion(input);
  }

  async function handleClearHistory() {
    if (!selectedDoc) return;
    setError(null);
    try {
      await clearDocumentChatHistory(selectedDoc.id);
      setMessages([]);
      setConfirmClear(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to clear chat history.'
      );
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#20213A]">
          AI Legal Assistant
        </h1>
        <p className="text-sm text-[#898BA2] mt-1">
          Ask document-specific legal and compliance questions grounded strictly in your selected file, with section citations and English or Hindi answers.
        </p>
      </div>

      {/* Document & Language Toolbar */}
      <section className="bg-white rounded-2xl border border-[#E9EAF3] p-5 shadow-[0_2px_10px_rgba(23,45,105,0.03)]">
        {documents.length === 0 ? (
          <div className="py-8 text-center">
            <MessageSquareText className="w-8 h-8 text-[#898BA2] mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-[#20213A]">
              Upload a document to start a contextual AI legal conversation
            </p>
            <button
              type="button"
              onClick={onGoToUpload}
              className="mt-4 px-4 py-2 rounded-xl bg-[#7165EE] hover:bg-[#5C50D9] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Go to Dashboard Upload
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-5">
              <label
                htmlFor="chat-doc-select"
                className="block text-xs font-semibold text-[#20213A] mb-1.5"
              >
                Active Document Context
              </label>
              <select
                id="chat-doc-select"
                value={selectedDoc?.id ?? ''}
                onChange={(e) => {
                  onSelectDoc(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E9EAF3] bg-white text-[#20213A] focus:outline-none focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
              >
                {documents.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} ({formatFileSize(doc.size)})
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3">
              <label
                htmlFor="chat-lang-select"
                className="block text-xs font-semibold text-[#20213A] mb-1.5"
              >
                Response Language
              </label>
              <select
                id="chat-lang-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value as AppLanguage)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E9EAF3] bg-white text-[#20213A] focus:outline-none focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
              >
                <option value="English">English</option>
                <option value="Hindi">Hindi (हिन्दी)</option>
              </select>
            </div>

            <div className="lg:col-span-4 flex flex-wrap items-center gap-2 justify-end">
              {selectedDoc && (
                <button
                  type="button"
                  onClick={() => onPreview(selectedDoc)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E9EAF3] bg-white hover:bg-[#F7F8FC] text-sm font-medium text-[#20213A] transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4 text-[#898BA2]" />
                  <span>Preview</span>
                </button>
              )}

              {messages.length > 0 && !confirmClear && (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E9EAF3] bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-sm font-medium text-[#20213A] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Clear Chat</span>
                </button>
              )}

              {confirmClear && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleClearHistory()}
                    className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-3 py-2 rounded-xl border border-[#E9EAF3] bg-white text-xs font-medium text-[#20213A] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Main Conversation Container */}
      {selectedDoc && (
        <section className="bg-white rounded-2xl border border-[#E9EAF3] overflow-hidden shadow-[0_2px_10px_rgba(23,45,105,0.03)] flex flex-col">
          {/* Informational Scope Strip */}
          <div className="px-5 py-3 bg-[#F7F8FC] border-b border-[#E9EAF3] flex items-center justify-between gap-3 text-xs text-[#20213A]">
            <div className="flex items-center gap-2 min-w-0">
              <Info className="w-4 h-4 text-[#172D69] shrink-0" />
              <span className="truncate">
                Scoped strictly to <strong className="font-semibold">{selectedDoc.name}</strong>. Responses cite document sections and do not constitute formal legal advice.
              </span>
            </div>
            <span className="text-[#898BA2] shrink-0 tabular-nums">
              {messages.length} {messages.length === 1 ? 'message' : 'messages'}
            </span>
          </div>

          {/* Messages Scroll Area */}
          <div className="p-5 sm:p-6 space-y-4 min-h-[360px] max-h-[520px] overflow-y-auto">
            {loadingHistory ? (
              <div className="py-12 text-center text-sm text-[#898BA2]">
                Loading document conversation...
              </div>
            ) : messages.length === 0 ? (
              <div className="py-6 space-y-5">
                <div className="text-center max-w-lg mx-auto">
                  <MessageSquareText className="w-8 h-8 text-[#7165EE] mx-auto mb-2.5" />
                  <h2 className="text-base font-bold text-[#20213A] wrap-anywhere">
                    Ask anything about “{selectedDoc.name}”
                  </h2>
                  <p className="text-xs text-[#898BA2] mt-1">
                    If an answer is not present in the uploaded document, the assistant will clearly tell you rather than guessing.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-2xl mx-auto">
                  {STARTER_PROMPTS[language].map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={sending}
                      onClick={() => void submitQuestion(prompt)}
                      className="text-left rounded-xl border border-[#E9EAF3] bg-[#F7F8FC] hover:bg-indigo-50/70 hover:border-[#7165EE]/40 px-4 py-3 text-xs font-medium text-[#20213A] transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3.5 ${
                        isUser
                          ? 'bg-[#7165EE] text-white'
                          : 'bg-[#F7F8FC] border border-[#E9EAF3] text-[#20213A]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 mb-1">
                        <span
                          className={`text-[11px] font-semibold ${
                            isUser ? 'text-indigo-100' : 'text-[#172D69]'
                          }`}
                        >
                          {isUser ? 'You' : 'DocuTrust Legal Assistant'}
                        </span>
                        <span
                          className={`text-[11px] tabular-nums ${
                            isUser ? 'text-indigo-200' : 'text-[#898BA2]'
                          }`}
                        >
                          {formatMessageTime(msg.createdAt)}
                        </span>
                      </div>

                      <p className="text-sm leading-relaxed whitespace-pre-wrap">
                        {msg.content}
                      </p>

                      {!isUser && msg.foundInDocument === false && (
                        <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800 flex items-start gap-2">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>
                            This detail was not directly found in the uploaded document text.
                          </span>
                        </div>
                      )}

                      {!isUser && msg.references && msg.references.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-[#E9EAF3] space-y-2">
                          <p className="text-[11px] font-semibold text-[#898BA2] flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5 text-[#7165EE]" />
                            <span>Document References</span>
                          </p>
                          {msg.references.map((ref, refIdx) => (
                            <div
                              key={refIdx}
                              className="rounded-lg bg-white border border-[#E9EAF3] px-3 py-2 text-xs"
                            >
                              <p className="font-semibold text-[#172D69]">
                                {ref.section}
                                {ref.pageHint ? ` · ${ref.pageHint}` : ''}
                              </p>
                              <p className="mt-0.5 text-[#20213A] font-mono text-[11px] leading-relaxed">
                                “{ref.quote}”
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-[#F7F8FC] border border-[#E9EAF3] px-4 py-3 text-sm text-[#898BA2] flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-[#7165EE]" />
                  <span>Reviewing “{selectedDoc.name}”...</span>
                </div>
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Error Notice */}
          {error && (
            <div
              role="alert"
              className="mx-5 mb-3 rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          {/* Input Composer */}
          <form
            onSubmit={handleFormSubmit}
            className="p-4 sm:p-5 border-t border-[#E9EAF3] bg-white flex items-center gap-3"
          >
            <label htmlFor="chat-question-input" className="sr-only">
              Ask a question about the selected document
            </label>
            <input
              id="chat-question-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
              placeholder={
                language === 'Hindi'
                  ? 'इस दस्तावेज़ के बारे में प्रश्न पूछें...'
                  : 'Ask a question about clauses, obligations, dates, or terms...'
              }
              className="flex-1 px-4 py-2.5 text-sm rounded-xl border border-[#E9EAF3] bg-[#F7F8FC] focus:bg-white text-[#20213A] placeholder:text-[#898BA2] focus:outline-none focus:ring-2 focus:ring-[#7165EE]/25 focus:border-[#7165EE]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7165EE] hover:bg-[#5C50D9] disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
