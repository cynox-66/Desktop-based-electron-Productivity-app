import { create } from 'zustand';
import { DayData, DateRange } from '../types';



interface DayState {
    currentDateId: string;
    data: DayData | null;
    isLoading: boolean;
    error: string | null;

    // Actions
    loadDay: (dateId: string) => Promise<void>;
    updateJournal: (content: string) => void;

    // Habit Actions
    toggleHabit: (habitId: string) => void;
    createHabit: (label: string, icon?: string, description?: string) => Promise<void>;
    deleteHabit: (habitId: string) => Promise<void>;
    updateHabit: (habitId: string, label: string, icon?: string, description?: string) => Promise<void>;
    reorderHabits: (habitIds: string[]) => Promise<void>;

    addTask: (content: string, priority?: 1 | 2 | 3) => void;
    toggleTask: (taskId: string) => void;
    deleteTask: (taskId: string) => void;

    // Range Actions
    ranges: DateRange[];
    loadRanges: () => Promise<void>;
    createRange: (label: string, start: string, end: string) => Promise<void>;
    deleteRange: (id: string) => Promise<void>;
    addRangeTask: (rangeId: string, content: string) => Promise<void>;
    toggleRangeTask: (taskId: string) => Promise<void>;

    // Reflection Actions
    saveReflection: (wentWell: string, didntGoWell: string) => Promise<void>;
}

// Simple debounce helper
let journalTimeout: ReturnType<typeof setTimeout>;

