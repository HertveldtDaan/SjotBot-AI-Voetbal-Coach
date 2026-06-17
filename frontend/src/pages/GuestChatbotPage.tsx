import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ScreenShell } from '../components/ScreenShell';
import {
  Composer,
  MessageBubble,
  TypingBubble,
} from '../components/ChatComponents';
import { useVoiceRecorder, VoiceRecorderButton } from '../components/VoiceRecorder';
import { chatService } from '../services/chatService';

const GUEST_SESSION_KEY = 'vts-guest-session-id';

const AGE_GROUPS = [
  'U5',
  'U6',
  'U7',
  'U8',
  'U9',
  'U10',
  'U11',
  'U12',
  'U13',
  'U14',
  'U15',
  'U16',
  'U17',
];
const GUEST_MESSAGES_KEY = 'vts-guest-messages';

type ChatMessage = {
  id: number;
  role: 'coach' | 'bot';
  text: string;
  imageUrl?: string;
  animate?: boolean;
  isStatus?: boolean;
  isRateLimit?: boolean;
};

function AgeGroupDropdown({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  const [open, setOpen] = useState(false);
  const [dropPos, setDropPos] = useState<{
    top: number;
    left: number;
    width: number;
  }>({
    top: 0,
    left: 0,
    width: 0,
  });
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        listRef.current &&
        !listRef.current.contains(e.target as Node) &&
        btnRef.current &&
        !btnRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const handleToggle = () => {
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setDropPos({
        top: rect.bottom + 4,
        left: rect.left + rect.width / 2,
        width: Math.max(rect.width, 80),
      });
    }
    setOpen((v) => !v);
  };

  return (
    <div className='mt-3'>
      <button
        ref={btnRef}
        onClick={handleToggle}
        aria-expanded={open}
        aria-haspopup='listbox'
        className='flex items-center gap-1.5 bg-white/70 backdrop-blur-lg border border-primary/20 rounded-lg px-3.5 py-1.5 font-body text-[13px] text-on-surface shadow-sm hover:border-primary/50 hover:bg-white/90 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer'
      >
        <span className='font-semibold text-primary text-[13px]'>{value}</span>
        <span
          className={`material-symbols-outlined text-[15px] text-outline transition-transform duration-200 select-none ${open ? 'rotate-180' : 'rotate-0'}`}
          style={{ fontVariationSettings: '"FILL" 0' }}
        >
          expand_more
        </span>
      </button>

      {open &&
        createPortal(
          <div
            ref={listRef}
            role='listbox'
            style={{
              top: dropPos.top,
              left: dropPos.left,
              transform: 'translateX(-50%)',
              width: dropPos.width,
            }}
            className='fixed bg-white/70 backdrop-blur-lg border border-primary/10 rounded-md shadow-sm overflow-y-auto z-[300] py-1 max-h-[220px] custom-scrollbar'
          >
            {options.map((opt) => (
              <button
                key={opt}
                role='option'
                aria-selected={opt === value}
                onClick={() => {
                  onChange(opt);
                  setOpen(false);
                }}
                className={`w-full text-center px-4 py-1 font-body text-[13px] transition-colors duration-100 cursor-pointer ${
                  opt === value
                    ? 'bg-primary text-on-primary font-semibold'
                    : 'text-on-surface hover:bg-primary/8'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}

function getOrCreateGuestSessionId(): string {
  let id = sessionStorage.getItem(GUEST_SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(GUEST_SESSION_KEY, id);
  }
  return id;
}

function loadMessagesFromStorage(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(GUEST_MESSAGES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatMessage[];
    return parsed.map((m) => ({ ...m, imageUrl: undefined, animate: false }));
  } catch {
    return [];
  }
}

function saveMessagesToStorage(messages: ChatMessage[]) {
  const serializable = messages.map((m) => ({
    ...m,
    imageUrl: undefined,
    animate: false,
  }));
  sessionStorage.setItem(GUEST_MESSAGES_KEY, JSON.stringify(serializable));
}

export function GuestChatbotPage() {
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadMessagesFromStorage(),
  );
  const [ageGroup, setAgeGroup] = useState('U10');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<File | null>(null);
  const [botIsTyping, setBotIsTyping] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const guestSessionId = useRef<string>(getOrCreateGuestSessionId());
  const abortControllerRef = useRef<AbortController | null>(null);

  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const handleStopChat = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setBotIsTyping(false);
    setSending(false);
    setMessages((prev) => {
      const updated = [
        ...prev,
        { id: Date.now(), role: 'bot' as const, text: 'Je hebt deze reactie gestopt', animate: false, isStatus: true },
      ];
      saveMessagesToStorage(updated);
      return updated;
    });
  };

  const handleNewSession = () => {
    const newId = crypto.randomUUID();
    sessionStorage.setItem(GUEST_SESSION_KEY, newId);
    sessionStorage.removeItem(GUEST_MESSAGES_KEY);
    guestSessionId.current = newId;
    setMessages([]);
    setError(null);
    setInput('');
    setSelectedImage(null);
    setImagePreviewUrl(null);
    setSelectedDocument(null);
  };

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

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, botIsTyping]);

  const handleAttachmentSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';

    if (file.type.startsWith('image/')) {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
      setSelectedImage(file);
      setImagePreviewUrl(URL.createObjectURL(file));
      setSelectedDocument(null);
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
    setSelectedImage(null);
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setImagePreviewUrl(null);
  };

  const removeImage = () => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setSelectedImage(null);
    setImagePreviewUrl(null);
  };

  const removeDocument = () => setSelectedDocument(null);

  const sendMessage = async (textOverride?: string) => {
    const messageText = textOverride ?? input.trim();
    if (!messageText && !selectedImage && !selectedDocument) return;

    const now = Date.now();
    const imageToSend = selectedImage;
    const documentToSend = selectedDocument;
    const capturedImageUrl = imagePreviewUrl;

    const history = messages.map((m) => ({
      role: m.role === 'coach' ? 'user' : 'bot',
      content: m.text,
    }));

    setSending(true);
    setBotIsTyping(true);
    setError(null);
    abortControllerRef.current = new AbortController();

    const nextMessages: ChatMessage[] = [
      ...messages,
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
    ];
    setMessages(nextMessages);
    saveMessagesToStorage(nextMessages);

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
          ? chatService.sendGuestDocumentMessage(
              messageText,
              documentToSend,
              history,
              ageGroup,
              guestSessionId.current,
              abortControllerRef.current.signal,
            )
          : imageToSend
          ? chatService.sendGuestImageMessage(
              messageText,
              imageToSend,
              history,
              ageGroup,
              guestSessionId.current,
              abortControllerRef.current.signal,
            )
          : chatService.sendGuestMessage(
              messageText,
              history,
              ageGroup,
              guestSessionId.current,
              abortControllerRef.current.signal,
            ),
      ]);

      setBotIsTyping(false);
      const replyText = result?.reply ?? (result as any)?.Reply ?? 'Geen antwoord ontvangen.';
      const withReply: ChatMessage[] = [
        ...nextMessages,
        { id: now + 1, role: 'bot', text: replyText, animate: true },
      ];
      setMessages(withReply);
      saveMessagesToStorage(withReply);
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        // Handled by handleStopChat
        return;
      }
      if (err?.message === 'rate-limit-reached') {
        setBotIsTyping(false);
        const rateLimitMsg: ChatMessage = {
          id: Date.now(),
          role: 'bot',
          text: '',
          animate: false,
          isRateLimit: true,
        };
        setMessages((prev) => {
          const updated = [...prev, rateLimitMsg];
          saveMessagesToStorage(updated);
          return updated;
        });
      } else {
        setError('Chat mislukt. Probeer het opnieuw.');
      }
    } finally {
      abortControllerRef.current = null;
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
    setInput((prev) => prev ? prev + ' ' + data.transcript : data.transcript);
    textareaRef.current?.focus();
  });

  const isInitial = messages.length === 0;
  const canStartNew = messages.some((m) => m.role === 'coach');

  return (
    <ScreenShell
      isGuest
      onNewSession={handleNewSession}
      newSessionDisabled={!canStartNew}
    >
      <div className='flex-1 flex flex-col h-screen overflow-hidden bg-background w-full relative isolate'>
        <div className={`absolute inset-0 bg-start pointer-events-none transition-opacity duration-700 ${isInitial ? 'opacity-100' : 'opacity-0'}`} />
        <div className={`absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,_rgba(0,111,191,0.03)_0%,_transparent_100%)] pointer-events-none transition-opacity duration-700 ${isInitial ? 'opacity-0' : 'opacity-100'}`} />

        <>
          <div className='flex-1 flex flex-col overflow-hidden relative z-10'>
            <div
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
                    disabled={sending}
                    isStatus={msg.isStatus}
                    isRateLimit={msg.isRateLimit}
                  />
                ))}
                {botIsTyping && <TypingBubble />}
                <div ref={bottomRef} />
              </div>
            </div>

            <div
              className='transition-all duration-700 ease-in-out'
              style={{ flexGrow: isInitial ? 1 : 0 }}
            />
          </div>

          <div
            className={`overflow-hidden transition-all duration-700 ease-in-out flex flex-col items-center px-gutter relative z-10 ${isInitial ? 'max-h-[300px] opacity-100 mb-10' : 'max-h-0 opacity-0 mb-0 pointer-events-none'}`}
          >
            <h1 className='text-4xl font-normal text-on-surface text-center max-w-[640px] leading-tight'>
              Dag Coach, klaar om te reflecteren over je training met de{' '}
              <span className='text'>{ageGroup}</span>?
            </h1>
            <p className='font-body text-body text-on-surface-variant text-center mt-3'>
              Verander je leeftijdsgroep indien nodig.
            </p>
            <AgeGroupDropdown
              value={ageGroup}
              onChange={setAgeGroup}
              options={AGE_GROUPS}
            />
          </div>

          <div
            className={`w-full shrink-0 flex flex-col items-center px-gutter pt-3 pb-6 relative z-20 transition-colors duration-500 bg-transparent`}
          >
            <Composer
              error={error}
              imagePreviewUrl={imagePreviewUrl}
              removeImage={removeImage}
              selectedDocument={selectedDocument}
              attachmentInputRef={attachmentInputRef}
              handleAttachmentSelect={handleAttachmentSelect}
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
              voiceState={{ isRecording: voice.isRecording, isLoading: voice.isLoading, audioLevels: voice.audioLevels }}
            />
          </div>

          <div
            className='transition-all duration-700 ease-in-out'
            style={{ flexGrow: isInitial ? 1 : 0 }}
          />
        </>
      </div>
    </ScreenShell>
  );
}
