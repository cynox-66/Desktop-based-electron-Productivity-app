/**
 * Meridian — useDocumentLayout
 *
 * Hook for managing page overflow detection and auto-creation.
 * Uses a Set to track which pages have overflowed to debounce creation.
 *
 * Phase 1: Detects overflow, creates new page.
 * Phase 2 (future): Content wrapping engine that moves overflow content.
 */

import { useCallback, useRef } from 'react';
import { useEditorStore } from '../../../store/useEditorStore';

export function useDocumentLayout() {
    const store = useEditorStore();

    const handlePageSplit = useCallback((pageId: string, keepHtml: string, moveHtml: string) => {
        // 1. Update current page immediately to remove overflow
        store.updatePageHtml(pageId, keepHtml);

        // 2. Determine target for moveHtml
        const pages = store.pages;
        const index = pages.findIndex(p => p.id === pageId);

        if (index === -1) return; // Should not happen

        if (index < pages.length - 1) {
            // Next page exists — prepend content
            const nextPageId = pages[index + 1].id;
            store.prependContentToPage(nextPageId, moveHtml);
        } else {
            // Last page — create new page with content
            store.addPage(moveHtml);
        }
    }, [store]);

    const handleContentChange = useCallback((pageId: string, html: string) => {
        store.updatePageHtml(pageId, html);
    }, [store]);

    return {
        handlePageSplit,
        handleContentChange,
    };
}