export const useDayStore = create<DayState>((set, get) => ({
    currentDateId: new Date().toISOString().split('T')[0],
    data: null,
    ranges: [],
    isLoading: false,
    error: null,

    loadRanges: async () => {
        const ranges = await window.ipcRenderer.invoke('get-all-ranges');
        set({ ranges });
    },

    createRange: async (label, start, end) => {
        await window.ipcRenderer.invoke('create-range', { label, start, end, color: '#ffffff' });
        // Refresh
        get().loadRanges();
        // Also reload day to see effects if current day affected
        get().loadDay(get().currentDateId);
    },

    deleteRange: async (id) => {
        // Optimistic
        const { ranges } = get();
        set({ ranges: ranges.filter(r => r.id !== id) });

        await window.ipcRenderer.invoke('delete-range', id);

        // Reload day to update tasks list immediately
        get().loadDay(get().currentDateId);
    },

    addRangeTask: async (rangeId, content) => {
        // Optimistic? For now just await
        await window.ipcRenderer.invoke('add-range-task', { rangeId, content });
        // Reload day to fetch updated rangesWithTasks
        get().loadDay(get().currentDateId);
    },

    toggleRangeTask: async (taskId) => {
        // Optimistic
        const { data } = get();

        // Ranges in 'data' are the ones we display tasks for
        if (data?.ranges) {
            const range = data.ranges.find(r => r.tasks?.some(t => t.id === taskId));
            if (range && range.tasks) {
                const task = range.tasks.find(t => t.id === taskId);
                if (task) task.is_completed = !task.is_completed;
                set({ data: { ...data } });
            }
        }

        await window.ipcRenderer.invoke('toggle-range-task', taskId);
    },



    loadDay: async (dateId) => {
        set({ isLoading: true, currentDateId: dateId, error: null });
        try {
            const data = await window.ipcRenderer.invoke('get-day-data', dateId);
            set({ data, isLoading: false });
        } catch (err: any) {
            console.error(err);
            set({ error: err.message, isLoading: false });
        }
    },

    updateJournal: (content) => {
        // Optimistic update
        const { data, currentDateId } = get();
        if (data) {
            set({ data: { ...data, date: { ...data.date, journal_content: content } } });
        }

        // Debounced Save
        clearTimeout(journalTimeout);
        journalTimeout = setTimeout(() => {
            window.ipcRenderer.invoke('update-journal', { dateId: currentDateId, content });
        }, 1000);
    },

    toggleHabit: (habitId) => {
        const { data, currentDateId } = get();
        if (!data) return;

        // Optimistic
        const newHabits = data.habits.map(h =>
            h.id === habitId ? { ...h, is_completed: !h.is_completed } : h
        );
        set({ data: { ...data, habits: newHabits } });

        // API Call
        window.ipcRenderer.invoke('toggle-habit', { dateId: currentDateId, habitId });
    },

    createHabit: async (label, icon = '✨', description = '') => {
        try {
            const newHabit = await window.ipcRenderer.invoke('create-habit', { label, icon, description });
            // newHabit is { id, label, icon, position, is_active, description }

            const { data } = get();
            if (data) {
                const habitWithStatus = { ...newHabit, is_completed: false };
                set({ data: { ...data, habits: [...data.habits, habitWithStatus] } });
            }
        } catch (e) {
            console.error("Failed to create habit", e);
        }
    },

    deleteHabit: async (habitId) => {
        const { data } = get();
        if (!data) return;

        // Optimistic remove
        const newHabits = data.habits.filter(h => h.id !== habitId);
        set({ data: { ...data, habits: newHabits } });

        try {
            await window.ipcRenderer.invoke('delete-habit', habitId);
        } catch (e) {
            console.error(e);
            // Revert if tricky, but usually fine
        }
    },

    updateHabit: async (habitId, label, icon = '✨', description = '') => {
        const { data } = get();
        if (!data) return;

        // Optimistic
        const newHabits = data.habits.map(h => h.id === habitId ? { ...h, label, icon, description } : h);
        set({ data: { ...data, habits: newHabits } });

        await window.ipcRenderer.invoke('update-habit', { id: habitId, label, icon, description });
    },

    reorderHabits: async (habitIds) => {
        // Optimistic reorder
        const { data } = get();
        if (!data) return;

        // Re-sort the current habits based on the incoming ID array
        // This assumes habitIds contains ALL current habit IDs.
        const msgMap = new Map(data.habits.map(h => [h.id, h]));
        const newHabits = habitIds.map(id => msgMap.get(id)).filter(Boolean) as typeof data.habits;

        // Keep any that weren't in the list? Safe guard
        const unseen = data.habits.filter(h => !habitIds.includes(h.id));

        set({ data: { ...data, habits: [...newHabits, ...unseen] } });

        await window.ipcRenderer.invoke('reorder-habits', habitIds);
    },

    addTask: async (content, priority = 1) => {
        const { data, currentDateId } = get();
        if (!data) return;

        const optimisticTask: any = {
            id: crypto.randomUUID(),
            date_id: currentDateId,
            content,
            is_completed: false,
            priority,
            created_at: Date.now()
        }

        // Sort: is_completed ASC, priority DESC, created_at ASC
        // We just append mostly and let backend sort next load, or try to insert?
        // Appending is safer for optimistic.
        set({ data: { ...data, tasks: [...data.tasks, optimisticTask] } });

        // API Call
        try {
            // The backend returns the REAL task object
            const realTask = await window.ipcRenderer.invoke('add-task', { dateId: currentDateId, content, priority });
            // Replace the optimistic one
            const { data: newData } = get();
            if (newData) {
                const tasks = newData.tasks.map(t => t.id === optimisticTask.id ? realTask : t);
                set({ data: { ...newData, tasks } });
            }
        } catch (e) {
            console.error("Failed to add task", e);
            // Revert?
        }
    },

    toggleTask: (taskId) => {
        const { data } = get();
        if (!data) return;

        const newTasks = data.tasks.map(t =>
            t.id === taskId ? { ...t, is_completed: !t.is_completed } : t
        );
        set({ data: { ...data, tasks: newTasks } });

        window.ipcRenderer.invoke('toggle-task', taskId);
    },

    deleteTask: (taskId) => {
        const { data } = get();
        if (!data) return;

        const newTasks = data.tasks.filter(t => t.id !== taskId);
        set({ data: { ...data, tasks: newTasks } });

        window.ipcRenderer.invoke('delete-task', taskId);
    },

    saveReflection: async (wentWell, didntGoWell) => {
        const { data, currentDateId } = get();
        if (!data) return;

        // Optimistic update
        const reflection = {
            date_id: currentDateId,
            went_well: wentWell,
            didnt_go_well: didntGoWell,
            created_at: Math.floor(Date.now() / 1000),
            updated_at: Math.floor(Date.now() / 1000)
        };
        set({ data: { ...data, reflection } });

        await window.ipcRenderer.invoke('save-reflection', {
            dateId: currentDateId,
            wentWell,
            didntGoWell
        });
    }
}));
