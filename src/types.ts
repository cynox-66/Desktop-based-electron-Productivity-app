export interface HabitDefinition {
    id: string;
    label: string;
    icon: string;
    position: number;
    description?: string; // Optional one-line description explaining why this habit exists
}

export interface HabitCompletionStatus {
    id: string;
    label: string;
    icon: string;
    position: number;
    is_completed: boolean;
    is_active?: boolean;
    streak?: number;
    description?: string; // Optional meaning behind the habit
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
    priority: 1 | 2 | 3; // New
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
    tasks?: RangeTask[]; // Optional because sometimes we fetch just ranges
}

// ===== NOTES SYSTEM =====

export type BlockType = 'text' | 'shape' | 'drawing';
export type ShapeType = 'rect' | 'rounded-rect' | 'circle' | 'ellipse';

export interface BlockStyle {
    backgroundColor?: string;
    borderColor?: string;
    borderWidth?: number;
    opacity?: number;
    fontSize?: number;
    fontWeight?: 'normal' | 'bold';
    fontStyle?: 'normal' | 'italic';
    textDecoration?: 'none' | 'underline';
    color?: string;
}

export interface Block {
    id: string;
    type: BlockType;
    x: number;
    y: number;
    width: number;
    height: number;
    zIndex: number;
    content: any; // Text HTML, shape type, or drawing paths
    style: BlockStyle;
    // Shape-specific
    shapeType?: ShapeType;
    // Drawing-specific
    points?: { x: number; y: number; pressure?: number }[];
    strokeColor?: string;
    strokeWidth?: number;
}

export interface SpatialDocumentJSON {
    version: number;
    blocks: Block[];
}

export interface PreviewJSON {
    textSnippet: string;
    blockCount: number;
}

export interface Note {
    id: string;
    title: string;
    content: string; // JSON stringified SpatialDocumentJSON
    previewSnapshot: string; // JSON stringified PreviewJSON
    associatedDate?: string;
    createdAt: number;
    updatedAt: number;
}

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
