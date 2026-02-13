/**
 * Meridian — TextDocument (v2.5 — Fixed Height + Wrapping)
 *
 * Single uncontrolled contentEditable per page.
 * Syncs content to store on blur — NO controlled re-renders while typing.
 *
 * Phase 2.5 fixes:
 *   - Fixed height (not min-height) — page cannot stretch
 *   - Overflow detection compares scrollHeight vs clientHeight
 *   - Content beyond page boundary is visually clipped
 *   - New page creation triggered when content overflows
 *
 * Text Wrapping (Phase 2):
 *   Float spacer divs injected into contentEditable for CSS-native wrapping.
 *   Selection preserved around spacer injection.
 */

import React, { useRef, useEffect, useCallback } from 'react';
import { DESIGN } from '../../../types';
import { useEditorStore } from '../../../store/useEditorStore';
import { sanitizeHTML } from '../../../utils/sanitize';
import { calculateSplit } from '../../../utils/pagination';
import { WrapRegion } from './useTextWrapping';

interface TextDocumentProps {
    pageId: string;
    initialHtml: string;
    onContentChange: (pageId: string, html: string) => void;
    onPageSplit: (pageId: string, keepHtml: string, moveHtml: string) => void;
    wrapRegions: WrapRegion[];
    wrapVersion: number;
}

/**
 * Save/restore selection around a DOM mutation.
 */
function withSelectionPreserved(editableEl: HTMLElement, fn: () => void) {
    const sel = window.getSelection();
    let savedRange: Range | null = null;

    if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        if (editableEl.contains(range.startContainer)) {
            savedRange = range.cloneRange();
        }
    }

    fn();

    if (savedRange && sel) {
        try {
            sel.removeAllRanges();
            sel.addRange(savedRange);
        } catch {
            // Silently ignore — DOM may have changed
        }
    }
}

const SPACER_ATTR = 'data-wrap-spacer';
const CONTENT_HEIGHT = DESIGN.PAGE.MIN_HEIGHT - (DESIGN.PAGE.MARGIN * 2);

