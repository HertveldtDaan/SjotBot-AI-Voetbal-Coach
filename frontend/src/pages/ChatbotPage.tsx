import { useCallback, useEffect, useRef, useState } from 'react';
import { ScreenShell } from '../components/ScreenShell';
import {
  Composer,
  MessageBubble,
  TypingBubble,
} from '../components/ChatComponents';
import {
  useVoiceRecorder,
  VoiceRecorderButton,
} from '../components/VoiceRecorder';
import { useAuth } from '../context/AuthContext';
import { chatService } from '../services/chatService';
import type { ChatSessionSummary } from '../services/chatService';

type ChatMessage = {
  id: number;
  role: 'coach' | 'bot';
  text: string;
  imageUrl?: string;
  animate?: boolean;
  isStatus?: boolean;
  isRateLimit?: boolean;
};

export function ChatbotPage() {
  const { coach, token } = useAuth();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<File | null>(null);
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<number | null>(null);
  const [botIsTyping, setBotIsTyping] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const [isExpanded, setIsExpanded] = useState(false);

  const handleStopChat = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setSending(false);
    setBotIsTyping(false);
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        role: 'bot',
        text: 'Je hebt deze reactie gestopt',
        animate: false,
        isStatus: true,
      },
    ]);
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
    if (el.scrollHeight > 48) {
      setIsExpanded(true);
    } else if (input === '') {
      setIsExpanded(false);
    }
  }, [input]);

  const loadSessionMessages = useCallback(
    async (sessionId: number, coachId: string, authToken: string) => {
      try {
        const history = await chatService.getSessionMessages(
          sessionId,
          coachId,
          authToken
        );
        setMessages(
          history.map((m) => ({
            id: m.id,
            role: m.role === 'user' ? 'coach' : ('bot' as const),
            text: m.content,
          })),
        );
      } catch {}
    },
    [],
  );

  useEffect(() => {
    if (!coach || !token) return;

    const init = async () => {
      try {
        const fetchedSessions = await chatService.getSessions(coach.id, token);
        if (fetchedSessions.length === 0) {
          const newSession = await chatService.createSession(coach.id, token);
          setSessions([newSession]);
          setCurrentSessionId(newSession.id);
          await loadSessionMessages(newSession.id, coach.id, token);
        } else {
          setSessions(fetchedSessions);
          const latest = fetchedSessions[0];
          setCurrentSessionId(latest.id);
          await loadSessionMessages(latest.id, coach.id, token);
        }
      } catch {
        setMessages([]);
      } finally {
        setIsLoading(false);
      }
    };

    init();
  }, [coach, token, loadSessionMessages]);

  const handleSelectSession = useCallback(
    async (sessionId: number) => {
      if (!coach || !token || sessionId === currentSessionId) return;
      if (
        !messages.some((m) => m.role === 'coach') &&
        currentSessionId !== null
      ) {
        setSessions((prev) => prev.filter((s) => s.id !== currentSessionId));
      }
      setCurrentSessionId(sessionId);
      setMessages([]);
      await loadSessionMessages(sessionId, coach.id, token);
    },
    [coach, token, currentSessionId, loadSessionMessages, messages],
  );

  const canCreateNewSession = messages.some((m) => m.role === 'coach');

  const handleRenameSession = useCallback(
    async (sessionId: number, title: string) => {
      if (!coach || !token) return;
      await chatService.renameSession(sessionId, title, coach.id, token);
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, title } : s)),
      );
    },
    [coach, token],
  );

  const handleDeleteSession = useCallback(
    async (sessionId: number) => {
      if (!coach || !token) return;
      await chatService.deleteSession(sessionId, coach.id, token);
      const remaining = sessions.filter((s) => s.id !== sessionId);
      setSessions(remaining);
      if (sessionId === currentSessionId) {
        if (remaining.length > 0) {
          setCurrentSessionId(remaining[0].id);
          setMessages([]);
          await loadSessionMessages(remaining[0].id, coach.id, token);
        } else {
          const newSession = await chatService.createSession(coach.id, token);
          setSessions([newSession]);
          setCurrentSessionId(newSession.id);
          setMessages([]);
          await loadSessionMessages(newSession.id, coach.id, token);
        }
      }
    },
    [coach, token, sessions, currentSessionId, loadSessionMessages],
  );

  const handlePinSession = useCallback(
    async (sessionId: number) => {
      if (!coach || !token) return;
      const updated = await chatService.pinSession(sessionId, coach.id, token);
      setSessions((prev) => {
        const newList = prev.map((s) => (s.id === sessionId ? updated : s));
        return [...newList].sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
      });
    },
    [coach, token],
  );

  const handleNewSession = useCallback(async () => {
    if (!coach || !token) return;
    if (!messages.some((m) => m.role === 'coach')) return;
    try {
      const newSession = await chatService.createSession(coach.id, token);
      setSessions((prev) => [newSession, ...prev]);
      setCurrentSessionId(newSession.id);
      setMessages([]);
      setError(null);
      await loadSessionMessages(newSession.id, coach.id, token);
    } catch {}
  }, [coach, token, loadSessionMessages, messages]);

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), 4000);
    return () => clearTimeout(timer);
  }, [error]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, botIsTyping]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollToBottom(distanceFromBottom > 500);
  };

  const removeImage = () => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setSelectedImage(null);
    setImagePreviewUrl(null);
  };

  const removeDocument = () => setSelectedDocument(null);

  const handleAttachmentSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';

    if (file.type.startsWith('image/')) {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
      setSelectedImage(file);
      setImagePreviewUrl(URL.createObjectURL(file));
      return;
    }

    const ALLOWED_DOC_TYPES = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain',
    ];
    if (!ALLOWED_DOC_TYPES.includes(file.type)) {
      setError('Niet-ondersteund bestandstype. Gebruik een afbeelding, PDF, Word, PowerPoint of TXT.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Bestand is te groot. Maximum is 10 MB.');
      return;
    }
    setSelectedDocument(file);
  };

  const sendMessage = async (textOverride?: string) => {
    const messageText = textOverride ?? input.trim();
    if (!messageText && !selectedImage && !selectedDocument) return;
    if (!coach || !token) {
      setError('Je moet ingelogd zijn om te chatten.');
      return;
    }

    const now = Date.now();
    const imageToSend = selectedImage;
    const documentToSend = selectedDocument;
    const capturedImageUrl = imagePreviewUrl;

    const sessionId = currentSessionId;
    if (sessionId === null) return;

    setSending(true);
    setBotIsTyping(true);
    setError(null);

    abortControllerRef.current = new AbortController();

    setMessages((prev) => prev.map((m) => ({ ...m, suggestions: undefined })));
    setMessages((prev) => [
      ...prev,
      {
        id: now,
        role: 'coach',
        text: documentToSend
          ? messageText
            ? `[Document: ${documentToSend.name}] ${messageText}`
            : `[Document: ${documentToSend.name}]`
          : messageText,
        imageUrl: capturedImageUrl ?? undefined,
      },
    ]);

    if (!textOverride) {
      setInput('');
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
    }
    setSelectedImage(null);
    setImagePreviewUrl(null);
    setSelectedDocument(null);

    try {
      const [, result] = await Promise.all([
        new Promise<void>((res) => setTimeout(res, 1500)),
        documentToSend
          ? chatService.sendDocumentMessage(
              coach.id,
              messageText,
              documentToSend,
              sessionId,
              token,
              abortControllerRef.current.signal,
            )
          : imageToSend
          ? chatService.sendImageMessage(
              coach.id,
              messageText,
              imageToSend,
              sessionId,
              token,
              abortControllerRef.current.signal,
            )
          : chatService.sendMessage(
              coach.id,
              messageText,
              sessionId,
              token,
              abortControllerRef.current.signal,
            ),
      ]);

      setBotIsTyping(false);
      const replyText =
        result?.reply ?? (result as any)?.Reply ?? 'Geen antwoord ontvangen.';
      setMessages((prev) => [
        ...prev,
        { id: now + 1, role: 'bot', text: replyText, animate: true },
      ]);

      const updatedSessions = await chatService.getSessions(coach.id, token);
      setSessions(updatedSessions);
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        // Handled by handleStopChat
        return;
      }
      if (err?.status === 429 || err?.message === 'rate-limit-reached') {
        setBotIsTyping(false);
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now(),
            role: 'bot',
            text: '',
            animate: false,
            isRateLimit: true,
          },
        ]);
      } else {
        setError('Er is een fout opgetreden. Probeer het opnieuw.');
      }
    } finally {
      abortControllerRef.current = null;
      setBotIsTyping(false);
      setSending(false);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  };

  const voice = useVoiceRecorder((data) => {
    setInput((prev) => (prev ? prev + ' ' + data.transcript : data.transcript));
    textareaRef.current?.focus();
  });

  const isInitial = !isLoading && messages.length === 0;

  return (
    <ScreenShell
      sessions={sessions}
      currentSessionId={currentSessionId}
      onNewSession={handleNewSession}
      onSelectSession={handleSelectSession}
      onRenameSession={handleRenameSession}
      onDeleteSession={handleDeleteSession}
      onPinSession={handlePinSession}
      newSessionDisabled={!canCreateNewSession}
    >
      <div className='flex-1 flex flex-col h-screen overflow-hidden bg-background w-full relative isolate'>
        {/* Background start Glow */}
        <div className={`absolute inset-0 bg-start pointer-events-none transition-opacity duration-700 ${isInitial ? 'opacity-100' : 'opacity-0'}`} />
        {/* Active Chat Glow */}
        <div className={`absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,_rgba(0,111,191,0.03)_0%,_transparent_100%)] pointer-events-none transition-opacity duration-700 ${isInitial ? 'opacity-0' : 'opacity-100'}`} />

        {isLoading ? (
          <div className='flex-1 flex items-center justify-center relative z-10'>
            <div className='w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin' />
          </div>
        ) : (
          <>
            {/* Message Area & Top Spacer */}
            <div className='flex-1 flex flex-col overflow-hidden relative z-10'>
              {/* Chat Scroll Area */}
              <div
                ref={scrollContainerRef}
                onScroll={handleScroll}
                className={`absolute inset-0 overflow-y-auto w-full transition-all duration-700 ease-in-out ${isInitial ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
              >
                <div className='max-w-chat-max-width mx-auto p-gutter pt-14 pb-6 flex flex-col gap-6'>
                  {messages.map((msg) => (
                    <MessageBubble
                      key={msg.id}
                      role={msg.role}
                      text={msg.text}
                      imageUrl={msg.imageUrl}
                      animate={msg.animate}
                      onSuggestionClick={(suggestion) =>
                        sendMessage(suggestion)
                      }
                      disabled={sending}
                      isStatus={msg.isStatus}
                      isRateLimit={msg.isRateLimit}
                    />
                  ))}
                  {botIsTyping && <TypingBubble />}
                  <div ref={bottomRef} />
                </div>
              </div>

              {/* Centering Top Spacer */}
              <div
                className='transition-all duration-700 ease-in-out'
                style={{ flexGrow: isInitial ? 1 : 0 }}
              />
            </div>

            {/* Centered Greeting */}
            <div
              className={`overflow-hidden transition-all duration-700 ease-in-out flex flex-col items-center px-gutter relative z-10 ${isInitial ? 'max-h-[200px] opacity-100 mb-10' : 'max-h-0 opacity-0 mb-0 pointer-events-none'}`}
            >
              <h1 className='text-4xl font-normal text-on-surface text-center max-w-[640px] leading-tight'>
                Dag {coach?.name}, klaar om te reflecteren over je training met
                de {coach?.ageGroupPlayers}?
              </h1>
            </div>

            {/* Scroll to Bottom Button — centered above composer */}
            <div
              className={`absolute bottom-36 left-0 right-0 flex justify-center z-20 pointer-events-none transition-opacity duration-200 ${showScrollToBottom && !isInitial ? 'opacity-100' : 'opacity-0'}`}
            >
              <button
                onClick={() =>
                  bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
                }
                className='pointer-events-auto w-9 h-9 flex items-center justify-center bg-surface border border-outline-variant shadow-sm hover:bg-surface-container-high transition-colors'
                style={{ borderRadius: '50%' }}
                aria-label='Scroll naar beneden'
              >
                <span className='material-symbols-outlined text-[20px] text-on-surface-variant'>
                  arrow_downward
                </span>
              </button>
            </div>

            {/* Composer Area */}
            <div
              className={`w-full shrink-0 flex flex-col items-center px-gutter pt-3 pb-6 relative z-20 transition-colors duration-500 bg-transparent`}
            >
              <Composer
                error={error}
                imagePreviewUrl={imagePreviewUrl}
                removeImage={removeImage}
                attachmentInputRef={attachmentInputRef}
                handleAttachmentSelect={handleAttachmentSelect}
                selectedDocument={selectedDocument}
                removeDocument={removeDocument}
                sending={sending}
                textareaRef={textareaRef}
                input={input}
                setInput={setInput}
                handleKeyDown={handleKeyDown}
                sendMessage={sendMessage}
                onStop={handleStopChat}
                selectedImage={selectedImage}
                isExpanded={isExpanded}
                micSlot={<VoiceRecorderButton {...voice} disabled={sending} />}
                voiceState={{
                  isRecording: voice.isRecording,
                  isLoading: voice.isLoading,
                  audioLevels: voice.audioLevels,
                }}
              />
            </div>

            {/* Centering Bottom Spacer */}
            <div
              className='transition-all duration-700 ease-in-out'
              style={{ flexGrow: isInitial ? 1 : 0 }}
            />
          </>
        )}
      </div>
    </ScreenShell>
  );
}
