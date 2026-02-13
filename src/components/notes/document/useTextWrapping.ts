/**
 * Meridian — useTextWrapping
 *
 * Calculates text wrapping regions from shapes intersecting page text columns.
 *
 * Strategy:
 *   For each page, find all shapes whose bounding box intersects the
 *   page's text column (horizontally) and overlaps vertically.
 *   Generate float spacer descriptors (left or right float divs) that
 *   the browser's native float layout engine uses to wrap text around.
 *
 * Performance:
 *   - Recalculates ONLY on shape commit (drag end, resize end), add, or delete.
 *   - Never recalculates on keystroke.
 *   - Uses a version counter to batch re-renders.
 *   - Stores regions in ref until commit triggers version bump.
 *
 * Output: Map<pageId, WrapRegion[]>
 */

import { useRef, useCallback, useState } from 'react';
import { FloatingObject, Page, DESIGN } from '../../../types';

// === Types ===

export interface WrapRegion {
    /** Unique key for React */
    key: string;
    /** Distance from top of the page content area */
    top: number;
    /** Height of the wrap zone */
    height: number;
    /** Left-side inset (float: left spacer width). 0 = no left inset */
    leftInset: number;
    /** Right-side inset (float: right spacer width). 0 = no right inset */
    rightInset: number;
}

// Padding around shape bounding box for comfortable text clearance
const WRAP_PADDING = 8;

/**
 * Given shapes and pages, compute which shapes affect which page.
 * Shapes use absolute coordinates relative to the page stack.
 * Each page begins at y = sum of previous page heights + gaps.
 */
function computePageOffsets(pages: Page[]): number[] {
    const offsets: number[] = [];
    let y = 0;
    for (let i = 0; i < pages.length; i++) {
        offsets.push(y);
        y += DESIGN.PAGE.MIN_HEIGHT + DESIGN.PAGE.GAP;
    }
    return offsets;
}

/**
 * Calculate wrapping regions for a single page.
 */
function computeRegionsForPage(
    pageOffset: number,
    shapes: FloatingObject[]
): WrapRegion[] {
    const pageHeight = DESIGN.PAGE.MIN_HEIGHT;
    const margin = DESIGN.PAGE.MARGIN;
    const contentWidth = DESIGN.PAGE.WIDTH - margin * 2;
    const contentLeft = margin;
    const contentRight = margin + contentWidth;

    // Collect raw intervals from shapes that intersect this page's text column
    const intervals: {
        top: number;
        bottom: number;
        leftInset: number;
        rightInset: number;
    }[] = [];

    for (const shape of shapes) {
        const shapeTop = shape.y;
        const shapeBottom = shape.y + shape.height;
        const shapeLeft = shape.x;
        const shapeRight = shape.x + shape.width;

        // Vertical intersection with page
        const pageTop = pageOffset;
        const pageBottom = pageOffset + pageHeight;

        if (shapeBottom <= pageTop || shapeTop >= pageBottom) continue;

        // Horizontal intersection with text column
        if (shapeRight <= contentLeft || shapeLeft >= contentRight) continue;

        // Convert to page-local coordinates (relative to content area)
        const localTop = Math.max(0, shapeTop - pageOffset - margin) - WRAP_PADDING;
        const localBottom = Math.min(pageHeight - margin * 2, shapeBottom - pageOffset - margin) + WRAP_PADDING;

        if (localBottom <= 0 || localTop >= pageHeight - margin * 2) continue;

        // Calculate insets: how much to push text in from left/right
        // Shape in left half → float left spacer with width = shape right edge - content left
        // Shape in right half → float right spacer with width = content right - shape left
        // Shape spanning center → generate both

        const shapeCenterX = (shapeLeft + shapeRight) / 2;
        const textCenterX = (contentLeft + contentRight) / 2;

        let leftInset = 0;
        let rightInset = 0;

        if (shapeCenterX <= textCenterX) {
            // Shape in left half — push text right with left float
            leftInset = Math.min(
                contentWidth,
                Math.max(0, shapeRight - contentLeft + WRAP_PADDING)
            );
        } else {
            // Shape in right half — push text left with right float
            rightInset = Math.min(
                contentWidth,
                Math.max(0, contentRight - shapeLeft + WRAP_PADDING)
            );
        }

        intervals.push({
            top: Math.max(0, localTop),
            bottom: Math.max(0, localBottom),
            leftInset,
            rightInset,
        });
    }

    if (intervals.length === 0) return [];

    // Sort by top
    intervals.sort((a, b) => a.top - b.top);

    // Merge overlapping intervals
    const merged: typeof intervals = [];
    for (const iv of intervals) {
        const last = merged[merged.length - 1];
        if (last && iv.top <= last.bottom) {
            // Overlap — extend and take max insets
            last.bottom = Math.max(last.bottom, iv.bottom);
            last.leftInset = Math.max(last.leftInset, iv.leftInset);
            last.rightInset = Math.max(last.rightInset, iv.rightInset);
        } else {
            merged.push({ ...iv });
        }
    }

    // Convert to WrapRegion[]
    return merged.map((iv, i) => ({
        key: `wrap-${i}-${iv.top.toFixed(0)}`,
        top: iv.top,
        height: Math.max(1, iv.bottom - iv.top),
        leftInset: iv.leftInset,
        rightInset: iv.rightInset,
    }));
}

// === Hook ===

export function useTextWrapping() {
    const regionsRef = useRef<Map<string, WrapRegion[]>>(new Map());
    const [version, setVersion] = useState(0);

    /**
     * Recalculate wrapping regions from current shapes and pages.
     * Call this ONLY on shape commit, add, or delete — never on keystroke.
     */
    const recalculate = useCallback((pages: Page[], shapes: FloatingObject[]) => {
        const pageOffsets = computePageOffsets(pages);
        const newRegions = new Map<string, WrapRegion[]>();

        for (let i = 0; i < pages.length; i++) {
            const regions = computeRegionsForPage(pageOffsets[i], shapes);
            if (regions.length > 0) {
                newRegions.set(pages[i].id, regions);
            }
        }

        regionsRef.current = newRegions;
        setVersion(v => v + 1);
    }, []);

    /**
     * Get wrapping regions for a specific page.
     * Returns empty array if no shapes intersect.
     */
    const getRegionsForPage = useCallback((pageId: string): WrapRegion[] => {
        return regionsRef.current.get(pageId) || [];
    }, []);

    return {
        recalculate,
        getRegionsForPage,
        wrapVersion: version,
    };
}
