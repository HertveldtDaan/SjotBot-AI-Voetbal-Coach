import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { coachService } from '../services/coachService';
import type { ChatSessionSummary } from '../services/chatService';
import type { ReactNode } from 'react';
import SportVlaanderenLogo from '../logo/logo-SportVlaanderen.png';

function formatSessionDate(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  const startOfYesterday = new Date(startOfToday.getTime() - 86400000);

  if (date >= startOfToday) return 'Vandaag';
  if (date >= startOfYesterday) return 'Gisteren';
  return date.toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' });
}

export type { ChatSessionSummary } from '../services/chatService';

type ScreenShellProps = {
  children: ReactNode;
  sessions?: ChatSessionSummary[];
  currentSessionId?: number | null;
  onNewSession?: () => void;
  onSelectSession?: (id: number) => void;
  onRenameSession?: (id: number, title: string) => void;
  onDeleteSession?: (id: number) => void;
  onPinSession?: (id: number) => void;
  newSessionDisabled?: boolean;
  isGuest?: boolean;
};

export function ScreenShell({
  children,
  sessions = [],
  currentSessionId,
  onNewSession,
  onSelectSession,
  onRenameSession,
  onDeleteSession,
  onPinSession,
  newSessionDisabled = false,
  isGuest = false,
}: ScreenShellProps) {
  const { coach, token, logout, updateCoach } = useAuth();
  const navigate = useNavigate();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showDeleteProfileConfirm, setShowDeleteProfileConfirm] =
    useState(false);

  const [pendingDelete, setPendingDelete] = useState<{
    id: number;
    title: string;
  } | null>(null);
  const [pendingRename, setPendingRename] = useState<{
    id: number;
    title: string;
  } | null>(null);
  const [anyMenuOpen, setAnyMenuOpen] = useState(false);
  const [settingsMenuPos, setSettingsMenuPos] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const sidebarScrollRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const settingsMenuRef = useRef<HTMLDivElement>(null);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);

  const handleSettingsClick = () => {
    if (showSettingsMenu) {
      setShowSettingsMenu(false);
      return;
    }
    if (!settingsButtonRef.current) return;
    const rect = settingsButtonRef.current.getBoundingClientRect();
    const menuHeight = 108;
    setSettingsMenuPos({
      top: rect.top - menuHeight + 10,
      left: rect.right + 5,
    });
    setShowSettingsMenu(true);
  };

  useEffect(() => {
    if (!showSettingsMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        settingsMenuRef.current &&
        !settingsMenuRef.current.contains(e.target as Node) &&
        settingsButtonRef.current &&
        !settingsButtonRef.current.contains(e.target as Node)
      ) {
        setShowSettingsMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showSettingsMenu]);

  useEffect(() => {
    if (mainRef.current)
      mainRef.current.style.overflow = anyMenuOpen ? 'hidden' : '';
  }, [anyMenuOpen]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className='bg-background text-on-background font-body text-body flex min-h-screen'>
      {/* SideNavBar — collapses to a narrow icon rail instead of hiding */}
      <aside
        className={`hidden md:flex fixed left-0 h-screen flex-col bg-surface-container-low border-r border-outline-variant/20 z-50 transition-[width] duration-300 ease-in-out overflow-hidden ${sidebarCollapsed ? 'w-14' : 'w-sidebar-width'}`}
      >
        {sidebarCollapsed ? (
          /* ── Collapsed: icon rail ── */
          <>
            <div className='flex justify-center pt-6 pb-1 shrink-0'>
              <button
                onClick={() => setSidebarCollapsed(false)}
                className='w-9 h-9 flex items-center justify-center rounded-lg hover:bg-surface-container-high transition-colors text-on-surface-variant'
                title='Zijbalk openen'
              >
                <span className='material-symbols-outlined text-[22px]'>
                  left_panel_open
                </span>
              </button>
            </div> 
            <div className='flex justify-center pb-1 shrink-0'>
              <button
                onClick={onNewSession}
                disabled={newSessionDisabled}
                className='w-9 h-9 flex items-center justify-center rounded-lg hover:bg-surface-container-high transition-colors text-on-surface-variant disabled:opacity-40'
                title='Nieuwe reflectie'
              >
                <span className='material-symbols-outlined text-[20px] text-on-surface-variant'>
                  edit_square
                </span>
              </button>
            </div>
            <div className='flex-1' />
            <div className='flex flex-col items-center gap-1 py-4 border-t border-outline-variant/20 shrink-0'>
              {!isGuest && (
                <button
                  onClick={handleSettingsClick}
                  className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-surface-container-high transition-colors"
                  title='Instellingen'
                  ref={settingsButtonRef}
                >
                  <span className="material-symbols-outlined text-[20px] transition-colors text-on-surface-variant">
                    settings
                  </span>
                </button>
              )}
              {isGuest ? (
                <div className='w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center'>
                  <span className='material-symbols-outlined text-[18px] text-on-surface-variant'>
                    person
                  </span>
                </div>
              ) : (
                <div
                  className='w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center '
                  title={`Coach ${coach?.name}`}
                >
                  <span className='font-medium text-[13px] text-primary'>
                    {coach?.name?.charAt(0).toUpperCase() ?? 'C'}
                  </span>
                </div>
              )}
            </div>
          </>
        ) : (
          /* ── Expanded: full sidebar ── */
          <>
            <div className='flex flex-col flex-1 min-h-0 px-4 pt-0'>
              <div className='pb-2 -mr-4 pr-4 overflow-y-scroll custom-scrollbar'>
                <div className='flex items-center justify-between pb-3 shrink-0'>
                  <img
                    src={SportVlaanderenLogo}
                    alt='Sport Vlaanderen'
                    className='h-20 w-full object-contain object-left flex-1 min-w-0'
                  />
                  <button
                    onClick={() => setSidebarCollapsed(true)}
                    className='w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-container-high transition-colors text-on-surface-variant shrink-0'
                    aria-label='Zijbalk sluiten'
                  >
                    <span className='material-symbols-outlined text-[22px]'>
                      left_panel_close
                    </span>
                  </button>
                </div>
                <button
                  className='w-full bg-surface border border-outline-variant/80 text-on-surface rounded-[6px] py-2 px-4 flex items-center justify-center gap-2 font-body text-body hover:bg-surface-container-high transition-colors mb-4 shrink-0 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-surface'
                  onClick={onNewSession}
                  disabled={newSessionDisabled}
                >
                  <span className='material-symbols-outlined text-[20px] text-on-surface-variant'>
                    edit_square
                  </span>
                  Nieuwe reflectie
                </button>
              </div>

              {!isGuest && (
                <div
                  ref={sidebarScrollRef}
                  className='flex flex-col gap-0.5 flex-1 min-h-0 overflow-y-scroll custom-scrollbar pb-2 -mr-4 pr-4'
                >
                  <h3 className='font-label text-label text-outline uppercase px-3 pb-2 pt-2 shrink-0'>
                    Chat Geschiedenis
                  </h3>
                  {(() => {
                    const pinned = sessions.filter((s) => s.isPinned);
                    const unpinned = sessions.filter((s) => !s.isPinned);
                    return (
                      <>
                        {pinned.map((session) => (
                          <SessionItem
                            key={session.id}
                            session={session}
                            isActive={session.id === currentSessionId}
                            onSelect={onSelectSession}
                            onRenameRequest={(id, title) =>
                              setPendingRename({ id, title })
                            }
                            onDeleteRequest={(id, title) =>
                              setPendingDelete({ id, title })
                            }
                            onPinRequest={(id) => onPinSession?.(id)}
                            onMenuOpen={() => setAnyMenuOpen(true)}
                            onMenuClose={() => setAnyMenuOpen(false)}
                          />
                        ))}
                        {pinned.length > 0 && unpinned.length > 0 && (
                          <hr className='my-1 border-outline-variant/30' />
                        )}
                        {unpinned.map((session) => (
                          <SessionItem
                            key={session.id}
                            session={session}
                            isActive={session.id === currentSessionId}
                            onSelect={onSelectSession}
                            onRenameRequest={(id, title) =>
                              setPendingRename({ id, title })
                            }
                            onDeleteRequest={(id, title) =>
                              setPendingDelete({ id, title })
                            }
                            onPinRequest={(id) => onPinSession?.(id)}
                            onMenuOpen={() => setAnyMenuOpen(true)}
                            onMenuClose={() => setAnyMenuOpen(false)}
                          />
                        ))}
                      </>
                    );
                  })()}
                </div>
              )}
            </div>

            <div className='border-t border-outline-variant/20 shrink-0'>
              <nav className='flex flex-col gap-1'>
                {isGuest ? (
                  <div className='mt-2 flex flex-col gap-2 px-4 py-4'>
                    <Link
                      to='/register'
                      className='w-full text-center py-2 px-4 rounded-lg bg-primary text-on-primary font-body text-[13px] font-semibold hover:bg-surface-tint transition-colors'
                    >
                      Registreren
                    </Link>
                    <Link
                      to='/login'
                      className='w-full text-center py-2 px-4 rounded-lg border border-outline-variant/80 text-on-surface font-body text-[13px] hover:bg-surface-container-high transition-colors'
                    >
                      Inloggen
                    </Link>
                  </div>
                ) : (
                  <div className='px-4 py-4 flex items-center justify-between relative'>
                    <div className='flex items-center gap-2.5 min-w-0 flex-1'>
                      <div className='w-8 h-8 rounded-full bg-primary/10 text-on-surface flex items-center justify-center shrink-0 overflow-hidden'>
                        <span className='font-medium text-[13px] text-primary'>
                          {coach?.name?.charAt(0).toUpperCase() ?? 'C'}
                        </span>
                      </div>
                      <div className='min-w-0 flex flex-col justify-center'>
                        <p className='font-body text-[13px] text-on-surface truncate leading-none mb-1'>
                          Coach {coach?.name}
                        </p>
                        <p className='font-body text-[11px] text-on-surface-variant/70 truncate leading-none'>
                          {coach?.ageGroupPlayers}
                        </p>
                      </div>
                    </div>

                    <div className='relative flex items-center'>
                      <button
                        ref={settingsButtonRef}
                        className="flex items-center justify-center w-9 h-9 hover:bg-surface-container-high rounded-lg transition-colors"
                        onClick={handleSettingsClick}
                        title='Instellingen'
                      >
                        <span
                          className="material-symbols-outlined text-[20px] transition-colors text-on-surface-variant"
                        >
                          settings
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </nav>
            </div>
          </>
        )}
      </aside>

      {/* Main Content Area */}
      <main
        ref={mainRef}
        className={`flex-1 flex w-full min-h-screen overflow-auto transition-[padding-left] duration-300 ease-in-out ${sidebarCollapsed ? 'md:pl-14' : 'md:pl-sidebar-width'}`}
      >
        {children}
      </main>

      {showSettingsMenu &&
        settingsMenuPos &&
        createPortal(
          <div
            ref={settingsMenuRef}
            style={{
              top: settingsMenuPos.top,
              left: settingsMenuPos.left,
              width: 192,
            }}
            className='fixed bg-surface border border-outline-variant rounded-2xl shadow-lg z-[200] p-1.5'
          >
            <button
              onClick={() => {
                setShowSettingsMenu(false);
                setShowProfileModal(true);
              }}
              className='w-full flex items-center gap-3 px-3 py-2 text-[14px] text-on-surface hover:bg-surface-container-high rounded-xl transition-colors text-left'
            >
              <span className='material-symbols-outlined text-[20px] text-on-surface-variant'>
                person
              </span>
              Profiel
            </button>
            <div className='my-1 border-t border-outline-variant/30' />
            <button
              onClick={() => {
                setShowSettingsMenu(false);
                setShowLogoutConfirm(true);
              }}
              className='w-full flex items-center gap-3 px-3 py-2 text-[14px] text-error hover:bg-surface-container-high rounded-xl transition-colors text-left'
            >
              <span className='material-symbols-outlined text-[20px]'>
                logout
              </span>
              Log uit
            </button>
          </div>,
          document.body,
        )}

      {pendingRename && (
        <RenameModal
          initialTitle={pendingRename.title}
          onConfirm={(newTitle) => {
            onRenameSession?.(pendingRename.id, newTitle);
            setPendingRename(null);
          }}
          onCancel={() => setPendingRename(null)}
        />
      )}

      {pendingDelete && (
        <DeleteConfirmModal
          title={pendingDelete.title}
          onConfirm={() => {
            onDeleteSession?.(pendingDelete.id);
            setPendingDelete(null);
          }}
          onCancel={() => setPendingDelete(null)}
        />
      )}

      {showLogoutConfirm && (
        <LogoutConfirmModal
          onConfirm={handleLogout}
          onCancel={() => setShowLogoutConfirm(false)}
        />
      )}

      {showProfileModal && coach && (
        <ProfileModal
          coach={coach}
          onConfirm={async (name, ageGroup) => {
            if (!token) return;
            try {
              const result = await coachService.updateProfile(
                { name, ageGroupPlayers: ageGroup },
                token,
              );
              updateCoach(result.coach);
              setShowProfileModal(false);
            } catch (err) {
              console.error('Failed to update profile', err);
            }
          }}
          onCancel={() => setShowProfileModal(false)}
          onDeleteRequest={() => {
            setShowProfileModal(false);
            setShowDeleteProfileConfirm(true);
          }}
        />
      )}

      {showDeleteProfileConfirm && (
        <DeleteProfileConfirmModal
          onConfirm={async () => {
            if (!token) return;
            try {
              await coachService.deleteProfile(token);
              handleLogout();
            } catch (err) {
              console.error('Failed to delete profile', err);
            }
          }}
          onCancel={() => {
            setShowDeleteProfileConfirm(false);
            setShowProfileModal(true);
          }}
        />
      )}
    </div>
  );
}

function SessionItem({
  session,
  isActive,
  onSelect,
  onRenameRequest,
  onDeleteRequest,
  onPinRequest,
  onMenuOpen,
  onMenuClose,
}: {
  session: ChatSessionSummary;
  isActive: boolean;
  onSelect?: (id: number) => void;
  onRenameRequest?: (id: number, title: string) => void;
  onDeleteRequest?: (id: number, title: string) => void;
  onPinRequest?: (id: number) => void;
  onMenuOpen?: () => void;
  onMenuClose?: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const dotsRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    onMenuOpen?.();
    const handler = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        dotsRef.current &&
        !dotsRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => {
      onMenuClose?.();
      document.removeEventListener('mousedown', handler);
    };
  }, [menuOpen, onMenuOpen, onMenuClose]);

  const handleDotsClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }
    if (!dotsRef.current) return;
    const rect = dotsRef.current.getBoundingClientRect();
    const aside = document.querySelector('aside');
    const sidebarRight = aside
      ? aside.getBoundingClientRect().right
      : rect.right;
    const dropdownHeight = 136;
    const dropdownWidth = 172;
    const left = sidebarRight - 20;
    const top =
      rect.top + dropdownHeight > window.innerHeight
        ? rect.top - dropdownHeight
        : rect.top;
    setMenuPos({
      top,
      left: Math.min(left, window.innerWidth - dropdownWidth - 8),
    });
    setMenuOpen(true);
  };

  return (
    <div className='relative group'>
      <button
        onClick={() => onSelect?.(session.id)}
        className={`w-full text-left flex items-center gap-2 px-3 py-2.5 rounded-xl transition-colors duration-200 ease-in-out ${
          isActive
            ? 'bg-primary text-on-primary animate-session-select'
            : 'text-on-surface-variant hover:bg-surface-container-high'
        }`}
      >
        <div className='min-w-0 flex flex-col flex-1 pr-5'>
          <span
            className={`text-[13px] leading-snug truncate ${isActive ? 'font-semibold' : 'font-normal'}`}
          >
            {session.title.charAt(0).toUpperCase() + session.title.slice(1)}
          </span>

          <span
            className={`text-[11px] leading-tight ${isActive ? 'text-on-primary/70' : 'text-outline'}`}
          >
            {formatSessionDate(session.createdAt)}
          </span>
        </div>
      </button>

      {/* Pin/dots trigger — absolutely overlaid */}
      <div
        className={`absolute right-2 top-0 bottom-0 flex items-center transition-opacity ${
          menuOpen || session.isPinned ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        <button
          ref={dotsRef}
          onClick={handleDotsClick}
          className={`flex items-center justify-center p-0.5 rounded-md transition-colors ${isActive ? 'hover:bg-on-primary/10 text-on-primary' : 'hover:bg-surface-container-highest text-on-surface-variant'}`}
          title='Opties'
        >
          {session.isPinned ? (
            <>
              <span className={`material-symbols-outlined text-[18px] leading-none ${menuOpen ? 'hidden' : 'group-hover:hidden'}`}>
                push_pin
              </span>
              <span className={`material-symbols-outlined text-[18px] leading-none ${menuOpen ? 'inline' : 'hidden group-hover:inline'}`}>
                more_vert
              </span>
            </>
          ) : (
            <span className='material-symbols-outlined text-[18px] leading-none'>
              more_vert
            </span>
          )}
        </button>
      </div>

      {menuOpen &&
        createPortal(
          <div
            ref={menuRef}
            style={{ top: menuPos.top, left: menuPos.left, width: 172 }}
            className='fixed bg-surface border border-outline-variant rounded-2xl shadow-md z-[200] p-1.5'
          >
            <button
              onClick={() => {
                setMenuOpen(false);
                onRenameRequest?.(session.id, session.title);
              }}
              className='w-full flex items-center gap-3 px-3 py-2 text-[14px] text-on-surface hover:bg-surface-container-high rounded-xl transition-colors text-left'
            >
              <span className='material-symbols-outlined text-[18px] text-on-surface-variant'>
                edit
              </span>
              Hernoemen
            </button>
            <button
              onClick={() => {
                setMenuOpen(false);
                onPinRequest?.(session.id);
              }}
              className='w-full flex items-center gap-3 px-3 py-2 text-[14px] text-on-surface hover:bg-surface-container-high rounded-xl transition-colors text-left'
            >
              <span className='material-symbols-outlined text-[18px] text-on-surface-variant'>push_pin</span>
              {session.isPinned ? 'Losmaken' : 'Vastzetten'}
            </button>
            <div className='my-1 border-t border-outline-variant/30' />
            <button
              onClick={() => {
                setMenuOpen(false);
                onDeleteRequest?.(session.id, session.title);
              }}
              className='w-full flex items-center gap-3 px-3 py-2 text-[14px] text-error hover:bg-surface-container-high rounded-xl transition-colors text-left'
            >
              <span className='material-symbols-outlined text-[18px]'>
                delete
              </span>
              Verwijderen
            </button>
          </div>,
          document.body,
        )}
    </div>
  );
}

function RenameModal({
  initialTitle,
  onConfirm,
  onCancel,
}: {
  initialTitle: string;
  onConfirm: (title: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initialTitle);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const handleConfirm = () => {
    const trimmed = value.trim();
    if (trimmed) onConfirm(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleConfirm();
    }
    if (e.key === 'Escape') onCancel();
  };

  return (
    <div
      className='fixed inset-0 z-[100] flex items-center justify-center bg-black/40'
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className='bg-surface rounded-xl shadow-xl w-full max-w-sm mx-4 p-6 flex flex-col gap-4'
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className='font-h1 text-h1 text-on-surface'>Chat hernoemen</h2>
        <input
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          className='w-full bg-surface-container-low border border-outline-variant rounded-xl px-4 py-3 font-body text-[14px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary'
          placeholder='Nieuwe naam...'
        />
        <div className='flex justify-end gap-3'>
          <button
            onClick={onCancel}
            className='px-5 py-2.5 rounded-[6px] border border-outline-variant text-on-surface font-body text-[14px] hover:bg-surface-container-high transition-colors'
          >
            Annuleren
          </button>
          <button
            onClick={handleConfirm}
            disabled={!value.trim() || value.trim() === initialTitle}
            className='px-5 py-2.5 rounded-[6px] bg-primary text-on-primary font-body text-[14px] font-semibold hover:bg-surface-tint transition-colors disabled:opacity-40 disabled:cursor-not-allowed'
          >
            Opslaan
          </button>
        </div>
      </div>
    </div>
  );
}

function DeleteConfirmModal({
  title,
  onConfirm,
  onCancel,
}: {
  title: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  return (
    <div
      className='fixed inset-0 z-[100] flex items-center justify-center bg-black/40'
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className='bg-surface rounded-xl shadow-xl w-full max-w-sm mx-4 p-6 flex flex-col gap-4'
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className='font-h1 text-h1 text-on-surface'>Chat verwijderen?</h2>
        <p className='font-body text-body text-on-surface-variant leading-relaxed'>
          Weet je zeker dat je{' '}
          <span className='font-semibold text-on-surface break-all'>{title}</span> wilt
          verwijderen? Dit verwijdert de chat en alle bijbehorende berichten.
        </p>
        <div className='flex justify-end gap-3 mt-2'>
          <button
            onClick={onCancel}
            className='px-5 py-2.5 rounded-[6px] border border-outline-variant text-on-surface font-body text-[14px] hover:bg-surface-container-high transition-colors'
          >
            Annuleren
          </button>
          <button
            onClick={onConfirm}
            className='px-5 py-2.5 rounded-[6px] bg-error text-on-error font-body text-[14px] font-semibold hover:opacity-90 transition-opacity'
          >
            Verwijderen
          </button>
        </div>
      </div>
    </div>
  );
}

function LogoutConfirmModal({
  onConfirm,
  onCancel,
}: {
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  return (
    <div
      className='fixed inset-0 z-[100] flex items-center justify-center bg-black/40'
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className='bg-surface rounded-xl shadow-xl w-full max-w-sm mx-4 p-6 flex flex-col gap-4'
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className='font-h1 text-h1 text-on-surface'>Uitloggen?</h2>
        <p className='font-body text-body text-on-surface-variant leading-relaxed'>
          Weet je zeker dat je wilt uitloggen?
        </p>
        <div className='flex justify-end gap-3 mt-2'>
          <button
            onClick={onCancel}
            className='px-5 py-2.5 rounded-[6px] border border-outline-variant text-on-surface font-body text-[14px] hover:bg-surface-container-high transition-colors'
          >
            Annuleren
          </button>
          <button
            onClick={onConfirm}
            className='px-5 py-2.5 rounded-[6px] bg-error text-on-error font-body text-[14px] font-semibold hover:opacity-90 transition-opacity'
          >
            Uitloggen
          </button>
        </div>
      </div>
    </div>
  );
}

function ProfileModal({
  coach,
  onConfirm,
  onCancel,
  onDeleteRequest,
}: {
  coach: any;
  onConfirm: (name: string, ageGroup: string) => Promise<void>;
  onCancel: () => void;
  onDeleteRequest: () => void;
}) {
  const [name, setName] = useState(coach.name);
  const [ageGroup, setAgeGroup] = useState(coach.ageGroupPlayers);
  const [isSaving, setIsSaving] = useState(false);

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

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    await onConfirm(name, ageGroup);
    setIsSaving(false);
  };

  return (
    <div
      className='fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm'
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className='bg-surface rounded-3xl shadow-2xl w-full max-w-md mx-4 p-6 pt-5 flex flex-col gap-6 relative'
        onClick={(e) => e.stopPropagation()}
      >
        <div className='flex justify-between items-start'>
          <h2 className='font-h1 text-[18px] text-on-surface pt-1 px-1'>
            Profiel bewerken
          </h2>
          <button
            onClick={onCancel}
            className='w-10 h-10 flex items-center justify-center hover:bg-surface-container-high rounded-full transition-colors -mr-2 -mt-1'
          >
            <span className='material-symbols-outlined text-on-surface-variant'>
              close
            </span>
          </button>
        </div>

        <div className='flex flex-col items-center gap-4 py-2'>
          <div className='w-24 h-24 rounded-full bg-primary flex items-center justify-center text-on-primary shadow-lg'>
            <span className='text-3xl font-bold uppercase'>
              {name.charAt(0)}
              {name.split(' ').length > 1 ? name.split(' ')[1].charAt(0) : ''}
            </span>
          </div>
        </div>

        <div className='flex flex-col gap-5'>
          <div className='flex flex-col gap-1.5'>
            <label className='font-label text-[13px] text-outline px-1'>
              Naam
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className='w-full bg-surface-container-low border border-outline-variant rounded-xl px-4 py-3.5 font-body text-[15px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all'
              placeholder='Je naam...'
            />
          </div>

          <div className='flex flex-col gap-1.5'>
            <label className='font-label text-[13px] text-outline px-1'>
              Leeftijdsgroep
            </label>
            <select
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value)}
              className='w-full bg-surface-container-low border border-outline-variant rounded-xl px-4 py-3.5 font-body text-[15px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer appearance-none'
            >
              {AGE_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className='flex flex-col gap-4 mt-2'>
          <div className='flex gap-3'>
            <button
              onClick={onCancel}
              className='flex-1 py-3.5 rounded-xl border border-outline-variant text-on-surface font-body text-[15px] font-semibold hover:bg-surface-container-high transition-colors'
            >
              Annuleren
            </button>
            <button
              onClick={handleSave}
              disabled={
                isSaving ||
                (name === coach.name && ageGroup === coach.ageGroupPlayers)
              }
              className='flex-1 py-3.5 rounded-xl bg-primary text-on-primary font-body text-[15px] font-bold hover:bg-surface-tint transition-all shadow-md disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none'
            >
              {isSaving ? 'Bezig...' : 'Opslaan'}
            </button>
          </div>

          <div className='mt-4 pt-6 border-t border-outline-variant'>
            {/* <p className='text-[11px] text-outline font-label uppercase px-1 mb-3 tracking-wider'>Account beheer</p> */}
            <button
              onClick={onDeleteRequest}
              className='w-full py-3 rounded-xl border border-error/20 text-error font-body text-[13px] font-semibold hover:bg-error hover:text-on-error transition-all flex items-center justify-center gap-2 group'
            >
              <span className='material-symbols-outlined text-[18px] group-hover:scale-110 transition-transform'>
                delete_forever
              </span>
              Profiel permanent verwijderen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DeleteProfileConfirmModal({
  onConfirm,
  onCancel,
}: {
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const handleDelete = async () => {
    setIsDeleting(true);
    await onConfirm();
  };

  return (
    <div
      className='fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-md'
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        className='bg-surface rounded-3xl shadow-2xl w-full max-w-sm mx-4 p-8 flex flex-col gap-6 text-center'
        onClick={(e) => e.stopPropagation()}
      >
        <div className='w-16 h-16 bg-error/10 text-error rounded-full flex items-center justify-center mx-auto'>
          <span className='material-symbols-outlined text-[32px]'>warning</span>
        </div>

        <div className='flex flex-col gap-2'>
          <h2 className='font-h1 text-h2 text-on-surface'>
            Profiel verwijderen?
          </h2>
          <p className='font-body text-body text-on-surface-variant leading-relaxed'>
            Al je gegevens en chats worden permanent verwijderd. Ben je zeker
            dat je je profiel wilt verwijderen?
          </p>
        </div>

        <div className='flex flex-col gap-3 mt-2'>
          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className='w-full py-4 rounded-xl bg-error text-on-error font-body text-[15px] font-bold hover:opacity-90 transition-all shadow-lg disabled:opacity-50'
          >
            {isDeleting ? 'Verwijderen...' : 'Ja, verwijder mijn profiel'}
          </button>
          <button
            onClick={onCancel}
            disabled={isDeleting}
            className='w-full py-3 rounded-xl text-on-surface-variant font-body text-[15px] hover:bg-surface-container-high transition-colors'
          >
            Annuleren
          </button>
        </div>
      </div>
    </div>
  );
}
