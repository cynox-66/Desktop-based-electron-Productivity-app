import React, { useState, useEffect } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isWithinInterval, parseISO, addMonths, subMonths, isToday } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import { DateRange } from '../types';
import { useDayStore } from '../store/useDayStore';

interface CalendarOverlayProps {
    isOpen: boolean;
    onClose: () => void;
    currentDateId: string;
    onSelectDate: (dateId: string) => void;
    onRangeCreate: (start: string, end: string, label: string) => void;
    ranges: DateRange[]; // Global ranges passed down
}

export const CalendarOverlay: React.FC<CalendarOverlayProps> = ({ isOpen, onClose, currentDateId, onSelectDate, onRangeCreate, ranges = [] }) => {
    const { deleteRange } = useDayStore(); // Need to access delete
    const [viewDate, setViewDate] = useState(new Date(currentDateId));
    const [selectionStart, setSelectionStart] = useState<Date | null>(null);
    const [selectionEnd, setSelectionEnd] = useState<Date | null>(null);
    const [isCreatingRange, setIsCreatingRange] = useState(false);
    const [newRangeLabel, setNewRangeLabel] = useState('');
    const [isDragging, setIsDragging] = useState(false);

    // Reset view when opening
    useEffect(() => {
        if (isOpen) setViewDate(new Date(currentDateId));
    }, [isOpen, currentDateId]);

    const days = eachDayOfInterval({
        start: startOfMonth(viewDate),
        end: endOfMonth(viewDate)
    });

    const handleDateClick = (date: Date, e: React.MouseEvent) => {
        if (e.shiftKey && selectionStart) {
            // Shift Click
            const start = selectionStart < date ? selectionStart : date;
            const end = selectionStart < date ? date : selectionStart;
            setSelectionStart(start);
            setSelectionEnd(end);
            setIsCreatingRange(true);
        } else if (e.metaKey || e.ctrlKey) {
            // Cmd Click (Start Selection)
            setSelectionStart(date);
            setSelectionEnd(null);
        } else {
            // Normal Nav
            onSelectDate(format(date, 'yyyy-MM-dd'));
            onClose();
        }
    };

    // Drag Logic
    const onMouseDown = (date: Date) => {
        setIsDragging(true);
        setSelectionStart(date);
        setSelectionEnd(date);
    };

    const onMouseEnter = (date: Date) => {
        if (isDragging && selectionStart) {
            setSelectionEnd(date);
        }
    };

    const onMouseUp = () => {
        if (isDragging && selectionStart && selectionEnd) {
            setIsDragging(false);
            if (!isSameDay(selectionStart, selectionEnd)) {
                setIsCreatingRange(true);
            }
        } else {
            setIsDragging(false);
        }
    };

    const confirmRange = () => {
        if (!selectionStart || !selectionEnd || !newRangeLabel) return;
        const start = selectionStart < selectionEnd ? selectionStart : selectionEnd;
        const end = selectionStart < selectionEnd ? selectionEnd : selectionStart;

        onRangeCreate(
            format(start, 'yyyy-MM-dd'),
            format(end, 'yyyy-MM-dd'),
            newRangeLabel
        );
        setIsCreatingRange(false);
        setSelectionStart(null);
        setSelectionEnd(null);
        setNewRangeLabel('');
    };

    const handleDeleteRange = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (confirm('Delete this range?')) {
            // Need deleteRange action exposed or passed down
            // For now assuming deleteRange is in store hook used inside component or passed as prop
            // Since I added useDayStore inside component above, I need to make sure I import it.
            deleteRange && deleteRange(id);
        }
    }

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm"
                    />

                    <motion.div
                        initial={{ opacity: 0, scale: 0.9, y: -20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.9, y: -20 }}
                        className="fixed z-[70] top-24 right-8 bg-[#1a1a1a] border border-white/10 rounded-xl shadow-2xl p-6 w-[380px]"
                        onMouseUp={onMouseUp}
                        onMouseLeave={() => setIsDragging(false)}
                    >
                        {/* Header */}
                        <div className="flex justify-between items-center mb-6">
                            <button onClick={() => setViewDate(subMonths(viewDate, 1))} className="text-gray-400 hover:text-white">&larr;</button>
                            <h2 className="font-bold text-white tracking-widest uppercase text-sm">
                                {format(viewDate, 'MMMM yyyy')}
                            </h2>
                            <button onClick={() => setViewDate(addMonths(viewDate, 1))} className="text-gray-400 hover:text-white">&rarr;</button>
                        </div>

                        {/* Grid */}
                        <div className="grid grid-cols-7 gap-1 text-center mb-2">
                            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => (
                                <div key={d} className="text-[10px] font-mono text-gray-500">{d}</div>
                            ))}
                        </div>
                        <div className="grid grid-cols-7 gap-1">
                            {/* Empty start slots */}
                            {Array.from({ length: startOfMonth(viewDate).getDay() }).map((_, i) => (
                                <div key={`empty-${i}`} />
                            ))}

                            {days.map(day => {
                                const dayId = format(day, 'yyyy-MM-dd');
                                const isSelected = isSameDay(day, parseISO(currentDateId));
                                const isTodayDate = isToday(day);

                                // Check ranges
                                const dayRanges = ranges.filter(r => isWithinInterval(day, {
                                    start: parseISO(r.start_date),
                                    end: parseISO(r.end_date)
                                }));

                                const start = selectionStart && selectionEnd ? (selectionStart < selectionEnd ? selectionStart : selectionEnd) : selectionStart;
                                const end = selectionStart && selectionEnd ? (selectionStart < selectionEnd ? selectionEnd : selectionStart) : selectionEnd;

                                const isInSelection = start && (
                                    (end && isWithinInterval(day, { start, end })) ||
                                    isSameDay(day, start)
                                );

                                return (
                                    <div
                                        key={dayId}
                                        onMouseDown={() => onMouseDown(day)}
                                        onMouseEnter={() => onMouseEnter(day)}
                                        // Click is fallback for nav
                                        onClick={(e) => !isDragging && handleDateClick(day, e)}
                                        className={clsx(
                                            "aspect-square flex items-center justify-center text-sm rounded cursor-pointer relative group select-none transition-colors",
                                            isSelected ? "bg-white text-black font-bold" : "text-gray-300 hover:bg-white/10",
                                            isTodayDate && !isSelected && "border border-white/20",
                                            isInSelection && "bg-blue-500/30 text-blue-100"
                                        )}
                                    >
                                        {format(day, 'd')}

                                        {/* Dots for Ranges */}
                                        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
                                            {dayRanges.map(r => (
                                                <div key={r.id} className="w-1 h-1 rounded-full bg-blue-400 shadow-[0_0_5px_rgba(59,130,246,0.6)]" title={r.label} />
                                            ))}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Active Ranges List (Management) */}
                        {!isCreatingRange && ranges.length > 0 && (
                            <div className="mt-6 pt-6 border-t border-white/10">
                                <h4 className="text-[10px] font-mono uppercase tracking-widest text-gray-500 mb-2">Active Ranges</h4>
                                <div className="space-y-1 max-h-32 overflow-y-auto custom-scrollbar">
                                    {ranges.map(r => (
                                        <div key={r.id} className="flex justify-between items-center text-xs group">
                                            <div className="flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full bg-blue-500" />
                                                <span className="text-gray-300">{r.label}</span>
                                            </div>
                                            <div className="opacity-0 group-hover:opacity-100 flex gap-2">
                                                <span className="text-[10px] text-gray-500">{format(parseISO(r.start_date), 'MMM d')} - {format(parseISO(r.end_date), 'MMM d')}</span>
                                                <button onClick={(e) => handleDeleteRange(r.id, e)} className="text-red-400 hover:text-red-300">×</button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Selection Popover */}
                        {isCreatingRange && (
                            <div className="mt-4 p-3 bg-white/5 rounded border border-white/10">
                                <input
                                    autoFocus
                                    className="w-full bg-transparent border-b border-white/20 text-white text-sm pb-1 mb-2 outline-none"
                                    placeholder="Range Name (e.g. Exam Week)"
                                    value={newRangeLabel}
                                    onChange={e => setNewRangeLabel(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && confirmRange()}
                                />
                                <div className="flex justify-end gap-2 text-xs">
                                    <button onClick={() => { setIsCreatingRange(false); setSelectionStart(null); setSelectionEnd(null); }} className="text-gray-400">Cancel</button>
                                    <button onClick={confirmRange} className="text-blue-400 hover:text-blue-300">Create</button>
                                </div>
                            </div>
                        )}

                        <div className="mt-4 text-[10px] text-gray-500 font-mono text-center">
                            DRAG to select • SHIFT+CLICK range
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};
