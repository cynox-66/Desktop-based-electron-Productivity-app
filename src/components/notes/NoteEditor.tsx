import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNotesStore } from '../../store/useNotesStore';
import { Block, SpatialDocumentJSON, PreviewJSON, ShapeType } from '../../types';
import { InteractableBlock } from './blocks/InteractableBlock';
import { FloatingToolbar } from './FloatingToolbar';
import { v4 as uuidv4 } from 'uuid';
import clsx from 'clsx';
import { sanitizeHTML, extractPlainText } from '../../utils/sanitize';

interface NoteEditorProps {
    noteId: string | null;
    isOpen: boolean;
    onClose: () => void;
}

/**
 * Uncontrolled ContentEditable Component
 * Avoids cursor jumping by NOT re-rendering on every keystroke.
 * Content is captured on blur only.
 */
interface UncontrolledEditableProps {
    initialContent: string;
    onBlur: (content: string) => void;
    className?: string;
    style?: React.CSSProperties;
    placeholder?: string;
}

const UncontrolledEditable: React.FC<UncontrolledEditableProps> = ({
    initialContent,
    onBlur,
    className,
    style,
    placeholder = 'Type here...',
}) => {
    const ref = useRef<HTMLDivElement>(null);
    const initialRef = useRef(initialContent);

    // Set initial content only once on mount
    useEffect(() => {
        if (ref.current && initialRef.current !== undefined) {
            // Sanitize before inserting into DOM
            ref.current.innerHTML = sanitizeHTML(initialRef.current);
        }
    }, []);

    const handleBlur = useCallback(() => {
        if (ref.current) {
            const html = ref.current.innerHTML;
            // Sanitize before passing back
            onBlur(sanitizeHTML(html));
        }
    }, [onBlur]);

    return (
        <div
            ref={ref}
            contentEditable
            suppressContentEditableWarning
            onBlur={handleBlur}
            className={className}
            style={style}
            data-placeholder={placeholder}
        />
    );
};

