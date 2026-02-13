/**
 * Meridian — NoteEditor (v3 — Document Mode)
 *
 * Production-class page-based document editor:
 *   1. EditorShell — layout, header, save controls, keyboard shortcuts
 *   2. EditorToolbar — formatting, headings, alignment, shapes, undo/redo
 *   3. DocumentEditor — page stack, floating shapes
 *
 * Performance:
 *   - Uncontrolled contentEditable per page (zero cursor jump)
 *   - Selector-based Zustand subscriptions
 *   - rAF-based shape drag/resize
 *   - No React state updates during user typing
 *
 * Persistence:
 *   - Runtime model: Page[] + FloatingObject[]
 *   - Serialized to SpatialDocumentJSON (unchanged schema)
 *   - Loaded from SpatialDocumentJSON (backward compatible)
 */

import React, { useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { useEditorStore } from '../../store/useEditorStore';
import { useNotesStore } from '../../store/useNotesStore';
import { SpatialDocumentJSON } from '../../types';
import { EditorToolbar } from './toolbar/EditorToolbar';
import { DocumentEditor } from './document/DocumentEditor';

interface NoteEditorProps {
    noteId: string | null;
    isOpen: boolean;
    onClose: () => void;
}

export const NoteEditor: React.FC<NoteEditorProps> = ({ noteId, isOpen, onClose }) => {
    const editorStore = useEditorStore();
    const { getNote, saveNote } = useNotesStore();

    // === Load note into editor store ===
    useEffect(() => {
        if (!isOpen || !noteId) return;

        const load = async () => {
            const note = await getNote(noteId);
            if (note) {
                try {
                    const doc: SpatialDocumentJSON = JSON.parse(note.content);
                    editorStore.initEditor(noteId, note.title, doc.blocks || []);
                } catch {
                    editorStore.initEditor(noteId, note.title, []);
                }
            } else {
                editorStore.initEditor(noteId, 'Untitled Note', []);
            }
        };
        load();

        return () => {
            editorStore.resetEditor();
        };
    }, [isOpen, noteId]); // eslint-disable-line react-hooks/exhaustive-deps

    // === Save handler ===
    const handleSave = useCallback(async () => {
        if (!noteId) return;
        editorStore.setSaving(true);

        try {
            // Push history snapshot before save
            editorStore.pushHistory();
            const content = editorStore.serializeDocument();
            const preview = editorStore.generatePreview();

            await saveNote({
                id: noteId,
                title: editorStore.title,
                content,
                previewSnapshot: JSON.stringify(preview),
            });

            editorStore.setDirty(false);
        } finally {
            editorStore.setSaving(false);
        }
    }, [noteId, editorStore, saveNote]);

    // === Close handler ===
    const handleClose = useCallback(() => {
        if (editorStore.isDirty) {
            if (!confirm('You have unsaved changes. Discard and close?')) return;
        }
        onClose();
    }, [editorStore.isDirty, onClose]);

    // === Keyboard shortcuts ===
    useEffect(() => {
        if (!isOpen) return;

        const handler = (e: KeyboardEvent) => {
            // Save: Cmd+S
            if ((e.metaKey || e.ctrlKey) && e.key === 's') {
                e.preventDefault();
                handleSave();
            }

            // Undo/Redo: Cmd+Z / Cmd+Shift+Z
            if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
                // Let contentEditable handle its own undo for text
                // Only use store undo when not in a contenteditable
                const target = e.target as HTMLElement;
                if (!target.closest('[contenteditable]')) {
                    e.preventDefault();
                    if (e.shiftKey) {
                        editorStore.redo();
                    } else {
                        editorStore.undo();
                    }
                }
            }

            // Escape: deselect shape
            if (e.key === 'Escape') {
                if (editorStore.selectedObjectId) {
                    editorStore.clearSelection();
                }
                if (editorStore.tool === 'shape') {
                    editorStore.setTool('select');
                }
            }

            // Delete/Backspace: remove selected shape
            if ((e.key === 'Delete' || e.key === 'Backspace') && editorStore.selectedObjectId) {
                const target = e.target as HTMLElement;
                if (!target.closest('[contenteditable]') && !target.closest('input')) {
                    e.preventDefault();
                    editorStore.deleteFloatingObject(editorStore.selectedObjectId);
                }
            }

            // Shape tool shortcut
            if (e.key === 's' && !e.metaKey && !e.ctrlKey) {
                const target = e.target as HTMLElement;
                if (!target.closest('[contenteditable]') && !target.closest('input')) {
                    editorStore.setTool(editorStore.tool === 'shape' ? 'select' : 'shape');
                }
            }
        };

        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [isOpen, handleSave, editorStore]);

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="fixed inset-0 z-[70] bg-[#0a0a0a] flex flex-col"
                    role="dialog"
                    aria-label="Note editor"
                    aria-modal="true"
                >
                    {/* === Header === */}
                    <EditorHeader
                        title={editorStore.title}
                        isDirty={editorStore.isDirty}
                        isSaving={editorStore.isSaving}
                        onTitleChange={editorStore.setTitle}
                        onSave={handleSave}
                        onClose={handleClose}
                    />

                    {/* === Toolbar === */}
                    <EditorToolbar />

                    {/* === Document === */}
                    <DocumentEditor />
                </motion.div>
            )}
        </AnimatePresence>
    );
};

// === Header Sub-Component ===

interface EditorHeaderProps {
    title: string;
    isDirty: boolean;
    isSaving: boolean;
    onTitleChange: (title: string) => void;
    onSave: () => void;
    onClose: () => void;
}

const EditorHeader: React.FC<EditorHeaderProps> = ({
    title,
    isDirty,
    isSaving,
    onTitleChange,
    onSave,
    onClose,
}) => (
    <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.06] bg-[#0a0a0a]/80 backdrop-blur-xl">
        <div className="flex items-center gap-3 min-w-0">
            <button
                onClick={onClose}
                className="text-[11px] font-mono text-white/40 hover:text-white transition-colors uppercase tracking-wider px-2 py-1 rounded-md hover:bg-white/[0.06] flex-shrink-0"
                aria-label="Close editor"
            >
                ← Back
            </button>
            <input
                type="text"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                className="bg-transparent text-lg font-serif text-white outline-none border-b border-transparent focus:border-white/15 transition-colors min-w-0 flex-1"
                placeholder="Note title..."
                aria-label="Note title"
            />
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
            {/* Save status indicator */}
            <div className={clsx(
                'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-mono uppercase tracking-wider transition-all',
                isDirty
                    ? 'bg-amber-500/10 text-amber-400/80 border border-amber-500/15'
                    : 'bg-emerald-500/10 text-emerald-400/80 border border-emerald-500/15'
            )}>
                <span className={clsx(
                    'w-1.5 h-1.5 rounded-full',
                    isDirty ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'
                )} />
                {isSaving ? 'Saving...' : isDirty ? 'Unsaved' : 'Saved'}
            </div>

            {/* Save button */}
            <button
                onClick={onSave}
                disabled={!isDirty || isSaving}
                className={clsx(
                    'px-3.5 py-1.5 text-[11px] font-mono uppercase tracking-wider rounded-lg transition-all',
                    isDirty && !isSaving
                        ? 'bg-white text-black hover:bg-white/90 shadow-sm'
                        : 'bg-white/[0.06] text-white/30 cursor-not-allowed'
                )}
                aria-label="Save note"
            >
                Save
            </button>
        </div>
    </div>
);
