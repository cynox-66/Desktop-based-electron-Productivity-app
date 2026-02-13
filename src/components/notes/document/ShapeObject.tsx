/**
 * Meridian — ShapeObject
 *
 * An individual floating shape with rAF drag/resize.
 * Position updates are DOM-only during interaction → committed on pointer up.
 * Does NOT cause React re-renders during drag.
 */

import React, { useRef, useCallback, useState } from 'react';
import clsx from 'clsx';
import { FloatingObject, ResizeHandle, DESIGN } from '../../../types';

interface ShapeObjectProps {
    obj: FloatingObject;
    isSelected: boolean;
    onSelect: () => void;
    onCommit: (updates: Partial<FloatingObject>) => void;
    onDelete: () => void;
}

const RESIZE_HANDLES: { id: ResizeHandle; cursor: string; cls: string }[] = [
    { id: 'n', cursor: 'ns-resize', cls: 'top-0 left-1/2 -translate-x-1/2 -translate-y-1/2' },
    { id: 's', cursor: 'ns-resize', cls: 'bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2' },
    { id: 'e', cursor: 'ew-resize', cls: 'right-0 top-1/2 translate-x-1/2 -translate-y-1/2' },
    { id: 'w', cursor: 'ew-resize', cls: 'left-0 top-1/2 -translate-x-1/2 -translate-y-1/2' },
    { id: 'ne', cursor: 'nesw-resize', cls: 'top-0 right-0 translate-x-1/2 -translate-y-1/2' },
    { id: 'nw', cursor: 'nwse-resize', cls: 'top-0 left-0 -translate-x-1/2 -translate-y-1/2' },
    { id: 'se', cursor: 'nwse-resize', cls: 'bottom-0 right-0 translate-x-1/2 translate-y-1/2' },
    { id: 'sw', cursor: 'nesw-resize', cls: 'bottom-0 left-0 -translate-x-1/2 translate-y-1/2' },
];

const BORDER_RADIUS_MAP: Record<string, string> = {
    'rect': '4px',
    'rounded': '12px',
    'circle': '50%',
    'ellipse': '50%',
};