export const NoteEditor: React.FC<NoteEditorProps> = ({ noteId, isOpen, onClose }) => {
    const { getNote, saveNote } = useNotesStore();

    // Editor State
    const [title, setTitle] = useState('Untitled Note');
    const [blocks, setBlocks] = useState<Block[]>([]);
    const [selection, setSelection] = useState<Set<string>>(new Set());
    const [tool, setTool] = useState<'select' | 'text' | 'pen' | 'shape' | 'eraser'>('select');
    const [isDirty, setIsDirty] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [penColor, setPenColor] = useState('#3b82f6');
    const [penStrokeWidth, setPenStrokeWidth] = useState(4);

    // Drawing state
    const [isDrawing, setIsDrawing] = useState(false);
    const [currentStroke, setCurrentStroke] = useState<{ x: number; y: number }[]>([]);

    // Undo/Redo History
    const [history, setHistory] = useState<Block[][]>([]);
    const [historyIndex, setHistoryIndex] = useState(-1);

    // Pan & Zoom
    const [viewState, setViewState] = useState({ x: 0, y: 0, zoom: 1 });
    const canvasRef = useRef<HTMLDivElement>(null);

    // Load note on open
    useEffect(() => {
        if (!isOpen || !noteId) return;

        const loadNote = async () => {
            const note = await getNote(noteId);
            if (note) {
                setTitle(note.title);
                try {
                    const doc: SpatialDocumentJSON = JSON.parse(note.content);
                    // Sanitize all text content on load
                    const sanitizedBlocks = (doc.blocks || []).map(block => {
                        if (block.type === 'text' || block.type === 'shape') {
                            return { ...block, content: sanitizeHTML(block.content || '') };
                        }
                        return block;
                    });
                    setBlocks(sanitizedBlocks);
                    setHistory([sanitizedBlocks]);
                    setHistoryIndex(0);
                } catch {
                    setBlocks([]);
                    setHistory([[]]);
                    setHistoryIndex(0);
                }
            } else {
                setTitle('Untitled Note');
                setBlocks([]);
                setHistory([[]]);
                setHistoryIndex(0);
            }
            setIsDirty(false);
            setSelection(new Set());
            setViewState({ x: 0, y: 0, zoom: 1 });
        };
        loadNote();
    }, [isOpen, noteId, getNote]);

    // FIX #3: Zoom-towards-pointer coordinate transform
    const screenToWorld = useCallback((sx: number, sy: number) => ({
        x: (sx - viewState.x) / viewState.zoom,
        y: (sy - viewState.y) / viewState.zoom,
    }), [viewState]);

    // Update blocks with history tracking
    const updateBlocks = useCallback((updater: (prev: Block[]) => Block[]) => {
        setBlocks(prev => {
            const next = updater(prev);
            // Add to history
            setHistory(h => {
                const newHistory = h.slice(0, historyIndex + 1);
                newHistory.push(next);
                // Keep only last 50 states
                if (newHistory.length > 50) newHistory.shift();
                return newHistory;
            });
            setHistoryIndex(i => Math.min(i + 1, 49));
            setIsDirty(true);
            return next;
        });
    }, [historyIndex]);

    // Undo
    const handleUndo = useCallback(() => {
        if (historyIndex <= 0) return;
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);
        setBlocks(history[newIndex]);
        setIsDirty(true);
    }, [historyIndex, history]);

    // Redo
    const handleRedo = useCallback(() => {
        if (historyIndex >= history.length - 1) return;
        const newIndex = historyIndex + 1;
        setHistoryIndex(newIndex);
        setBlocks(history[newIndex]);
        setIsDirty(true);
    }, [historyIndex, history]);

    // Get currently selected block
    const selectedBlock = useMemo(() => {
        if (selection.size !== 1) return null;
        const id = Array.from(selection)[0];
        return blocks.find(b => b.id === id) || null;
    }, [selection, blocks]);

    // Delete selected block
    const handleDeleteBlock = useCallback(() => {
        if (!selectedBlock) return;
        updateBlocks(prev => prev.filter(b => b.id !== selectedBlock.id));
        setSelection(new Set());
    }, [selectedBlock, updateBlocks]);

    // Handle toolbar actions
    const handleToolbarAction = useCallback((action: string) => {
        if (!selectedBlock) return;

        if (action === 'bold' || action === 'italic' || action === 'underline') {
            document.execCommand(action, false);
            setIsDirty(true);
            return;
        }

        if (action.startsWith('shape:')) {
            const shapeType = action.split(':')[1] as ShapeType;
            updateBlocks(prev => prev.map(b =>
                b.id === selectedBlock.id ? { ...b, shapeType } : b
            ));
            return;
        }

        if (action.startsWith('color:')) {
            const color = action.split(':')[1];
            setPenColor(color);
            if (selectedBlock) {
                updateBlocks(prev => prev.map(b =>
                    b.id === selectedBlock.id
                        ? { ...b, style: { ...b.style, color, borderColor: color }, strokeColor: color }
                        : b
                ));
            }
            return;
        }

        if (action.startsWith('pensize:')) {
            const size = parseInt(action.split(':')[1], 10);
            setPenStrokeWidth(size);
            if (selectedBlock && selectedBlock.type === 'drawing') {
                updateBlocks(prev => prev.map(b =>
                    b.id === selectedBlock.id ? { ...b, strokeWidth: size } : b
                ));
            }
            return;
        }
    }, [selectedBlock, updateBlocks]);

    // Handle click to create text or shape block
    const handleCanvasClick = useCallback((e: React.MouseEvent) => {
        if ((e.target as HTMLElement).closest('.block-container')) return;

        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;

        const { x, y } = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);

        if (tool === 'text') {
            const newBlock: Block = {
                id: uuidv4(),
                type: 'text',
                x,
                y,
                width: 200,
                height: 40,
                zIndex: blocks.length + 1,
                content: '',
                style: { fontSize: 16, color: '#e0e0e0' }, // FIX #7: Better default text color
            };
            updateBlocks(prev => [...prev, newBlock]);
            setSelection(new Set([newBlock.id]));
        } else if (tool === 'shape') {
            const newBlock: Block = {
                id: uuidv4(),
                type: 'shape',
                shapeType: 'rounded-rect',
                x,
                y,
                width: 150,
                height: 100,
                zIndex: blocks.length + 1,
                content: '',
                style: {
                    backgroundColor: '#1e1e1e',
                    borderColor: '#3b82f6',
                    borderWidth: 2,
                },
            };
            updateBlocks(prev => [...prev, newBlock]);
            setSelection(new Set([newBlock.id]));
        } else if (tool === 'select') {
            setSelection(new Set());
        }
    }, [tool, blocks.length, screenToWorld, updateBlocks]);

    // FIX #4: Generate meaningful preview
    const generatePreview = useCallback((blocksToPreview: Block[]): PreviewJSON => {
        const textBlocks = blocksToPreview.filter(b => b.type === 'text');
        const shapeBlocks = blocksToPreview.filter(b => b.type === 'shape');
        const drawingBlocks = blocksToPreview.filter(b => b.type === 'drawing');

        // Extract plain text from HTML content
        let textSnippet = '';
        for (const block of textBlocks) {
            const plainText = extractPlainText(block.content || '');
            if (plainText.trim()) {
                textSnippet = plainText.trim().slice(0, 100);
                break;
            }
        }

        // If no text, generate descriptive preview
        if (!textSnippet) {
            if (drawingBlocks.length > 0 && shapeBlocks.length > 0) {
                textSnippet = `Drawing & shapes note (${drawingBlocks.length} drawings, ${shapeBlocks.length} shapes)`;
            } else if (drawingBlocks.length > 0) {
                textSnippet = `Drawing note (${drawingBlocks.length} stroke${drawingBlocks.length > 1 ? 's' : ''})`;
            } else if (shapeBlocks.length > 0) {
                textSnippet = `Shape-based note (${shapeBlocks.length} shape${shapeBlocks.length > 1 ? 's' : ''})`;
            } else {
                textSnippet = 'Empty note';
            }
        }

        return {
            textSnippet,
            blockCount: blocksToPreview.length,
        };
    }, []);

    // Handle save
    const handleSave = useCallback(async () => {
        if (!noteId) return;
        setIsSaving(true);

        try {
            // Sanitize all content before saving
            const sanitizedBlocks = blocks.map(block => {
                if (block.type === 'text' || block.type === 'shape') {
                    return { ...block, content: sanitizeHTML(block.content || '') };
                }
                return block;
            });

            const content: SpatialDocumentJSON = { version: 1, blocks: sanitizedBlocks };
            const preview = generatePreview(sanitizedBlocks);

            await saveNote({
                id: noteId,
                title,
                content: JSON.stringify(content),
                previewSnapshot: JSON.stringify(preview),
            });
            setIsDirty(false);
        } finally {
            setIsSaving(false);
        }
    }, [noteId, blocks, title, saveNote, generatePreview]);

    // Handle close
    const handleClose = useCallback(() => {
        if (isDirty) {
            if (!confirm('You have unsaved changes. Discard and close?')) return;
        }
        onClose();
    }, [isDirty, onClose]);

    // Keyboard shortcuts
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 's') {
                e.preventDefault();
                handleSave();
            }
            if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
                e.preventDefault();
                if (e.shiftKey) {
                    handleRedo();
                } else {
                    handleUndo();
                }
            }
            if (e.key === 'Escape') {
                if (selection.size > 0) {
                    setSelection(new Set());
                }
            }
            if ((e.key === 'Backspace' || e.key === 'Delete') && selection.size > 0) {
                const target = e.target as HTMLElement;
                if (!target.closest('[contenteditable]')) {
                    e.preventDefault();
                    handleDeleteBlock();
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, handleSave, handleUndo, handleRedo, handleDeleteBlock, selection]);

    // FIX #3: Wheel handler with zoom-towards-pointer
    const handleWheel = useCallback((e: React.WheelEvent) => {
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            const rect = canvasRef.current?.getBoundingClientRect();
            if (!rect) return;

            // Mouse position relative to canvas
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            // Calculate zoom factor
            const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
            const newZoom = Math.max(0.25, Math.min(4, viewState.zoom * zoomFactor));
            const zoomRatio = newZoom / viewState.zoom;

            // Adjust pan to keep content under mouse stable
            const newX = mouseX - (mouseX - viewState.x) * zoomRatio;
            const newY = mouseY - (mouseY - viewState.y) * zoomRatio;

            setViewState({
                x: newX,
                y: newY,
                zoom: newZoom,
            });
        } else {
            setViewState(prev => ({
                x: prev.x - e.deltaX,
                y: prev.y - e.deltaY,
                zoom: prev.zoom,
            }));
        }
    }, [viewState]);

    // Pen drawing handlers
    const handlePenDown = useCallback((e: React.PointerEvent) => {
        if (tool !== 'pen') return;
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        setIsDrawing(true);
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;
        const { x, y } = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
        setCurrentStroke([{ x, y }]);
    }, [tool, screenToWorld]);

    const handlePenMove = useCallback((e: React.PointerEvent) => {
        if (!isDrawing || tool !== 'pen') return;
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;
        const { x, y } = screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
        setCurrentStroke(prev => [...prev, { x, y }]);
    }, [isDrawing, tool, screenToWorld]);

    const handlePenUp = useCallback(() => {
        if (!isDrawing || currentStroke.length < 2) {
            setIsDrawing(false);
            setCurrentStroke([]);
            return;
        }

        // Create drawing block from stroke
        const minX = Math.min(...currentStroke.map(p => p.x));
        const minY = Math.min(...currentStroke.map(p => p.y));
        const maxX = Math.max(...currentStroke.map(p => p.x));
        const maxY = Math.max(...currentStroke.map(p => p.y));
        const padding = 10;

        const newBlock: Block = {
            id: uuidv4(),
            type: 'drawing',
            x: minX - padding,
            y: minY - padding,
            width: maxX - minX + padding * 2,
            height: maxY - minY + padding * 2,
            zIndex: blocks.length + 1,
            content: '',
            style: {},
            points: currentStroke.map(p => ({ x: p.x - minX + padding, y: p.y - minY + padding })),
            strokeColor: penColor,
            strokeWidth: penStrokeWidth,
        };

        updateBlocks(prev => [...prev, newBlock]);
        setIsDrawing(false);
        setCurrentStroke([]);
    }, [isDrawing, currentStroke, blocks.length, penColor, penStrokeWidth, updateBlocks]);

    // FIX #1: Handle text content update (called on blur from UncontrolledEditable)
    const handleTextContentUpdate = useCallback((blockId: string, newContent: string) => {
        // Sanitize content before storing
        const sanitized = sanitizeHTML(newContent);
        updateBlocks(prev =>
            prev.map(b => b.id === blockId ? { ...b, content: sanitized } : b)
        );
    }, [updateBlocks]);

    const tools = [
        { id: 'select', label: '↖', title: 'Select' },
        { id: 'text', label: 'T', title: 'Text' },
        { id: 'shape', label: '□', title: 'Shape' },
        { id: 'pen', label: '✎', title: 'Pen' },
        { id: 'eraser', label: '⌫', title: 'Eraser' },
    ] as const;

    // FIX #5: Batch drawing paths for performance - memoize SVG path data
    const drawingBlockPaths = useMemo(() => {
        return blocks
            .filter(b => b.type === 'drawing' && b.points && b.points.length > 1)
            .map(block => ({
                id: block.id,
                pathData: `M ${block.points!.map(p => `${p.x} ${p.y}`).join(' L ')}`,
                strokeColor: block.strokeColor || '#3b82f6',
                strokeWidth: block.strokeWidth || 3,
            }));
    }, [blocks]);

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[70] bg-[#0a0a0a] flex flex-col"
                >
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-black/50 backdrop-blur-xl">
                        <div className="flex items-center gap-4">
                            <button
                                onClick={handleClose}
                                className="text-xs font-mono text-gray-400 hover:text-white transition-colors uppercase tracking-widest"
                            >
                                ← Back
                            </button>
                            <input
                                type="text"
                                value={title}
                                onChange={(e) => { setTitle(e.target.value); setIsDirty(true); }}
                                className="bg-transparent text-xl font-serif text-white outline-none border-b border-transparent focus:border-white/20 transition-colors"
                                placeholder="Note title..."
                            />
                        </div>

                        {/* FIX #7: Improved visibility of save indicator */}
                        <div className="flex items-center gap-4">
                            <div className={clsx(
                                "flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono uppercase tracking-widest transition-all",
                                isDirty
                                    ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                                    : "bg-green-500/20 text-green-400 border border-green-500/30"
                            )}>
                                <span className={clsx(
                                    "w-2 h-2 rounded-full",
                                    isDirty ? "bg-amber-400 animate-pulse" : "bg-green-400"
                                )} />
                                {isSaving ? "Saving..." : isDirty ? "Unsaved" : "Saved"}
                            </div>
                            <button
                                onClick={handleSave}
                                disabled={!isDirty || isSaving}
                                className={clsx(
                                    "px-4 py-2 text-xs font-mono uppercase tracking-widest rounded-lg transition-all",
                                    isDirty && !isSaving
                                        ? "bg-white text-black hover:bg-gray-200"
                                        : "bg-white/10 text-gray-500 cursor-not-allowed"
                                )}
                            >
                                Save Note
                            </button>
                        </div>
                    </div>

                    {/* Toolbar */}
                    <div className="flex items-center justify-center gap-2 py-3 border-b border-white/5 bg-black/30">
                        {tools.map((t) => (
                            <button
                                key={t.id}
                                onClick={() => setTool(t.id)}
                                title={t.title}
                                className={clsx(
                                    "w-10 h-10 flex items-center justify-center rounded-xl text-lg transition-all",
                                    tool === t.id
                                        ? "bg-white text-black shadow-lg"
                                        : "text-gray-400 hover:text-white hover:bg-white/10"
                                )}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>

                    {/* Canvas */}
                    <div
                        ref={canvasRef}
                        onWheel={handleWheel}
                        onClick={handleCanvasClick}
                        onPointerDown={handlePenDown}
                        onPointerMove={handlePenMove}
                        onPointerUp={handlePenUp}
                        onPointerCancel={handlePenUp}
                        className={clsx(
                            "flex-1 relative overflow-hidden",
                            tool === 'pen' ? 'cursor-crosshair' : tool === 'text' || tool === 'shape' ? 'cursor-crosshair' : 'cursor-default'
                        )}
                        style={{ background: 'radial-gradient(circle at center, #111 0%, #0a0a0a 100%)', touchAction: 'none' }}
                    >
                        {/* Transform container */}
                        <div
                            style={{
                                transform: `translate(${viewState.x}px, ${viewState.y}px) scale(${viewState.zoom})`,
                                transformOrigin: '0 0',
                            }}
                            className="absolute inset-0"
                        >
                            {/* Grid overlay */}
                            <div
                                className="absolute inset-0 pointer-events-none opacity-10"
                                style={{
                                    backgroundImage: 'radial-gradient(circle, #333 1px, transparent 1px)',
                                    backgroundSize: '40px 40px',
                                }}
                            />

                            {/* SVG Drawing Layer - Current stroke being drawn */}
                            <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" style={{ minWidth: '10000px', minHeight: '10000px' }}>
                                {isDrawing && currentStroke.length > 1 && (
                                    <path
                                        d={`M ${currentStroke.map(p => `${p.x} ${p.y}`).join(' L ')}`}
                                        fill="none"
                                        stroke={penColor}
                                        strokeWidth={penStrokeWidth}
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    />
                                )}
                            </svg>

                            {/* Blocks */}
                            {blocks.map((block) => (
                                <InteractableBlock
                                    key={block.id}
                                    block={block}
                                    isSelected={selection.has(block.id)}
                                    isEraserMode={tool === 'eraser'}
                                    zoom={viewState.zoom}
                                    onSelect={() => setSelection(new Set([block.id]))}
                                    onUpdate={(updates) => {
                                        updateBlocks(prev =>
                                            prev.map(b => b.id === block.id ? { ...b, ...updates } : b)
                                        );
                                    }}
                                    onCommit={() => setIsDirty(true)}
                                    onErase={() => {
                                        updateBlocks(prev => prev.filter(b => b.id !== block.id));
                                        setSelection(new Set());
                                    }}
                                >
                                    {/* Block content based on type */}
                                    <div
                                        className={clsx(
                                            "w-full h-full rounded-lg transition-all",
                                            selection.has(block.id)
                                                ? "ring-2 ring-blue-500/30"
                                                : "hover:ring-1 hover:ring-white/20"
                                        )}
                                        style={{
                                            backgroundColor: block.style.backgroundColor || 'transparent',
                                            border: block.type === 'shape' ? `2px solid ${block.style.borderColor || '#444'}` : 'none',
                                            borderRadius: block.shapeType === 'circle' || block.shapeType === 'ellipse' ? '50%' : block.shapeType === 'rounded-rect' ? '12px' : '4px',
                                        }}
                                    >
                                        {/* FIX #1: Uncontrolled Text Editing */}
                                        {block.type === 'text' && (
                                            <UncontrolledEditable
                                                key={`text-${block.id}`}
                                                initialContent={block.content || ''}
                                                onBlur={(content) => handleTextContentUpdate(block.id, content)}
                                                className="w-full h-full p-3 outline-none text-white overflow-hidden"
                                                style={{
                                                    fontSize: block.style.fontSize || 16,
                                                    color: block.style.color || '#e0e0e0',
                                                    fontWeight: block.style.fontWeight || 'normal',
                                                    fontStyle: block.style.fontStyle || 'normal',
                                                    textDecoration: block.style.textDecoration || 'none',
                                                }}
                                                placeholder="Type here..."
                                            />
                                        )}
                                        {block.type === 'shape' && (
                                            <UncontrolledEditable
                                                key={`shape-${block.id}`}
                                                initialContent={block.content || ''}
                                                onBlur={(content) => handleTextContentUpdate(block.id, content)}
                                                className="w-full h-full flex items-center justify-center p-2 outline-none text-white/80 text-sm"
                                                placeholder=""
                                            />
                                        )}
                                        {/* FIX #5: Optimized drawing rendering */}
                                        {block.type === 'drawing' && block.points && (
                                            <svg className="w-full h-full" viewBox={`0 0 ${block.width} ${block.height}`}>
                                                <path
                                                    d={drawingBlockPaths.find(p => p.id === block.id)?.pathData || ''}
                                                    fill="none"
                                                    stroke={block.strokeColor || '#3b82f6'}
                                                    strokeWidth={block.strokeWidth || 3}
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                />
                                            </svg>
                                        )}
                                    </div>
                                </InteractableBlock>
                            ))}
                        </div>

                        {/* FIX #7: Improved zoom indicator */}
                        <div className="absolute bottom-4 right-4 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10">
                            <span className="text-sm font-mono text-white/80">
                                {Math.round(viewState.zoom * 100)}%
                            </span>
                        </div>

                        {/* Floating Toolbar */}
                        <AnimatePresence>
                            {selectedBlock && (
                                <FloatingToolbar
                                    x={(selectedBlock.x * viewState.zoom) + viewState.x}
                                    y={(selectedBlock.y * viewState.zoom) + viewState.y}
                                    zoom={viewState.zoom}
                                    blockType={selectedBlock.type}
                                    shapeType={selectedBlock.shapeType}
                                    activeColor={selectedBlock.type === 'drawing' ? (selectedBlock.strokeColor || penColor) : (selectedBlock.style.color || penColor)}
                                    penSize={selectedBlock.type === 'drawing' ? (selectedBlock.strokeWidth || penStrokeWidth) : penStrokeWidth}
                                    onAction={handleToolbarAction}
                                    onDelete={handleDeleteBlock}
                                />
                            )}
                        </AnimatePresence>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};
