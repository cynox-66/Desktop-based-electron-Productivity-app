import React, { useState } from 'react';
import { DailyTask } from '../types';
import clsx from 'clsx';
import { motion } from 'framer-motion';

interface TaskItemProps {
    task: DailyTask;
    onToggle: (id: string) => void;
    onDelete: (id: string) => void;
    readOnly?: boolean;
}

export const TaskItem: React.FC<TaskItemProps> = ({ task, onToggle, onDelete, readOnly = false }) => {
    const [isHovered, setIsHovered] = useState(false);

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0, marginTop: 0, marginBottom: 0 }}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="group flex items-start py-3 px-3 hover:bg-white/5 transition-colors rounded-xl mb-2 relative"
        >
            {/* Priority Indicator */}
            {task.priority > 1 && !task.is_completed && (
                <div className={clsx(
                    "absolute left-0 top-1/2 -translate-y-1/2 w-1 h-3/4 rounded-r-sm",
                    task.priority === 3 ? "bg-red-500/50" : "bg-yellow-500/50"
                )} />
            )}

            <div
                onClick={() => !readOnly && onToggle(task.id)}
                className={clsx(
                    "mt-1 w-5 h-5 border rounded flex items-center justify-center cursor-pointer transition-all duration-300 shrink-0 mr-4",
                    task.is_completed ? "bg-white border-white scale-100" : "border-white/30 hover:border-white scale-90 hover:scale-100"
                )}
            >
                {task.is_completed && (
                    <motion.svg
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        className="w-3.5 h-3.5 text-black"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <polyline points="20 6 9 17 4 12"></polyline>
                    </motion.svg>
                )}
            </div>

            <span
                className={clsx(
                    "flex-grow font-medium text-[15px] leading-relaxed transition-all duration-300 pt-0.5 select-text",
                    task.is_completed ? "text-gray-500/50 line-through" : "text-gray-100"
                )}
            >
                {task.content}
            </span>

            {!readOnly && (
                <button
                    onClick={() => onDelete(task.id)}
                    className={clsx(
                        "text-gray-500 hover:text-red-400 p-2 opacity-0 -mr-2 transition-all",
                        isHovered ? "opacity-100 translate-x-0" : "opacity-0 translate-x-2"
                    )}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
                </button>
            )}
        </motion.div>
    );
};
