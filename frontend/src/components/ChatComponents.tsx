import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent, RefObject } from 'react';
import Markdown from 'react-markdown';

export function TypingBubble() {
  return (
    <div className='flex gap-3 max-w-[85%]'>
      <div className='w-[36px] h-[36px] rounded-full bg-primary/10 flex items-center justify-center shrink-0'>
        <span
          className='material-symbols-outlined text-primary text-[22px]'
          style={{ fontVariationSettings: "'wght' 300" }}
        >
          sports_soccer
        </span>
      </div>
      <div className='bg-surface rounded-[18px] rounded-tl-sm p-4 shadow-sm flex gap-1 items-center'>
        <span className='w-2 h-2 rounded-full bg-outline animate-bounce [animation-delay:0ms]' />
        <span className='w-2 h-2 rounded-full bg-outline animate-bounce [animation-delay:150ms]' />
        <span className='w-2 h-2 rounded-full bg-outline animate-bounce [animation-delay:300ms]' />
      </div>
    </div>
  );
}

export function TypewriterText({ text }: { text: string }) {
  const [displayed, setDisplayed] = useState('');

  useEffect(() => {
    if (!text) return;
    setDisplayed('');
    let i = 0;
    const id = setInterval(() => {
      i++;
      setDisplayed(text.slice(0, i));
      if (i >= text.length) clearInterval(id);
    }, 10);
    return () => clearInterval(id);
  }, [text]);

  return <BotMarkdown text={displayed} />;
}

export function BotMarkdown({ text }: { text: string }) {
  if (!text) return null;
  return (
    <Markdown
      components={{
        p: ({ children }) => <p className='mb-2 last:mb-0'>{children}</p>,
        ul: ({ children }) => (
          <ul className='list-disc pl-5 mb-2 space-y-1'>{children}</ul>
        ),
        ol: ({ children }) => (
          <ol className='list-decimal pl-5 mb-2 space-y-1'>{children}</ol>
        ),
        li: ({ children }) => <li>{children}</li>,
        strong: ({ children }) => (
          <strong className='font-semibold'>{children}</strong>
        ),
        em: ({ children }) => <em className='italic'>{children}</em>,
        h1: ({ children }) => (
          <h1 className='font-h1 text-h1 mb-2'>{children}</h1>
        ),
        h2: ({ children }) => (
          <h2 className='text-[16px] font-semibold mb-1'>{children}</h2>
        ),
        h3: ({ children }) => (
          <h3 className='font-semibold mb-1'>{children}</h3>
        ),
        blockquote: ({ children }) => (
          <blockquote className='border-l-4 border-outline-variant pl-3 italic text-on-surface-variant my-2'>
            {children}
          </blockquote>
        ),
      }}
    >
      {text}
    </Markdown>
  );
}

