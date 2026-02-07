import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDayStore } from '../store/useDayStore';

interface HabitManagerProps {
    isOpen: boolean;
    onClose: () => void;
}

export const HabitManager: React.FC<HabitManagerProps> = ({ isOpen, onClose }) => {
    const { data, createHabit, deleteHabit, reorderHabits, updateHabit } = useDayStore();
    const [newHabitName, setNewHabitName] = useState('');
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editName, setEditName] = useState('');

    const habits = data?.habits || [];

    const tryCreate = () => {
        if (!newHabitName.trim()) return;
        createHabit(newHabitName.trim());
        setNewHabitName('');
    }

    const startEdit = (habit: any) => {
        setEditingId(habit.id);
        setEditName(habit.label);
    }

    const saveEdit = () => {
        if (!editingId || !editName.trim()) {
            setEditingId(null);
            return;
        }
        updateHabit(editingId, editName.trim());
        setEditingId(null);
    }

    const moveHabit = (index: number, direction: -1 | 1) => {
        const newIndex = index + direction;
        if (newIndex < 0 || newIndex >= habits.length) return;

        const newHabits = [...habits];
        const [moved] = newHabits.splice(index, 1);
        newHabits.splice(newIndex, 0, moved);

        reorderHabits(newHabits.map(h => h.id));
    };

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
                        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md"
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md p-6 rounded-2xl bg-[#111] border border-white/10 shadow-2xl"
                    >
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-lg font-bold text-white tracking-widest uppercase">Habits</h2>
                            <button onClick={onClose} className="text-gray-500 hover:text-white transition-colors">
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                            </button>
                        </div>

                        {/* Add New */}
                        <div className="flex gap-2 mb-6 p-1 bg-white/5 rounded-lg border border-white/5 focus-within:border-white/20 transition-colors">
                            <input
                                autoFocus
                                type="text"
                                value={newHabitName}
                                onChange={e => setNewHabitName(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && tryCreate()}
                                placeholder="Add new habit..."
                                className="flex-1 bg-transparent px-3 py-2 text-white outline-none placeholder-gray-600 font-medium"
                            />
                            <button
                                onClick={tryCreate}
                                disabled={!newHabitName.trim()}
                                className="px-3 py-2 text-white/50 hover:text-white disabled:opacity-30 transition-colors"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                            </button>
                        </div>

                        {/* List */}
                        <div className="space-y-1 max-h-[50vh] overflow-y-auto pr-2 custom-scrollbar">
                            <AnimatePresence initial={false}>
                                {habits.map((habit, index) => (
                                    <motion.div
                                        key={habit.id}
                                        layout
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, height: 0, margin: 0 }}
                                        className="group flex items-center justify-between p-3 rounded-lg hover:bg-white/5 border border-transparent hover:border-white/5 transition-all"
                                    >
                                        {editingId === habit.id ? (
                                            <input
                                                autoFocus
                                                value={editName}
                                                onChange={e => setEditName(e.target.value)}
                                                onBlur={saveEdit}
                                                onKeyDown={e => e.key === 'Enter' && saveEdit()}
                                                className="bg-transparent text-white outline-none w-full font-medium"
                                            />
                                        ) : (
                                            <span className="font-medium text-gray-300 group-hover:text-white transition-colors">{habit.label}</span>
                                        )}

                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            {/* Reorder Up/Down - simple approach for now vs DnD */}
                                            <div className="flex flex-col mr-2">
                                                <button
                                                    onClick={() => moveHabit(index, -1)}
                                                    disabled={index === 0}
                                                    className="text-gray-600 hover:text-white disabled:opacity-0 transition-colors"
                                                >
                                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M18 15l-6-6-6 6" /></svg>
                                                </button>
                                                <button
                                                    onClick={() => moveHabit(index, 1)}
                                                    disabled={index === habits.length - 1}
                                                    className="text-gray-600 hover:text-white disabled:opacity-0 transition-colors"
                                                >
                                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
                                                </button>
                                            </div>

                                            {/* Edit */}
                                            <button
                                                onClick={() => startEdit(habit)}
                                                className="p-2 text-gray-500 hover:text-blue-400 hover:bg-blue-400/10 rounded-md transition-colors"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
                                            </button>

                                            {/* Delete */}
                                            <button
                                                onClick={() => deleteHabit(habit.id)}
                                                className="p-2 text-gray-500 hover:text-red-400 hover:bg-red-400/10 rounded-md transition-colors"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                                            </button>
                                        </div>
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};
