/**
 * Meridian — FloatingLayer (v2.5 — Pointer Events Fix)
 *
 * Renders all floating objects (shapes) positioned absolutely over the page container.
 * Shapes live here, independent of text flow.
 *
 * Phase 2.5 fix:
 *   - Shape wrappers no longer cover the entire page (removed inset: 0)
 *   - Each shape only claims pointer-events within its own bounds
 *   - Clicks on empty space pass through to DocumentEditor
 */

import React, { useCallback } from 'react';
import { FloatingObject } from '../../../types';
import { useEditorStore } from '../../../store/useEditorStore';
import { ShapeObject } from './ShapeObject';

interface FloatingLayerProps {
    objects: FloatingObject[];
    selectedId: string | null;
    onWrapRecalc: () => void;
}

export const FloatingLayer: React.FC<FloatingLayerProps> = ({ objects, selectedId, onWrapRecalc }) => {
    const store = useEditorStore();

    const handleSelect = useCallback((id: string) => {
        store.selectObject(id);
    }, [store]);

    const handleCommit = useCallback((id: string, updates: Partial<FloatingObject>) => {
        store.updateFloatingObject(id, updates);
        store.pushHistory();
        requestAnimationFrame(() => onWrapRecalc());
    }, [store, onWrapRecalc]);

    const handleDelete = useCallback((id: string) => {
        store.deleteFloatingObject(id);
        requestAnimationFrame(() => onWrapRecalc());
    }, [store, onWrapRecalc]);

    if (objects.length === 0) return null;

    return (
        <div
            className="absolute inset-0 pointer-events-none"
            style={{ zIndex: 10 }}
        >
            {objects.map(obj => (
                <ShapeObject
                    key={obj.id}
                    obj={obj}
                    isSelected={selectedId === obj.id}
                    onSelect={() => handleSelect(obj.id)}
                    onCommit={(updates) => handleCommit(obj.id, updates)}
                    onDelete={() => handleDelete(obj.id)}
                />
            ))}
        </div>
    );
};
