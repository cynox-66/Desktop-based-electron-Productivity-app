import React from 'react';
import { HabitCompletionStatus } from '../types';
import { HabitBlock } from './HabitBlock';
import { motion } from 'framer-motion';

interface HabitFoundationProps {
    habits: HabitCompletionStatus[];
    onToggleHabit: (id: string) => void;
    readOnly?: boolean;
}

export const HabitFoundation: React.FC<HabitFoundationProps> = ({ habits, onToggleHabit, readOnly = false }) => {
    const allCompleted = habits.length > 0 && habits.every(h => h.is_completed);

    return (
        <div className="relative w-full max-w-2xl mx-auto mb-12">
            {/* The "Foundation Line" - Appears when all are done */}
            <motion.div
                className="absolute top-1/2 left-0 w-full h-0.5 bg-white/50 -z-10 blur-[1px]"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: allCompleted ? 1 : 0 }}
                transition={{ duration: 0.5, ease: "circOut" }}
            />

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 rounded-2xl bg-white/5 border border-white/5 backdrop-blur-md shadow-2xl">
                {habits.map((habit) => (
                    <HabitBlock
                        key={habit.id}
                        label={habit.label}
                        isCompleted={habit.is_completed}
                        onToggle={() => !readOnly && onToggleHabit(habit.id)}
                    />
                ))}
            </div>
        </div>
    );
};
