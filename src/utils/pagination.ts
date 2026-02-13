/**
 * Meridian — Pagination Utilities
 * 
 * Handles strict content splitting for hard page boundaries.
 */

// We just return the index where the split should occur.
// The caller (TextDocument) handles the DOM manipulation to preserve selection.
export interface SplitResult {
    splitIndex: number;
}

/**
 * Checks if content overflows the container and determines the split index.
 * Returns null if no overflow.
 */
export function calculateSplit(root: HTMLElement): SplitResult | null {
    // 1. Check for visible overflow
    // We use a small threshold (1px) to avoid rounding jitter
    if (root.scrollHeight <= root.clientHeight + 1) {
        return null;
    }

    const maxHeight = root.clientHeight;
    // We only consider element nodes for splitting (paragraphs, divs, etc.)
    const children = Array.from(root.children) as HTMLElement[];

    let splitIndex = -1;

    for (let i = 0; i < children.length; i++) {
        const child = children[i];
        // child.offsetTop is typically relative to the content area top
        // We split if the child's BOTTOM goes beyond the page
        // (Hard page boundary: nothing can cross the line)

        // Note: We use offsetTop + offsetHeight. 
        // If the top of the element is already below maxHeight, it definitely moves.
        // If the top is above, but bottom is below, it crosses.
        // For Phase 3A (Stabilization), we move the WHOLE crossing element.
        const childBottom = child.offsetTop + child.offsetHeight;

        if (childBottom > maxHeight) {
            splitIndex = i;
            break;
        }
    }

    if (splitIndex === -1) {
        return null;
    }

    // Edge case: Infinite loop prevention
    // If the VERY FIRST element is too tall, we cannot move it, 
    // otherwise we'd move it to page 2, where it would wrap again and move to page 3...
    // We must allow the first element to overflow if it's the only one/first one.
    if (splitIndex === 0) {
        // If there are subsequent elements, we split at index 1 to clear space.
        // If it's the only element, we return null (allow overflow).
        if (children.length > 1) {
            return { splitIndex: 1 };
        }
        return null;
    }

    return { splitIndex };
}
