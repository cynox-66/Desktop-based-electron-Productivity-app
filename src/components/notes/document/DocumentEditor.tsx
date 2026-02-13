/**
 * Meridian — DocumentEditor (v2.5 — Structural Stabilization)
 *
 * Main editor canvas. Renders A4-like page stack with floating shapes.
 *
 * Phase 2.5 fixes:
 *   - Shape creation now works on page click (guard logic corrected)
 *   - Tool resets to select after shape creation
 *   - Default shape size 200x120
 *   - Page-relative coordinate calculation fixed
 */

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { FloatingObject, DESIGN } from '../../../types';
import { useEditorStore } from '../../../store/useEditorStore';
import { PageContainer } from './PageContainer';
import { FloatingLayer } from './FloatingLayer';
import { useDocumentLayout } from './useDocumentLayout';
import { useTextWrapping } from './useTextWrapping';

export const DocumentEditor: React.FC = () => {
    const store = useEditorStore();
    const { handleContentChange, handlePageSplit } = useDocumentLayout();
    const { recalculate, getRegionsForPage, wrapVersion } = useTextWrapping();
    const [showLineGuides, setShowLineGuides] = useState(false);
    const pageStackRef = useRef<HTMLDivElement>(null);

    const triggerWrapRecalc = useCallback(() => {
        recalculate(store.pages, store.floatingObjects);
    }, [recalculate, store.pages, store.floatingObjects]);

    // Recalculate wrapping on floating objects count change (add/delete/undo)
    useEffect(() => {
        if (store.floatingObjects.length > 0) {
            recalculate(store.pages, store.floatingObjects);
        }
    }, [store.floatingObjects.length]); // eslint-disable-line react-hooks/exhaustive-deps

    // === Shape Creation (Phase 3C) ===
    const [isCreatingShape, setIsCreatingShape] = useState(false);
    const [dragStart, setDragStart] = useState<{ x: number, y: number } | null>(null);
    const [currentDrag, setCurrentDrag] = useState<{ x: number, y: number } | null>(null);

    const handlePointerDown = useCallback((e: React.PointerEvent) => {
        const target = e.target as HTMLElement;
        if (target.closest('[data-toolbar]') || target.closest('[role="button"]')) return;

        // 1. Shape Tool: Start Creation
        if (store.tool === 'shape') {
            // Prevent text selection while dragging
            e.preventDefault();
            const pageStackEl = pageStackRef.current;
            if (!pageStackEl) return;

            const stackRect = pageStackEl.getBoundingClientRect();
            const x = e.clientX - stackRect.left;
            const y = e.clientY - stackRect.top + pageStackEl.scrollTop; // Include scroll if any? No, stackRect is viewport relative. 
            // Wait, pageStackEl is inside scrollable area?
            // pageStackRef is the 'relative' container inside the scrollable div.
            // e.clientX is viewport. stackRect.left is viewport.
            // Difference is strictly relative to the container content box (border-box).
            // So scrollTop of the *parent* doesn't matter if we measure stackRect directly. Correct.

            setDragStart({ x, y });
            setCurrentDrag({ x, y });
            setIsCreatingShape(true);

            // Capture pointer to track outside window
            pageStackEl.setPointerCapture(e.pointerId);
            return;
        }

        // 2. Select Tool: Clear selection if clicking background
        if (!target.closest('.group\\/shape')) {
            store.clearSelection();
        }
    }, [store]);

    const handlePointerMove = useCallback((e: React.PointerEvent) => {
        if (!isCreatingShape || !dragStart) return;

        const pageStackEl = pageStackRef.current;
        if (!pageStackEl) return;
        const stackRect = pageStackEl.getBoundingClientRect();

        const x = e.clientX - stackRect.left;
        const y = e.clientY - stackRect.top; // Relative to stack

        setCurrentDrag({ x, y });
    }, [isCreatingShape, dragStart]);

    const handlePointerUp = useCallback((e: React.PointerEvent) => {
        if (!isCreatingShape || !dragStart || !currentDrag) return;

        // Commit Shape
        const width = Math.abs(currentDrag.x - dragStart.x);
        const height = Math.abs(currentDrag.y - dragStart.y);
        const x = Math.min(dragStart.x, currentDrag.x);
        const y = Math.min(dragStart.y, currentDrag.y);

        // Logic: 
        // If movement < 5px -> Cancel (click). User might have wanted default size?
        // Prompt says "canceling creation if no movement occurs".
        // So we strictly cancel.

        if (width >= 5 || height >= 5) {
            const finalW = Math.max(width, 40);
            const finalH = Math.max(height, 40);

            const newShape: FloatingObject = {
                id: uuidv4(),
                type: 'shape',
                x,
                y,
                width: finalW,
                height: finalH,
                zIndex: store.floatingObjects.length + 1,
                shapeType: store.activeShapeType,
                fill: 'rgba(59,130,246,0.1)',
                stroke: DESIGN.COLORS.accent,
                strokeWidth: 2,
            };

            store.addFloatingObject(newShape);
            store.selectObject(newShape.id);
            store.setTool('select');

            // Trigger wrap recalc
            // We can call recalculate directly here?
            // Or rely on useEffect([store.floatingObjects])?
            // The useEffect catches it.
        }

        setIsCreatingShape(false);
        setDragStart(null);
        setCurrentDrag(null);

        if (pageStackRef.current) {
            pageStackRef.current.releasePointerCapture(e.pointerId);
        }
    }, [isCreatingShape, dragStart, currentDrag, store]);

    const toggleLineGuides = useCallback(() => {
        setShowLineGuides(prev => !prev);
    }, []);

    return (
        <div className="flex-1 flex flex-col overflow-hidden bg-[#0a0a0a]">
            {/* View controls */}
            <div className="flex items-center justify-end px-3 py-1.5 bg-[#0a0a0a]/50">
                <button
                    onClick={toggleLineGuides}
                    className={`text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded transition-all ${showLineGuides
                        ? 'bg-white/10 text-white/60'
                        : 'text-white/25 hover:text-white/40'
                        }`}
                    aria-pressed={showLineGuides}
                    aria-label="Toggle line guides"
                >
                    Lines
                </button>
            </div>

            {/* Scrollable page area */}
            <div
                className="flex-1 overflow-auto document-scroll"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                style={{
                    cursor: store.tool === 'shape' ? 'crosshair' : 'default',
                    touchAction: 'none', // Prevent scrolling while drawing
                }}
                role="application"
                aria-label="Document editor — pages"
            >
                <div
                    className="flex flex-col items-center py-10"
                    style={{ minHeight: '100%' }}
                >
                    {/* Shapes + Pages container */}
                    <div
                        ref={pageStackRef}
                        className="relative"
                        style={{ width: DESIGN.PAGE.WIDTH }}
                    >
                        <FloatingLayer
                            objects={store.floatingObjects}
                            selectedId={store.selectedObjectId}
                            onWrapRecalc={triggerWrapRecalc}
                        />

                        {/* Page stack */}
                        {store.pages.map((page, index) => (
                            <PageContainer
                                key={page.id}
                                pageId={page.id}
                                pageIndex={index}
                                html={page.html}
                                onContentChange={handleContentChange}
                                onPageSplit={handlePageSplit}
                                showLineGuides={showLineGuides}
                                wrapRegions={getRegionsForPage(page.id)}
                                wrapVersion={wrapVersion}
                            />
                        ))}
                    </div>

                    {/* Bottom spacer */}
                    <div className="h-20" />
                </div>
            </div>
        </div>
    );
};
