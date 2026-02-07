import React from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';

interface HabitBlockProps {
    label: string;
    isCompleted: boolean;
    onToggle: () => void;
}

export const HabitBlock: React.FC<HabitBlockProps> = ({ label, isCompleted, onToggle }) => {
    return (
        <motion.div
            onClick={onToggle}
            whileHover={{ scale: 1.02, backgroundColor: isCompleted ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.1)' }}
            whileTap={{ scale: 0.95 }}
            initial={false}
            animate={{
                backgroundColor: isCompleted ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.03)',
                color: isCompleted ? '#000' : 'rgba(255, 255, 255, 0.6)',
                borderColor: isCompleted ? 'rgba(255,255,255,1)' : 'rgba(255, 255, 255, 0.1)',
                boxShadow: isCompleted ? '0 0 20px rgba(255,255,255,0.3)' : 'none'
            }}
            className={clsx(
                'cursor-pointer select-none border px-4 py-4 text-center transition-all duration-300',
                'font-mono text-xs font-bold uppercase tracking-wider backdrop-blur-sm rounded-lg',
                'flex items-center justify-center h-24'
            )}
        >
            {label}
        </motion.div>
    );
};
