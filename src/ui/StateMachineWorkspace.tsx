/** The whole state machine editor, adapted for the Stage 2 unified shell. */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { backend } from '../editor/backend';
import { readProcessAlgebra } from '../conversion/source';
import {
  deleteSavedStateMachine,
  listSavedStateMachines,
  loadStateMachineLayout,
  sanitizeDiagramName,
  saveStateMachineLayout,
  type SavedStateMachineEntry,
} from '../editor/browserStorage';
import { createMembershipSessionApi } from '../editor/membershipSession';
import { useHierarchyModification } from '../editor/useHierarchyModification';
import { regionValidation } from '../model';
import { reconcileHierarchyEdit } from '../model/hierarchyMetadata';
import type { StateEligibility } from '../types/hierarchy';
import { DiagramCanvas } from '../editor/DiagramCanvas';
import { openPreset, presets } from '../editor/presets';
import {
  openExternalGraph,
  openSavedDocument,
  runAutoLayout,
  trackLatestRequest,
  type OpenedDocument,
} from '../editor/session';
import { hierarchyModel, useDiagramInteraction } from '../editor/useDiagramInteraction';
import type { DiagramWorkspaceHandle } from '../shared/diagramContract';
import { downloadFile } from '../shared/download';
import type { LayoutComparison, LayoutDirection, LayoutMetrics, StateMachineDocument } from '../types/graph';
import { DiagnosticsPanel } from './DiagnosticsPanel';
import { ELEMENT_OPTIONS } from './elementOptions';
import { Inspector } from './Inspector';
import { MetricsPanel } from './MetricsPanel';
import { Toolbar } from './Toolbar';

const SAVE_FILE_NAME = 'state-machine-layout.json';
const membershipSessions = createMembershipSessionApi(hierarchyModel, regionValidation);
const eligibilityLabels: Record<StateEligibility, string> = {
  removable: 'Removable',
  addable: 'Addable',
  fixed: 'Included but fixed',
  unavailable: 'Unavailable',
};

const SVG_FILE_NAME = 'state-machine-diagram.svg';

export interface StateMachineWorkspaceProps {
  isActive?: boolean;
}

const DEFAULT_PRESET_INDEX = Math.max(
  0,
  presets.findIndex((p) => p.name.includes('uml-nested-orthogonal')),
);

function semanticShape(doc: StateMachineDocument) {
  return JSON.stringify([
    doc.nodes.map(({ x, y, width, height, ...node }) => node),
    doc.edges.map(({ waypoints, labelOffset, ...edge }) => edge),
    doc.regions.map(({ x, y, width, height, collapsed, collapsedPosition, collapsedRadius, separatorSegments, ...region }) => region),
  ]);
}

