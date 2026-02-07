import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HabitCompletionStatus } from '../types';
import clsx from 'clsx';
import { HabitEditor } from './HabitEditor';

interface HabitRailProps {
    habits: HabitCompletionStatus[];
    onToggle: (id: string) => void;
}

/**
 * Get streak glow intensity based on consecutive days
 * 3+ days = subtle glow, 7+ days = stronger glow
 */
const getStreakGlow = (streak?: number): string => {
    if (!streak || streak < 3) return '';
    if (streak >= 7) return 'shadow-[0_0_20px_rgba(251,191,36,0.4)]';  // Warm golden glow
    return 'shadow-[0_0_12px_rgba(251,191,36,0.2)]';  // Subtle warm glow
};

/**
 * Get streak indicator opacity
 */
const getStreakIndicator = (streak?: number): { show: boolean; intense: boolean } => {
    if (!streak || streak < 3) return { show: false, intense: false };
    return { show: true, intense: streak >= 7 };
};

export const HabitRail: React.FC<HabitRailProps> = ({ habits, onToggle }) => {
    const [editingHabit, setEditingHabit] = useState<HabitCompletionStatus | null>(null);
    const [hoveredHabitId, setHoveredHabitId] = useState<string | null>(null);

    return (
        <div className="relative w-full max-w-4xl mx-auto mb-12">

            {/* Horizontal Scroll Rail */}
            <div className="flex gap-4 overflow-x-auto pb-6 pt-2 px-4 no-scrollbar items-center justify-start md:justify-center">
                <AnimatePresence>
                    {habits.map((habit) => {
                        const streakGlow = getStreakGlow(habit.streak);
                        const streakInfo = getStreakIndicator(habit.streak);
                        const isHovered = hoveredHabitId === habit.id;

                        return (
                            <motion.button
                                key={habit.id}
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{
                                    opacity: habit.is_completed ? 1 : 0.7,
                                    scale: 1
                                }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                onClick={() => onToggle(habit.id)}
                                onContextMenu={(e) => {
                                    e.preventDefault();
                                    setEditingHabit(habit);
                                }}
                                onMouseEnter={() => setHoveredHabitId(habit.id)}
                                onMouseLeave={() => setHoveredHabitId(null)}
                                className={clsx(
                                    "relative flex items-center gap-3 px-5 py-3 rounded-full border transition-all duration-500 backdrop-blur-md group shrink-0",
                                    habit.is_completed
                                        ? `bg-white text-black border-white ${streakGlow}`
                                        : "bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:border-white/20 hover:text-white"
                                )}
                            >
                                {/* Streak indicator - visible only on hover */}
                                {streakInfo.show && isHovered && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 5 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: 5 }}
                                        className={clsx(
                                            "absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-1 rounded-full text-[10px] font-mono whitespace-nowrap",
                                            streakInfo.intense
                                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                                : "bg-white/10 text-white/60 border border-white/10"
                                        )}
                                    >
                                        {habit.streak} days
                                    </motion.div>
                                )}

                                {/* Description tooltip - visible on hover when description exists */}
                                {habit.description && isHovered && !streakInfo.show && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 5 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: 5 }}
                                        className="absolute -top-9 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg bg-black/80 border border-white/10 text-[10px] text-white/70 whitespace-nowrap max-w-[200px] truncate backdrop-blur-sm"
                                    >
                                        {habit.description}
                                    </motion.div>
                                )}

                                {/* Streak ring indicator */}
                                {streakInfo.show && (
                                    <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        className={clsx(
                                            "absolute inset-0 rounded-full pointer-events-none",
                                            streakInfo.intense
                                                ? "ring-2 ring-amber-400/40 ring-offset-1 ring-offset-transparent"
                                                : "ring-1 ring-amber-400/20"
                                        )}
                                    />
                                )}

                                <span className={clsx(
                                    "text-xl transition-all duration-300",
                                    habit.is_completed
                                        ? "filter-none"
                                        : "filter grayscale group-hover:grayscale-0"
                                )}>
                                    {habit.icon || '✨'}
                                </span>
                                <span className={clsx(
                                    "font-medium text-sm tracking-wide transition-all",
                                    habit.is_completed ? "font-semibold" : ""
                                )}>
                                    {habit.label}
                                </span>
                            </motion.button>
                        );
                    })}

                    {/* Add Button */}
                    <motion.button
                        layout
                        onClick={() => setEditingHabit({ id: 'new', label: '', icon: '🌟', position: 999, is_completed: false } as any)}
                        className="flex items-center justify-center w-10 h-10 rounded-full bg-white/5 border border-white/10 text-white/40 hover:bg-white/10 hover:text-white/70 hover:border-white/20 transition-all shrink-0"
                        title="Add Habit"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                    </motion.button>
                </AnimatePresence>
            </div>

            {/* Editor Modal */}
            <HabitEditor
                habit={editingHabit}
                onClose={() => setEditingHabit(null)}
            />
        </div>
    );
};