const TextDocumentInner: React.FC<TextDocumentProps> = ({
    pageId,
    initialHtml,
    onContentChange,
    onPageSplit,
    wrapRegions,
    wrapVersion,
}) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const editorRef = useRef<HTMLDivElement>(null);
    const store = useEditorStore();
    const hasInitialized = useRef(false);

    // Set initial content once — never again
    useEffect(() => {
        if (editorRef.current && !hasInitialized.current) {
            editorRef.current.innerHTML = sanitizeHTML(initialHtml);
            hasInitialized.current = true;
        }
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Authoritative Block Layout Engine (Phase 3B)
    const updateLayout = useCallback(() => {
        const editor = editorRef.current;
        if (!editor) return;

        // Debounce/Batching check: only run if we have regions or need to clear
        // We run if wrapVersion changes (shape commit)

        const blocks = Array.from(editor.children) as HTMLElement[];
        const parentRect = editor.getBoundingClientRect();
        // const contentWidth = parentRect.width; // This is clientWidth (including padding? No, getBoundingClientRect is border-box)
        // We need content width relative to margins
        // TextDocument has padding.
        // editor.clientWidth includes padding? No.
        // We configured padding in style.
        // WrapRegions are relative to the padded content area.

        // First pass: Reset wrapping styles to get natural flow
        blocks.forEach(block => {
            block.style.marginLeft = '';
            block.style.marginRight = '';
            block.style.marginTop = '';

            // If the block was previously pushed down, resetting might cause overlap
            // But we need to measure the "natural" height to know if it fits.
            // This causes reflow.
            block.dataset.wrapped = 'false';
        });

        if (wrapRegions.length === 0) return;

        // Iterative Solver
        for (const block of blocks) {
            const rect = block.getBoundingClientRect();
            // Calculate position relative to content box
            // Editor has padding. box.top - parent.top gives us Y relative to border-box top.
            // Content starts at Y = updated padding.
            // But WrapRegion `top` is relative to content start.
            // So we need: relativeY = rect.top - parentRect.top - padding.
            // We know padding is DESIGN.PAGE.MARGIN.

            const relativeTop = rect.top - parentRect.top - DESIGN.PAGE.MARGIN;
            const relativeHeight = rect.height;
            const relativeBottom = relativeTop + relativeHeight;

            // Find Intersections
            let maxLeft = 0;
            let maxRight = 0;
            let pushDownTarget = -1;

            // Check against all regions
            // Optimization: regions could be sorted, but simple loop is fine for N < 100
            for (const region of wrapRegions) {
                // Check vertical overlap
                if (region.top >= relativeBottom || (region.top + region.height) <= relativeTop) {
                    continue;
                }

                // Intersection found
                maxLeft = Math.max(maxLeft, region.leftInset);
                maxRight = Math.max(maxRight, region.rightInset);

                // Check for width constraint
                // Available width inside the region
                const available = (DESIGN.PAGE.WIDTH - (DESIGN.PAGE.MARGIN * 2)) - maxLeft - maxRight;
                if (available < 40) { // Minimum 40px width
                    pushDownTarget = Math.max(pushDownTarget, region.top + region.height);
                }
            }

            if (pushDownTarget > -1) {
                // We must push the block down below the conflicting region
                // The target is relative to content top.
                // Current top is relativeTop.
                // Diff = pushDownTarget - relativeTop.
                // We add a bit of buffer
                const marginTop = pushDownTarget - relativeTop + 8; // 8px buffer
                if (marginTop > 0) {
                    block.style.marginTop = `${marginTop}px`;
                    // We modified the block. Its position changed.
                    // But we continue the loop. 
                    // The browser will recalculate the position of the *next* block automatically relative to this one.
                    // However, THIS block's rect is now stale in our variable `rect`.
                    // But we are done with THIS block.
                }
            } else if (maxLeft > 0 || maxRight > 0) {
                if (maxLeft > 0) block.style.marginLeft = `${maxLeft}px`;
                if (maxRight > 0) block.style.marginRight = `${maxRight}px`;
            }
        }
    }, [wrapRegions]);

    // Update layout when regions change
    useEffect(() => {
        requestAnimationFrame(updateLayout);
    }, [updateLayout, wrapVersion]);

    // Proactive Overflow Check (replaces ResizeObserver)
    const checkOverflow = useCallback(() => {
        const el = editorRef.current;
        if (!el) return;

        requestAnimationFrame(() => {
            const result = calculateSplit(el);
            if (result && result.splitIndex >= 0) {
                // Determine nodes to move
                const children = Array.from(el.children);
                // Be safe: ensure we are not slicing out of bounds
                if (result.splitIndex >= children.length) return;

                const moveNodes = children.slice(result.splitIndex);
                if (moveNodes.length === 0) return;

                // 1. Serialize for next page
                const moveHtml = moveNodes.map(n => n.outerHTML).join('');

                // 2. Remove from DOM (preserves selection in kept part)
                withSelectionPreserved(el, () => {
                    moveNodes.forEach(n => n.remove());
                });

                // 3. Serialize kept part (strip spacers)
                const clone = el.cloneNode(true) as HTMLElement;
                clone.querySelectorAll(`[${SPACER_ATTR}]`).forEach(el => el.remove());
                const keepHtml = sanitizeHTML(clone.innerHTML);

                // 4. Notify parent to persist split
                onPageSplit(pageId, keepHtml, moveHtml);
            }
        });
    }, [pageId, onPageSplit]);

    // Check overflow on any input
    const handleInput = useCallback(() => {
        store.setDirty(true);
        checkOverflow();
        requestAnimationFrame(updateLayout);
    }, [store, checkOverflow, updateLayout]);

    // Check overflow when layout changes (wrapping updates might cause overflow)
    useEffect(() => {
        checkOverflow();
    }, [wrapRegions, wrapVersion, checkOverflow]);

    // Save on blur — strip spacers from saved content
    const handleBlur = useCallback(() => {
        if (editorRef.current) {
            const clone = editorRef.current.cloneNode(true) as HTMLElement;
            clone.querySelectorAll(`[${SPACER_ATTR}]`).forEach(el => el.remove());
            const html = clone.innerHTML;
            onContentChange(pageId, sanitizeHTML(html));
        }
    }, [pageId, onContentChange]);

    return (
        <div
            ref={containerRef}
            className="text-flow-container"
            style={{
                position: 'relative',
                height: DESIGN.PAGE.MIN_HEIGHT,
                overflow: 'hidden',
            }}
        >
            {/* Editable text content with embedded float spacers */}
            <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                onBlur={handleBlur}
                onInput={handleInput}
                className="page-text-content"
                style={{
                    outline: 'none',
                    height: `${CONTENT_HEIGHT}px`,
                    padding: `${DESIGN.PAGE.MARGIN}px`,
                    color: DESIGN.COLORS.pageText,
                    fontSize: `${DESIGN.DEFAULT_FONT_SIZE}px`,
                    fontFamily: 'Inter, sans-serif',
                    lineHeight: '1.7',
                    wordWrap: 'break-word',
                    overflowWrap: 'break-word',
                    whiteSpace: 'pre-wrap',
                    position: 'relative',
                    overflow: 'hidden',
                }}
                data-placeholder="Start typing..."
                role="textbox"
                aria-label="Page content"
                aria-multiline="true"
                spellCheck
            />
        </div>
    );
};

export const TextDocument = React.memo(TextDocumentInner, (prev, next) => {
    return (
        prev.pageId === next.pageId &&
        prev.wrapVersion === next.wrapVersion
    );
});
