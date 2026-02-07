import { create } from 'zustand';
import { Note } from '../types';

interface NotesState {
    notes: Note[];
    isLoading: boolean;
    error: string | null;

    loadNotes: () => Promise<void>;
    getNote: (noteId: string) => Promise<Note | null>;
    saveNote: (note: Omit<Note, 'createdAt' | 'updatedAt'> & { id: string }) => Promise<void>;
    deleteNote: (noteId: string) => Promise<void>;
}

export const useNotesStore = create<NotesState>((set) => ({
    notes: [],
    isLoading: false,
    error: null,

    loadNotes: async () => {
        set({ isLoading: true, error: null });
        try {
            const rawNotes = await window.ipcRenderer.invoke('get-notes');
            // Map snake_case from DB to camelCase
            const notes: Note[] = rawNotes.map((n: any) => ({
                id: n.id,
                title: n.title,
                content: n.content,
                previewSnapshot: n.preview_snapshot,
                associatedDate: n.associated_date,
                createdAt: n.created_at,
                updatedAt: n.updated_at,
            }));
            set({ notes, isLoading: false });
        } catch (err: any) {
            set({ error: err.message, isLoading: false });
        }
    },

    getNote: async (noteId: string) => {
        try {
            const n = await window.ipcRenderer.invoke('get-note', noteId);
            if (!n) return null;
            return {
                id: n.id,
                title: n.title,
                content: n.content,
                previewSnapshot: n.preview_snapshot,
                associatedDate: n.associated_date,
                createdAt: n.created_at,
                updatedAt: n.updated_at,
            } as Note;
        } catch {
            return null;
        }
    },

    saveNote: async (note) => {
        await window.ipcRenderer.invoke('save-note', {
            id: note.id,
            title: note.title,
            content: note.content,
            previewSnapshot: note.previewSnapshot,
            associatedDate: note.associatedDate,
        });
        // Refresh the notes list
        const rawNotes = await window.ipcRenderer.invoke('get-notes');
        const notes: Note[] = rawNotes.map((n: any) => ({
            id: n.id,
            title: n.title,
            content: n.content,
            previewSnapshot: n.preview_snapshot,
            associatedDate: n.associated_date,
            createdAt: n.created_at,
            updatedAt: n.updated_at,
        }));
        set({ notes });
    },

    deleteNote: async (noteId: string) => {
        await window.ipcRenderer.invoke('delete-note', noteId);
        set((state) => ({
            notes: state.notes.filter((n) => n.id !== noteId),
        }));
    },
}));