export function MessageBubble({
  role,
  text,
  imageUrl,
  animate,
  isStatus,
  isRateLimit,
}: {
  role: 'coach' | 'bot';
  text: string;
  imageUrl?: string;
  animate?: boolean;
  suggestions?: string[];
  onSuggestionClick?: (suggestion: string) => void;
  disabled?: boolean;
  isStatus?: boolean;
  isRateLimit?: boolean;
}) {
  const isCoach = role === 'coach';

  if (isRateLimit) {
    return (
      <div className='flex gap-2.5 max-w-[85%] items-start my-1 bg-error/5 border border-error/20 rounded-xl px-3.5 py-2.5'>
        <span
          className='material-symbols-outlined text-error text-[18px] shrink-0 mt-0.5'
          style={{ fontVariationSettings: "'wght' 300" }}
        >
          do_not_disturb_on
        </span>
        <span className='text-error font-body text-[13px] leading-snug'>
          Je hebt de ratelimiet bereikt. Wacht even en stuur je bericht opnieuw.
        </span>
      </div>
    );
  }

  if (isStatus) {
    return (
      <div className='flex gap-3 max-w-[85%] items-center my-1'>
        <div className='w-[36px] h-[36px] rounded-full bg-primary/10 flex items-center justify-center shrink-0'>
          <span
            className='material-symbols-outlined text-primary text-[22px]'
            style={{ fontVariationSettings: "'wght' 300" }}
          >
            sports_soccer
          </span>
        </div>
        <span className='text-outline font-body text-sm italic'>{text}</span>
      </div>
    );
  }

  const docMatch = text?.match(/^\[Document: (.+?)\](?: ([\s\S]*))?$/);
  const imageMatch = !docMatch && text?.match(/^\[Foto geüpload(?:: (.+?))?\](?: ([\s\S]*))?$/);
  const documentName = docMatch?.[1] ?? null;
  const isUploadedImage = !imageUrl && !!imageMatch;
  const imageFileName = imageMatch?.[1] ?? null;
  const bodyText = docMatch ? (docMatch[2] ?? '') : imageMatch ? (imageMatch[2] ?? '') : text;

  if (isCoach) {
    return (
      <div className='flex justify-end w-full'>
        <div className='flex gap-3 max-w-[85%] justify-end min-w-0'>
          <div className='flex flex-col items-end gap-1 min-w-0'>
            {documentName && (
              <div className='flex items-center gap-2 pl-3 pr-3 py-1.5 border border-outline-variant bg-surface-container-low rounded-[20px] max-w-[260px]'>
                <span
                  className='material-symbols-outlined text-[18px] text-primary shrink-0'
                  style={{ fontVariationSettings: "'wght' 300" }}
                >
                  description
                </span>
                <span className='text-[13px] text-on-surface truncate'>{documentName}</span>
              </div>
            )}
            {isUploadedImage && (
              <div className='flex items-center gap-2 pl-3 pr-3 py-1.5 border border-outline-variant bg-surface-container-low rounded-[20px] max-w-[260px]'>
                <span
                  className='material-symbols-outlined text-[18px] text-primary shrink-0'
                  style={{ fontVariationSettings: "'wght' 300" }}
                >
                  image
                </span>
                <span className='text-[13px] text-on-surface truncate'>{imageFileName ?? 'Afbeelding geüpload'}</span>
              </div>
            )}
            {(bodyText || imageUrl) && (
              <div className='bg-[#f7f6f5] text-on-surface font-body text-body p-4 rounded-[18px] rounded-tr-sm shadow-sm break-words min-w-0 max-w-full'>
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt='Uploaded'
                    className='mb-2 max-h-60 w-full rounded-xl object-contain'
                  />
                )}
                {bodyText}
              </div>
            )}
          </div>
          <div className='w-[36px] h-[36px] rounded-full bg-primary/10 flex items-center justify-center shrink-0'>
            <span
              className='material-symbols-outlined text-primary text-[22px]'
              style={{ fontVariationSettings: "'wght' 300" }}
            >
              person
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className='flex gap-3 max-w-[85%] min-w-0'>
      <div className='w-[36px] h-[36px] rounded-full bg-primary/10 flex items-center justify-center shrink-0'>
        <span
          className='material-symbols-outlined text-primary text-[22px]'
          style={{ fontVariationSettings: "'wght' 300" }}
        >
          sports_soccer
        </span>
      </div>
      <div className='flex flex-col gap-3 max-w-full min-w-0'>
        <div className='bg-surface text-on-surface font-body text-body p-4 rounded-[18px] rounded-tl-sm shadow-sm break-words min-w-0 max-w-full'>
          {animate ? (
            <TypewriterText text={text} />
          ) : (
            <BotMarkdown text={text} />
          )}
        </div>
      </div>
    </div>
  );
}

