import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DayReflection } from '../types';

interface DayReflectionPanelProps {
    dateId: string;
    reflection: DayReflection | null | undefined;
    isToday: boolean;
    onSave: (wentWell: string, didntGoWell: string) => void;
}

/**
 * Day Reflection Panel — Optional day closure moment
 * 
 * Philosophy:
 * - Non-intrusive: Collapsed by default, expands on interaction
 * - Optional: No pressure to fill out
 * - Minimal: Just two simple prompts
 * - Gives days emotional endpoints, not just data
 */
export const DayReflectionPanel: React.FC<DayReflectionPanelProps> = ({
    dateId,
    reflection,
    isToday,
    onSave
}) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [wentWell, setWentWell] = useState('');
    const [didntGoWell, setDidntGoWell] = useState('');
    const [hasChanges, setHasChanges] = useState(false);

    // Sync with reflection data when it changes
    useEffect(() => {
        if (reflection) {
            setWentWell(reflection.went_well || '');
            setDidntGoWell(reflection.didnt_go_well || '');
        } else {
            setWentWell('');
            setDidntGoWell('');
        }
        setHasChanges(false);
    }, [reflection, dateId]);

    const handleChange = (field: 'wentWell' | 'didntGoWell', value: string) => {
        if (field === 'wentWell') setWentWell(value);
        else setDidntGoWell(value);
        setHasChanges(true);
    };

    const handleSave = () => {
        if (hasChanges) {
            onSave(wentWell, didntGoWell);
            setHasChanges(false);
        }
    };

    const handleBlur = () => {
        // Auto-save on blur if there are changes
        handleSave();
    };

    const hasContent = !!(reflection?.went_well || reflection?.didnt_go_well);

    // For past days, show read-only if there's content
    if (!isToday && !hasContent) {
        return null;
    }

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-10 mb-6"
        >
            {/* Collapsed State - Invitation */}
            {!isExpanded && (
                <motion.button
                    onClick={() => setIsExpanded(true)}
                    className="w-full group"
                    whileHover={{ scale: 1.005 }}
                    whileTap={{ scale: 0.995 }}
                >
                    <div className="relative overflow-hidden rounded-2xl border border-white/5 bg-white/[0.02] p-5 transition-all hover:border-white/10 hover:bg-white/[0.04]">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <span className="text-white/30 text-lg">🌙</span>
                                <div className="text-left">
                                    {hasContent ? (
                                        <>
                                            <span className="text-white/60 text-sm">
                                                Day Reflection
                                            </span>
                                            <p className="text-white/30 text-xs mt-0.5 truncate max-w-[280px]">
                                                {reflection?.went_well || reflection?.didnt_go_well}
                                            </p>
                                        </>
                                    ) : (
                                        <span className="text-white/40 text-sm">
                                            {isToday ? 'Reflect on today...' : 'No reflection'}
                                        </span>
                                    )}
                                </div>
                            </div>
                            <span className="text-white/20 text-xs font-mono uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">
                                {hasContent ? 'View' : 'Optional'}
                            </span>
                        </div>
                    </div>
                </motion.button>
            )}

            {/* Expanded State - Reflection Form */}
            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
                        className="overflow-hidden"
                    >
                        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 space-y-5">
                            {/* Header */}
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <span className="text-lg">🌙</span>
                                    <span className="text-white/70 text-sm font-medium">Day Reflection</span>
                                </div>
                                <button
                                    onClick={() => { handleSave(); setIsExpanded(false); }}
                                    className="text-xs text-white/40 hover:text-white/70 transition-colors font-mono uppercase tracking-widest"
                                >
                                    Close
                                </button>
                            </div>

                            {/* Prompts */}
                            <div className="space-y-4">
                                {/* What went well */}
                                <div>
                                    <label className="block text-[10px] font-mono text-white/30 uppercase tracking-widest mb-2">
                                        What went well today?
                                    </label>
                                    <textarea
                                        value={wentWell}
                                        onChange={(e) => handleChange('wentWell', e.target.value)}
                                        onBlur={handleBlur}
                                        disabled={!isToday}
                                        placeholder={isToday ? "A small win, a good moment..." : ""}
                                        rows={2}
                                        className="w-full bg-white/[0.03] border border-white/5 rounded-xl px-4 py-3 text-sm text-white/80 placeholder-white/20 resize-none focus:outline-none focus:border-white/15 transition-colors disabled:opacity-60"
                                    />
                                </div>

                                {/* What didn't go well */}
                                <div>
                                    <label className="block text-[10px] font-mono text-white/30 uppercase tracking-widest mb-2">
                                        What didn't?
                                    </label>
                                    <textarea
                                        value={didntGoWell}
                                        onChange={(e) => handleChange('didntGoWell', e.target.value)}
                                        onBlur={handleBlur}
                                        disabled={!isToday}
                                        placeholder={isToday ? "Something to improve tomorrow..." : ""}
                                        rows={2}
                                        className="w-full bg-white/[0.03] border border-white/5 rounded-xl px-4 py-3 text-sm text-white/80 placeholder-white/20 resize-none focus:outline-none focus:border-white/15 transition-colors disabled:opacity-60"
                                    />
                                </div>
                            </div>

                            {/* Save indicator */}
                            {hasChanges && isToday && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="text-[10px] font-mono text-amber-400/60 text-center"
                                >
                                    Unsaved changes • saves on blur
                                </motion.div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
};
