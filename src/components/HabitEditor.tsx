import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HabitCompletionStatus } from '../types';
import { useDayStore } from '../store/useDayStore';

interface HabitEditorProps {
    habit: HabitCompletionStatus | null;
    onClose: () => void;
}

const ICONS = ['🌞', '💧', '🏃', '🧘', '📚', '💊', '🍳', '🧹', '🎨', '💻', '🌙', '🏋️', '🍎', '💰', '🧠'];

export const HabitEditor: React.FC<HabitEditorProps> = ({ habit, onClose }) => {
    const { createHabit, updateHabit, deleteHabit } = useDayStore();
    const [label, setLabel] = useState('');
    const [icon, setIcon] = useState('');
    const [description, setDescription] = useState('');

    useEffect(() => {
        if (habit) {
            setLabel(habit.id === 'new' ? '' : habit.label);
            setIcon(habit.icon || '✨');
            setDescription(habit.description || '');
        }
    }, [habit]);

    const handleSave = () => {
        if (!label.trim()) return;

        if (habit?.id === 'new') {
            createHabit(label, icon, description);
        } else if (habit) {
            updateHabit(habit.id, label, icon, description);
        }
        onClose();
    };

    const handleDelete = () => {
        if (habit && habit.id !== 'new') {
            if (confirm("Delete this habit?")) {
                deleteHabit(habit.id);
                onClose();
            }
        }
    };

    return (
        <AnimatePresence>
            {habit && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm"
                    />
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: 20 }}
                        className="fixed z-[90] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] bg-[#1a1a1a] border border-white/10 rounded-2xl p-6 shadow-2xl"
                    >
                        <h3 className="text-white font-bold mb-4 uppercase tracking-widest text-xs">
                            {habit.id === 'new' ? 'New Habit' : 'Edit Habit'}
                        </h3>

                        <div className="mb-4">
                            <label className="text-[10px] text-gray-500 uppercase font-mono mb-2 block">Name</label>
                            <input
                                autoFocus
                                value={label}
                                onChange={e => setLabel(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handleSave()}
                                className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white outline-none focus:border-white/30"
                                placeholder="e.g. Morning Jog"
                            />
                        </div>

                        <div className="mb-4">
                            <label className="text-[10px] text-gray-500 uppercase font-mono mb-2 block">Icon</label>
                            <div className="grid grid-cols-5 gap-2">
                                {ICONS.map(i => (
                                    <button
                                        key={i}
                                        onClick={() => setIcon(i)}
                                        className={`p-2 rounded text-lg hover:bg-white/10 transition-colors ${icon === i ? 'bg-white/20' : ''}`}
                                    >
                                        {i}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Description Field - Personal Meaning */}
                        <div className="mb-6">
                            <label className="text-[10px] text-gray-500 uppercase font-mono mb-2 block">
                                Why this habit? <span className="text-white/30">(optional)</span>
                            </label>
                            <input
                                value={description}
                                onChange={e => setDescription(e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-lg p-3 text-white/80 text-sm outline-none focus:border-white/30"
                                placeholder="e.g. To feel energized & clear-headed"
                                maxLength={100}
                            />
                            <p className="text-[9px] text-white/20 mt-1 font-mono">
                                A one-line reminder of why this matters to you
                            </p>
                        </div>

                        <div className="flex gap-2">
                            {habit.id !== 'new' && (
                                <button onClick={handleDelete} className="px-4 py-2 text-red-400 hover:bg-red-400/10 rounded-lg transition-colors text-sm font-medium">
                                    Delete
                                </button>
                            )}
                            <div className="flex-grow" />
                            <button onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white transition-colors text-sm">
                                Cancel
                            </button>
                            <button onClick={handleSave} disabled={!label.trim()} className="px-4 py-2 bg-white text-black font-bold rounded-lg hover:bg-gray-200 transition-colors text-sm disabled:opacity-50">
                                Save
                            </button>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};
