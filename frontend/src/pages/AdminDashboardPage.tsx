import { useState, useCallback, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import * as signalR from '@microsoft/signalr';
import { useAuth } from '../context/AuthContext';
import { apiBaseUrl } from '../lib/api';
import { adminService, type UploadedDoc, type ModerationAlert } from '../services/adminService';
import SportVlaanderenLogo from '../logo/logo-SportVlaanderen.png';
import VoetbalVlaanderenLogo2 from '../logo/logo_voetbalvlaanderen-1.png';

export function AdminDashboardPage() {
  const { logout, token } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hubConnectionRef = useRef<signalR.HubConnection | null>(null);

  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(true);
  const [documents, setDocuments] = useState<UploadedDoc[]>([]);
  const [documentToDelete, setDocumentToDelete] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [alerts, setAlerts] = useState<ModerationAlert[]>([]);
  const [isLoadingAlerts, setIsLoadingAlerts] = useState(true);
  const [showResolvedAlerts, setShowResolvedAlerts] = useState(false);
  const [alertSearchQuery, setAlertSearchQuery] = useState('');

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const fetchDocuments = useCallback(async () => {
    if (!token) return;
    setIsLoadingDocuments(true);
    try {
      const filenames = await adminService.getDocuments(token);
      setDocuments(
        filenames.map((name, i) => ({
          id: i,
          name,
          icon: name.toLowerCase().endsWith('.docx') ? 'article' : 
                name.toLowerCase().endsWith('.pdf') ? 'picture_as_pdf' :
                (name.toLowerCase().endsWith('.ppt') || name.toLowerCase().endsWith('.pptx')) ? 'slideshow' :
                'description',
        })),
      );
    } catch (err: any) {
      if (err.message === 'Unauthorized') {
        window.dispatchEvent(new Event('auth:unauthorized'));
      }
    } finally {
      setIsLoadingDocuments(false);
    }
  }, [token]);

  const fetchAlerts = useCallback(async () => {
    if (!token) return;
    setIsLoadingAlerts(true);
    try {
      const data = await adminService.getAlerts(showResolvedAlerts, token);
      setAlerts(data);
    } catch {
      // silently ignore
    } finally {
      setIsLoadingAlerts(false);
    }
  }, [token, showResolvedAlerts]);

  useEffect(() => {
    void fetchDocuments();
    void fetchAlerts();
  }, [fetchDocuments, fetchAlerts]);

  // SignalR Connection Effect
  useEffect(() => {
    if (!token) return;

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${apiBaseUrl}/hubs/moderation`, {
        accessTokenFactory: () => token
      })
      .withAutomaticReconnect()
      .configureLogging(signalR.LogLevel.Information)
      .build();

    connection.on("ReceiveModerationAlert", (newAlert: ModerationAlert) => {
      // Only add to list if we are currently viewing "Unresolved" alerts
      if (!showResolvedAlerts) {
        setAlerts(prev => [newAlert, ...prev]);
        showToast(`Nieuwe moderatie melding van ${newAlert.coachEmail}`);
      }
    });

    async function start() {
      try {
        await connection.start();
        console.log("SignalR Connected to ModerationHub");
      } catch (err) {
        console.error("SignalR Connection Error: ", err);
      }
    }

    hubConnectionRef.current = connection;
    void start();

    return () => {
      void connection.stop();
    };
  }, [token, showResolvedAlerts, showToast]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const validateFile = (file: File): boolean => {
    const name = file.name.toLowerCase();
    if (!name.endsWith('.pdf') && !name.endsWith('.docx')&& !name.endsWith('.pptx')&& !name.endsWith('.ppt')) {
      showToast('Alleen PDF, DOCX en PPTX bestanden zijn toegestaan.', 'error');
      return false;
    }
    if (file.size > 30 * 1024 * 1024) {
      showToast('Bestand mag maximaal 30 MB zijn.', 'error');
      return false;
    }
    return true;
  };

  async function handleExport() {
    if (!token) {
      showToast('Je moet als admin ingelogd zijn.');
      return;
    }

    showToast('Export wordt voorbereid...');
    try {
      await adminService.exportLogs(token);
      showToast('Export klaar — download gestart.');
    } catch (err) {
      showToast('Export mislukt.', 'error');
    }
  }

  const handleDragEnterOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file && validateFile(file)) setSelectedFile(file);
  }, [showToast]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && validateFile(file)) setSelectedFile(file);
    e.target.value = '';
  };

  const handleImport = async () => {
    if (!selectedFile || !token) {
      showToast('Selecteer eerst een bestand.', 'error');
      return;
    }

    setIsUploading(true);
    try {
      const data = await adminService.uploadDocument(selectedFile, token);
      setSelectedFile(null);
      showToast(data.message || 'Document succesvol geüpload en verwerkt.');
      await fetchDocuments();
    } catch (err: any) {
      showToast(err.message || 'Upload mislukt.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDocument = (documentName: string) => {
    if (!token) {
      showToast('Je moet als admin ingelogd zijn.', 'error');
      return;
    }
    setDocumentToDelete(documentName);
  };

  const confirmDeleteDocument = async () => {
    if (!token || !documentToDelete) {
      setDocumentToDelete(null);
      return;
    }

    const documentName = documentToDelete;
    setDocumentToDelete(null);

    try {
      const data = await adminService.deleteDocument(documentName, token);
      showToast(data.message || 'Document verwijderd.');
      await fetchDocuments();
    } catch (err: any) {
      if (err.message === 'Unauthorized') {
        window.dispatchEvent(new Event('auth:unauthorized'));
        return;
      }
      showToast(err.message || 'Verwijderen mislukt.', 'error');
    }
  };

  const handleResolveAlert = async (alertId: string, isValid: boolean) => {
    if (!token) return;
    try {
      await adminService.resolveAlert(alertId, isValid, token);
      showToast(isValid ? 'Melding bevestigd.' : 'Melding genegeerd.');
      await fetchAlerts();
    } catch {
      showToast('Afhandelen mislukt.', 'error');
    }
  };

  const filteredAlerts = alerts.filter((alert) => {
    const query = alertSearchQuery.toLowerCase();
    return (
      alert.coachEmail.toLowerCase().includes(query) ||
      alert.userQuestion.toLowerCase().includes(query) ||
      (alert.flagReason ?? '').toLowerCase().includes(query) ||
      (alert.targetAgeGroup ?? '').toLowerCase().includes(query)
    );
  });

  return (
    <div className="flex flex-col min-h-screen bg-background w-full relative isolate font-body text-body text-on-surface antialiased">
      {/* TopNavBar */}
      <header className="sticky top-0 left-0 right-0 bg-surface/70 backdrop-blur-lg border-b border-outline-variant z-50">
        <div className="w-full max-w-[1000px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={SportVlaanderenLogo}
              alt="Sport Vlaanderen"
              className="h-16 w-auto object-contain"
            />
            <div className="w-px h-8 bg-outline-variant"></div>
            <img
              src={VoetbalVlaanderenLogo2}
              alt="Voetbal Vlaanderen"
              className="h-5 w-auto object-contain"
            />
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2 text-error bg-error/5 hover:bg-error/10 rounded-xl font-meta text-meta transition-all duration-200"
          >
            <span className="material-symbols-outlined text-[20px]">logout</span>
            <span className="font-semibold">Uitloggen</span>
          </button>
        </div>
      </header>

      {/* Background Glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,_rgba(0,111,191,0.05)_0%,_transparent_100%)] pointer-events-none" />

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.pptx,.ppt"
        className="hidden"
        onChange={handleFileSelect}
      />

      {/* Main Content */}
      <main className="relative z-10 pt-10 px-gutter pb-12 overflow-y-auto">
        <div className="max-w-[1000px] mx-auto flex flex-col gap-10">
          {/* Page Header */}
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-display text-on-surface">
              Beheerders Dashboard
            </h1>
            <p className="font-body text-body text-on-surface-variant max-w-2xl">
              Beheer AI-context, monitor chat-alerts en export alle logs.
            </p>
          </div>

          {/* Actions Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Kennisbeheer Card */}
            <div className="lg:col-span-7 bg-surface border border-outline-variant rounded-2xl p-6 flex flex-col gap-6 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="bg-primary/10 w-12 h-12 rounded-xl flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[28px]">cloud_upload</span>
                </div>
                <div>
                  <h3 className="font-h1 text-h1 text-on-surface">Kennisbeheer</h3>
                  <p className="font-label text-label text-outline uppercase tracking-wider">AI Context</p>
                </div>
              </div>

              {/* Dropzone */}
              <div
                className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center gap-4 transition-all duration-300 cursor-pointer relative overflow-hidden ${
                  isDragOver
                    ? 'bg-primary/5 border-primary shadow-md'
                    : selectedFile
                      ? 'bg-primary/5 border-primary/40'
                      : 'border-outline-variant bg-surface-container-low hover:bg-surface-container-high'
                }`}
                onDragEnter={handleDragEnterOver}
                onDragOver={handleDragEnterOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => !selectedFile && fileInputRef.current?.click()}
              >
                <div className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 ${
                  selectedFile ? 'bg-primary text-on-primary shadow-lg' : 'bg-surface text-primary border border-outline-variant shadow-sm'
                }`}>
                  <span className="material-symbols-outlined text-[28px]">
                    {selectedFile ? 'check' : 'add'}
                  </span>
                </div>
                
                <div className="text-center">
                  {selectedFile ? (
                    <>
                      <p className="font-h1 text-[16px] text-on-surface mb-1 truncate max-w-[240px]">{selectedFile.name}</p>
                      <p className="font-meta text-meta text-on-surface-variant">
                        {(selectedFile.size / 1024 / 1024).toFixed(2)} MB — Klaar voor upload
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-h1 font-semibold text-[16px] text-on-surface">Sleep documenten hierheen</p>
                      <p className="font-meta text-meta text-on-surface-variant mt-1">
                        PDF, DOCX, PPTX of PPT tot 30MB
                      </p>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-3 mt-2">
                  <button
                    className="px-5 py-2 rounded-[6px] border border-outline-variant bg-surface text-on-surface font-semibold text-[14px] hover:bg-surface-container-high hover:shadow-sm transition-all active:scale-[0.98]"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (selectedFile) {
                        setSelectedFile(null);
                      } else {
                        fileInputRef.current?.click();
                      }
                    }}
                  >
                    {selectedFile ? 'Annuleren' : 'Bestand kiezen'}
                  </button>
                  
                  {selectedFile && (
                    <button
                      className="px-5 py-2 bg-primary text-on-primary rounded-[6px] font-bold text-[14px] hover:bg-surface-tint hover:shadow-lg transition-all flex items-center gap-2 active:scale-[0.98]"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleImport();
                      }}
                      disabled={isUploading}
                    >
                      {isUploading ? (
                        <span className="w-4 h-4 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
                      ) : (
                        <span className="material-symbols-outlined text-[18px]">publish</span>
                      )}
                      <span>{isUploading ? 'Uploaden...' : 'Importeren'}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Data Export Card */}
            <div className="lg:col-span-5 bg-primary text-on-primary rounded-2xl p-6 flex flex-col gap-6 shadow-sm relative overflow-hidden group">
              <div className="flex items-center gap-4 relative z-10">
                <div className="w-12 h-12 rounded-xl bg-on-primary/20 flex items-center justify-center border border-on-primary/10">
                  <span className="material-symbols-outlined text-[28px]">analytics</span>
                </div>
                <div>
                  <h3 className="font-h1 text-h1">Chat Export</h3>
                  <p className="font-label text-label text-on-primary/70 uppercase tracking-wider">Dialooggeschiedenis</p>
                </div>
              </div>
              
              <div className="flex flex-col flex-1 justify-between gap-6 relative z-10">
                <p className="font-body text-body text-on-primary/90 leading-relaxed">
                  Download een volledig overzicht van alle gesprekken in CSV-formaat. 
                  Bevat gebruikersvragen en bot-antwoorden.
                </p>
                <button
                  className="w-full py-3 bg-on-primary text-primary rounded-[6px] font-bold text-[15px] flex items-center justify-center gap-2 hover:bg-on-primary/90 transition-all active:scale-[0.98]"
                  onClick={handleExport}
                >
                  <span className="material-symbols-outlined text-[22px]">download</span>
                  <span>Exporteer naar CSV</span>
                </button>
              </div>
            </div>
          </div>

          {/* Moderatie Alerts Section */}
          <section className="w-full">
            <div className="bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-sm">
              <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between bg-error/5">
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-error">warning</span>
                  <h4 className="font-h1 text-h1 text-on-surface">Moderatie Meldingen</h4>
                </div>
                <div className="flex items-center gap-4">
                  {/* Toggle Switch */}
                  <div className="flex items-center bg-surface-container-high rounded-xl p-1 border border-outline-variant shadow-inner gap-1">
                    <button
                      onClick={() => setShowResolvedAlerts(false)}
                      className={`px-4 py-1.5 text-[13px] font-bold rounded-lg transition-all duration-200 ${!showResolvedAlerts ? 'bg-surface text-primary shadow-sm ring-1 ring-outline-variant' : 'text-outline hover:text-on-surface hover:bg-surface/50'}`}
                    >
                      Onbehandeld
                    </button>
                    <button
                      onClick={() => setShowResolvedAlerts(true)}
                      className={`px-4 py-1.5 text-[13px] font-bold rounded-lg transition-all duration-200 ${showResolvedAlerts ? 'bg-surface text-primary shadow-sm ring-1 ring-outline-variant' : 'text-outline hover:text-on-surface hover:bg-surface/50'}`}
                    >
                      Geschiedenis
                    </button>
                  </div>
                  <span className={`font-label text-label px-3 py-1 rounded-full uppercase tracking-wider ${alerts.length > 0 ? 'bg-error text-on-error' : 'bg-outline/10 text-outline'}`}>
                    {alerts.length} Melding{alerts.length !== 1 && 'en'}
                  </span>
                </div>
              </div>

              {/* Search Bar */}
              <div className="px-6 py-2 bg-surface-container-low/50 border-b border-outline-variant/60 flex items-center gap-3 h-12">
                <span className="material-symbols-outlined text-outline text-[20px] shrink-0 leading-none">search</span>
                <input
                  type="text"
                  placeholder="Zoek in meldingen (email, vraag, reden...)"
                  value={alertSearchQuery}
                  onChange={(e) => setAlertSearchQuery(e.target.value)}
                  className="bg-transparent border-none focus:ring-0 text-[14px] w-full placeholder:text-outline font-body p-0 leading-none"
                />
                {alertSearchQuery && (
                  <button 
                    onClick={() => setAlertSearchQuery('')} 
                    className="text-outline hover:text-on-surface transition-colors shrink-0 flex items-center justify-center h-full"
                  >
                    <span className="material-symbols-outlined text-[18px] leading-none">close</span>
                  </button>
                )}
              </div>

              <div className="divide-y divide-outline-variant max-h-[500px] overflow-y-auto scrollbar-thin scrollbar-thumb-outline-variant">
                {isLoadingAlerts ? (
                  Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="p-6 animate-pulse space-y-3">
                      <div className="h-4 w-1/4 rounded bg-surface-container-high" />
                      <div className="h-4 w-3/4 rounded bg-surface-container-low" />
                      <div className="h-4 w-1/2 rounded bg-surface-container-low" />
                    </div>
                  ))
                ) : filteredAlerts.length === 0 ? (
                  <div className="px-6 py-16 text-center animate-fade-in">
                    <div className="w-16 h-16 bg-surface-container-low rounded-full flex items-center justify-center mx-auto mb-4 text-outline">
                      <span className="material-symbols-outlined text-[32px]">
                        {alertSearchQuery ? 'search_off' : 'verified_user'}
                      </span>
                    </div>
                    <p className="text-on-surface-variant font-body">
                      {alertSearchQuery 
                        ? `Geen resultaten voor "${alertSearchQuery}"` 
                        : showResolvedAlerts ? 'Nog geen meldingen afgehandeld.' : 'Geen onbehandelde moderatie meldingen.'}
                    </p>
                  </div>
                ) : (
                  filteredAlerts.map((alert, idx) => (
                    <div 
                      key={alert.id} 
                      style={{ animationDelay: `${idx * 40}ms` }}
                      className="p-6 flex flex-col gap-4 hover:bg-surface-container-low transition-all duration-300 animate-slide-up opacity-0"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[14px] text-on-surface">{alert.coachEmail}</span>
                            <span className="text-outline text-[12px]">•</span>
                            <span className="text-outline text-[12px]">{new Date(alert.timestamp).toLocaleString('nl-BE')}</span>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {(alert.flagReason ?? '').split(', ').map((reason, rIdx) => (
                              <span key={rIdx} className="px-2 py-0.5 bg-error/10 text-error rounded text-[11px] font-bold uppercase tracking-tight">
                                {reason}
                              </span>
                            ))}
                            <span className="text-outline text-[12px] font-meta ml-1">Groep: {alert.targetAgeGroup}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {alert.adminValidated !== null && alert.adminValidated !== undefined ? (
                            <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-meta text-[13px] font-bold ${alert.adminValidated ? 'bg-error/10 text-error' : 'bg-primary/10 text-primary'}`}>
                              <span className="material-symbols-outlined text-[18px]">
                                {alert.adminValidated ? 'report' : 'check_circle'}
                              </span>
                              <span>{alert.adminValidated ? 'Bevestigd' : 'Genegeerd'}</span>
                            </div>
                          ) : (
                            <>
                              <button
                                onClick={() => void handleResolveAlert(alert.id, false)}
                                className="px-3 py-1.5 rounded-lg border border-outline-variant text-on-surface-variant hover:bg-surface-container-high font-meta text-[13px] transition-all"
                              >
                                Wijs af
                              </button>
                              <button
                                onClick={() => void handleResolveAlert(alert.id, true)}
                                className="px-3 py-1.5 rounded-lg bg-error text-on-error hover:opacity-90 font-meta text-[13px] font-bold transition-all"
                              >
                                Bevestig vlag
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/50">
                          <p className="text-[11px] text-outline font-bold uppercase mb-1">Vraag</p>
                          <p className="text-[13px] text-on-surface leading-snug">{alert.userQuestion}</p>
                        </div>
                        <div className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/50">
                          <p className="text-[11px] text-outline font-bold uppercase mb-1">Antwoord</p>
                          <p className="text-[13px] text-on-surface-variant leading-snug italic truncate-3-lines">{alert.botReflectionReply}</p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>

          {/* Actieve Context Documenten */}
          <section className="w-full">
            <div className="bg-surface border border-outline-variant rounded-2xl overflow-hidden shadow-sm">
              <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between bg-surface-container-low">
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-primary">library_books</span>
                  <h4 className="font-h1 text-h1 text-on-surface">Actieve Documenten</h4>
                </div>
                <span className="font-label text-label bg-primary/10 text-primary px-3 py-1 rounded-full uppercase tracking-wider">
                  {documents.length} Document{documents.length !== 1 && 'en'}
                </span>
              </div>
              
              <div className="divide-y divide-outline-variant max-h-[400px] overflow-y-auto">
                {isLoadingDocuments ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="px-6 py-4 flex items-center gap-4 animate-pulse">
                      <div className="w-10 h-10 rounded-lg bg-surface-container-high shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 w-1/3 rounded bg-surface-container-high" />
                        <div className="h-3 w-1/4 rounded bg-surface-container-low" />
                      </div>
                    </div>
                  ))
                ) : documents.length === 0 ? (
                  <div className="px-6 py-16 text-center">
                    <div className="w-16 h-16 bg-surface-container-low rounded-full flex items-center justify-center mx-auto mb-4 text-outline">
                      <span className="material-symbols-outlined text-[32px]">folder_open</span>
                    </div>
                    <p className="text-on-surface-variant font-body">Nog geen documenten toegevoegd aan de context.</p>
                  </div>
                ) : (
                  documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="px-6 py-3 flex items-center justify-between hover:bg-surface-container-low transition-colors group"
                    >
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          (doc.name.toLowerCase().endsWith('.pdf') || 
                           doc.name.toLowerCase().endsWith('.ppt') || 
                           doc.name.toLowerCase().endsWith('.pptx')) 
                            ? 'bg-error/5 text-error' 
                            : 'bg-primary/5 text-primary'
                        }`}>
                          <span className="material-symbols-outlined text-[22px]">{doc.icon}</span>
                        </div>
                        <div>
                          <p className="font-body text-[14px] font-semibold text-on-surface">{doc.name}</p>
                          <p className="text-[11px] text-outline font-label uppercase tracking-wider">
                            {doc.name.split('.').pop()} Bestandsformaat
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteDocument(doc.name)}
                        className="w-9 h-9 flex items-center justify-center rounded-full text-outline hover:bg-error/10 hover:text-error transition-all"
                        title="Verwijder document"
                      >
                        <span className="material-symbols-outlined text-[20px]">delete</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {documentToDelete && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] flex items-center justify-center px-4">
          <div className="w-full max-w-sm bg-surface rounded-2xl shadow-xl border border-outline-variant p-6 flex flex-col gap-4 scale-in-center">
            <h2 className="font-h1 text-h1 text-on-surface">Document verwijderen?</h2>
            <p className="font-body text-body text-on-surface-variant leading-relaxed">
              Weet je zeker dat je <span className="font-semibold text-on-surface break-all">{documentToDelete}</span> wilt verwijderen? Dit kan niet ongedaan worden gemaakt.
            </p>
            <div className="flex justify-end gap-3 mt-2">
              <button
                type="button"
                className="px-5 py-2.5 rounded-[6px] border border-outline-variant text-on-surface font-body text-[14px] hover:bg-surface-container-high transition-colors"
                onClick={() => setDocumentToDelete(null)}
              >
                Annuleren
              </button>
              <button
                type="button"
                className="px-5 py-2.5 rounded-[6px] bg-error text-on-error font-body text-[14px] font-semibold hover:opacity-90 transition-opacity"
                onClick={() => void confirmDeleteDocument()}
              >
                Verwijderen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-10 left-1/2 -translate-x-1/2 md:translate-x-0 md:left-auto md:right-10 px-6 py-3 rounded-xl shadow-xl flex items-center gap-4 z-[110] animate-bounce-in ${
            toast.type === 'error'
              ? 'bg-error text-on-error'
              : 'bg-on-surface text-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">
            {toast.type === 'error' ? 'error' : 'check_circle'}
          </span>
          <span className="font-body text-[14px] font-semibold tracking-wide">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
