import React, { useEffect, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNotesStore } from '../../store/useNotesStore';
import { Note, PreviewJSON } from '../../types';
import { format, formatDistanceToNow } from 'date-fns';
import { v4 as uuidv4 } from 'uuid';
import clsx from 'clsx';

interface NotesLibraryProps {
    isOpen: boolean;
    onClose: () => void;
    onOpenNote: (noteId: string) => void;
}

type NoteGroup = 'pinned' | 'recent' | 'quick-thoughts' | 'all';

export const NotesLibrary: React.FC<NotesLibraryProps> = ({ isOpen, onClose, onOpenNote }) => {
    const { notes, loadNotes, deleteNote, saveNote } = useNotesStore();
    const [selectedGroup, setSelectedGroup] = useState<NoteGroup>('recent');
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        if (isOpen) loadNotes();
    }, [isOpen, loadNotes]);

    const handleCreateNew = async (isQuickThought = false) => {
        const now = new Date();
        const newNote = {
            id: uuidv4(),
            title: isQuickThought ? `Quick Thought • ${format(now, 'h:mm a')}` : 'Untitled Note',
            content: JSON.stringify({ version: 1, blocks: [] }),
            previewSnapshot: JSON.stringify({
                textSnippet: isQuickThought ? 'Quick thought capture' : '',
                blockCount: 0,
                isQuickThought
            }),
        };
        await saveNote(newNote);
        onOpenNote(newNote.id);
    };

    const handleDelete = async (e: React.MouseEvent, noteId: string) => {
        e.stopPropagation();
        if (confirm('Delete this note permanently?')) {
            await deleteNote(noteId);
        }
    };

    const getPreview = (snapshot: string): PreviewJSON & { isQuickThought?: boolean } => {
        try {
            return JSON.parse(snapshot);
        } catch {
            return { textSnippet: '', blockCount: 0 };
        }
    };

    // Group and filter notes
    const filteredNotes = useMemo(() => {
        let filtered = notes;

        // Apply search filter
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            filtered = filtered.filter(note =>
                note.title.toLowerCase().includes(query) ||
                getPreview(note.previewSnapshot).textSnippet.toLowerCase().includes(query)
            );
        }

        // Sort by updated_at descending
        return [...filtered].sort((a, b) => b.updatedAt - a.updatedAt);
    }, [notes, searchQuery]);

    // Recent notes (last 7 days)
    const recentNotes = useMemo(() => {
        const weekAgo = Date.now() / 1000 - 7 * 24 * 60 * 60;
        return filteredNotes.filter(n => n.updatedAt > weekAgo);
    }, [filteredNotes]);

    // Quick thoughts
    const quickThoughts = useMemo(() => {
        return filteredNotes.filter(n => {
            const preview = getPreview(n.previewSnapshot);
            return preview.isQuickThought || n.title.startsWith('Quick Thought');
        });
    }, [filteredNotes]);

    const displayNotes = selectedGroup === 'recent' ? recentNotes
        : selectedGroup === 'quick-thoughts' ? quickThoughts
            : filteredNotes;

    const groups: { id: NoteGroup; label: string; count: number }[] = [
        { id: 'recent', label: 'Recent', count: recentNotes.length },
        { id: 'quick-thoughts', label: 'Quick Thoughts', count: quickThoughts.length },
        { id: 'all', label: 'All Notes', count: notes.length },
    ];

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 z-[55] bg-black/60 backdrop-blur-sm"
                    />

                    {/* Side Panel */}
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ type: "spring", damping: 25, stiffness: 300 }}
                        className="fixed left-0 top-0 bottom-0 z-[60] w-full max-w-md bg-[#0a0a0a]/98 backdrop-blur-2xl border-r border-white/10 flex flex-col"
                    >
                        {/* Header */}
                        <div className="flex justify-between items-center p-6 border-b border-white/5">
                            <div>
                                <h1 className="text-xl font-serif text-white">Workspace</h1>
                                <p className="text-xs text-white/40 font-mono mt-1">{notes.length} notes</p>
                            </div>
                            <button
                                onClick={onClose}
                                className="w-8 h-8 flex items-center justify-center rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-all"
                            >
                                ✕
                            </button>
                        </div>

                        {/* Search */}
                        <div className="px-6 py-4">
                            <div className="relative">
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search notes..."
                                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-white/30 focus:outline-none focus:border-white/20 transition-colors"
                                />
                                {searchQuery && (
                                    <button
                                        onClick={() => setSearchQuery('')}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Quick Actions */}
                        <div className="px-6 pb-4 flex gap-2">
                            <button
                                onClick={() => handleCreateNew(false)}
                                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-xl text-white/70 hover:text-white transition-all text-sm"
                            >
                                <span>+</span>
                                <span>New Note</span>
                            </button>
                            <button
                                onClick={() => handleCreateNew(true)}
                                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 hover:border-amber-500/30 rounded-xl text-amber-400/80 hover:text-amber-300 transition-all text-sm"
                                title="Quick Thought (⌘+Shift+N)"
                            >
                                <span>⚡</span>
                                <span>Quick Thought</span>
                            </button>
                        </div>

                        {/* Group Tabs */}
                        <div className="px-6 pb-2 flex gap-2 border-b border-white/5">
                            {groups.map(group => (
                                <button
                                    key={group.id}
                                    onClick={() => setSelectedGroup(group.id)}
                                    className={clsx(
                                        "px-3 py-2 text-xs font-mono uppercase tracking-widest rounded-lg transition-all",
                                        selectedGroup === group.id
                                            ? "bg-white/10 text-white"
                                            : "text-white/40 hover:text-white/70"
                                    )}
                                >
                                    {group.label}
                                    <span className="ml-1 opacity-50">({group.count})</span>
                                </button>
                            ))}
                        </div>

                        {/* Notes List */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-2">
                            {displayNotes.length === 0 ? (
                                <div className="text-center py-12 text-white/30 text-sm font-mono">
                                    {searchQuery ? 'No notes match your search' : 'No notes yet'}
                                </div>
                            ) : (
                                displayNotes.map((note: Note) => {
                                    const preview = getPreview(note.previewSnapshot);
                                    const isQuickThought = preview.isQuickThought || note.title.startsWith('Quick Thought');

                                    return (
                                        <motion.div
                                            key={note.id}
                                            layoutId={`note-${note.id}`}
                                            onClick={() => onOpenNote(note.id)}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            className={clsx(
                                                "group relative p-4 rounded-xl border cursor-pointer transition-all",
                                                isQuickThought
                                                    ? "bg-amber-500/5 border-amber-500/10 hover:bg-amber-500/10 hover:border-amber-500/20"
                                                    : "bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/15"
                                            )}
                                        >
                                            {/* Title */}
                                            <h3 className="text-sm font-medium text-white/90 mb-1 truncate pr-8">
                                                {isQuickThought && <span className="mr-2">⚡</span>}
                                                {note.title}
                                            </h3>

                                            {/* Preview */}
                                            <p className="text-xs text-white/40 truncate mb-2">
                                                {preview.textSnippet || <span className="italic">Empty note</span>}
                                            </p>

                                            {/* Meta */}
                                            <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-[10px] text-white/30 font-mono">
                                                <span>{formatDistanceToNow(new Date(note.updatedAt * 1000), { addSuffix: true })}</span>
                                                <span>•</span>
                                                <span>{preview.blockCount} blocks</span>
                                                {/* Contextual Link: Created date */}
                                                {note.createdAt && (
                                                    <>
                                                        <span>•</span>
                                                        <span className="text-white/20">
                                                            Created {format(new Date(note.createdAt * 1000), 'MMM d')}
                                                        </span>
                                                    </>
                                                )}
                                                {/* Contextual Link: Associated date/project */}
                                                {note.associatedDate && (
                                                    <>
                                                        <span>•</span>
                                                        <span className="text-blue-400/50">
                                                            📅 {note.associatedDate}
                                                        </span>
                                                    </>
                                                )}
                                            </div>

                                            {/* Delete button */}
                                            <button
                                                onClick={(e) => handleDelete(e, note.id)}
                                                className="absolute top-3 right-3 w-6 h-6 flex items-center justify-center rounded text-white/20 hover:text-red-400 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-all text-xs"
                                            >
                                                ✕
                                            </button>
                                        </motion.div>
                                    );
                                })
                            )}
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};
