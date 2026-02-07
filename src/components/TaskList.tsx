import React, { useState } from 'react';
import { DailyTask } from '../types';
import { TaskItem } from './TaskItem';
import { AnimatePresence, motion } from 'framer-motion';
import clsx from 'clsx';

interface TaskListProps {
    tasks: DailyTask[];
    onAddTask: (text: string, priority: 1 | 2 | 3) => void;
    onToggleTask: (id: string) => void;
    onDeleteTask: (id: string) => void;
    readOnly?: boolean;
}

export const TaskList: React.FC<TaskListProps> = ({ tasks, onAddTask, onToggleTask, onDeleteTask, readOnly = false }) => {
    const [newTask, setNewTask] = useState('');
    const [priority, setPriority] = useState<1 | 2 | 3>(1);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && newTask.trim()) {
            onAddTask(newTask.trim(), priority);
            setNewTask('');
            setPriority(1); // Reset
        }
    };

    // Calculate Progress
    const total = tasks.length;
    const completed = tasks.filter(t => t.is_completed).length;
    const progress = total === 0 ? 0 : (completed / total) * 100;

    // Sorting: Incomplete First -> Priority DESC -> Created ASC
    // Completed last
    const sortedTasks = [...tasks].sort((a, b) => {
        if (a.is_completed !== b.is_completed) return a.is_completed ? 1 : -1;
        if (a.priority !== b.priority) return b.priority - a.priority;
        return a.created_at - b.created_at;
    });

    return (
        <div className="w-full max-w-2xl mx-auto mb-16 p-6 rounded-3xl bg-[#111] border border-white/10 shadow-2xl relative overflow-hidden">
            {/* Subtle glow */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-[100px] pointer-events-none -z-10" />

            <div className="mb-6">
                <div className="flex items-baseline justify-between mb-2">
                    <h3 className="font-bold text-lg tracking-tight text-white">The Work</h3>
                    <span className="text-xs font-mono text-gray-500">{completed} / {total}</span>
                </div>

                {/* Progress Bar */}
                <div className="h-1 w-full bg-white/10 rounded-full overflow-hidden">
                    <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.5, ease: "circOut" }}
                        className="h-full bg-white"
                    />
                </div>
            </div>

            <AnimatePresence initial={false} mode="popLayout">
                {sortedTasks.map((task) => (
                    <TaskItem
                        key={task.id}
                        task={task}
                        onToggle={onToggleTask}
                        onDelete={onDeleteTask}
                        readOnly={readOnly}
                    />
                ))}
            </AnimatePresence>

            {!readOnly && (
                <div className="mt-4 flex items-center pl-1 opacity-60 hover:opacity-100 transition-opacity">
                    <div className="mr-3 flex gap-1">
                        {[1, 2, 3].map(p => (
                            <button
                                key={p}
                                onClick={() => setPriority(p as 1 | 2 | 3)}
                                className={clsx(
                                    "w-2 h-2 rounded-full transition-all",
                                    priority === p
                                        ? (p === 3 ? "bg-red-500 scale-125" : p === 2 ? "bg-yellow-500 scale-125" : "bg-blue-400 scale-125")
                                        : "bg-gray-600 hover:bg-gray-400"
                                )}
                            />
                        ))}
                    </div>
                    <input
                        type="text"
                        value={newTask}
                        onChange={(e) => setNewTask(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Add a task..."
                        className="flex-grow font-mono bg-transparent outline-none placeholder-gray-500 text-white"
                    />
                    <span className="text-xs font-mono text-gray-500 mr-2 opacity-50">[ENTER]</span>
                </div>
            )}
        </div>
    );
};
