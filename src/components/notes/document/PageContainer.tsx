/**
 * Meridian — PageContainer (v2.5 — Fixed Height)
 *
 * Renders a single A4-like page with FIXED height.
 * Content that overflows is hidden — overflow detection
 * triggers new page creation via TextDocument's ResizeObserver.
 *
 * Phase 2.5 fix: height is now fixed, not min-height.
 * Pages behave like printed document pages.
 */

import React from 'react';
import { DESIGN } from '../../../types';
import { TextDocument } from './TextDocument';
import { WrapRegion } from './useTextWrapping';

interface PageContainerProps {
    pageId: string;
    pageIndex: number;
    html: string;
    onContentChange: (pageId: string, html: string) => void;
    onPageSplit: (pageId: string, keepHtml: string, moveHtml: string) => void;
    showLineGuides: boolean;
    wrapRegions: WrapRegion[];
    wrapVersion: number;
}

const PageContainerInner: React.FC<PageContainerProps> = ({
    pageId,
    pageIndex,
    html,
    onContentChange,
    onPageSplit,
    showLineGuides,
    wrapRegions,
    wrapVersion,
}) => {
    return (
        <div className="relative" style={{ marginBottom: DESIGN.PAGE.GAP }}>
            {/* Page number label */}
            <div
                className="absolute -top-5 right-2 text-[10px] font-mono text-white/20 select-none"
                aria-hidden="true"
            >
                Page {pageIndex + 1}
            </div>

            {/* Page paper — FIXED height, like a printed page */}
            <div
                className="relative page-paper"
                style={{
                    width: DESIGN.PAGE.WIDTH,
                    height: DESIGN.PAGE.MIN_HEIGHT,
                    backgroundColor: DESIGN.COLORS.pageBg,
                    border: `1px solid ${DESIGN.PAGE.BORDER}`,
                    boxShadow: DESIGN.PAGE.SHADOW,
                    borderRadius: '2px',
                    overflow: 'hidden',
                }}
                role="region"
                aria-label={`Page ${pageIndex + 1}`}
            >
                {/* Optional lined paper overlay */}
                {showLineGuides && (
                    <div
                        className="absolute inset-0 pointer-events-none"
                        aria-hidden="true"
                        style={{
                            backgroundImage: `repeating-linear-gradient(
                                to bottom,
                                transparent,
                                transparent ${27 - 1}px,
                                rgba(255,255,255,0.03) ${27 - 1}px,
                                rgba(255,255,255,0.03) ${27}px
                            )`,
                            backgroundPosition: `0 ${DESIGN.PAGE.MARGIN}px`,
                        }}
                    />
                )}

                {/* Text Editor with wrapping support */}
                <TextDocument
                    pageId={pageId}
                    initialHtml={html}
                    onContentChange={onContentChange}
                    onPageSplit={onPageSplit}
                    wrapRegions={wrapRegions}
                    wrapVersion={wrapVersion}
                />
            </div>
        </div>
    );
};

export const PageContainer = React.memo(PageContainerInner, (prev, next) => {
    return (
        prev.pageId === next.pageId &&
        prev.pageIndex === next.pageIndex &&
        prev.showLineGuides === next.showLineGuides &&
        prev.wrapVersion === next.wrapVersion
    );
});
