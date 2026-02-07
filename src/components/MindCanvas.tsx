import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { getStroke } from 'perfect-freehand';
import clsx from 'clsx';
import { useDayStore } from '../store/useDayStore';
import { v4 as uuidv4 } from 'uuid';

// --- Types ---

type ElementType = 'text' | 'shape' | 'stroke';

interface SpatialElement {
    id: string;
    type: ElementType;
    x: number;
    y: number;
    width?: number;
    height?: number;
    rotation?: number;
    zIndex: number;

    // Text Specific
    content?: string;
    fontSize?: number;

    // Shape Specific
    shapeType?: 'rectangle' | 'circle' | 'line';
    backgroundColor?: string;
    borderColor?: string;
    style?: { color?: string };

    // Stroke Specific
    points?: { x: number; y: number; pressure?: number }[];
    strokeColor?: string;
    strokeSize?: number;
}

interface MindCanvasProps {
    isOpen: boolean;
    onClose: () => void;
    initialContent: string;
    dateId: string;
}

// --- Constants ---
const COLORS = ['#FFFFFF', '#3B82F6', '#EF4444', '#10B981', '#F59E0B'];

export const MindCanvas: React.FC<MindCanvasProps> = ({ isOpen, onClose, initialContent, dateId }) => {
    const { updateJournal } = useDayStore();

    // State
    const [elements, setElements] = useState<SpatialElement[]>([]);
    const [selection, setSelection] = useState<string | null>(null);
    const [tool, setTool] = useState<'select' | 'text' | 'pen' | 'rect' | 'circle'>('select');
    const [color, setColor] = useState(COLORS[0]); // Current active color

    // Drawing State
    const [currentStroke, setCurrentStroke] = useState<SpatialElement | null>(null);

    // Initial Load
    useEffect(() => {
        if (!isOpen) return;
        try {
            const parsed = JSON.parse(initialContent);
            if (parsed.version === 1 && Array.isArray(parsed.elements)) {
                // Parse legacy format or new format
                // Ensure zIndex exists
                const loaded = parsed.elements.map((e: any, i: number) => ({
                    ...e,
                    zIndex: e.zIndex || i
                }));
                setElements(loaded);
            }
        } catch {
            if (initialContent.trim()) {
                // Convert legacy text to a text block
                setElements([{
                    id: uuidv4(),
                    type: 'text',
                    x: 50, y: 50,
                    content: initialContent,
                    zIndex: 1,
                    fontSize: 16
                }]);
            } else {
                setElements([]);
            }
        }
    }, [isOpen, dateId, initialContent]); // Reset on open

    const save = useCallback(() => {
        const data = {
            version: 1,
            elements: elements
        };
        updateJournal(JSON.stringify(data));
    }, [elements, updateJournal]);

    useEffect(() => {
        if (isOpen) {
            const timeout = setTimeout(save, 1000);
            return () => clearTimeout(timeout);
        }
    }, [elements, save, isOpen]);

    // --- Interaction Handlers ---

    const handleCanvasClick = (e: React.MouseEvent) => {
        // If clicking background/canvas directly
        if (tool === 'text') {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            const newText: SpatialElement = {
                id: uuidv4(),
                type: 'text',
                x, y,
                content: '',
                zIndex: elements.length + 1,
                width: 200,
                fontSize: 16,
                style: { color }
            } as any;

            setElements(prev => [...prev, newText]);
            setSelection(newText.id);
            setTool('select'); // Switch back to select to edit
        } else if (tool === 'select') {
            setSelection(null); // Deselect if clicking void
        }
    };

    const handlePointerDown = (e: React.PointerEvent) => {
        if (tool === 'pen') {
            e.currentTarget.setPointerCapture(e.pointerId);
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            setCurrentStroke({
                id: uuidv4(),
                type: 'stroke',
                x: 0, y: 0, // Points are absolute for now relative to canvas 0,0
                zIndex: elements.length + 1,
                points: [{ x, y, pressure: e.pressure }],
                strokeColor: color,
                strokeSize: 4
            });
        }
    };

    const handlePointerMove = (e: React.PointerEvent) => {
        if (tool === 'pen' && currentStroke) {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            setCurrentStroke(prev => prev ? {
                ...prev,
                points: [...(prev.points || []), { x, y, pressure: e.pressure }]
            } : null);
        }
    };

    const handlePointerUp = () => {
        if (tool === 'pen' && currentStroke) {
            setElements(prev => [...prev, currentStroke]);
            setCurrentStroke(null);
        }
    };

    const updateElement = (id: string, updates: Partial<SpatialElement>) => {
        setElements(prev => prev.map(el => el.id === id ? { ...el, ...updates } : el));
    };

    const deleteSelection = () => {
        if (selection) {
            setElements(prev => prev.filter(e => e.id !== selection));
            setSelection(null);
        }
    }

    // --- Rendering Helpers ---

    const getSvgPathFromStroke = (stroke: any[]) => {
        if (!stroke || !stroke.length) return "";
        const d = stroke.reduce(
            (acc, [x0, y0], i, arr) => {
                const [x1, y1] = arr[(i + 1) % arr.length];
                acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
                return acc;
            },
            ["M", ...stroke[0], "Q"]
        );
        d.push("Z");
        return d.join(" ");
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    className="fixed inset-0 z-50 bg-[#0f0f0f] border-t border-white/10 flex flex-col"
                >
                    {/* Header / Toolbar */}
                    <div className="h-14 border-b border-white/10 flex items-center justify-between px-6 bg-[#141414]">
                        <div className="flex items-center gap-1">
                            {/* Tools */}
                            <ToolBtn active={tool === 'select'} onClick={() => setTool('select')} icon="cursor" label="Select" />
                            <ToolBtn active={tool === 'text'} onClick={() => setTool('text')} icon="type" label="Text" />
                            <ToolBtn active={tool === 'pen'} onClick={() => setTool('pen')} icon="pen" label="Pen" />
                            <div className="w-px h-6 bg-white/10 mx-2" />
                            {/* Colors */}
                            {COLORS.map(c => (
                                <button
                                    key={c}
                                    onClick={() => setColor(c)}
                                    className={clsx("w-5 h-5 rounded-full border border-white/10 ml-1 transition-transform", color === c && "scale-125 border-white")}
                                    style={{ backgroundColor: c }}
                                />
                            ))}
                        </div>

                        <div className="flex items-center gap-4">
                            {selection && (
                                <button onClick={deleteSelection} className="text-red-400 hover:text-red-300 text-xs uppercase font-medium">Delete</button>
                            )}
                            <button onClick={onClose} className="text-white/50 hover:text-white transition-colors">
                                DONE
                            </button>
                        </div>
                    </div>

                    {/* Canvas Surface */}
                    <div
                        className="flex-grow relative overflow-hidden bg-[#111] cursor-default touch-none"
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onClick={handleCanvasClick}
                    >
                        {/* Background Grid/Noise */}
                        <div className="absolute inset-0 pointer-events-none opacity-[0.03]" style={{ backgroundImage: 'url("https://www.transparenttextures.com/patterns/notebook.png")' }}></div>

                        {/* Rendering Layer */}
                        {elements.map(el => (
                            <ElementRenderer
                                key={el.id}
                                element={el}
                                isSelected={selection === el.id}
                                onSelect={() => { if (tool === 'select') setSelection(el.id); }}
                                onChange={(updates: Partial<SpatialElement>) => updateElement(el.id, updates)}
                            />
                        ))}

                        {/* Current Stroke Overlay */}
                        {currentStroke && (
                            <svg className="absolute inset-0 pointer-events-none w-full h-full">
                                <path
                                    d={getSvgPathFromStroke(getStroke(currentStroke.points!, { size: currentStroke.strokeSize, thinning: 0.5, smoothing: 0.5, streamline: 0.5 }))}
                                    fill={currentStroke.strokeColor}
                                    opacity={0.9}
                                />
                            </svg>
                        )}
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

// --- Subcomponents ---

const ToolBtn = ({ active, onClick, icon, label }: any) => (
    <button
        onClick={onClick}
        className={clsx(
            "p-2 rounded-lg transition-all flex items-center justify-center",
            active ? "bg-white/10 text-white" : "text-gray-500 hover:text-gray-300 hover:bg-white/5"
        )}
        title={label}
    >
        {icon === 'cursor' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z" /><path d="M13 13l6 6" /></svg>}
        {icon === 'type' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="4 7 4 4 20 4 20 7" /><line x1="9" y1="20" x2="15" y2="20" /><line x1="12" y1="4" x2="12" y2="20" /></svg>}
        {icon === 'pen' && <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 19l7-7 3 3-7 7-3-3z" /><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" /><path d="M2 2l7.586 7.586" /><circle cx="11" cy="11" r="2" /></svg>}
    </button>
);

const ElementRenderer = ({ element, isSelected, onSelect, onChange }: any) => {
    // For Stroke:
    if (element.type === 'stroke') {
        const strokePath = getStroke(element.points!, {
            size: element.strokeSize,
            thinning: 0.5,
            smoothing: 0.5,
            streamline: 0.5,
        });

        // Helper to convert stroke points to path data
        const getSvgPathFromStroke = (stroke: any[]) => {
            if (!stroke || !stroke.length) return "";
            const d = stroke.reduce(
                (acc, [x0, y0], i, arr) => {
                    const [x1, y1] = arr[(i + 1) % arr.length];
                    acc.push(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
                    return acc;
                },
                ["M", ...stroke[0], "Q"]
            );
            d.push("Z");
            return d.join(" ");
        };

        return (
            <div
                className={clsx("absolute inset-0 pointer-events-none", isSelected && "opacity-80")}
            >
                <svg className="w-full h-full overflow-visible">
                    <path
                        d={getSvgPathFromStroke(strokePath)}
                        fill={element.strokeColor}
                        className="pointer-events-auto cursor-pointer"
                        onPointerDown={(e) => { e.stopPropagation(); onSelect(); }}
                    />
                </svg>
            </div>
        )
    }

    // For Text:
    if (element.type === 'text') {
        return (
            <div
                className={clsx(
                    "absolute p-2 rounded border cursor-move transition-colors min-w-[50px] min-h-[1.5em]",
                    isSelected ? "border-blue-500 bg-blue-500/10" : "border-transparent hover:border-white/10"
                )}
                style={{
                    left: element.x,
                    top: element.y,
                    maxWidth: element.width || 300,
                    zIndex: element.zIndex,
                    color: element.style?.color || 'white',
                    fontSize: element.fontSize
                }}
                onPointerDown={(e) => {
                    if (e.target instanceof HTMLTextAreaElement) return; // Allow interaction
                    e.stopPropagation();
                    onSelect();
                }}
            >
                <textarea
                    className="bg-transparent border-none outline-none resize-none overflow-hidden w-full font-serif"
                    value={element.content}
                    onChange={(e) => onChange({ content: e.target.value })}
                    style={{ height: 'auto' }}
                    placeholder="Type here..."
                />
            </div>
        );
    }

    return null;
};