export function Composer({
  error,
  imagePreviewUrl,
  removeImage,
  attachmentInputRef,
  handleAttachmentSelect,
  selectedDocument,
  removeDocument,
  sending,
  textareaRef,
  input,
  setInput,
  handleKeyDown,
  sendMessage,
  onStop,
  selectedImage,
  isExpanded,
  micSlot,
  voiceState,
}: {
  error: string | null;
  imagePreviewUrl: string | null;
  removeImage: () => void;
  attachmentInputRef: RefObject<HTMLInputElement | null>;
  handleAttachmentSelect: (event: ChangeEvent<HTMLInputElement>) => void;
  selectedDocument: File | null;
  removeDocument: () => void;
  sending: boolean;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  handleKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  sendMessage: () => void;
  onStop?: () => void;
  selectedImage: File | null;
  isExpanded: boolean;
  micSlot?: React.ReactNode;
  voiceState?: {
    isRecording: boolean;
    isLoading: boolean;
    audioLevels: number[];
  };
}) {
  const voiceActive = !!(voiceState?.isRecording || voiceState?.isLoading);
  const useExpandedLayout = isExpanded && !voiceActive;

  const sendRow = voiceActive ? (
    <>{micSlot}</>
  ) : (
    <>
      {micSlot}
      {sending ? (
        <button
          onClick={onStop}
          className='bg-primary hover:bg-surface-tint text-on-primary rounded-[20px] w-[36px] h-[36px] flex items-center justify-center shrink-0 transition-colors'
        >
          <span
            className='material-symbols-outlined text-[20px]'
            style={{ fontVariationSettings: '"FILL" 1' }}
          >
            stop
          </span>
        </button>
      ) : (
        <button
          onClick={() => sendMessage()}
          disabled={!input.trim() && !selectedImage && !selectedDocument}
          className='bg-primary enabled:hover:bg-surface-tint text-on-primary rounded-[20px] w-[36px] h-[36px] flex items-center justify-center shrink-0 transition-colors disabled:opacity-40'
        >
          <span
            className='material-symbols-outlined text-[20px]'
            style={{ fontVariationSettings: '"FILL" 1' }}
          >
            arrow_upward
          </span>
        </button>
      )}
    </>
  );

  return (
    <div className='w-full max-w-chat-max-width flex flex-col items-center'>
      {error && (
        <div
          className={`w-full mb-3 border border-error/20 bg-error-container/20 px-4 py-2 text-sm text-error text-center ${isExpanded ? 'rounded-[20px]' : 'rounded-[26px]'}`}
        >
          {error}
        </div>
      )}

      {imagePreviewUrl && (
        <div className='w-full mb-3 flex justify-start px-4'>
          <div className='relative'>
            <img
              src={imagePreviewUrl}
              alt='Preview'
              className={`h-16 w-16 border border-outline-variant object-cover shadow-sm ${isExpanded ? 'rounded-[20px]' : 'rounded-[26px]'}`}
            />
            <button
              onClick={removeImage}
              className='absolute -top-2 -right-2 bg-on-surface text-surface rounded-[20px] w-5 h-5 flex items-center justify-center shadow-md'
            >
              <span className='material-symbols-outlined text-[14px]'>
                close
              </span>
            </button>
          </div>
        </div>
      )}

      {selectedDocument && (
        <div className='w-full mb-3 flex justify-start px-4'>
          <div className={`flex items-center gap-2 pl-3 pr-2 py-1.5 border border-outline-variant bg-surface-container-low shadow-sm max-w-[260px] ${isExpanded ? 'rounded-[20px]' : 'rounded-[26px]'}`}>
            <span className='material-symbols-outlined text-[18px] text-primary shrink-0'>
              description
            </span>
            <span className='text-[13px] text-on-surface truncate flex-1'>
              {selectedDocument.name}
            </span>
            <button
              onClick={removeDocument}
              className='flex items-center justify-center w-5 h-5 rounded-full hover:bg-surface-container-high transition-colors shrink-0'
            >
              <span className='material-symbols-outlined text-[14px] text-on-surface-variant'>
                close
              </span>
            </button>
          </div>
        </div>
      )}

      <div
        className={`w-full bg-surface shadow-[0_-4px_20px_rgba(0,0,0,0.06),_0_2px_12px_rgba(0,0,0,0.08)] overflow-hidden ${useExpandedLayout ? 'rounded-[20px] flex flex-col' : 'rounded-[26px] flex items-center gap-1 px-2 py-2'}`}
      >
        <input
          ref={attachmentInputRef}
          type='file'
          accept='image/*,.pdf,.docx,.pptx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain'
          className='hidden'
          onChange={handleAttachmentSelect}
        />

        {!useExpandedLayout && (
          <button
            onClick={() => attachmentInputRef.current?.click()}
            disabled={sending || voiceActive}
            className='text-on-surface-variant hover:text-primary transition-colors p-1.5 rounded-[26px] shrink-0 inline-flex items-center justify-center'
            title='Bijlage toevoegen (foto, document of tekst)'
          >
            <span className='material-symbols-outlined text-[22px]'>attach_file</span>
          </button>
        )}

        {voiceState?.isRecording ? (
          <div className='flex-1 flex items-center px-3 py-1.5'>
            <div className='flex items-center justify-center gap-[3px] h-7 w-full'>
              {voiceState.audioLevels.map((lvl, i) => (
                <div
                  key={i}
                  className='w-[2px] bg-primary rounded-[20px]'
                  style={{
                    height: `${Math.max(3, Math.round(lvl * 28))}px`,
                    transition: 'height 80ms ease',
                  }}
                />
              ))}
            </div>
          </div>
        ) : voiceState?.isLoading ? (
          <div className='flex-1 flex items-center px-3 py-1.5 gap-2 text-outline text-sm font-body'>
            <span className='w-4 h-4 border-2 border-outline/30 border-t-outline rounded-full animate-spin shrink-0' />
            <span>Verwerken...</span>
          </div>
        ) : (
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={sending}
            style={{ maxHeight: '160px' }}
            className={`bg-transparent border-none focus:ring-0 text-on-surface font-body text-[15px] placeholder:text-outline outline-none resize-none overflow-y-auto scrollbar-none leading-[22px] ${useExpandedLayout ? 'w-full px-4 pt-3 pb-1' : 'flex-1 px-2 py-1.5'}`}
            placeholder='Vraag het SjotBot...'
          />
        )}

        {useExpandedLayout ? (
          <div className='flex items-center justify-between px-3 pb-2 pt-1'>
            <button
              onClick={() => attachmentInputRef.current?.click()}
              disabled={sending || voiceActive}
              className='text-on-surface-variant hover:text-primary transition-colors p-1.5 rounded-[20px] shrink-0 inline-flex items-center justify-center'
              title='Bijlage toevoegen (foto, document of tekst)'
            >
              <span className='material-symbols-outlined text-[22px]'>attach_file</span>
            </button>
            <div className='flex items-center gap-1'>{sendRow}</div>
          </div>
        ) : (
          <div className='flex items-center gap-1 shrink-0 px-1'>{sendRow}</div>
        )}
      </div>
      <p className='font-label text-label text-outline mt-2 text-center'>
        SjotBot kan fouten maken. Controleer belangrijke tactische informatie.
      </p>
    </div>
  );
}
