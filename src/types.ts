/**
 * Meridian — Type Definitions
 *
 * All shared types for the application.
 * Editor types are co-located here for single-source-of-truth.
 */

// ===== DAY SYSTEM =====

export interface HabitDefinition {
    id: string;
    label: string;
    icon: string;
    position: number;
    description?: string;
}

export interface HabitCompletionStatus {
    id: string;
    label: string;
    icon: string;
    position: number;
    is_completed: boolean;
    is_active?: boolean;
    streak?: number;
    description?: string;
}

export interface DayReflection {
    date_id: string;
    went_well?: string;
    didnt_go_well?: string;
    created_at: number;
    updated_at: number;
}

export interface DailyTask {
    id: string;
    date_id: string;
    content: string;
    is_completed: boolean;
    priority: 1 | 2 | 3;
    order_index: number;
    created_at: number;
}

export interface RangeTask {
    id: string;
    range_id: string;
    content: string;
    is_completed: boolean;
    order_index: number;
}

export interface DateRange {
    id: string;
    label: string;
    start_date: string;
    end_date: string;
    color: string;
    tasks?: RangeTask[];
}

// ===== NOTES / EDITOR SYSTEM =====

export type BlockType = 'text' | 'shape' | 'drawing';
export type ShapeType = 'rect' | 'rounded-rect' | 'circle' | 'ellipse';

export type EditorTool = 'select' | 'text' | 'pen' | 'shape' | 'eraser';
export type ResizeHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

// ===== DOCUMENT RUNTIME MODEL (runtime-only, never persisted) =====

export interface Page {
    id: string;
    html: string;
}

export interface FloatingObject {
    id: string;
    type: 'shape';
    x: number;
    y: number;
    width: number;
    height: number;
    zIndex: number;
    shapeType: 'rect' | 'rounded' | 'circle' | 'ellipse';
    fill: string;
    stroke: string;
    strokeWidth: number;
    borderRadius?: number;
    content?: string;
}

export interface DocumentRuntime {
    pages: Page[];
    floatingObjects: FloatingObject[];
}

export interface BlockStyle {
    backgroundColor?: string;
    borderColor?: string;
    borderWidth?: number;
    borderRadius?: number;
    opacity?: number;
    fontSize?: number;
    fontFamily?: string;
    fontWeight?: 'normal' | 'bold';
    fontStyle?: 'normal' | 'italic';
    textDecoration?: 'none' | 'underline';
    color?: string;
    fillColor?: string;
}

export interface StrokePoint {
    x: number;
    y: number;
    pressure?: number;
}

export interface Block {
    id: string;
    type: BlockType;
    x: number;
    y: number;
    width: number;
    height: number;
    zIndex: number;
    content: string;
    style: BlockStyle;
    // Shape-specific
    shapeType?: ShapeType;
    // Drawing-specific
    points?: StrokePoint[];
    strokeColor?: string;
    strokeWidth?: number;
}

export interface ViewState {
    x: number;
    y: number;
    zoom: number;
}

export interface SpatialDocumentJSON {
    version: number;
    blocks: Block[];
}

export interface PreviewJSON {
    textSnippet: string;
    blockCount: number;
    isQuickThought?: boolean;
}

export interface Note {
    id: string;
    title: string;
    content: string;
    previewSnapshot: string;
    associatedDate?: string;
    createdAt: number;
    updatedAt: number;
}

// ===== EDITOR STATE =====

export interface EditorState {
    blocks: Block[];
    selection: Set<string>;
    tool: EditorTool;
    isDirty: boolean;
    title: string;
    viewState: ViewState;
    penColor: string;
    penStrokeWidth: number;
    penOpacity: number;
    activeFontSize: number;
    activeFontFamily: string;
}

// ===== APP DATA =====

export interface DayData {
    date: {
        date_id: string;
        journal_content: string;
        mood: string | null;
    };
    tasks: DailyTask[];
    habits: HabitCompletionStatus[];
    ranges: DateRange[];
    reflection?: DayReflection | null;
}

// ===== DESIGN TOKENS =====

export const DESIGN = {
    GRID_SIZE: 8,
    DOT_GRID_SIZE: 40,
    MIN_BLOCK_SIZE: 40,
    HANDLE_SIZE: 8,
    HANDLE_HITAREA: 16,
    MAX_ZOOM: 4,
    MIN_ZOOM: 0.15,
    DEFAULT_FONT_SIZE: 16,
    DEFAULT_STROKE_WIDTH: 3,
    MAX_HISTORY: 50,
    SNAP_THRESHOLD: 6,
    // Page dimensions (A4-like at 96 DPI)
    PAGE: {
        WIDTH: 794,
        MIN_HEIGHT: 1123,
        MARGIN: 40,
        GAP: 32,
        SHADOW: '0 1px 3px rgba(0,0,0,0.12), 0 4px 16px rgba(0,0,0,0.08)',
        BORDER: 'rgba(255,255,255,0.06)',
    },
    COLORS: {
        bg: '#0a0a0a',
        surface: '#111111',
        surfaceHover: '#1a1a1a',
        border: 'rgba(255,255,255,0.08)',
        borderHover: 'rgba(255,255,255,0.15)',
        text: '#f0f0f0',
        textMuted: 'rgba(255,255,255,0.5)',
        textDim: 'rgba(255,255,255,0.3)',
        accent: '#3b82f6',
        accentMuted: 'rgba(59,130,246,0.3)',
        accentGlow: 'rgba(59,130,246,0.15)',
        danger: '#ef4444',
        dangerMuted: 'rgba(239,68,68,0.15)',
        amber: '#f59e0b',
        success: '#22c55e',
        successMuted: 'rgba(34,197,94,0.15)',
        pageBg: '#1a1a1a',
        pageText: '#e0e0e0',
    },
    PRESET_COLORS: [
        '#ffffff', '#e2e8f0', '#94a3b8', '#64748b',
        '#f87171', '#fb923c', '#facc15', '#4ade80',
        '#22d3ee', '#60a5fa', '#a78bfa', '#f472b6',
        '#ef4444', '#f97316', '#eab308', '#22c55e',
        '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899',
    ],
    FONT_SIZES: [12, 14, 16, 18, 20, 24, 28, 32, 40, 48],
    FONT_FAMILIES: [
        { label: 'Sans', value: 'Inter, sans-serif' },
        { label: 'Serif', value: '"Playfair Display", serif' },
        { label: 'Mono', value: '"JetBrains Mono", monospace' },
        { label: 'System', value: '-apple-system, BlinkMacSystemFont, sans-serif' },
    ],
    PEN_SIZES: [1, 2, 4, 6, 10, 16],
} as const;
