/**
 * Meridian — Editor Store (v2 — Document Model)
 *
 * Manages all editor-level state including the page-based document model.
 *
 * Architecture:
 * - Runtime model: Page[] + FloatingObject[] (never persisted directly)
 * - Persistence: converts to/from SpatialDocumentJSON (unchanged format)
 * - Immutable updates via shallow copy
 * - Selector-based subscriptions to prevent global re-renders
 * - History stack with capped size
 *
 * Document model conversion:
 *   Load:  SpatialDocumentJSON.blocks → pages[] + floatingObjects[]
 *   Save:  pages[] + floatingObjects[] → SpatialDocumentJSON.blocks
 */

import { create } from 'zustand';
import {
    Block, EditorTool, FloatingObject, Page,
    DESIGN, SpatialDocumentJSON, PreviewJSON,
} from '../types';
import { sanitizeHTML, extractPlainText } from '../utils/sanitize';
import { v4 as uuidv4 } from 'uuid';

// ===== Snapshot type for history =====
interface DocumentSnapshot {
    pages: Page[];
    floatingObjects: FloatingObject[];
}

interface EditorStore {
    // === Document State ===
    noteId: string | null;
    title: string;
    pages: Page[];
    floatingObjects: FloatingObject[];
    isDirty: boolean;
    isSaving: boolean;

    // === Selection (for floating objects) ===
    selectedObjectId: string | null;

    // === Tool State ===
    tool: EditorTool;
    penColor: string;
    penStrokeWidth: number;
    penOpacity: number;
    activeFontSize: number;
    activeFontFamily: string;
    activeShapeType: 'rect' | 'rounded' | 'circle' | 'ellipse';

    // === History ===
    history: DocumentSnapshot[];
    historyIndex: number;

    // === Actions: Document ===
    initEditor: (noteId: string, title: string, blocks: Block[]) => void;
    resetEditor: () => void;
    setTitle: (title: string) => void;
    setDirty: (dirty: boolean) => void;
    setSaving: (saving: boolean) => void;

    // === Actions: Pages ===
    updatePageHtml: (pageId: string, html: string) => void;
    addPage: (initialHtml?: string) => string;
    removePage: (pageId: string) => void;
    prependContentToPage: (pageId: string, html: string) => void;

    // === Actions: Floating Objects ===
    addFloatingObject: (obj: FloatingObject) => void;
    updateFloatingObject: (id: string, updates: Partial<FloatingObject>) => void;
    deleteFloatingObject: (id: string) => void;
    bringToFront: (id: string) => void;
    sendToBack: (id: string) => void;

    // === Actions: Selection ===
    selectObject: (id: string | null) => void;
    clearSelection: () => void;

    // === Actions: Tool ===
    setTool: (tool: EditorTool) => void;
    setPenColor: (color: string) => void;
    setPenStrokeWidth: (width: number) => void;
    setPenOpacity: (opacity: number) => void;
    setActiveFontSize: (size: number) => void;
    setActiveFontFamily: (family: string) => void;
    setActiveShapeType: (shape: 'rect' | 'rounded' | 'circle' | 'ellipse') => void;

    // === Actions: History ===
    pushHistory: () => void;
    undo: () => void;
    redo: () => void;
    canUndo: () => boolean;
    canRedo: () => boolean;

    // === Helpers ===
    getSelectedObject: () => FloatingObject | null;
    generatePreview: () => PreviewJSON;
    serializeDocument: () => string;
}

// ===== Conversion: SpatialDocumentJSON ↔ DocumentRuntime =====

function blocksToRuntime(blocks: Block[]): { pages: Page[]; floatingObjects: FloatingObject[] } {
    const pages: Page[] = [];
    const floatingObjects: FloatingObject[] = [];

    // Collect all text content into pages, shapes into floating objects
    let textContent = '';
    for (const block of blocks) {
        if (block.type === 'text') {
            textContent += sanitizeHTML(block.content || '');
        } else if (block.type === 'shape') {
            const shapeTypeMap: Record<string, 'rect' | 'rounded' | 'circle' | 'ellipse'> = {
                'rect': 'rect',
                'rounded-rect': 'rounded',
                'circle': 'circle',
                'ellipse': 'ellipse',
            };
            floatingObjects.push({
                id: block.id,
                type: 'shape',
                x: block.x,
                y: block.y,
                width: block.width,
                height: block.height,
                zIndex: block.zIndex,
                shapeType: shapeTypeMap[block.shapeType || 'rounded-rect'] || 'rounded',
                fill: block.style.backgroundColor || block.style.fillColor || '#1a1a1a',
                stroke: block.style.borderColor || DESIGN.COLORS.accent,
                strokeWidth: block.style.borderWidth || 2,
                borderRadius: block.style.borderRadius,
                content: block.content,
            });
        }
        // Drawing blocks are not supported in document mode (ignored during migration)
    }

    // Create initial page with collected text content
    pages.push({
        id: uuidv4(),
        html: textContent || '',
    });

    return { pages, floatingObjects };
}

