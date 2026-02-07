import { useEffect, useCallback, useState } from 'react';
import { Layout, AppMode } from './components/Layout';
import { DateAnchor } from './components/DateAnchor';
import { HabitRail } from './components/HabitRail';
import { TaskList } from './components/TaskList';
import { JournalEntry } from './components/JournalEntry';
import { CalendarOverlay } from './components/CalendarOverlay';
import { RangeTaskSection } from './components/RangeTaskSection';
import { NotesLibrary } from './components/notes/NotesLibrary';
import { NoteEditor } from './components/notes/NoteEditor';
import { DayReflectionPanel } from './components/DayReflection';
import { MemoryView } from './components/MemoryView';
import { useDayStore } from './store/useDayStore';
import { useNotesStore } from './store/useNotesStore';
import { addDays, subDays, format } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { v4 as uuidv4 } from 'uuid';

function App() {
  // Mode state
  const [mode, setMode] = useState<AppMode>('day');

  // Overlay states  
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isMemoryOpen, setIsMemoryOpen] = useState(false);
  const [currentNoteId, setCurrentNoteId] = useState<string | null>(null);

  const {
    currentDateId,
    data,
    ranges,
    loadDay,
    loadRanges,
    createRange,
    addRangeTask,
    toggleRangeTask,
    addTask,
    toggleTask,
    toggleHabit,
    deleteTask,
    saveReflection,
    isLoading
  } = useDayStore();

  const { notes, saveNote, loadNotes } = useNotesStore();

  useEffect(() => {
    loadDay(new Date().toISOString().split('T')[0]);
    loadRanges();
    loadNotes();
  }, []);

  const navigateDay = useCallback((direction: 'prev' | 'next') => {
    const current = new Date(currentDateId);
    const newDate = direction === 'next' ? addDays(current, 1) : subDays(current, 1);
    const newId = format(newDate, 'yyyy-MM-dd');
    loadDay(newId);
  }, [currentDateId, loadDay]);

  // Quick Thought handler
  const handleQuickThought = useCallback(async () => {
    const now = new Date();
    const newNote = {
      id: uuidv4(),
      title: `Quick Thought • ${format(now, 'h:mm a')}`,
      content: JSON.stringify({ version: 1, blocks: [] }),
      previewSnapshot: JSON.stringify({
        textSnippet: 'Quick thought capture',
        blockCount: 0,
        isQuickThought: true
      }),
    };
    await saveNote(newNote);
    setCurrentNoteId(newNote.id);
  }, [saveNote]);

  // Mode change handler
  const handleModeChange = useCallback((newMode: AppMode) => {
    if (newMode === 'mind') {
      setIsLibraryOpen(true);
    } else if (newMode === 'memory') {
      setIsMemoryOpen(true);
    }
    setMode(newMode);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Avoid interfering with inputs
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;
      if ((e.target as HTMLElement).closest('[contenteditable]')) return;

      // Navigation
      if (e.key === 'ArrowLeft' && !e.metaKey && !e.ctrlKey) navigateDay('prev');
      if (e.key === 'ArrowRight' && !e.metaKey && !e.ctrlKey) navigateDay('next');

      // Calendar toggle
      if (e.key === 'c' && !e.metaKey && !e.ctrlKey) setIsCalendarOpen(prev => !prev);

      // Quick Thought: Cmd/Ctrl + Shift + N
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === 'n') {
        e.preventDefault();
        handleQuickThought();
      }

      // Mode shortcuts: 1, 2, 3
      if (e.key === '1' && !e.metaKey && !e.ctrlKey) handleModeChange('day');
      if (e.key === '2' && !e.metaKey && !e.ctrlKey) handleModeChange('mind');
      if (e.key === '3' && !e.metaKey && !e.ctrlKey) handleModeChange('memory');

      // Escape to close overlays
      if (e.key === 'Escape') {
        if (isCalendarOpen) setIsCalendarOpen(false);
        else if (isLibraryOpen) setIsLibraryOpen(false);
        else if (isMemoryOpen) setIsMemoryOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigateDay, handleQuickThought, handleModeChange, isCalendarOpen, isLibraryOpen, isMemoryOpen]);

  if (isLoading && !data) {
    return (
      <Layout mode={mode} onModeChange={handleModeChange} onQuickThought={handleQuickThought}>
        <div className="flex items-center justify-center h-screen opacity-50 font-mono text-sm tracking-widest animate-pulse">
          INITIALIZING...
        </div>
      </Layout>
    );
  }

  if (!data) return null;

  const todayId = format(new Date(), 'yyyy-MM-dd');
  const isPast = currentDateId < todayId;
  const isToday = currentDateId === todayId;

  // Calculate simple stats for Memory View
  const memoryStats = {
    tasksCompleted: data.tasks.filter(t => t.is_completed).length,
    habitsConsistency: data.habits.length > 0
      ? Math.round((data.habits.filter(h => h.is_completed).length / data.habits.length) * 100)
      : 0,
    notesCreated: notes.length,
    currentStreak: Math.max(...(data.habits.map(h => h.streak || 0)), 0),
  };

  return (
    <Layout mode={mode} onModeChange={handleModeChange} onQuickThought={handleQuickThought}>
      {/* Navigation Hints - subtle, secondary */}
      <div className="fixed top-1/2 left-4 md:left-8 -translate-y-1/2 text-white/15 hidden md:block z-10">
        <button
          onClick={() => navigateDay('prev')}
          className="hover:text-white/60 transition-colors text-xl p-2 hover:bg-white/5 rounded-xl"
          title="Previous Day"
        >
          ←
        </button>
      </div>
      {/* Right nav arrow removed - control rail is on right side now */}
      <div className="fixed top-1/2 right-20 md:right-24 -translate-y-1/2 text-white/15 hidden md:block z-10">
        <button
          onClick={() => navigateDay('next')}
          className="hover:text-white/60 transition-colors text-xl p-2 hover:bg-white/5 rounded-xl"
          title="Next Day"
        >
          →
        </button>
      </div>

      {/* Main Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentDateId}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: isPast ? 0.7 : 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
          className={isPast ? "grayscale-[0.3]" : ""}
        >
          {/* Date Anchor with Calendar Trigger */}
          <div className="relative group/calendar">
            <DateAnchor date={new Date(data.date.date_id)} />
            <div className="absolute top-8 left-1/2 -translate-x-1/2 opacity-0 group-hover/calendar:opacity-100 transition-opacity z-30 pt-20">
              <button
                onClick={() => setIsCalendarOpen(true)}
                className="text-white/20 hover:text-white transition-colors p-2 hover:bg-white/5 rounded-xl"
                title="Open Calendar (C)"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                  <line x1="16" y1="2" x2="16" y2="6"></line>
                  <line x1="8" y1="2" x2="8" y2="6"></line>
                  <line x1="3" y1="10" x2="21" y2="10"></line>
                </svg>
              </button>
            </div>
          </div>

          {/* Range Tasks */}
          {data.ranges?.map(range => (
            <RangeTaskSection
              key={range.id}
              range={range}
              onAddTask={addRangeTask}
              onToggleTask={toggleRangeTask}
            />
          ))}

          {/* Habits */}
          <div className="relative group/habits">
            <HabitRail
              habits={data.habits}
              onToggle={toggleHabit}
            />
          </div>

          {/* Tasks */}
          <TaskList
            tasks={data.tasks}
            onAddTask={addTask}
            onToggleTask={toggleTask}
            onDeleteTask={deleteTask}
            readOnly={isPast}
          />

          {/* Day Reflection - Optional Closure Moment */}
          <DayReflectionPanel
            dateId={currentDateId}
            reflection={data.reflection}
            isToday={isToday}
            onSave={saveReflection}
          />

          {/* Mind Entry Point */}
          <motion.div
            onClick={() => setIsLibraryOpen(true)}
            whileHover={{ scale: 1.01 }}
            className="group/journal relative cursor-pointer mt-8"
          >
            <JournalEntry
              content={data.date.journal_content}
              onUpdate={() => { }}
              readOnly={true}
            />
            <div className="text-center mt-3 text-[10px] font-mono text-white/30 uppercase tracking-widest opacity-0 group-hover/journal:opacity-100 transition-opacity">
              Open Workspace (2)
            </div>
          </motion.div>
        </motion.div>
      </AnimatePresence>

      {/* Quick Thought is now in the Layout control rail */}

      {/* Overlays */}
      <CalendarOverlay
        isOpen={isCalendarOpen}
        onClose={() => setIsCalendarOpen(false)}
        currentDateId={currentDateId}
        onSelectDate={(id) => loadDay(id)}
        onRangeCreate={(s, e, l) => { createRange(l, s, e); }}
        ranges={ranges}
      />

      <NotesLibrary
        isOpen={isLibraryOpen}
        onClose={() => { setIsLibraryOpen(false); setMode('day'); }}
        onOpenNote={(noteId) => {
          setCurrentNoteId(noteId);
          setIsLibraryOpen(false);
        }}
      />

      <NoteEditor
        noteId={currentNoteId}
        isOpen={!!currentNoteId}
        onClose={() => {
          setCurrentNoteId(null);
          setIsLibraryOpen(true);
        }}
      />

      <MemoryView
        isOpen={isMemoryOpen}
        onClose={() => { setIsMemoryOpen(false); setMode('day'); }}
        onSelectDate={(dateId) => {
          loadDay(dateId);
          setIsMemoryOpen(false);
          setMode('day');
        }}
        stats={memoryStats}
      />
    </Layout>
  );
}

export default App;
