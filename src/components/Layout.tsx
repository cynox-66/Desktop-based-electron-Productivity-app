import React from 'react';
import DarkVeil from './DarkVeil';
import { motion } from 'framer-motion';
import clsx from 'clsx';

type AppMode = 'day' | 'mind' | 'memory';

interface LayoutProps {
    children: React.ReactNode;
    mode?: AppMode;
    onModeChange?: (mode: AppMode) => void;
    onQuickThought?: () => void;
}

/**
 * Mode icon button - refined for subtlety
 * Consistent stroke-based iconography
 */
const ModeIcon: React.FC<{
    mode: AppMode;
    activeMode?: AppMode;
    onClick: () => void;
}> = ({ mode, activeMode, onClick }) => {
    const isActive = mode === activeMode;

    // Consistent stroke-based icons (matching Thunder icon style)
    const icons: Record<AppMode, React.ReactNode> = {
        day: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="5" />
                <line x1="12" y1="1" x2="12" y2="3" />
                <line x1="12" y1="21" x2="12" y2="23" />
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
                <line x1="1" y1="12" x2="3" y2="12" />
                <line x1="21" y1="12" x2="23" y2="12" />
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
        ),
        mind: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                <polyline points="3.27,6.96 12,12.01 20.73,6.96" />
                <line x1="12" y1="22.08" x2="12" y2="12" />
            </svg>
        ),
        memory: (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
            </svg>
        ),
    };

    const labels: Record<AppMode, string> = {
        day: 'Day',
        mind: 'Mind',
        memory: 'Memory',
    };

    return (
        <motion.button
            onClick={onClick}
            initial={false}
            animate={{
                opacity: isActive ? 1 : 0.4,
                scale: isActive ? 1 : 0.95,
            }}
            whileHover={{
                opacity: isActive ? 1 : 0.7,
                scale: 1,
            }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className={clsx(
                "relative flex items-center justify-center w-9 h-9 rounded-xl transition-colors",
                isActive
                    ? "text-white/90 bg-white/[0.08]"
                    : "text-white/40 hover:bg-white/[0.04]"
            )}
            title={labels[mode]}
        >
            {/* Subtle active indicator */}
            {isActive && (
                <motion.div
                    layoutId="mode-active"
                    className="absolute inset-0 rounded-xl border border-white/10 bg-white/[0.03]"
                    transition={{ type: "spring", bounce: 0.15, duration: 0.4 }}
                />
            )}
            <span className="relative z-10">{icons[mode]}</span>
        </motion.button>
    );
};

export const Layout: React.FC<LayoutProps> = ({ children, mode = 'day', onModeChange, onQuickThought }) => {
    return (
        <div className="min-h-screen w-full bg-[#0a0a0a] text-[#f0f0f0] flex flex-col font-sans selection:bg-white/20 relative overflow-x-hidden">
            {/* Subtle noise texture overlay */}
            <div
                className="fixed inset-0 pointer-events-none z-[1] opacity-[0.012]"
                style={{
                    backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)'/%3E%3C/svg%3E")`,
                }}
            />

            {/* Background Layer - Full bleed */}
            <div className="fixed inset-0 z-0 opacity-30 mix-blend-screen pointer-events-none">
                <DarkVeil
                    hueShift={10}
                    noiseIntensity={0.15}
                    scanlineIntensity={0.08}
                    speed={0.15}
                />
            </div>

            {/* Right-side Control Rail */}
            {onModeChange && (
                <motion.div
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3, duration: 0.4 }}
                    className="fixed right-4 md:right-6 top-1/2 -translate-y-1/2 z-50 flex flex-col items-center gap-3"
                >
                    {/* Mode Switcher */}
                    <div className="flex flex-col gap-1 p-1.5 rounded-2xl bg-black/20 backdrop-blur-md border border-white/[0.04]">
                        <ModeIcon mode="day" activeMode={mode} onClick={() => onModeChange('day')} />
                        <ModeIcon mode="mind" activeMode={mode} onClick={() => onModeChange('mind')} />
                        <ModeIcon mode="memory" activeMode={mode} onClick={() => onModeChange('memory')} />
                    </div>

                    {/* Spacer */}
                    <div className="w-px h-4 bg-white/[0.06]" />

                    {/* Quick Thought Button */}
                    {onQuickThought && (
                        <motion.button
                            onClick={onQuickThought}
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400/70 hover:text-amber-400 hover:bg-amber-500/15 transition-colors"
                            title="Quick Thought (⌘⇧N)"
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                            </svg>
                        </motion.button>
                    )}
                </motion.div>
            )}

            {/* Content Layer - Full width, centered content */}
            <main className="flex-grow w-full max-w-3xl mx-auto px-6 md:px-12 py-12 relative z-10">
                {children}
            </main>
        </div>
    );
};

export type { AppMode };
