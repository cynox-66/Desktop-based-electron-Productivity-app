/**
 * Meridian — useBlockInteraction Hook
 *
 * High-performance drag and resize system using requestAnimationFrame.
 * Uses CSS transform for dragging (GPU-accelerated, no layout thrash).
 * Throttled resize calculations to prevent lag.
 *
 * Key performance decisions:
 * - All movement updates go through rAF, not raw pointer events
 * - Only commits to store on pointer up (end of interaction)
 * - Uses refs for in-flight position to avoid React render cycles during drag
 */

import { useCallback, useRef } from 'react';
import { Block, ResizeHandle, DESIGN } from '../types';

interface DragState {
    startX: number;
    startY: number;
    blockX: number;
    blockY: number;
    blockW: number;
    blockH: number;
}

interface UseBlockInteractionOptions {
    block: Block;
    zoom: number;
    onTransientUpdate: (x: number, y: number, w: number, h: number) => void;
    onCommit: (updates: Partial<Block>) => void;
}

export function useBlockInteraction({
    block,
    zoom,
    onTransientUpdate,
    onCommit,
}: UseBlockInteractionOptions) {
    const isDragging = useRef(false);
    const isResizing = useRef(false);
    const activeHandle = useRef<ResizeHandle | null>(null);
    const dragState = useRef<DragState>({
        startX: 0, startY: 0,
        blockX: 0, blockY: 0,
        blockW: 0, blockH: 0,
    });
    const rafId = useRef<number>(0);
    const latestEvent = useRef<{ clientX: number; clientY: number }>({ clientX: 0, clientY: 0 });

    const processFrame = useCallback(() => {
        const { clientX, clientY } = latestEvent.current;
        const s = dragState.current;
        const dx = (clientX - s.startX) / zoom;
        const dy = (clientY - s.startY) / zoom;

        if (isDragging.current) {
            const newX = s.blockX + dx;
            const newY = s.blockY + dy;
            onTransientUpdate(newX, newY, s.blockW, s.blockH);
        } else if (isResizing.current && activeHandle.current) {
            let newX = s.blockX;
            let newY = s.blockY;
            let newW = s.blockW;
            let newH = s.blockH;
            const handle = activeHandle.current;

            if (handle.includes('e')) {
                newW = Math.max(DESIGN.MIN_BLOCK_SIZE, s.blockW + dx);
            }
            if (handle.includes('w')) {
                const change = Math.min(dx, s.blockW - DESIGN.MIN_BLOCK_SIZE);
                newX = s.blockX + change;
                newW = s.blockW - change;
            }
            if (handle.includes('s')) {
                newH = Math.max(DESIGN.MIN_BLOCK_SIZE, s.blockH + dy);
            }
            if (handle.includes('n')) {
                const change = Math.min(dy, s.blockH - DESIGN.MIN_BLOCK_SIZE);
                newY = s.blockY + change;
                newH = s.blockH - change;
            }

            onTransientUpdate(newX, newY, newW, newH);
        }
    }, [zoom, onTransientUpdate]);

    const onPointerMove = useCallback((e: PointerEvent) => {
        latestEvent.current = { clientX: e.clientX, clientY: e.clientY };
        cancelAnimationFrame(rafId.current);
        rafId.current = requestAnimationFrame(processFrame);
    }, [processFrame]);

    const onPointerUp = useCallback(() => {
        cancelAnimationFrame(rafId.current);
        const { clientX, clientY } = latestEvent.current;
        const s = dragState.current;
        const dx = (clientX - s.startX) / zoom;
        const dy = (clientY - s.startY) / zoom;

        if (isDragging.current) {
            onCommit({ x: s.blockX + dx, y: s.blockY + dy });
        } else if (isResizing.current && activeHandle.current) {
            let newX = s.blockX, newY = s.blockY;
            let newW = s.blockW, newH = s.blockH;
            const handle = activeHandle.current;

            if (handle.includes('e')) newW = Math.max(DESIGN.MIN_BLOCK_SIZE, s.blockW + dx);
            if (handle.includes('w')) {
                const change = Math.min(dx, s.blockW - DESIGN.MIN_BLOCK_SIZE);
                newX = s.blockX + change;
                newW = s.blockW - change;
            }
            if (handle.includes('s')) newH = Math.max(DESIGN.MIN_BLOCK_SIZE, s.blockH + dy);
            if (handle.includes('n')) {
                const change = Math.min(dy, s.blockH - DESIGN.MIN_BLOCK_SIZE);
                newY = s.blockY + change;
                newH = s.blockH - change;
            }

            onCommit({ x: newX, y: newY, width: newW, height: newH });
        }

        isDragging.current = false;
        isResizing.current = false;
        activeHandle.current = null;

        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
    }, [zoom, onCommit, onPointerMove]);

    const startDrag = useCallback((e: React.PointerEvent) => {
        e.stopPropagation();
        e.preventDefault();
        isDragging.current = true;
        dragState.current = {
            startX: e.clientX, startY: e.clientY,
            blockX: block.x, blockY: block.y,
            blockW: block.width, blockH: block.height,
        };
        latestEvent.current = { clientX: e.clientX, clientY: e.clientY };
        document.addEventListener('pointermove', onPointerMove, { passive: true });
        document.addEventListener('pointerup', onPointerUp);
        document.body.style.cursor = 'grabbing';
        document.body.style.userSelect = 'none';
    }, [block, onPointerMove, onPointerUp]);

    const startResize = useCallback((e: React.PointerEvent, handle: ResizeHandle) => {
        e.stopPropagation();
        e.preventDefault();
        isResizing.current = true;
        activeHandle.current = handle;
        dragState.current = {
            startX: e.clientX, startY: e.clientY,
            blockX: block.x, blockY: block.y,
            blockW: block.width, blockH: block.height,
        };
        latestEvent.current = { clientX: e.clientX, clientY: e.clientY };
        document.addEventListener('pointermove', onPointerMove, { passive: true });
        document.addEventListener('pointerup', onPointerUp);
        document.body.style.userSelect = 'none';
    }, [block, onPointerMove, onPointerUp]);

    return { startDrag, startResize };
}
