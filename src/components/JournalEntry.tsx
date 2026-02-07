import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { format } from 'date-fns';

interface JournalEntryProps {
    content: string;
    onUpdate: (content: string) => void;
    readOnly?: boolean;
}

export const JournalEntry: React.FC<JournalEntryProps> = ({ content, onUpdate, readOnly = false }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    // Auto-resize textarea
    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.style.height = 'auto';
            textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
        }
    }, [content, isExpanded]);

    if (readOnly) {
        return (
            <div className="w-full h-32 rounded-2xl bg-white/5 border border-white/10 p-6 flex flex-col justify-between hover:bg-white/10 transition-colors group cursor-pointer relative overflow-hidden">
                <div className="text-gray-400 text-sm leading-relaxed line-clamp-3 font-serif">
                    {content || "No journal entry for this day..."}
                </div>
                <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />
            </div>
        );
    }

    return (
        <>
            <motion.div
                layoutId="journal-container"
                onClick={() => !isExpanded && setIsExpanded(true)}
                className={clsx(
                    "w-full max-w-2xl mx-auto border-t border-white/10 pt-8 cursor-text transition-all duration-500",
                    isExpanded ? "fixed inset-0 z-50 bg-[#0c0c0c]/90 backdrop-blur-2xl p-12 max-w-none cursor-auto overflow-y-auto" : "relative hover:bg-white/5 rounded-xl p-4 -mx-4"
                )}
            >
                <motion.div
                    layout
                    className={clsx("max-w-3xl mx-auto h-full flex flex-col", isExpanded && "h-full")}
                >
                    {isExpanded && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="mb-8 flex justify-between items-center"
                        >
                            <div className="text-xs font-mono text-gray-400 uppercase tracking-widest">
                                {format(new Date(), 'MMMM do')} &middot; Journal
                            </div>
                            <button
                                onClick={(e) => { e.stopPropagation(); setIsExpanded(false); }}
                                className="text-xs font-mono hover:text-white transition-colors"
                            >
                                [CLOSE]
                            </button>
                        </motion.div>
                    )}

                    {!isExpanded && (
                        <div className="mb-4 font-mono text-xs uppercase tracking-widest text-gray-500 pointer-events-none">
                            Journal
                        </div>
                    )}

                    <textarea
                        ref={textareaRef}
                        value={content}
                        onChange={(e) => onUpdate(e.target.value)}
                        placeholder="Reflection..."
                        className={clsx(
                            "w-full bg-transparent resize-none outline-none font-serif text-gray-200 placeholder-gray-600",
                            isExpanded ? "text-xl leading-relaxed h-full" : "text-lg h-24 overflow-hidden pointer-events-none"
                        )}
                        autoFocus={isExpanded}
                    />
                </motion.div>
            </motion.div>

            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/60 z-40 backdrop-blur-sm"
                    />
                )}
            </AnimatePresence>
        </>
    );
};