function runtimeToBlocks(pages: Page[], floatingObjects: FloatingObject[]): Block[] {
    const blocks: Block[] = [];

    // Convert pages back to text blocks
    for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const html = sanitizeHTML(page.html || '');
        if (html.trim() || i === 0) {
            blocks.push({
                id: page.id,
                type: 'text',
                x: 0,
                y: i * (DESIGN.PAGE.MIN_HEIGHT + DESIGN.PAGE.GAP),
                width: DESIGN.PAGE.WIDTH,
                height: DESIGN.PAGE.MIN_HEIGHT,
                zIndex: i,
                content: html,
                style: {
                    fontSize: DESIGN.DEFAULT_FONT_SIZE,
                    color: DESIGN.COLORS.pageText,
                    fontFamily: DESIGN.FONT_FAMILIES[0].value,
                },
            });
        }
    }

    // Convert floating objects back to shape blocks
    const shapeTypeMap: Record<string, string> = {
        'rect': 'rect',
        'rounded': 'rounded-rect',
        'circle': 'circle',
        'ellipse': 'ellipse',
    };
    for (const obj of floatingObjects) {
        blocks.push({
            id: obj.id,
            type: 'shape',
            x: obj.x,
            y: obj.y,
            width: obj.width,
            height: obj.height,
            zIndex: obj.zIndex + 100, // shapes above text
            content: obj.content || '',
            shapeType: (shapeTypeMap[obj.shapeType] || 'rounded-rect') as any,
            style: {
                backgroundColor: obj.fill,
                borderColor: obj.stroke,
                borderWidth: obj.strokeWidth,
                borderRadius: obj.borderRadius,
            },
        });
    }

    return blocks;
}

// ===== Store =====

