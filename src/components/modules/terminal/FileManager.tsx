import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  HardDrive,
  ArrowUp,
  ChevronRight,
  Search,
  Eye,
  EyeOff,
  FilePlus,
  FolderPlus,
  RotateCw,
  AlertTriangle,
  CheckCircle2,
  Folder,
  Lock,
  FileCode,
  Code2,
  FileText,
  File as FileIcon,
  Trash2,
  Save,
  X,
} from 'lucide-react';
import { FileContentResponse, FileItem, FileListResponse } from '../../../types';
import {
  listFiles,
  readFileContent,
  saveFileContent,
  createFileOrDir,
  deleteFileOrDir,
} from '../../../services/api';
import { SpotlightCard } from '../../ui/SpotlightCard';

export const FileManager: React.FC = () => {
  const [currentPath, setCurrentPath] = useState('/home/ubuntu');
  const [dirData, setDirData] = useState<FileListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showHidden, setShowHidden] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  const [openedFile, setOpenedFile] = useState<FileContentResponse | null>(null);
  const [editorContent, setEditorContent] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isReadingFile, setIsReadingFile] = useState(false);

  const [createModal, setCreateModal] = useState<{
    isOpen: boolean;
    isDir: boolean;
    name: string;
  }>({ isOpen: false, isDir: false, name: '' });
  const [deleteTarget, setDeleteTarget] = useState<FileItem | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 4000);
    return () => clearTimeout(timer);
  }, [feedback]);

  const loadDirectory = useCallback(
    async (targetPath: string, silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        const res = await listFiles(targetPath, showHidden);
        setDirData(res);
        setCurrentPath(res.currentPath);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Falha ao listar diretório.';
        setFeedback({ text: msg, isError: true });
      } finally {
        setIsLoading(false);
      }
    },
    [showHidden]
  );

  useEffect(() => {
    loadDirectory(currentPath);
  }, [loadDirectory, currentPath]);

  const openFile = async (item: FileItem) => {
    if (item.isDir) return;
    if (isDirty && !window.confirm('Existem alterações não salvas no arquivo atual. Deseja descartá-las?')) {
      return;
    }
    setIsReadingFile(true);
    try {
      const res = await readFileContent(item.path);
      setOpenedFile(res);
      setEditorContent(res.content);
      setIsDirty(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao ler arquivo.';
      setFeedback({ text: msg, isError: true });
    } finally {
      setIsReadingFile(false);
    }
  };

  const handleSave = useCallback(async () => {
    if (!openedFile || isSaving) return;
    setIsSaving(true);
    try {
      const res = await saveFileContent(openedFile.path, editorContent);
      setFeedback({ text: res.message, isError: false });
      setIsDirty(false);
      setOpenedFile((prev) => (prev ? { ...prev, content: editorContent, size: res.size } : null));
      loadDirectory(currentPath, true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao salvar arquivo.';
      setFeedback({ text: msg, isError: true });
    } finally {
      setIsSaving(false);
    }
  }, [openedFile, isSaving, editorContent, loadDirectory, currentPath]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's' && openedFile) {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openedFile, handleSave]);

  const handleCreate = async () => {
    const name = createModal.name.trim();
    if (!name) return;
    try {
      const res = await createFileOrDir(currentPath, name, createModal.isDir);
      setFeedback({ text: res.message, isError: false });
      setCreateModal({ isOpen: false, isDir: false, name: '' });
      await loadDirectory(currentPath, true);
      if (!createModal.isDir) {
        openFile({
          name,
          path: res.path,
          isDir: false,
          size: 0,
          modified: new Date().toISOString(),
          permissions: '644',
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao criar item.';
      setFeedback({ text: msg, isError: true });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await deleteFileOrDir(deleteTarget.path);
      setFeedback({ text: res.message, isError: false });
      if (openedFile && openedFile.path === deleteTarget.path) {
        setOpenedFile(null);
        setEditorContent('');
        setIsDirty(false);
      }
      setDeleteTarget(null);
      await loadDirectory(currentPath, true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao excluir item.';
      setFeedback({ text: msg, isError: true });
      setDeleteTarget(null);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const renderIcon = (item: FileItem) => {
    if (item.isDir) return <Folder size={18} className="text-warning" />;
    const lower = item.name.toLowerCase();
    if (lower.startsWith('.env') || lower.endsWith('.key') || lower.endsWith('.pem')) {
      return <Lock size={18} className="text-warning" />;
    }
    if (
      lower.endsWith('.js') ||
      lower.endsWith('.ts') ||
      lower.endsWith('.tsx') ||
      lower.endsWith('.jsx') ||
      lower.endsWith('.py') ||
      lower.endsWith('.sh')
    ) {
      return <FileCode size={18} className="text-info" />;
    }
    if (
      lower.endsWith('.json') ||
      lower.endsWith('.yml') ||
      lower.endsWith('.yaml') ||
      lower.endsWith('.conf')
    ) {
      return <Code2 size={18} className="text-cyan-400" />;
    }
    if (lower.endsWith('.md') || lower.endsWith('.txt') || lower.endsWith('.log')) {
      return <FileText size={18} className="text-light" />;
    }
    return <FileIcon size={18} className="text-secondary" />;
  };

  const filteredItems = useMemo(() => {
    if (!dirData?.items) return [];
    if (!searchQuery.trim()) return dirData.items;
    return dirData.items.filter((i) => i.name.toLowerCase().includes(searchQuery.toLowerCase()));
  }, [dirData, searchQuery]);

  const breadcrumbs = useMemo(() => {
    const base = dirData?.basePath || '/home/ubuntu';
    const rel = currentPath.replace(base, '').replace(/^\//, '');
    const parts = rel ? rel.split('/') : [];
    return [
      { name: '~ (home)', path: base },
      ...parts.map((part, idx) => ({
        name: part,
        path: [base, ...parts.slice(0, idx + 1)].join('/'),
      })),
    ];
  }, [currentPath, dirData]);

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = editorContent.substring(0, start) + '  ' + editorContent.substring(end);
      setEditorContent(next);
      setIsDirty(true);
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      }, 0);
    }
  };

  const editorLineCount = editorContent.split('\n').length;

  return (
    <div className="d-flex flex-column gap-3">
      <SpotlightCard className="p-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div className="d-flex align-items-center gap-1.5 flex-wrap font-monospace" style={{ fontSize: '0.82rem' }}>
            <span className="badge bg-dark border border-secondary-subtle text-secondary py-1 px-2 d-flex align-items-center gap-1 me-1">
              <HardDrive size={13} className="text-info" />
              <span>/home/ubuntu</span>
            </span>

            {dirData?.parentPath && (
              <button
                type="button"
                onClick={() => loadDirectory(dirData.parentPath!)}
                className="btn btn-sm btn-outline-secondary py-0.5 px-1.5 me-1"
                title="Subir um nível de pasta"
              >
                <ArrowUp size={13} />
              </button>
            )}

            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <React.Fragment key={crumb.path}>
                  {idx > 0 && <ChevronRight size={13} className="text-secondary opacity-50" />}
                  {isLast ? (
                    <span className="fw-bold text-info px-1 py-0.5">{crumb.name}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => loadDirectory(crumb.path)}
                      className="btn btn-link btn-sm text-light p-0 text-decoration-none hover-underline font-monospace"
                      style={{ fontSize: '0.82rem' }}
                    >
                      {crumb.name}
                    </button>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2 ms-auto">
            <div className="input-group input-group-sm" style={{ maxWidth: '200px' }}>
              <span className="input-group-text bg-dark border-secondary-subtle text-secondary">
                <Search size={12} />
              </span>
              <input
                type="text"
                className="form-control form-control-sm bg-dark text-light border-secondary-subtle font-monospace"
                placeholder="Filtrar nesta pasta..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ fontSize: '0.78rem' }}
              />
            </div>

            <button
              type="button"
              onClick={() => setShowHidden(!showHidden)}
              className={`btn btn-sm py-1 px-2 font-monospace d-flex align-items-center gap-1 ${
                showHidden ? 'btn-info text-dark fw-semibold' : 'btn-outline-secondary'
              }`}
              style={{ fontSize: '0.78rem' }}
              title="Alternar exibição de arquivos ocultos (.env, etc.)"
            >
              {showHidden ? <Eye size={13} /> : <EyeOff size={13} />}
              <span>.ocultos</span>
            </button>

            <button
              type="button"
              onClick={() => setCreateModal({ isOpen: true, isDir: false, name: '' })}
              className="btn btn-sm btn-outline-info py-1 px-2 d-flex align-items-center gap-1"
              style={{ fontSize: '0.78rem' }}
              title="Criar novo arquivo"
            >
              <FilePlus size={13} />
              <span>Novo Arquivo</span>
            </button>

            <button
              type="button"
              onClick={() => setCreateModal({ isOpen: true, isDir: true, name: '' })}
              className="btn btn-sm btn-outline-warning py-1 px-2 d-flex align-items-center gap-1"
              style={{ fontSize: '0.78rem' }}
              title="Criar nova pasta"
            >
              <FolderPlus size={13} />
              <span>Nova Pasta</span>
            </button>

            <button
              type="button"
              onClick={() => loadDirectory(currentPath)}
              disabled={isLoading}
              className="btn btn-sm btn-outline-secondary py-1 px-2 d-flex align-items-center gap-1"
              title="Atualizar lista de arquivos"
            >
              <RotateCw size={13} className={isLoading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`alert ${
              feedback.isError ? 'alert-danger' : 'alert-success'
            } py-1.5 px-3 mb-0 mt-2.5 d-flex align-items-center gap-2`}
            style={{ fontSize: '0.82rem' }}
          >
            {feedback.isError ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
            <span>{feedback.text}</span>
          </div>
        )}
      </SpotlightCard>

      <div className="row g-3">
        <div className={openedFile ? 'col-lg-5 col-xl-4' : 'col-12'}>
          <div
            className="glass-panel rounded-3 border border-secondary-subtle overflow-hidden d-flex flex-column"
            style={{ minHeight: '520px', maxHeight: '720px', background: '#0a0e17' }}
          >
            <div className="px-3 py-2 border-bottom border-secondary border-opacity-25 bg-dark bg-opacity-75 d-flex align-items-center justify-content-between">
              <span className="font-monospace text-secondary fw-semibold" style={{ fontSize: '0.78rem' }}>
                {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'itens'}
              </span>
              <span className="font-monospace text-secondary" style={{ fontSize: '0.72rem' }}>
                Clique para abrir / editar
              </span>
            </div>

            <div className="flex-grow-1 overflow-auto p-1">
              {isLoading ? (
                <div className="text-center py-5 text-secondary">
                  <div className="spinner-border spinner-border-sm text-info mb-2" role="status" />
                  <div className="font-monospace" style={{ fontSize: '0.8rem' }}>
                    Lendo diretório...
                  </div>
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="text-center py-5 text-secondary font-monospace" style={{ fontSize: '0.82rem' }}>
                  {searchQuery ? 'Nenhum item encontrado com o filtro.' : 'Pasta vazia.'}
                </div>
              ) : (
                <div className="d-flex flex-column gap-1">
                  {filteredItems.map((item) => {
                    const isSelected = openedFile?.path === item.path;
                    return (
                      <div
                        key={item.path}
                        className={`d-flex align-items-center justify-content-between p-2 rounded-2 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-info bg-opacity-20 border border-info border-opacity-40'
                            : 'hover-bg-dark border border-transparent'
                        }`}
                        onClick={() => {
                          if (item.isDir) {
                            loadDirectory(item.path);
                          } else {
                            openFile(item);
                          }
                        }}
                        style={{ userSelect: 'none' }}
                      >
                        <div className="d-flex align-items-center gap-2 overflow-hidden me-2">
                          <span className="flex-shrink-0">{renderIcon(item)}</span>
                          <span
                            className={`font-monospace text-truncate ${
                              item.isDir ? 'fw-bold text-light' : 'text-light'
                            }`}
                            style={{ fontSize: '0.82rem' }}
                            title={item.name}
                          >
                            {item.name}
                          </span>
                        </div>
                        <div
                          className="d-flex align-items-center gap-2 font-monospace flex-shrink-0"
                          style={{ fontSize: '0.72rem' }}
                        >
                          {!item.isDir && (
                            <span className="text-secondary d-none d-sm-inline">
                              {formatSize(item.size)}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget(item);
                            }}
                            className="btn btn-sm btn-link text-secondary hover-text-danger p-1"
                            title={`Excluir ${item.isDir ? 'pasta' : 'arquivo'}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {openedFile && (
          <div className="col-lg-7 col-xl-8">
            <div
              className="glass-panel rounded-3 border border-secondary-subtle overflow-hidden d-flex flex-column"
              style={{ minHeight: '520px', maxHeight: '720px', background: '#0a0e17' }}
            >
              <div className="px-3 py-2 border-bottom border-secondary border-opacity-25 bg-dark bg-opacity-75 d-flex flex-wrap align-items-center justify-content-between gap-2">
                <div className="d-flex align-items-center gap-2 overflow-hidden">
                  <FileCode size={16} className="text-info flex-shrink-0" />
                  <span className="font-monospace fw-bold text-light text-truncate" style={{ fontSize: '0.85rem' }}>
                    {openedFile.name}
                  </span>
                  {isDirty && (
                    <span
                      className="badge bg-warning text-dark font-monospace py-0.5 px-1.5"
                      style={{ fontSize: '0.68rem' }}
                      title="Alterações não salvas (Ctrl+S para salvar)"
                    >
                      ● Modificado
                    </span>
                  )}
                  <span
                    className="badge bg-dark border border-secondary-subtle text-secondary font-monospace"
                    style={{ fontSize: '0.7rem' }}
                  >
                    {formatSize(openedFile.size)} | {editorLineCount} linhas
                  </span>
                </div>

                <div className="d-flex align-items-center gap-2 ms-auto">
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={isSaving || !isDirty}
                    className="btn btn-sm btn-info text-dark fw-bold py-1 px-2.5 d-flex align-items-center gap-1.5"
                    style={{ fontSize: '0.78rem' }}
                    title="Salvar alterações (Ctrl+S)"
                  >
                    {isSaving ? <span className="spinner-border spinner-border-sm" /> : <Save size={13} />}
                    <span>Salvar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isDirty || window.confirm('Descartar alterações não salvas?')) {
                        setOpenedFile(null);
                        setEditorContent('');
                        setIsDirty(false);
                      }
                    }}
                    className="btn btn-sm btn-outline-secondary py-1 px-1.5"
                    title="Fechar Editor"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              <div className="flex-grow-1 position-relative d-flex overflow-hidden">
                {isReadingFile ? (
                  <div className="m-auto text-center py-5 text-secondary">
                    <div className="spinner-border spinner-border-sm text-info mb-2" role="status" />
                    <div>Carregando arquivo...</div>
                  </div>
                ) : (
                  <div className="d-flex w-100 h-100 overflow-hidden">
                    <div
                      className="text-end pe-2 py-3 user-select-none font-monospace text-secondary border-end border-secondary border-opacity-25"
                      style={{
                        background: 'rgba(10, 14, 23, 0.95)',
                        fontSize: '0.78rem',
                        lineHeight: '1.5',
                        minWidth: '42px',
                        overflowY: 'hidden',
                      }}
                    >
                      {Array.from({ length: editorLineCount }).map((_, idx) => (
                        <div key={idx}>{idx + 1}</div>
                      ))}
                    </div>
                    <textarea
                      ref={textareaRef}
                      value={editorContent}
                      onChange={(e) => {
                        setEditorContent(e.target.value);
                        setIsDirty(true);
                      }}
                      onKeyDown={handleEditorKeyDown}
                      spellCheck={false}
                      className="w-100 h-100 p-3 bg-transparent text-light border-0 font-monospace"
                      style={{
                        outline: 'none',
                        resize: 'none',
                        fontSize: '0.78rem',
                        lineHeight: '1.5',
                        whiteSpace: 'pre',
                        overflowWrap: 'normal',
                        overflowX: 'auto',
                      }}
                      placeholder="Arquivo vazio..."
                    />
                  </div>
                )}
              </div>

              <div
                className="px-3 py-1.5 border-top border-secondary border-opacity-25 bg-dark bg-opacity-75 d-flex align-items-center justify-content-between font-monospace"
                style={{ fontSize: '0.72rem' }}
              >
                <span className="text-secondary text-truncate" style={{ maxWidth: '350px' }}>
                  {openedFile.path}
                </span>
                <span className="text-secondary">
                  UTF-8 | Atalho: <kbd className="bg-dark text-info border border-secondary-subtle">Ctrl+S</kbd>
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {createModal.isOpen && (
        <div
          className="modal fade show d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.75)', backdropFilter: 'blur(6px)', zIndex: 1060 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content glass-panel border border-secondary-subtle bg-dark text-light shadow-lg">
              <div className="modal-header border-bottom border-secondary border-opacity-25">
                <h6 className="modal-title d-flex align-items-center gap-2 fw-bold text-light">
                  {createModal.isDir ? (
                    <FolderPlus size={18} className="text-warning" />
                  ) : (
                    <FilePlus size={18} className="text-info" />
                  )}
                  <span>{createModal.isDir ? 'Criar Nova Pasta' : 'Criar Novo Arquivo'}</span>
                </h6>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setCreateModal({ isOpen: false, isDir: false, name: '' })}
                />
              </div>
              <div className="modal-body py-4">
                <label className="form-label text-secondary font-monospace" style={{ fontSize: '0.8rem' }}>
                  Caminho de destino: <span className="text-light">{currentPath}/</span>
                </label>
                <input
                  type="text"
                  className="form-control bg-dark text-light border-secondary-subtle font-monospace"
                  placeholder={createModal.isDir ? 'ex: nova-pasta' : 'ex: script.sh, .env, config.yml'}
                  value={createModal.name}
                  onChange={(e) => setCreateModal((prev) => ({ ...prev, name: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreate();
                  }}
                  autoFocus
                />
              </div>
              <div className="modal-footer border-top border-secondary border-opacity-25">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setCreateModal({ isOpen: false, isDir: false, name: '' })}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-info text-dark fw-bold"
                  onClick={handleCreate}
                  disabled={!createModal.name.trim()}
                >
                  Criar {createModal.isDir ? 'Pasta' : 'Arquivo'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="modal fade show d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.75)', backdropFilter: 'blur(6px)', zIndex: 1060 }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content glass-panel border border-danger-subtle bg-dark text-light shadow-lg">
              <div className="modal-header border-bottom border-secondary border-opacity-25">
                <h6 className="modal-title d-flex align-items-center gap-2 text-danger fw-bold">
                  <AlertTriangle size={18} />
                  <span>Confirmar Exclusão</span>
                </h6>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setDeleteTarget(null)}
                />
              </div>
              <div className="modal-body py-4">
                <p className="mb-2">
                  Tem certeza que deseja excluir permanentemente{' '}
                  <span className="fw-bold text-light font-monospace">{deleteTarget.name}</span>?
                </p>
                {deleteTarget.isDir && (
                  <div className="alert alert-warning py-2 px-3 font-monospace" style={{ fontSize: '0.8rem' }}>
                    Atenção: Todos os arquivos e subpastas dentro desta pasta serão excluídos
                    recursivamente.
                  </div>
                )}
              </div>
              <div className="modal-footer border-top border-secondary border-opacity-25">
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setDeleteTarget(null)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger d-flex align-items-center gap-1.5"
                  onClick={handleDelete}
                >
                  <Trash2 size={13} />
                  <span>Sim, Excluir</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