export const StateMachineWorkspace = forwardRef<DiagramWorkspaceHandle, StateMachineWorkspaceProps>(
  function StateMachineWorkspace({ isActive = true }, ref) {
    const [doc, replaceDoc] = useState<StateMachineDocument | null>(null);
    const setDoc: typeof replaceDoc = useCallback((value) => {
      replaceDoc((previous) => {
        const next = typeof value === 'function' ? value(previous) : value;
        if (previous && next?.meta?.source && semanticShape(previous) !== semanticShape(next)) {
          return { ...next, meta: { ...next.meta, sourceStale: true } };
        }
        return next;
      });
    }, []);
    const [docName, setDocName] = useState<string>(presets[DEFAULT_PRESET_INDEX]?.name ?? 'state-machine');
    const [selectedPreset, setSelectedPreset] = useState<number>(DEFAULT_PRESET_INDEX);
    const [comparison, setComparison] = useState<LayoutComparison | null>(null);
    const [status, setStatus] = useState({ text: '載入狀態機範例中…', isError: false });
    const [direction, setDirection] = useState<LayoutDirection>('LR');
    const [savedModalOpen, setSavedModalOpen] = useState(false);
    const [savedList, setSavedList] = useState<SavedStateMachineEntry[]>([]);

    const notify = useCallback((text: string) => setStatus({ text, isError: false }), []);
    const saveFilename = (sanitizeDiagramName(docName) || SAVE_FILE_NAME.replace('.json', '')) + '.json';
    const downloadDocument = (candidate: StateMachineDocument) =>
      downloadFile(saveFilename, backend.exportDocument(candidate), 'application/json');
    const modification = useHierarchyModification(doc, membershipSessions, downloadDocument, setDoc, notify);
    const isModifying = modification.activeRegionId !== null;
    const applyEditorDocument = useCallback((next: StateMachineDocument) => {
      setDoc((previous) => previous ? reconcileHierarchyEdit(previous, next) : next);
    }, []);
    const editor = useDiagramInteraction(doc, applyEditorDocument, notify, direction, isActive, modification);
    const lastMetrics = useRef<LayoutMetrics | null>(null);
    const didInit = useRef(false);

    const metrics = useMemo(() => {
      if (!doc) {
        lastMetrics.current = null;
        return null;
      }
      if (editor.isDragging && lastMetrics.current) {
        return lastMetrics.current;
      }
      const evaluated = backend.evaluateLayout(doc);
      lastMetrics.current = evaluated;
      return evaluated;
    }, [doc, editor.isDragging]);

    const fail = useCallback(
      (action: string, error: unknown) =>
        setStatus({ text: `${action}失敗：${error instanceof Error ? error.message : String(error)}`, isError: true }),
      [],
    );

    const open = useCallback(
      (action: string, produce: () => OpenedDocument, nextName?: string) => {
        try {
          const opened = produce();
          replaceDoc(opened.doc);
          if (nextName) setDocName(sanitizeDiagramName(nextName));
          setComparison(opened.comparison);
          modification.clear();
          editor.reset();
          requestAnimationFrame(() => editor.fitToView(opened.doc));
          notify(opened.notice ?? `${action}完成。`);
        } catch (error) {
          fail(action, error);
        }
      },
      [editor, fail, modification, notify],
    );

    const [startOpenRequest] = useState(trackLatestRequest);

    const openFile = (action: string, file: File, parse: (text: string) => OpenedDocument) => {
      const isLatest = startOpenRequest();
      file.text().then(
        (text) => {
          if (isLatest()) open(action, () => parse(text), file.name.replace(/(\.smd)?\.json$/i, ''));
        },
        (error: unknown) => {
          if (isLatest()) fail(action, error);
        },
      );
    };

    const loadPreset = useCallback(
      (index: number) => {
        startOpenRequest();
        const preset = presets[index] ?? presets[0];
        setSelectedPreset(index);
        open(
          '載入範例',
          () => {
            const opened = openPreset(preset);
            return direction === 'TB' && opened.comparison ? runAutoLayout(opened.doc, { direction }) : opened;
          },
          preset.name.replace(/(\.smd)?\.json$/i, ''),
        );
      },
      [direction, open, startOpenRequest],
    );

    useEffect(() => {
      if (didInit.current) return;
      didInit.current = true;
      loadPreset(DEFAULT_PRESET_INDEX);
    }, [loadPreset]);

    // Refit nicely when returning to an active tab after resize/load
    useEffect(() => {
      if (isActive && doc) {
        const raf = requestAnimationFrame(() => {
          if (editor.viewport.scale === 1 && editor.viewport.x === 0 && editor.viewport.y === 0) {
            editor.fitToView(doc);
          }
        });
        return () => cancelAnimationFrame(raf);
      }
    }, [isActive, doc, editor]);

    useImperativeHandle(
      ref,
      () => ({
        getProcessAlgebra() {
          return readProcessAlgebra(docName, doc?.meta);
        },
        importJsonText(text: string, filename: string) {
          startOpenRequest();
          const baseName = filename.replace(/(\.smd)?\.json$/i, '') || 'imported-state-machine';
          open(
            'Smart Open 匯入狀態機',
            () => {
              const parsed = JSON.parse(text) as { layoutApplied?: unknown; schemaVersion?: unknown };
              if (parsed.layoutApplied === true && (parsed.schemaVersion === '1.0' || parsed.schemaVersion === '1.1')) {
                return openSavedDocument(text);
              }
              return openExternalGraph(text, { direction });
            },
            baseName,
          );
        },
        fitToView() {
          if (doc) editor.fitToView(doc);
        },
      }),
      [direction, doc, docName, editor, open, startOpenRequest],
    );

    const handleSaveBrowser = () => {
      if (!doc) return;
      try {
        const entry = saveStateMachineLayout(docName, doc);
        notify(`已儲存「${entry.name}」至瀏覽器 (${new Date(entry.savedAt).toLocaleTimeString()})。`);
      } catch (error) {
        fail('瀏覽器儲存', error);
      }
    };

    const handleOpenSavedDrawer = () => {
      setSavedList(listSavedStateMachines());
      setSavedModalOpen(true);
    };

    const handleLoadBrowserEntry = (name: string) => {
      try {
        const loaded = loadStateMachineLayout(name);
        if (!loaded) {
          fail('讀取瀏覽器存檔', new Error(`找不到存檔「${name}」`));
          return;
        }
        replaceDoc(loaded);
        setDocName(name);
        setComparison(null);
        modification.clear();
        editor.reset();
        requestAnimationFrame(() => editor.fitToView(loaded));
        setSavedModalOpen(false);
        notify(`已從瀏覽器原樣還原「${name}」（未重新排版）。`);
      } catch (error) {
        fail('讀取瀏覽器存檔', error);
      }
    };

    const handleDeleteBrowserEntry = (name: string) => {
      deleteSavedStateMachine(name);
      setSavedList(listSavedStateMachines());
    };

    const save = () => {
      if (!doc) return;
      try {
        downloadDocument(doc);
        notify('已匯出 ' + saveFilename + '。');
      } catch (error) {
        fail('匯出 JSON', error);
      }
    };

    const exportImage = async () => {
      if (!doc) return;
      const graph = editor.graph;
      try {
        const { exportSvg } = await import('../editor/exportSvg');
        const filename = `${sanitizeDiagramName(docName) || SVG_FILE_NAME.replace('.svg', '')}.svg`;
        downloadFile(filename, exportSvg(graph), 'image/svg+xml;charset=utf-8');
        notify(`已匯出 ${filename}。`);
      } catch (error) {
        fail('匯出 SVG', error);
      }
    };

    const elementName = ELEMENT_OPTIONS.find((option) => option.value === editor.element)?.label;
    const modeHint = isModifying
      ? '點擊 State 修改成員，右鍵選擇接受或拒絕。'
      : editor.mode === 'add-state'
        ? `點畫布放置「${elementName}」（Esc 取消）`
        : editor.mode === 'add-transition'
          ? editor.pendingSource
            ? '再點目標狀態或複合狀態；點同一個會建立自環（Esc 取消）'
            : '先點來源狀態或複合狀態（Esc 取消）'
          : '拖曳節點或空白處、滾輪縮放；點選後在右側改屬性，按 Delete 刪除；點連線後可拖轉折點，雙擊新增，右鍵刪除；區域按右鍵收合';

    return (
      <div className="workspace">
        <Toolbar
          presetNames={presets.map((preset) => preset.name)}
          selectedPreset={selectedPreset}
          hasDocument={doc !== null}
          isModifying={isModifying}
          mode={editor.mode}
          element={editor.element}
          direction={direction}
          zoomPercent={Math.round(editor.viewport.scale * 100)}
          onSelectPreset={setSelectedPreset}
          onLoadPreset={loadPreset}
          onSaveBrowser={handleSaveBrowser}
          onOpenSavedDrawer={handleOpenSavedDrawer}
          onImportExternal={(file) =>
            openFile('匯入外部 JSON', file, (text) => openExternalGraph(text, { direction }))
          }
          onSave={save}
          onLoadSaved={(file) => openFile('載入儲存檔', file, openSavedDocument)}
          onExportSvg={exportImage}
          onAutoLayout={() => doc && !isModifying && open('自動排版', () => runAutoLayout(doc, { direction }))}
          onFitView={() => doc && editor.fitToView(doc)}
          onZoomIn={() => editor.zoomBy(1.2)}
          onZoomOut={() => editor.zoomBy(1 / 1.2)}
          onModeChange={editor.setMode}
          onElementChange={editor.setElement}
          onDirectionChange={setDirection}
        />
        <main className="app-main">
          <section className="canvas-area">
            <DiagramCanvas
              svgRef={editor.svgRef}
              graph={editor.graph}
              viewport={editor.viewport}
              selection={editor.selection}
              mode={editor.mode}
              pendingSource={editor.pendingSource}
              handlers={editor.handlers}
              activeRegionId={modification.activeRegionId}
              eligibility={modification.eligibility}
            />
            {!doc && <p className="canvas-hint">載入範例或匯入外部 JSON 開始</p>}
            {isModifying && (
              <ul className="modification-legend" aria-label="Modification Mode">
                {Object.entries(eligibilityLabels).map(([state, label]) => (
                  <li key={state} className={'eligibility-' + state}>{label}</li>
                ))}
              </ul>
            )}
            {editor.menu && (
              <div className="context-menu" role="menu"
                style={{ left: 'min(' + editor.menu.x + 'px, calc(100% - 230px))',
                  top: 'min(' + editor.menu.y + 'px, calc(100% - 145px))' }}
                onContextMenu={(event) => event.preventDefault()}>
                {isModifying ? (
                  <>
                    <button type="button" role="menuitem" disabled>Modify Submachine</button>
                    <button type="button" role="menuitem" onClick={() => editor.runMenuAction('accept')}>Accept Update</button>
                    <button type="button" role="menuitem" onClick={() => editor.runMenuAction('reject')}>Reject Update</button>
                  </>
                ) : editor.menu.target === 'state' ? (
                  <button type="button" role="menuitem" onClick={() => editor.runMenuAction('rooted')}>
                    Create Submachine Rooted Here
                  </button>
                ) : (
                  <>
                    <button type="button" role="menuitem" onClick={() => editor.runMenuAction('enclosing')}>
                      Create Enclosing Submachine
                    </button>
                    <button type="button" role="menuitem" onClick={() => editor.runMenuAction('nested')}>
                      Create Nested Submachine
                    </button>
                    <button type="button" role="menuitem" disabled={!editor.menu.collapse}
                      onClick={() => editor.runMenuAction('modify')}>Modify Submachine</button>
                    <div className="context-menu-divider" role="separator" />
                    {editor.menu.collapse ? (
                      <button type="button" role="menuitem" onClick={() => editor.runMenuAction('collapse')}>
                        Collapse Region
                      </button>
                    ) : (
                      <button type="button" role="menuitem" onClick={() => editor.runMenuAction('expand')}>
                        Expand Region
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </section>
          <div className="side-panel">
            <section className="panel-card">
              <h2>狀態機文件</h2>
              <label className="inline-field">
                <span>名稱</span>
                <input
                  type="text"
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  spellCheck={false}
                />
              </label>
            </section>
            <Inspector
              doc={doc}
              selection={editor.selection}
              direction={direction}
              onChange={applyEditorDocument}
              onToggleCollapse={editor.toggleCollapse}
              onDelete={editor.remove}
            />
            <DiagnosticsPanel doc={doc} onSelect={editor.reveal} />
            <MetricsPanel current={metrics} comparison={comparison} />
          </div>
        </main>
        <footer className="status-bar">
          <span role="status" className={status.isError || modification.error ? 'error' : undefined}>
            {[...new Set([
              ...(modification.error ? [modification.error.message] : []),
              ...modification.diagnostics.map(({ message }) => message),
            ])].join(' ') || status.text}
          </span>
          <span className="mode-hint">{modeHint}</span>
        </footer>

        {savedModalOpen && (
          <div className="unified-modal-backdrop" role="dialog" aria-modal="true" aria-label="開啟已儲存的狀態機">
            <div className="unified-modal">
              <div className="unified-modal-head">
                <h3>開啟已儲存的狀態機（瀏覽器）</h3>
                <button type="button" onClick={() => setSavedModalOpen(false)}>
                  關閉
                </button>
              </div>
              {savedList.length === 0 ? (
                <p className="muted-note">尚未儲存任何狀態機排版。請先點擊「Save to Browser」。</p>
              ) : (
                <ul className="saved-items-list">
                  {savedList.map((item) => (
                    <li key={item.name}>
                      <div>
                        <strong>{item.name}</strong>
                        <div className="saved-meta">
                          {item.savedAt ? new Date(item.savedAt).toLocaleString() : ''}
                        </div>
                      </div>
                      <div className="saved-actions">
                        <button type="button" onClick={() => handleLoadBrowserEntry(item.name)}>
                          開啟
                        </button>
                        <button type="button" onClick={() => handleDeleteBrowserEntry(item.name)}>
                          刪除
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    );
  },
);
