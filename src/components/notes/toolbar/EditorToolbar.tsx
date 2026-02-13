/**
 * Meridian — EditorToolbar (v2.5 — Selection State Sync)
 *
 * Professional top toolbar for document editing.
 *
 * Phase 2.5 fix: Toolbar now reflects current selection formatting.
 *   - Listens for 'selectionchange' events
 *   - Detects bold/italic/underline via queryCommandState
 *   - Detects alignment via queryCommandState
 *   - Detects font size via computed style on selection
 *   - Detects block type (p/h1/h2/h3) via queryCommandValue
 *   - Updates toolbar buttons reactively
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import clsx from 'clsx';
import { DESIGN } from '../../../types';
import { useEditorStore } from '../../../store/useEditorStore';

// === Formatting State ===
interface FormatState {
    bold: boolean;
    italic: boolean;
    underline: boolean;
    alignLeft: boolean;
    alignCenter: boolean;
    alignRight: boolean;
    blockTag: string;
    fontSize: number;
}

const DEFAULT_FORMAT: FormatState = {
    bold: false,
    italic: false,
    underline: false,
    alignLeft: true,
    alignCenter: false,
    alignRight: false,
    blockTag: 'div',
    fontSize: DESIGN.DEFAULT_FONT_SIZE as number,
};

/**
 * Read current formatting state from the DOM selection.
 * Uses queryCommandState for boolean flags and computed styles for values.
 */
function detectFormatting(): FormatState {
    try {
        const bold = document.queryCommandState('bold');
        const italic = document.queryCommandState('italic');
        const underline = document.queryCommandState('underline');
        const alignLeft = document.queryCommandState('justifyLeft');
        const alignCenter = document.queryCommandState('justifyCenter');
        const alignRight = document.queryCommandState('justifyRight');

        // Detect block type
        let blockTag = 'div';
        const blockValue = document.queryCommandValue('formatBlock');
        if (blockValue) {
            const normalized = blockValue.toLowerCase().replace(/[<>]/g, '');
            if (['h1', 'h2', 'h3'].includes(normalized)) {
                blockTag = normalized;
            }
        }

        // Detect font size from the selection anchor node
        let fontSize: number = DESIGN.DEFAULT_FONT_SIZE;
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && sel.anchorNode) {
            const el = sel.anchorNode.nodeType === Node.ELEMENT_NODE
                ? sel.anchorNode as HTMLElement
                : sel.anchorNode.parentElement;
            if (el) {
                const computed = window.getComputedStyle(el);
                const parsedSize = parseFloat(computed.fontSize);
                if (!isNaN(parsedSize) && parsedSize > 0) {
                    fontSize = Math.round(parsedSize);
                }
            }
        }

        return {
            bold,
            italic,
            underline,
            alignLeft: alignLeft || (!alignCenter && !alignRight),
            alignCenter,
            alignRight,
            blockTag,
            fontSize,
        };
    } catch {
        return DEFAULT_FORMAT;
    }
}

// === Icon Components ===
const icons = {
    bold: <span className="font-bold text-xs">B</span>,
    italic: <span className="italic text-xs">I</span>,
    underline: <span className="underline text-xs">U</span>,
    alignLeft: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="17" y1="10" x2="3" y2="10" /><line x1="21" y1="6" x2="3" y2="6" /><line x1="21" y1="14" x2="3" y2="14" /><line x1="17" y1="18" x2="3" y2="18" />
        </svg>
    ),
    alignCenter: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="18" y1="10" x2="6" y2="10" /><line x1="21" y1="6" x2="3" y2="6" /><line x1="21" y1="14" x2="3" y2="14" /><line x1="18" y1="18" x2="6" y2="18" />
        </svg>
    ),
    alignRight: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="21" y1="10" x2="7" y2="10" /><line x1="21" y1="6" x2="3" y2="6" /><line x1="21" y1="14" x2="3" y2="14" /><line x1="21" y1="18" x2="7" y2="18" />
        </svg>
    ),
    shape: (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
        </svg>
    ),
    undo: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
        </svg>
    ),
    redo: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.13-9.36L23 10" />
        </svg>
    ),
    bringFront: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="8" y="2" width="14" height="14" rx="1" /><rect x="2" y="8" width="14" height="14" rx="1" fill="currentColor" fillOpacity="0.1" />
        </svg>
    ),
    sendBack: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="2" y="2" width="14" height="14" rx="1" /><rect x="8" y="8" width="14" height="14" rx="1" fill="currentColor" fillOpacity="0.1" />
        </svg>
    ),
    trash: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
    ),
};

