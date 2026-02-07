import React, { useState, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import clsx from 'clsx';
import { Block } from '../../../types';

type ResizeHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

interface InteractableBlockProps {
    block: Block;
    isSelected: boolean;
    isEraserMode: boolean;
    zoom: number;
    onSelect: () => void;
    onUpdate: (updates: Partial<Block>) => void;
    onCommit: () => void;
    onErase: () => void;
    children: React.ReactNode;
}

const HANDLE_SIZE = 10;
const MIN_SIZE = 40;

export const InteractableBlock: React.FC<InteractableBlockProps> = ({
    block,
    isSelected,
    isEraserMode,
    zoom,
    onSelect,
    onUpdate,
    onCommit,
    onErase,
    children,
}) => {
    const [isDragging, setIsDragging] = useState(false);
    const [activeHandle, setActiveHandle] = useState<ResizeHandle | null>(null);
    const [isHovered, setIsHovered] = useState(false);
    const startRef = useRef({ x: 0, y: 0, bx: 0, by: 0, bw: 0, bh: 0 });

    // Pointer down on drag handle (top bar)
    const handleDragStart = useCallback((e: React.PointerEvent) => {
        e.stopPropagation();
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        setIsDragging(true);
        startRef.current = {
            x: e.clientX,
            y: e.clientY,
            bx: block.x,
            by: block.y,
            bw: block.width,
            bh: block.height,
        };
    }, [block]);

    // Pointer down on resize handle
    const handleResizeStart = useCallback((e: React.PointerEvent, handle: ResizeHandle) => {
        e.stopPropagation();
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        setActiveHandle(handle);
        startRef.current = {
            x: e.clientX,
            y: e.clientY,
            bx: block.x,
            by: block.y,
            bw: block.width,
            bh: block.height,
        };
    }, [block]);

    // Pointer move
    const handlePointerMove = useCallback((e: React.PointerEvent) => {
        const dx = (e.clientX - startRef.current.x) / zoom;
        const dy = (e.clientY - startRef.current.y) / zoom;

        if (isDragging) {
            onUpdate({
                x: startRef.current.bx + dx,
                y: startRef.current.by + dy,
            });
        } else if (activeHandle) {
            let newX = startRef.current.bx;
            let newY = startRef.current.by;
            let newW = startRef.current.bw;
            let newH = startRef.current.bh;

            // Handle resize based on which handle is active
            if (activeHandle.includes('e')) {
                newW = Math.max(MIN_SIZE, startRef.current.bw + dx);
            }
            if (activeHandle.includes('w')) {
                const widthChange = Math.min(dx, startRef.current.bw - MIN_SIZE);
                newX = startRef.current.bx + widthChange;
                newW = startRef.current.bw - widthChange;
            }
            if (activeHandle.includes('s')) {
                newH = Math.max(MIN_SIZE, startRef.current.bh + dy);
            }
            if (activeHandle.includes('n')) {
                const heightChange = Math.min(dy, startRef.current.bh - MIN_SIZE);
                newY = startRef.current.by + heightChange;
                newH = startRef.current.bh - heightChange;
            }

            onUpdate({ x: newX, y: newY, width: newW, height: newH });
        }
    }, [isDragging, activeHandle, zoom, onUpdate]);

    // Pointer up
    const handlePointerUp = useCallback(() => {
        if (isDragging || activeHandle) {
            setIsDragging(false);
            setActiveHandle(null);
            onCommit();
        }
    }, [isDragging, activeHandle, onCommit]);

    // Resize handles configuration
    const handles: { id: ResizeHandle; style: React.CSSProperties; cursor: string }[] = [
        { id: 'n', style: { top: -HANDLE_SIZE / 2, left: '50%', transform: 'translateX(-50%)' }, cursor: 'ns-resize' },
        { id: 's', style: { bottom: -HANDLE_SIZE / 2, left: '50%', transform: 'translateX(-50%)' }, cursor: 'ns-resize' },
        { id: 'e', style: { right: -HANDLE_SIZE / 2, top: '50%', transform: 'translateY(-50%)' }, cursor: 'ew-resize' },
        { id: 'w', style: { left: -HANDLE_SIZE / 2, top: '50%', transform: 'translateY(-50%)' }, cursor: 'ew-resize' },
        { id: 'ne', style: { top: -HANDLE_SIZE / 2, right: -HANDLE_SIZE / 2 }, cursor: 'nesw-resize' },
        { id: 'nw', style: { top: -HANDLE_SIZE / 2, left: -HANDLE_SIZE / 2 }, cursor: 'nwse-resize' },
        { id: 'se', style: { bottom: -HANDLE_SIZE / 2, right: -HANDLE_SIZE / 2 }, cursor: 'nwse-resize' },
        { id: 'sw', style: { bottom: -HANDLE_SIZE / 2, left: -HANDLE_SIZE / 2 }, cursor: 'nesw-resize' },
    ];

    return (
        <motion.div
            // DELIGHT: Smooth "lift" animation when selected
            initial={false}
            animate={{
                scale: isSelected ? 1.02 : 1,
                y: isSelected ? -2 : 0,
                boxShadow: isSelected
                    ? '0 8px 32px rgba(0,0,0,0.3), 0 0 0 1px rgba(59,130,246,0.3)'
                    : '0 2px 8px rgba(0,0,0,0.1)',
            }}
            transition={{
                type: "spring",
                stiffness: 400,
                damping: 30,
                mass: 0.8
            }}
            className={clsx(
                "block-container absolute",
                isEraserMode && block.type === 'drawing' && "cursor-pointer",
                isEraserMode && block.type === 'drawing' && isHovered && "opacity-50"
            )}
            style={{
                left: block.x,
                top: block.y,
                width: block.width,
                height: block.height,
                zIndex: isSelected ? block.zIndex + 1000 : block.zIndex,
            }}
            onClick={(e) => {
                e.stopPropagation();
                if (isEraserMode && block.type === 'drawing') {
                    onErase();
                } else {
                    onSelect();
                }
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Selection ring + hover feedback */}
            <motion.div
                animate={{
                    borderColor: isSelected ? 'rgba(59,130,246,0.5)' : 'transparent',
                    boxShadow: isSelected
                        ? '0 0 0 2px rgba(59,130,246,0.2)'
                        : 'none',
                }}
                className={clsx(
                    "absolute inset-0 rounded-lg border-2 transition-colors pointer-events-none",
                    !isSelected && isHovered && !isEraserMode && "border-white/20"
                )}
            />

            {/* Drag handle bar (top) */}
            {isSelected && (
                <motion.div
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 5 }}
                    onPointerDown={handleDragStart}
                    className="absolute -top-6 left-0 right-0 h-5 bg-blue-500/80 rounded-t-lg cursor-move flex items-center justify-center backdrop-blur-sm"
                    style={{ touchAction: 'none' }}
                >
                    <div className="flex gap-1">
                        <div className="w-1 h-1 bg-white/70 rounded-full" />
                        <div className="w-1 h-1 bg-white/70 rounded-full" />
                        <div className="w-1 h-1 bg-white/70 rounded-full" />
                    </div>
                </motion.div>
            )}

            {/* Resize handles */}
            {isSelected && handles.map(({ id, style, cursor }) => (
                <motion.div
                    key={id}
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.5 }}
                    onPointerDown={(e) => handleResizeStart(e, id)}
                    className="absolute bg-white border-2 border-blue-500 rounded-sm z-50 shadow-md"
                    style={{
                        width: HANDLE_SIZE,
                        height: HANDLE_SIZE,
                        cursor,
                        touchAction: 'none',
                        ...style,
                    }}
                />
            ))}

            {/* Block content */}
            <div className="w-full h-full">
                {children}
            </div>
        </motion.div>
    );
};
