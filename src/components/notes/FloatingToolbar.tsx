import React, { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { ShapeType } from '../../types';

interface FloatingToolbarProps {
    x: number;
    y: number;
    zoom: number;
    blockType: 'text' | 'shape' | 'drawing';
    shapeType?: ShapeType;
    activeColor: string;
    penSize: number;
    onAction: (action: string) => void;
    onDelete: () => void;
}

const PRESET_COLORS = [
    '#ffffff', '#f87171', '#fb923c', '#facc15', '#4ade80', '#22d3ee', '#60a5fa', '#a78bfa', '#f472b6',
    '#000000', '#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
];

const PEN_SIZES = [2, 4, 6, 10, 16];

export const FloatingToolbar: React.FC<FloatingToolbarProps> = ({
    x,
    y,
    zoom,
    blockType,
    shapeType,
    activeColor,
    penSize,
    onAction,
    onDelete,
}) => {
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [showSizePicker, setShowSizePicker] = useState(false);

    const handleContainerClick = useCallback((e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
    }, []);

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            onClick={handleContainerClick}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            className="absolute z-[100] flex flex-col gap-2 pointer-events-auto"
            style={{
                left: x,
                top: y - (80 / zoom),
                transform: `scale(${1 / zoom})`,
                transformOrigin: 'bottom center',
            }}
        >
            {/* Main toolbar */}
            <div className="flex items-center gap-2 bg-[#1a1a1a]/95 backdrop-blur-xl border border-white/20 rounded-2xl p-2 shadow-2xl">
                {blockType === 'text' && (
                    <div className="flex gap-1">
                        <ToolbarBtn onClick={() => onAction('bold')} label="B" className="font-bold" />
                        <ToolbarBtn onClick={() => onAction('italic')} label="I" className="italic" />
                        <ToolbarBtn onClick={() => onAction('underline')} label="U" className="underline" />
                    </div>
                )}

                {blockType === 'shape' && (
                    <div className="flex gap-1">
                        <ToolbarBtn onClick={() => onAction('shape:rect')} label="▢" active={shapeType === 'rect'} />
                        <ToolbarBtn onClick={() => onAction('shape:rounded-rect')} label="▢" active={shapeType === 'rounded-rect'} className="rounded-lg" />
                        <ToolbarBtn onClick={() => onAction('shape:circle')} label="○" active={shapeType === 'circle'} />
                        <ToolbarBtn onClick={() => onAction('shape:ellipse')} label="⬭" active={shapeType === 'ellipse'} />
                    </div>
                )}

                {blockType === 'drawing' && (
                    <div className="flex gap-1 items-center">
                        <button
                            onClick={(e) => { e.stopPropagation(); setShowSizePicker(!showSizePicker); }}
                            onPointerDown={(e) => e.stopPropagation()}
                            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-white/80"
                        >
                            <div
                                className="rounded-full bg-current"
                                style={{ width: Math.min(penSize, 16), height: Math.min(penSize, 16) }}
                            />
                        </button>
                    </div>
                )}

                {/* Divider */}
                <div className="w-px h-6 bg-white/20" />

                {/* Color button */}
                <button
                    onClick={(e) => { e.stopPropagation(); setShowColorPicker(!showColorPicker); }}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="w-7 h-7 rounded-full border-2 border-white/40 hover:border-white/80 transition-all hover:scale-110 shadow-lg"
                    style={{ backgroundColor: activeColor }}
                />

                {/* Divider */}
                <div className="w-px h-6 bg-white/20" />

                {/* Delete */}
                <ToolbarBtn
                    onClick={onDelete}
                    label="🗑"
                    className="hover:bg-red-500/20 hover:text-red-400"
                />
            </div>

            {/* Color picker popup */}
            {showColorPicker && (
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-[#1a1a1a]/95 backdrop-blur-xl border border-white/20 rounded-xl p-3 shadow-2xl"
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                >
                    <div className="grid grid-cols-9 gap-1.5">
                        {PRESET_COLORS.map((color) => (
                            <button
                                key={color}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onAction(`color:${color}`);
                                    setShowColorPicker(false);
                                }}
                                onPointerDown={(e) => e.stopPropagation()}
                                className={clsx(
                                    "w-6 h-6 rounded-full border-2 transition-all hover:scale-125",
                                    activeColor === color ? "border-white ring-2 ring-white/50" : "border-white/30 hover:border-white/60"
                                )}
                                style={{ backgroundColor: color }}
                            />
                        ))}
                    </div>
                    {/* Custom color input */}
                    <div className="mt-2 pt-2 border-t border-white/10 flex items-center gap-2">
                        <input
                            type="color"
                            value={activeColor}
                            onChange={(e) => {
                                onAction(`color:${e.target.value}`);
                            }}
                            onClick={(e) => e.stopPropagation()}
                            onPointerDown={(e) => e.stopPropagation()}
                            className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                        />
                        <span className="text-xs text-white/50 font-mono">{activeColor.toUpperCase()}</span>
                    </div>
                </motion.div>
            )}

            {/* Pen size picker popup */}
            {showSizePicker && (
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-[#1a1a1a]/95 backdrop-blur-xl border border-white/20 rounded-xl p-3 shadow-2xl"
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                >
                    <div className="flex gap-2 items-center">
                        {PEN_SIZES.map((size) => (
                            <button
                                key={size}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onAction(`pensize:${size}`);
                                    setShowSizePicker(false);
                                }}
                                onPointerDown={(e) => e.stopPropagation()}
                                className={clsx(
                                    "w-10 h-10 rounded-lg flex items-center justify-center transition-all",
                                    penSize === size ? "bg-white/20 ring-2 ring-white/50" : "hover:bg-white/10"
                                )}
                            >
                                <div
                                    className="rounded-full bg-white"
                                    style={{ width: size, height: size }}
                                />
                            </button>
                        ))}
                    </div>
                </motion.div>
            )}
        </motion.div>
    );
};

interface ToolbarBtnProps {
    onClick: () => void;
    label: string;
    className?: string;
    active?: boolean;
}

const ToolbarBtn: React.FC<ToolbarBtnProps> = ({ onClick, label, className, active }) => (
    <button
        onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onClick();
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        className={clsx(
            "w-8 h-8 flex items-center justify-center rounded-lg transition-all text-sm",
            active ? "bg-white text-black shadow-lg" : "text-white/80 hover:bg-white/10",
            className
        )}
    >
        {label}
    </button>
);