export const useEditorStore = create<EditorStore>((set, get) => ({
    // === Initial State ===
    noteId: null,
    title: 'Untitled Note',
    pages: [{ id: uuidv4(), html: '' }],
    floatingObjects: [],
    isDirty: false,
    isSaving: false,
    selectedObjectId: null,
    tool: 'select',
    penColor: DESIGN.COLORS.accent,
    penStrokeWidth: DESIGN.DEFAULT_STROKE_WIDTH,
    penOpacity: 1,
    activeFontSize: DESIGN.DEFAULT_FONT_SIZE,
    activeFontFamily: DESIGN.FONT_FAMILIES[0].value,
    activeShapeType: 'rounded',
    history: [],
    historyIndex: -1,

    // === Document Actions ===
    initEditor: (noteId, title, blocks) => {
        const { pages, floatingObjects } = blocksToRuntime(blocks);
        const snapshot: DocumentSnapshot = { pages, floatingObjects };
        set({
            noteId,
            title,
            pages,
            floatingObjects,
            isDirty: false,
            isSaving: false,
            selectedObjectId: null,
            history: [snapshot],
            historyIndex: 0,
        });
    },

    resetEditor: () => set({
        noteId: null,
        title: 'Untitled Note',
        pages: [{ id: uuidv4(), html: '' }],
        floatingObjects: [],
        isDirty: false,
        isSaving: false,
        selectedObjectId: null,
        tool: 'select',
        history: [],
        historyIndex: -1,
    }),

    setTitle: (title) => set({ title, isDirty: true }),
    setDirty: (isDirty) => set({ isDirty }),
    setSaving: (isSaving) => set({ isSaving }),

    // === Page Actions ===
    updatePageHtml: (pageId, html) => {
        set(state => ({
            pages: state.pages.map(p =>
                p.id === pageId ? { ...p, html } : p
            ),
            isDirty: true,
        }));
    },

    addPage: (initialHtml = '') => {
        const newId = uuidv4();
        set(state => {
            const newPages = [...state.pages, { id: newId, html: initialHtml }];
            return { pages: newPages, isDirty: true };
        });
        get().pushHistory();
        return newId;
    },

    prependContentToPage: (pageId, html) => {
        set(state => ({
            pages: state.pages.map(p =>
                p.id === pageId ? { ...p, html: html + p.html } : p
            ),
            isDirty: true,
        }));
        // We typically batch history updates for typing, so maybe don't push explicitly here?
        // But for layout shifts (block moves), we probably should.
        // Let's rely on the caller to push if needed, or push here.
        // Given this is an automatic reflow, let's NOT push history for every tiny reflow
        // to avoid spamming undo stack with layout adjustments.
    },

    removePage: (pageId) => {
        set(state => {
            // Never remove the last page
            if (state.pages.length <= 1) return state;
            return {
                pages: state.pages.filter(p => p.id !== pageId),
                isDirty: true,
            };
        });
        get().pushHistory();
    },

    // === Floating Object Actions ===
    addFloatingObject: (obj) => {
        set(state => ({
            floatingObjects: [...state.floatingObjects, obj],
            isDirty: true,
        }));
        get().pushHistory();
    },

    updateFloatingObject: (id, updates) => {
        set(state => ({
            floatingObjects: state.floatingObjects.map(o =>
                o.id === id ? { ...o, ...updates } : o
            ),
            isDirty: true,
        }));
    },

    deleteFloatingObject: (id) => {
        set(state => ({
            floatingObjects: state.floatingObjects.filter(o => o.id !== id),
            selectedObjectId: state.selectedObjectId === id ? null : state.selectedObjectId,
            isDirty: true,
        }));
        get().pushHistory();
    },

    bringToFront: (id) => {
        set(state => {
            const maxZ = Math.max(...state.floatingObjects.map(o => o.zIndex), 0);
            return {
                floatingObjects: state.floatingObjects.map(o =>
                    o.id === id ? { ...o, zIndex: maxZ + 1 } : o
                ),
                isDirty: true,
            };
        });
    },

    sendToBack: (id) => {
        set(state => {
            const minZ = Math.min(...state.floatingObjects.map(o => o.zIndex), 0);
            return {
                floatingObjects: state.floatingObjects.map(o =>
                    o.id === id ? { ...o, zIndex: minZ - 1 } : o
                ),
                isDirty: true,
            };
        });
    },

    // === Selection Actions ===
    selectObject: (id) => set({ selectedObjectId: id }),
    clearSelection: () => set({ selectedObjectId: null }),

    // === Tool Actions ===
    setTool: (tool) => set({ tool }),
    setPenColor: (penColor) => set({ penColor }),
    setPenStrokeWidth: (penStrokeWidth) => set({ penStrokeWidth }),
    setPenOpacity: (penOpacity) => set({ penOpacity }),
    setActiveFontSize: (activeFontSize) => set({ activeFontSize }),
    setActiveFontFamily: (activeFontFamily) => set({ activeFontFamily }),
    setActiveShapeType: (activeShapeType) => set({ activeShapeType }),

    // === History Actions ===
    pushHistory: () => {
        const state = get();
        const snapshot: DocumentSnapshot = {
            pages: state.pages.map(p => ({ ...p })),
            floatingObjects: state.floatingObjects.map(o => ({ ...o })),
        };
        const newHistory = state.history.slice(0, state.historyIndex + 1);
        newHistory.push(snapshot);
        if (newHistory.length > DESIGN.MAX_HISTORY) newHistory.shift();
        set({
            history: newHistory,
            historyIndex: Math.min(newHistory.length - 1, DESIGN.MAX_HISTORY - 1),
        });
    },

    undo: () => {
        const state = get();
        if (state.historyIndex <= 0) return;
        const newIndex = state.historyIndex - 1;
        const snapshot = state.history[newIndex];
        set({
            historyIndex: newIndex,
            pages: snapshot.pages,
            floatingObjects: snapshot.floatingObjects,
            isDirty: true,
        });
    },

    redo: () => {
        const state = get();
        if (state.historyIndex >= state.history.length - 1) return;
        const newIndex = state.historyIndex + 1;
        const snapshot = state.history[newIndex];
        set({
            historyIndex: newIndex,
            pages: snapshot.pages,
            floatingObjects: snapshot.floatingObjects,
            isDirty: true,
        });
    },

    canUndo: () => get().historyIndex > 0,
    canRedo: () => get().historyIndex < get().history.length - 1,

    // === Helpers ===
    getSelectedObject: () => {
        const state = get();
        if (!state.selectedObjectId) return null;
        return state.floatingObjects.find(o => o.id === state.selectedObjectId) || null;
    },

    generatePreview: (): PreviewJSON => {
        const { pages, floatingObjects } = get();

        let textSnippet = '';
        for (const page of pages) {
            const plain = extractPlainText(page.html || '');
            if (plain.trim()) {
                textSnippet = plain.trim().slice(0, 100);
                break;
            }
        }

        if (!textSnippet) {
            if (floatingObjects.length > 0) {
                textSnippet = `${floatingObjects.length} shape${floatingObjects.length > 1 ? 's' : ''}`;
            } else {
                textSnippet = 'Empty note';
            }
        }

        return { textSnippet, blockCount: pages.length + floatingObjects.length };
    },

    serializeDocument: (): string => {
        const { pages, floatingObjects } = get();
        const blocks = runtimeToBlocks(pages, floatingObjects);
        const doc: SpatialDocumentJSON = { version: 1, blocks };
        return JSON.stringify(doc);
    },
}));

// === Selector hooks for performance ===
export const useEditorPages = () => useEditorStore(s => s.pages);
export const useEditorFloatingObjects = () => useEditorStore(s => s.floatingObjects);
export const useEditorSelectedObjectId = () => useEditorStore(s => s.selectedObjectId);
export const useEditorTool = () => useEditorStore(s => s.tool);
export const useEditorDirty = () => useEditorStore(s => s.isDirty);
export const useEditorTitle = () => useEditorStore(s => s.title);
