import React, { useState } from 'react';
import { DateRange } from '../types';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';

interface RangeTaskSectionProps {
    range: DateRange;
    onAddTask: (rangeId: string, content: string) => void;
    onToggleTask: (taskId: string) => void;
}

export const RangeTaskSection: React.FC<RangeTaskSectionProps> = ({ range, onAddTask, onToggleTask }) => {
    const [newTask, setNewTask] = useState('');

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && newTask.trim()) {
            onAddTask(range.id, newTask.trim());
            setNewTask('');
        }
    };

    return (
        <div className="w-full max-w-2xl mx-auto mb-8 p-6 rounded-2xl bg-blue-500/5 border border-blue-500/10 backdrop-blur-md shadow-lg">
            <div className="mb-4 border-b border-blue-500/20 pb-2 flex justify-between items-center">
                <h3 className="font-mono text-xs uppercase tracking-widest text-blue-300">
                    {range.label}
                </h3>
                <span className="text-[10px] text-blue-400/50 font-mono">LONG TERM</span>
            </div>

            <div className="space-y-1">
                <AnimatePresence initial={false}>
                    {range.tasks?.map((task) => (
                        <motion.div
                            key={task.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="group flex items-center py-2 px-2 hover:bg-blue-500/5 transition-colors rounded"
                        >
                            <div
                                onClick={() => onToggleTask(task.id)}
                                className={clsx(
                                    "w-4 h-4 border mr-3 flex items-center justify-center cursor-pointer transition-colors duration-200 rounded-sm",
                                    task.is_completed ? "bg-blue-400 border-blue-400" : "border-blue-400/50 bg-transparent"
                                )}
                            >
                                {task.is_completed && <div className="w-1.5 h-1.5 bg-black" />}
                            </div>

                            <span
                                className={clsx(
                                    "flex-grow font-mono text-sm transition-all duration-300",
                                    task.is_completed ? "text-blue-300/50 line-through" : "text-blue-100"
                                )}
                            >
                                {task.content}
                            </span>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>

            <div className="mt-3 flex items-center pl-1 opacity-60 hover:opacity-100 transition-opacity">
                <span className="text-blue-400 mr-2 text-xs">›</span>
                <input
                    type="text"
                    value={newTask}
                    onChange={(e) => setNewTask(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={`Add task to ${range.label}...`}
                    className="flex-grow font-mono text-xs bg-transparent outline-none placeholder-blue-300/30 text-blue-200"
                />
            </div>
        </div>
    );
};
