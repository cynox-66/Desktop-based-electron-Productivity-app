import React from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';

interface QuickThoughtButtonProps {
    onClick: () => void;
    className?: string;
}

/**
 * Floating Quick Thought capture button
 * Signature interaction for instant note capture
 */
export const QuickThoughtButton: React.FC<QuickThoughtButtonProps> = ({ onClick, className }) => {
    return (
        <motion.button
            onClick={onClick}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className={clsx(
                "fixed bottom-8 right-8 z-50",
                "w-14 h-14 rounded-2xl",
                "bg-gradient-to-br from-amber-500/20 to-orange-500/20",
                "border border-amber-500/30",
                "backdrop-blur-xl",
                "flex items-center justify-center",
                "text-amber-400 hover:text-amber-300",
                "shadow-lg shadow-amber-500/10 hover:shadow-amber-500/20",
                "transition-all duration-300",
                "group",
                className
            )}
            title="Quick Thought (⌘+Shift+N)"
        >
            {/* Icon */}
            <span className="text-2xl group-hover:scale-110 transition-transform">⚡</span>

            {/* Tooltip */}
            <motion.div
                initial={{ opacity: 0, x: 10 }}
                whileHover={{ opacity: 1, x: 0 }}
                className="absolute right-full mr-3 px-3 py-2 bg-black/80 backdrop-blur-md rounded-lg border border-white/10 text-xs text-white/80 whitespace-nowrap pointer-events-none"
            >
                Quick Thought
                <span className="ml-2 text-white/40 font-mono">⌘⇧N</span>
            </motion.div>
        </motion.button>
    );
};