const ShapeObjectInner: React.FC<ShapeObjectProps> = ({
    obj,
    isSelected,
    onSelect,
    onCommit,
    onDelete: _onDelete,
}) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [isHovered, setIsHovered] = useState(false);
    const rafId = useRef(0);
    const latestEvt = useRef({ clientX: 0, clientY: 0 });
    const start = useRef({ mx: 0, my: 0, ox: 0, oy: 0, ow: 0, oh: 0 });
    const mode = useRef<'none' | 'drag' | 'resize'>('none');
    const handle = useRef<ResizeHandle | null>(null);

    const processFrame = useCallback(() => {
        const { clientX, clientY } = latestEvt.current;
        const s = start.current;
        const dx = clientX - s.mx;
        const dy = clientY - s.my;
        const el = containerRef.current;
        if (!el) return;

        if (mode.current === 'drag') {
            el.style.left = `${s.ox + dx}px`;
            el.style.top = `${s.oy + dy}px`;
        } else if (mode.current === 'resize' && handle.current) {
            let nx = s.ox, ny = s.oy, nw = s.ow, nh = s.oh;
            const h = handle.current;
            if (h.includes('e')) nw = Math.max(DESIGN.MIN_BLOCK_SIZE, s.ow + dx);
            if (h.includes('w')) {
                const change = Math.min(dx, s.ow - DESIGN.MIN_BLOCK_SIZE);
                nx = s.ox + change;
                nw = s.ow - change;
            }
            if (h.includes('s')) nh = Math.max(DESIGN.MIN_BLOCK_SIZE, s.oh + dy);
            if (h.includes('n')) {
                const change = Math.min(dy, s.oh - DESIGN.MIN_BLOCK_SIZE);
                ny = s.oy + change;
                nh = s.oh - change;
            }
            // Maintain circle ratio
            if ((obj.shapeType === 'circle') && (h === 'se' || h === 'ne' || h === 'sw' || h === 'nw')) {
                const size = Math.max(nw, nh);
                nw = size;
                nh = size;
            }
            el.style.left = `${nx}px`;
            el.style.top = `${ny}px`;
            el.style.width = `${nw}px`;
            el.style.height = `${nh}px`;
        }
    }, [obj.shapeType]);

    const onPointerMove = useCallback((e: PointerEvent) => {
        latestEvt.current = { clientX: e.clientX, clientY: e.clientY };
        cancelAnimationFrame(rafId.current);
        rafId.current = requestAnimationFrame(processFrame);
    }, [processFrame]);

    const onPointerUp = useCallback(() => {
        cancelAnimationFrame(rafId.current);
        const el = containerRef.current;
        if (el) {
            const x = parseFloat(el.style.left) || obj.x;
            const y = parseFloat(el.style.top) || obj.y;
            const w = parseFloat(el.style.width) || obj.width;
            const h = parseFloat(el.style.height) || obj.height;
            onCommit({ x, y, width: w, height: h });
        }
        mode.current = 'none';
        handle.current = null;
        document.removeEventListener('pointermove', onPointerMove);
        document.removeEventListener('pointerup', onPointerUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
    }, [obj, onCommit, onPointerMove]);

    const startDrag = useCallback((e: React.PointerEvent) => {
        e.stopPropagation();
        e.preventDefault();
        onSelect();
        mode.current = 'drag';
        start.current = { mx: e.clientX, my: e.clientY, ox: obj.x, oy: obj.y, ow: obj.width, oh: obj.height };
        latestEvt.current = { clientX: e.clientX, clientY: e.clientY };
        document.addEventListener('pointermove', onPointerMove, { passive: true });
        document.addEventListener('pointerup', onPointerUp);
        document.body.style.cursor = 'grabbing';
        document.body.style.userSelect = 'none';
    }, [obj, onSelect, onPointerMove, onPointerUp]);

    const startResize = useCallback((e: React.PointerEvent, h: ResizeHandle) => {
        e.stopPropagation();
        e.preventDefault();
        mode.current = 'resize';
        handle.current = h;
        start.current = { mx: e.clientX, my: e.clientY, ox: obj.x, oy: obj.y, ow: obj.width, oh: obj.height };
        latestEvt.current = { clientX: e.clientX, clientY: e.clientY };
        document.addEventListener('pointermove', onPointerMove, { passive: true });
        document.addEventListener('pointerup', onPointerUp);
        document.body.style.userSelect = 'none';
    }, [obj, onPointerMove, onPointerUp]);

    const borderRadius = obj.borderRadius != null
        ? `${obj.borderRadius}px`
        : BORDER_RADIUS_MAP[obj.shapeType] || '12px';

    return (
        <div
            ref={containerRef}
            className={clsx(
                'absolute group/shape pointer-events-auto',
                isSelected && 'z-[9999]',
            )}
            style={{
                left: obj.x,
                top: obj.y,
                width: obj.width,
                height: obj.height,
                zIndex: obj.zIndex,
                willChange: mode.current !== 'none' ? 'left, top, width, height' : 'auto',
            }}
            onClick={(e) => { e.stopPropagation(); onSelect(); }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            role="button"
            tabIndex={0}
            aria-label={`${obj.shapeType} shape`}
            aria-selected={isSelected}
        >
            {/* Shape visual */}
            <div
                className="w-full h-full transition-colors duration-150"
                style={{
                    backgroundColor: obj.fill,
                    border: `${obj.strokeWidth}px solid ${obj.stroke}`,
                    borderRadius,
                }}
            />

            {/* Selection ring */}
            <div
                className={clsx(
                    'absolute inset-0 pointer-events-none transition-all duration-150',
                    isSelected
                        ? 'ring-2 ring-blue-500/40 shadow-[0_0_0_1px_rgba(59,130,246,0.2),0_0_12px_rgba(59,130,246,0.08)]'
                        : isHovered
                            ? 'ring-1 ring-white/20'
                            : '',
                )}
                style={{ borderRadius }}
            />

            {/* Drag handle bar */}
            {isSelected && (
                <div
                    onPointerDown={startDrag}
                    className="absolute -top-6 left-2 right-2 h-5 rounded-t-md cursor-grab active:cursor-grabbing flex items-center justify-center bg-blue-500/60 backdrop-blur-sm opacity-0 group-hover/shape:opacity-100 transition-opacity"
                    style={{ touchAction: 'none' }}
                >
                    <div className="flex gap-[3px]">
                        <div className="w-[3px] h-[3px] rounded-full bg-white/60" />
                        <div className="w-[3px] h-[3px] rounded-full bg-white/60" />
                        <div className="w-[3px] h-[3px] rounded-full bg-white/60" />
                    </div>
                </div>
            )}

            {/* Resize handles */}
            {isSelected && RESIZE_HANDLES.map(({ id, cursor, cls }) => (
                <div
                    key={id}
                    onPointerDown={(e) => startResize(e, id)}
                    className={clsx('absolute z-50', cls)}
                    style={{
                        width: DESIGN.HANDLE_HITAREA,
                        height: DESIGN.HANDLE_HITAREA,
                        cursor,
                        touchAction: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <div
                        className="bg-white border-[1.5px] border-blue-500 rounded-[2px] shadow-sm transition-transform hover:scale-125"
                        style={{ width: DESIGN.HANDLE_SIZE, height: DESIGN.HANDLE_SIZE }}
                    />
                </div>
            ))}
        </div>
    );
};

export const ShapeObject = React.memo(ShapeObjectInner, (prev, next) => {
    return (
        prev.obj === next.obj &&
        prev.isSelected === next.isSelected
    );
});