const HEADINGS = [
    { label: 'Normal', tag: 'div' },
    { label: 'H1', tag: 'h1' },
    { label: 'H2', tag: 'h2' },
    { label: 'H3', tag: 'h3' },
];

const SHAPES = [
    { id: 'rect' as const, label: 'Rectangle', icon: '▢' },
    { id: 'rounded' as const, label: 'Rounded', icon: '▢' },
    { id: 'circle' as const, label: 'Circle', icon: '○' },
    { id: 'ellipse' as const, label: 'Ellipse', icon: '⬭' },
];

export const EditorToolbar: React.FC = () => {
    const store = useEditorStore();
    const [showColorPicker, setShowColorPicker] = useState(false);
    const [customColor, setCustomColor] = useState('#ffffff');
    const [formatState, setFormatState] = useState<FormatState>(DEFAULT_FORMAT);
    const colorPickerRef = useRef<HTMLDivElement>(null);
    const selectedObject = store.getSelectedObject();
    const isShapeMode = store.tool === 'shape';

    // Listen for selection changes to update toolbar state
    useEffect(() => {
        const handleSelectionChange = () => {
            // Only detect formatting if selection is inside a page-text-content
            const sel = window.getSelection();
            if (!sel || sel.rangeCount === 0) return;
            const anchor = sel.anchorNode;
            if (!anchor) return;
            const el = anchor.nodeType === Node.ELEMENT_NODE
                ? anchor as HTMLElement
                : anchor.parentElement;
            if (!el || !el.closest('.page-text-content')) return;

            const newState = detectFormatting();
            setFormatState(newState);
        };

        document.addEventListener('selectionchange', handleSelectionChange);
        return () => document.removeEventListener('selectionchange', handleSelectionChange);
    }, []);

    // Close color picker on outside click
    useEffect(() => {
        if (!showColorPicker) return;
        const handler = (e: MouseEvent) => {
            if (colorPickerRef.current && !colorPickerRef.current.contains(e.target as Node)) {
                setShowColorPicker(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [showColorPicker]);

    const handleExecCommand = useCallback((cmd: string, value?: string) => {
        document.execCommand(cmd, false, value);
        store.setDirty(true);
        // Update format state after command
        requestAnimationFrame(() => {
            setFormatState(detectFormatting());
        });
    }, [store]);

    const handleFormatBlock = useCallback((tag: string) => {
        if (tag === 'div') {
            document.execCommand('formatBlock', false, '<div>');
        } else {
            document.execCommand('formatBlock', false, `<${tag}>`);
        }
        store.setDirty(true);
        requestAnimationFrame(() => {
            setFormatState(detectFormatting());
        });
    }, [store]);

    const applyTextColor = useCallback((color: string) => {
        document.execCommand('foreColor', false, color);
        store.setDirty(true);
        setShowColorPicker(false);
    }, [store]);

    const handleClearDocument = useCallback(() => {
        if (store.pages.some(p => p.html.trim())) {
            if (!confirm('Clear all document content?')) return;
        }
        store.initEditor(store.noteId || '', store.title, []);
    }, [store]);

    return (
        <div
            className="flex items-center gap-1 px-3 py-2 border-b border-white/[0.06] bg-[#0d0d0d]/80 backdrop-blur-xl flex-wrap"
            data-toolbar="true"
            onPointerDown={(e) => e.stopPropagation()}
        >
            {/* === Text Formatting === */}
            <div className="flex items-center gap-0.5">
                <ToolbarButton onClick={() => handleExecCommand('bold')} label="Bold (⌘B)" active={formatState.bold}>
                    {icons.bold}
                </ToolbarButton>
                <ToolbarButton onClick={() => handleExecCommand('italic')} label="Italic (⌘I)" active={formatState.italic}>
                    {icons.italic}
                </ToolbarButton>
                <ToolbarButton onClick={() => handleExecCommand('underline')} label="Underline (⌘U)" active={formatState.underline}>
                    {icons.underline}
                </ToolbarButton>
            </div>

            <Divider />

            {/* === Heading Styles === */}
            <select
                onChange={(e) => handleFormatBlock(e.target.value)}
                value={formatState.blockTag}
                className="bg-white/[0.06] border border-white/[0.08] rounded-md px-2 py-1 text-xs text-white/80 outline-none hover:bg-white/[0.1] transition-colors cursor-pointer h-8"
                aria-label="Heading style"
            >
                {HEADINGS.map(h => (
                    <option key={h.tag} value={h.tag} className="bg-[#1a1a1a]">{h.label}</option>
                ))}
            </select>

            {/* === Font Size === */}
            <select
                value={formatState.fontSize}
                onChange={(e) => {
                    const size = parseInt(e.target.value, 10);
                    store.setActiveFontSize(size);
                    handleExecCommand('fontSize', '7');
                    requestAnimationFrame(() => {
                        const fonts = document.querySelectorAll('font[size="7"]');
                        fonts.forEach(el => {
                            const span = document.createElement('span');
                            span.style.fontSize = `${size}px`;
                            span.innerHTML = el.innerHTML;
                            el.replaceWith(span);
                        });
                        setFormatState(detectFormatting());
                    });
                }}
                className="bg-white/[0.06] border border-white/[0.08] rounded-md px-2 py-1 text-xs text-white/80 outline-none hover:bg-white/[0.1] transition-colors cursor-pointer h-8"
                aria-label="Font size"
            >
                {DESIGN.FONT_SIZES.map(s => (
                    <option key={s} value={s} className="bg-[#1a1a1a]">{s}px</option>
                ))}
            </select>

            {/* === Font Family === */}
            <select
                value={store.activeFontFamily}
                onChange={(e) => {
                    store.setActiveFontFamily(e.target.value);
                    handleExecCommand('fontName', e.target.value);
                }}
                className="bg-white/[0.06] border border-white/[0.08] rounded-md px-2 py-1 text-xs text-white/80 outline-none hover:bg-white/[0.1] transition-colors cursor-pointer h-8"
                aria-label="Font family"
            >
                {DESIGN.FONT_FAMILIES.map(f => (
                    <option key={f.value} value={f.value} className="bg-[#1a1a1a]">{f.label}</option>
                ))}
            </select>

            <Divider />

            {/* === Alignment === */}
            <div className="flex items-center gap-0.5">
                <ToolbarButton onClick={() => handleExecCommand('justifyLeft')} label="Align Left" active={formatState.alignLeft}>
                    {icons.alignLeft}
                </ToolbarButton>
                <ToolbarButton onClick={() => handleExecCommand('justifyCenter')} label="Align Center" active={formatState.alignCenter}>
                    {icons.alignCenter}
                </ToolbarButton>
                <ToolbarButton onClick={() => handleExecCommand('justifyRight')} label="Align Right" active={formatState.alignRight}>
                    {icons.alignRight}
                </ToolbarButton>
            </div>

            <Divider />

            {/* === Text Color === */}
            <div className="relative" ref={colorPickerRef}>
                <button
                    onClick={() => setShowColorPicker(!showColorPicker)}
                    className="w-7 h-7 rounded-md border border-white/10 hover:border-white/30 transition-all flex items-center justify-center"
                    title="Text Color"
                    aria-label="Text color picker"
                >
                    <span className="text-xs font-bold" style={{ color: customColor }}>A</span>
                    <div className="absolute bottom-0.5 left-1 right-1 h-[2px] rounded-full" style={{ backgroundColor: customColor }} />
                </button>

                {showColorPicker && (
                    <div className="absolute top-full left-0 mt-2 z-[200] bg-[#141414]/95 backdrop-blur-2xl border border-white/10 rounded-xl p-3 shadow-2xl min-w-[220px]">
                        <div className="text-[10px] text-white/40 font-mono uppercase mb-2">Text Color</div>
                        <div className="grid grid-cols-5 gap-1.5 mb-3">
                            {DESIGN.PRESET_COLORS.map(color => (
                                <button
                                    key={color}
                                    onClick={() => { setCustomColor(color); applyTextColor(color); }}
                                    className={clsx(
                                        'w-8 h-8 rounded-lg border-2 transition-all hover:scale-110',
                                        customColor === color ? 'border-white ring-1 ring-white/50' : 'border-white/10 hover:border-white/30'
                                    )}
                                    style={{ backgroundColor: color }}
                                    aria-label={`Color ${color}`}
                                />
                            ))}
                        </div>
                        <div className="flex items-center gap-2 pt-2 border-t border-white/[0.06]">
                            <input
                                type="color"
                                value={customColor}
                                onChange={(e) => {
                                    setCustomColor(e.target.value);
                                    applyTextColor(e.target.value);
                                }}
                                className="w-8 h-8 rounded-md cursor-pointer bg-transparent border-0"
                                aria-label="Custom color"
                            />
                            <span className="text-xs text-white/40 font-mono">{customColor.toUpperCase()}</span>
                        </div>
                    </div>
                )}
            </div>

            <Divider />

            {/* === Shape Tool Toggle === */}
            <ToolbarButton
                onClick={() => store.setTool(isShapeMode ? 'select' : 'shape')}
                label="Shape Tool (S)"
                active={isShapeMode}
            >
                {icons.shape}
            </ToolbarButton>

            {/* === Shape Type Selector (visible in shape mode) === */}
            {isShapeMode && (
                <div className="flex items-center gap-0.5">
                    {SHAPES.map(s => (
                        <ToolbarButton
                            key={s.id}
                            onClick={() => store.setActiveShapeType(s.id)}
                            active={store.activeShapeType === s.id}
                            label={s.label}
                        >
                            <span className="text-sm">{s.icon}</span>
                        </ToolbarButton>
                    ))}
                </div>
            )}

            {/* === Selected shape controls === */}
            {selectedObject && (
                <>
                    <Divider />
                    <ToolbarButton
                        onClick={() => store.bringToFront(selectedObject.id)}
                        label="Bring to Front"
                    >
                        {icons.bringFront}
                    </ToolbarButton>
                    <ToolbarButton
                        onClick={() => store.sendToBack(selectedObject.id)}
                        label="Send to Back"
                    >
                        {icons.sendBack}
                    </ToolbarButton>
                    <ToolbarButton
                        onClick={() => store.deleteFloatingObject(selectedObject.id)}
                        label="Delete shape"
                        className="hover:bg-red-500/10 hover:text-red-400"
                    >
                        {icons.trash}
                    </ToolbarButton>
                </>
            )}

            {/* === Spacer === */}
            <div className="flex-1" />

            {/* === Undo/Redo === */}
            <ToolbarButton
                onClick={() => store.undo()}
                label="Undo (⌘Z)"
                disabled={!store.canUndo()}
            >
                {icons.undo}
            </ToolbarButton>
            <ToolbarButton
                onClick={() => store.redo()}
                label="Redo (⌘⇧Z)"
                disabled={!store.canRedo()}
            >
                {icons.redo}
            </ToolbarButton>

            <Divider />

            {/* === Clear Document === */}
            <ToolbarButton
                onClick={handleClearDocument}
                label="Clear document"
                className="hover:bg-red-500/10 hover:text-red-400"
            >
                <span className="text-[10px] font-mono">CLR</span>
            </ToolbarButton>
        </div>
    );
};

// === Reusable Sub-Components ===

const Divider: React.FC = () => (
    <div className="w-px h-5 bg-white/[0.06] mx-1" />
);

interface ToolbarButtonProps {
    onClick: () => void;
    label: string;
    children: React.ReactNode;
    active?: boolean;
    disabled?: boolean;
    className?: string;
}

const ToolbarButton: React.FC<ToolbarButtonProps> = ({
    onClick,
    label,
    children,
    active,
    disabled,
    className,
}) => (
    <button
        onClick={(e) => {
            e.stopPropagation();
            e.preventDefault();
            onClick();
        }}
        onPointerDown={(e) => e.stopPropagation()}
        disabled={disabled}
        title={label}
        className={clsx(
            'w-7 h-7 flex items-center justify-center rounded-md transition-all text-xs',
            active
                ? 'bg-white/15 text-white ring-1 ring-white/20'
                : 'text-white/50 hover:text-white hover:bg-white/[0.08]',
            disabled && 'opacity-30 cursor-not-allowed',
            className
        )}
        aria-label={label}
    >
        {children}
    </button>
);
