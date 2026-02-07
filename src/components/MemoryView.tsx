import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { format, subDays, eachDayOfInterval, startOfWeek, endOfWeek } from 'date-fns';
import clsx from 'clsx';

interface MemoryStats {
    tasksCompleted: number;
    habitsConsistency: number;
    notesCreated: number;
    currentStreak?: number;
    patterns?: string[];
}

interface MemoryViewProps {
    isOpen: boolean;
    onClose: () => void;
    onSelectDate: (dateId: string) => void;
    stats?: MemoryStats;
}

/**
 * Memory Mode - Read-only reflection view
 * 
 * Philosophy:
 * - Surfaces insights from existing data without AI
 * - Feels wise, not analytical
 * - Encourages reflection, not anxiety
 * - Includes data-driven patterns/observations
 */
export const MemoryView: React.FC<MemoryViewProps> = ({
    isOpen,
    onClose,
    onSelectDate,
    stats: propStats
}) => {
    const [memoryStats, setMemoryStats] = useState<MemoryStats>({
        tasksCompleted: 0,
        habitsConsistency: 0,
        notesCreated: 0,
        patterns: []
    });
    const [isExporting, setIsExporting] = useState(false);
    const [exportMessage, setExportMessage] = useState('');

    // Generate last 14 days for timeline
    const today = new Date();
    const twoWeeksAgo = subDays(today, 13);
    const days = eachDayOfInterval({ start: twoWeeksAgo, end: today });

    // Get current week for focus
    const weekStart = startOfWeek(today);
    const weekEnd = endOfWeek(today);
    const thisWeek = eachDayOfInterval({ start: weekStart, end: weekEnd });

    // Fetch real memory stats from backend when opened
    useEffect(() => {
        if (isOpen) {
            window.ipcRenderer.invoke('get-memory-stats').then((stats: MemoryStats) => {
                setMemoryStats(stats);
            }).catch((err: Error) => {
                console.error('Failed to load memory stats:', err);
                // Fall back to prop stats if available
                if (propStats) setMemoryStats(propStats);
            });
        }
    }, [isOpen, propStats]);

    // Export today's day summary
    const handleExportDay = async () => {
        setIsExporting(true);
        try {
            const todayId = format(today, 'yyyy-MM-dd');
            const markdown = await window.ipcRenderer.invoke('export-day-summary', todayId);
            if (markdown) {
                await navigator.clipboard.writeText(markdown);
                setExportMessage('Day summary copied to clipboard');
                setTimeout(() => setExportMessage(''), 3000);
            }
        } catch (err) {
            console.error('Export failed:', err);
            setExportMessage('Export failed');
            setTimeout(() => setExportMessage(''), 3000);
        }
        setIsExporting(false);
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
                    className="fixed inset-0 z-[60] bg-[#050505]/98 backdrop-blur-2xl overflow-y-auto"
                    style={{
                        // Signature moment: subtle sepia/warm tone for memory mode
                        filter: 'sepia(0.03) saturate(0.95)'
                    }}
                >
                    {/* Header */}
                    <div className="sticky top-0 z-10 bg-[#050505]/90 backdrop-blur-xl border-b border-white/5">
                        <div className="max-w-2xl mx-auto px-8 py-6 flex justify-between items-center">
                            <div>
                                <h1 className="text-2xl font-serif text-white">Memory</h1>
                                <p className="text-xs text-white/40 font-mono mt-1">Your journey, your growth</p>
                            </div>
                            <div className="flex items-center gap-3">
                                {/* Export Button */}
                                <button
                                    onClick={handleExportDay}
                                    disabled={isExporting}
                                    className="text-xs font-mono text-white/30 hover:text-white/60 transition-colors uppercase tracking-widest flex items-center gap-1.5 disabled:opacity-50"
                                    title="Export today's summary"
                                >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                        <polyline points="7 10 12 15 17 10" />
                                        <line x1="12" y1="15" x2="12" y2="3" />
                                    </svg>
                                    Export
                                </button>
                                <button
                                    onClick={onClose}
                                    className="text-xs font-mono text-white/40 hover:text-white transition-colors uppercase tracking-widest"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Export Toast */}
                    <AnimatePresence>
                        {exportMessage && (
                            <motion.div
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-white/10 border border-white/20 rounded-lg text-sm text-white/80 font-mono"
                            >
                                {exportMessage}
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <div className="max-w-2xl mx-auto px-8 py-8 space-y-12">
                        {/* This Week Summary */}
                        <section className="space-y-4">
                            <h2 className="text-xs font-mono text-white/40 uppercase tracking-widest">This Week</h2>
                            <div className="grid grid-cols-7 gap-2">
                                {thisWeek.map((day) => {
                                    const dateId = format(day, 'yyyy-MM-dd');
                                    const isToday = dateId === format(today, 'yyyy-MM-dd');
                                    const isPast = day < today && !isToday;

                                    return (
                                        <button
                                            key={dateId}
                                            onClick={() => onSelectDate(dateId)}
                                            className={clsx(
                                                "aspect-square rounded-xl border flex flex-col items-center justify-center transition-all",
                                                isToday
                                                    ? "bg-white/10 border-white/30 text-white"
                                                    : isPast
                                                        ? "bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:border-white/20"
                                                        : "bg-white/[0.02] border-white/5 text-white/30"
                                            )}
                                        >
                                            <span className="text-[10px] font-mono uppercase opacity-60">
                                                {format(day, 'EEE')}
                                            </span>
                                            <span className="text-lg font-light">
                                                {format(day, 'd')}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </section>

                        {/* Quiet Insights */}
                        <section className="space-y-4">
                            <h2 className="text-xs font-mono text-white/40 uppercase tracking-widest">Quiet Insights</h2>
                            <div className="grid grid-cols-2 gap-4">
                                <InsightCard
                                    label="Tasks Completed"
                                    value={memoryStats.tasksCompleted}
                                    subtitle="this month"
                                />
                                <InsightCard
                                    label="Habit Consistency"
                                    value={`${memoryStats.habitsConsistency}%`}
                                    subtitle="this week"
                                />
                                <InsightCard
                                    label="Notes Created"
                                    value={memoryStats.notesCreated}
                                    subtitle="total"
                                />
                                {memoryStats.currentStreak && memoryStats.currentStreak > 0 && (
                                    <InsightCard
                                        label="Current Streak"
                                        value={memoryStats.currentStreak}
                                        subtitle="days active"
                                        highlight
                                    />
                                )}
                            </div>
                        </section>

                        {/* Patterns & Observations - NEW */}
                        {memoryStats.patterns && memoryStats.patterns.length > 0 && (
                            <section className="space-y-4">
                                <h2 className="text-xs font-mono text-white/40 uppercase tracking-widest">
                                    Observations
                                    <span className="ml-2 text-white/20 normal-case">(from your data)</span>
                                </h2>
                                <div className="space-y-3">
                                    {memoryStats.patterns.map((pattern, index) => (
                                        <motion.div
                                            key={index}
                                            initial={{ opacity: 0, x: -10 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            transition={{ delay: index * 0.1 }}
                                            className="p-4 rounded-xl border border-white/5 bg-white/[0.02]"
                                        >
                                            <p className="text-sm text-white/60 leading-relaxed">
                                                <span className="text-white/30 mr-2">○</span>
                                                {pattern}
                                            </p>
                                        </motion.div>
                                    ))}
                                </div>
                                <p className="text-[10px] font-mono text-white/20 text-center pt-2">
                                    These are observations, not prescriptions.
                                </p>
                            </section>
                        )}

                        {/* Timeline */}
                        <section className="space-y-4">
                            <h2 className="text-xs font-mono text-white/40 uppercase tracking-widest">Last Two Weeks</h2>
                            <div className="space-y-1">
                                {days.slice().reverse().map((day) => {
                                    const dateId = format(day, 'yyyy-MM-dd');
                                    const isToday = dateId === format(today, 'yyyy-MM-dd');

                                    return (
                                        <motion.button
                                            key={dateId}
                                            onClick={() => onSelectDate(dateId)}
                                            whileHover={{ x: 4 }}
                                            className={clsx(
                                                "w-full flex items-center gap-4 px-4 py-3 rounded-xl border transition-all text-left",
                                                isToday
                                                    ? "bg-white/10 border-white/20"
                                                    : "bg-white/[0.02] border-white/5 hover:bg-white/5 hover:border-white/10"
                                            )}
                                        >
                                            <span className="text-xs font-mono text-white/40 w-20">
                                                {isToday ? 'Today' : format(day, 'EEE, MMM d')}
                                            </span>
                                            <div className="flex-1">
                                                <span className="text-sm text-white/60">
                                                    {isToday ? 'View current day' : 'View this day'}
                                                </span>
                                            </div>
                                            <span className="text-white/20">→</span>
                                        </motion.button>
                                    );
                                })}
                            </div>
                        </section>

                        {/* Return to Today - Signature grounding moment */}
                        <section className="text-center py-6">
                            <motion.button
                                onClick={() => {
                                    onSelectDate(format(today, 'yyyy-MM-dd'));
                                    onClose();
                                }}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                className="inline-flex items-center gap-2 px-6 py-3 bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 hover:border-white/20 rounded-full text-white/60 hover:text-white transition-all text-sm font-mono uppercase tracking-widest"
                            >
                                <span>↩</span>
                                <span>Return to Today</span>
                            </motion.button>
                        </section>

                        {/* Reflection quote */}
                        <section className="text-center py-8 border-t border-white/5">
                            <p className="text-sm text-white/30 italic font-serif">
                                "Small steps, consistently taken, lead to remarkable destinations."
                            </p>
                        </section>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

const InsightCard: React.FC<{
    label: string;
    value: number | string;
    subtitle: string;
    highlight?: boolean;
}> = ({ label, value, subtitle, highlight }) => (
    <div className={clsx(
        "p-5 rounded-xl border transition-all",
        highlight
            ? "bg-amber-500/5 border-amber-500/20"
            : "bg-white/[0.02] border-white/5"
    )}>
        <div className="text-xs font-mono text-white/40 uppercase tracking-widest mb-2">
            {label}
        </div>
        <div className={clsx(
            "text-3xl font-light mb-1",
            highlight ? "text-amber-400" : "text-white"
        )}>
            {value}
        </div>
        <div className="text-xs text-white/30">
            {subtitle}
        </div>
    </div>
);
