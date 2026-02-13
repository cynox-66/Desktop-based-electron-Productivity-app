/**
 * Meridian — Electron Main Process
 * 
 * Entry point for the Electron main process.
 * Handles:
 * - Application lifecycle (app.whenReady, window management)
 * - IPC communication with renderer process
 * - Database initialization and queries
 * - Native OS integrations (dock, menu bar)
 */

import { app, BrowserWindow, ipcMain } from 'electron'
import { initDB, getDB } from './database'

import { fileURLToPath } from 'node:url'
import path from 'node:path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// The built directory structure
//
// ├─┬─┬ dist
// │ │ └── index.html
// │ │
// │ ├─┬ dist-electron
// │ │ ├── main.js
// │ │ └── preload.mjs
// │
process.env.APP_ROOT = path.join(__dirname, '..')

// 🚧 Use ['ENV_NAME'] avoid vite:define plugin - Vite@2.x
export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, 'public') : RENDERER_DIST

const isDev = !app.isPackaged

let win: BrowserWindow | null

function createWindow() {
  win = new BrowserWindow({
    icon: path.join(process.env.APP_ROOT, 'build', 'icon.icns'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
    },
  })

  // Only open DevTools in development
  if (isDev) {
    win.webContents.openDevTools()
  }

  // Test active push message to Renderer-process.
  win.webContents.on('did-finish-load', () => {
    win?.webContents.send('main-process-message', (new Date).toLocaleString())
  })

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL)
  } else {
    // win.loadFile('dist/index.html')
    win.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }
}

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.whenReady().then(() => {
  initDB(); // Initialize Database

  // IPC Handlers
  ipcMain.handle('get-day-data', (_, dateId: string) => {
    const db = getDB();

    // 1. Ensure Day Exists
    const dayCheck = db.prepare('SELECT date_id FROM days WHERE date_id = ?').get(dateId);
    if (!dayCheck) {
      db.prepare('INSERT INTO days (date_id) VALUES (?)').run(dateId);
    }

    // 2. Fetch Aggregated Data
    const day = db.prepare('SELECT * FROM days WHERE date_id = ?').get(dateId);
    const tasks = db.prepare('SELECT * FROM daily_tasks WHERE date_id = ? ORDER BY is_completed ASC, priority DESC, order_index ASC').all(dateId);

    // 3. Fetch Habits & Completions
    // Logic: Show if Active OR (Inactive BUT Completed on this day)
    const habits = db.prepare(`
        SELECT h.id, h.label, h.icon, h.position, h.is_active, h.description,
               CASE WHEN hc.habit_id IS NOT NULL THEN 1 ELSE 0 END as is_completed
        FROM habits h
        LEFT JOIN habit_completions hc ON h.id = hc.habit_id AND hc.date_id = ?
        WHERE h.is_active = 1 
           OR hc.habit_id IS NOT NULL
        ORDER BY h.position ASC
    `).all(dateId);

    // Fetch reflection for this day if exists
    const reflection = db.prepare('SELECT * FROM day_reflections WHERE date_id = ?').get(dateId);

    return {
      date: day,
      tasks: tasks,
      habits: habits,
      reflection: reflection || null
    };
  });

  // --- Habit Management Handlers ---

  ipcMain.handle('create-habit', (_, { label, icon, description }) => {
    const db = getDB();
    const id = crypto.randomUUID();

    // Get max position to append to end
    const result = db.prepare('SELECT MAX(position) as maxPos FROM habits').get() as { maxPos: number | null };
    const position = (result.maxPos ?? -1) + 1;

    db.prepare('INSERT INTO habits (id, label, icon, position, description) VALUES (?, ?, ?, ?, ?)').run(id, label, icon, position, description || null);
    return { id, label, icon, position, is_active: 1, description: description || null };
  });

  ipcMain.handle('update-habit', (_, { id, label, icon, description }) => {
    const db = getDB();
    db.prepare('UPDATE habits SET label = ?, icon = ?, description = ? WHERE id = ?').run(label, icon, description || null, id);
    return true;
  });

  ipcMain.handle('reorder-habits', (_, habitIds: string[]) => {
    const db = getDB();
    const update = db.prepare('UPDATE habits SET position = ? WHERE id = ?');
    const transaction = db.transaction((ids: string[]) => {
      for (let i = 0; i < ids.length; i++) {
        update.run(i, ids[i]);
      }
    });
    transaction(habitIds);
    return true;
  });

  ipcMain.handle('delete-habit', (_, id: string) => {
    // Soft delete / Archive
    const db = getDB();
    db.prepare('UPDATE habits SET is_active = 0 WHERE id = ?').run(id);
    return true;
  });

  // ---------------------------------

  // --- Range Management Handlers ---

  ipcMain.handle('get-all-ranges', () => {
    return getDB().prepare('SELECT * FROM date_ranges ORDER BY start_date ASC').all();
  });

  ipcMain.handle('create-range', (_, { label, start, end, color }) => {
    const id = crypto.randomUUID();
    getDB().prepare('INSERT INTO date_ranges (id, label, start_date, end_date, color) VALUES (?, ?, ?, ?, ?)').run(id, label, start, end, color);
    return id;
  });

  ipcMain.handle('delete-range', (_, id) => {
    getDB().prepare('DELETE FROM date_ranges WHERE id = ?').run(id);
    return true;
  });

  // Range Tasks
  ipcMain.handle('add-range-task', (_, { rangeId, content }) => {
    const id = crypto.randomUUID();
    const task = {
      id, range_id: rangeId, content, is_completed: 0, order_index: Date.now()
    };
    getDB().prepare('INSERT INTO range_tasks (id, range_id, content, is_completed, order_index) VALUES (@id, @range_id, @content, @is_completed, @order_index)').run(task);
    return task;
  });

  ipcMain.handle('toggle-range-task', (_, taskId) => {
    const db = getDB();
    const task = db.prepare('SELECT is_completed FROM range_tasks WHERE id = ?').get(taskId) as { is_completed: number };
    const newState = task.is_completed ? 0 : 1;
    db.prepare('UPDATE range_tasks SET is_completed = ? WHERE id = ?').run(newState, taskId);
    return newState === 1;
  });

  // ---------------------------------

  ipcMain.handle('toggle-habit', (_, { dateId, habitId }) => {
    const db = getDB();
    const existing = db.prepare('SELECT * FROM habit_completions WHERE date_id = ? AND habit_id = ?').get(dateId, habitId);

    if (existing) {
      db.prepare('DELETE FROM habit_completions WHERE date_id = ? AND habit_id = ?').run(dateId, habitId);
      return false; // Now unchecked
    } else {
      db.prepare('INSERT INTO habit_completions (date_id, habit_id) VALUES (?, ?)').run(dateId, habitId);
      return true; // Now checked
    }
  });

  ipcMain.handle('add-task', (_, { dateId, content, priority }) => {
    const db = getDB();
    const id = crypto.randomUUID();
    const newTask = {
      id,
      date_id: dateId,
      content,
      is_completed: 0,
      priority: priority || 1,
      order_index: Date.now(),
      created_at: Math.floor(Date.now() / 1000)
    };

    db.prepare(`
        INSERT INTO daily_tasks (id, date_id, content, is_completed, priority, order_index, created_at)
        VALUES (@id, @date_id, @content, @is_completed, @priority, @order_index, @created_at)
    `).run(newTask);

    return newTask;
  });

  ipcMain.handle('toggle-task', (_, taskId) => {
    const db = getDB();
    const task = db.prepare('SELECT is_completed FROM daily_tasks WHERE id = ?').get(taskId) as { is_completed: number };
    const newState = task.is_completed ? 0 : 1;
    db.prepare('UPDATE daily_tasks SET is_completed = ? WHERE id = ?').run(newState, taskId);
    return newState === 1;
  });

  ipcMain.handle('delete-task', (_, taskId) => {
    getDB().prepare('DELETE FROM daily_tasks WHERE id = ?').run(taskId);
    return true;
  });

  ipcMain.handle('update-journal', (_, { dateId, content }) => {
    getDB().prepare('UPDATE days SET journal_content = ? WHERE date_id = ?').run(content, dateId);
    return true;
  });

  // ===== NOTES IPC HANDLERS =====

  ipcMain.handle('get-notes', () => {
    const db = getDB();
    return db.prepare('SELECT * FROM notes ORDER BY updated_at DESC').all();
  });

  ipcMain.handle('get-note', (_, noteId: string) => {
    const db = getDB();
    return db.prepare('SELECT * FROM notes WHERE id = ?').get(noteId);
  });

  ipcMain.handle('save-note', (_, note: { id: string; title: string; content: string; previewSnapshot: string; associatedDate?: string }) => {
    // FIX #6: Input Validation
    // Validate required fields
    if (!note || typeof note !== 'object') {
      throw new Error('Invalid note payload: must be an object');
    }
    if (typeof note.id !== 'string' || note.id.length === 0 || note.id.length > 100) {
      throw new Error('Invalid note id: must be a non-empty string under 100 chars');
    }
    if (typeof note.title !== 'string' || note.title.length > 500) {
      throw new Error('Invalid note title: must be a string under 500 chars');
    }
    if (typeof note.content !== 'string') {
      throw new Error('Invalid note content: must be a string');
    }
    if (typeof note.previewSnapshot !== 'string') {
      throw new Error('Invalid note previewSnapshot: must be a string');
    }

    // Size limit: 10MB max for content (generous for rich notes)
    const MAX_CONTENT_SIZE = 10 * 1024 * 1024;
    if (note.content.length > MAX_CONTENT_SIZE) {
      throw new Error(`Note content too large: ${note.content.length} bytes exceeds ${MAX_CONTENT_SIZE} byte limit`);
    }

    // Validate JSON structure (must be parseable)
    try {
      const parsed = JSON.parse(note.content);
      if (typeof parsed !== 'object' || parsed === null) {
        throw new Error('Invalid note content: must be valid JSON object');
      }
      // Validate it has expected structure
      if (typeof parsed.version !== 'number' || !Array.isArray(parsed.blocks)) {
        throw new Error('Invalid note content: must have version and blocks array');
      }
    } catch (e: any) {
      if (e.message.includes('Invalid note content')) throw e;
      throw new Error('Invalid note content: must be valid JSON');
    }

    const db = getDB();
    const existing = db.prepare('SELECT id FROM notes WHERE id = ?').get(note.id);
    const now = Math.floor(Date.now() / 1000);

    if (existing) {
      db.prepare(`
        UPDATE notes SET title = ?, content = ?, preview_snapshot = ?, associated_date = ?, updated_at = ?
        WHERE id = ?
      `).run(note.title, note.content, note.previewSnapshot, note.associatedDate || null, now, note.id);
    } else {
      db.prepare(`
        INSERT INTO notes (id, title, content, preview_snapshot, associated_date, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(note.id, note.title, note.content, note.previewSnapshot, note.associatedDate || null, now, now);
    }
    return true;
  });

  ipcMain.handle('delete-note', (_, noteId: string) => {
    getDB().prepare('DELETE FROM notes WHERE id = ?').run(noteId);
    return true;
  });

  // ===== DAY REFLECTION HANDLERS =====

  ipcMain.handle('save-reflection', (_, { dateId, wentWell, didntGoWell }: { dateId: string; wentWell: string; didntGoWell: string }) => {
    const db = getDB();
    const now = Math.floor(Date.now() / 1000);
    const existing = db.prepare('SELECT date_id FROM day_reflections WHERE date_id = ?').get(dateId);

    if (existing) {
      db.prepare('UPDATE day_reflections SET went_well = ?, didnt_go_well = ?, updated_at = ? WHERE date_id = ?')
        .run(wentWell || null, didntGoWell || null, now, dateId);
    } else {
      db.prepare('INSERT INTO day_reflections (date_id, went_well, didnt_go_well, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
        .run(dateId, wentWell || null, didntGoWell || null, now, now);
    }
    return true;
  });

  ipcMain.handle('get-reflection', (_, dateId: string) => {
    return getDB().prepare('SELECT * FROM day_reflections WHERE date_id = ?').get(dateId) || null;
  });

  // ===== MEMORY STATS & PATTERNS =====

  ipcMain.handle('get-memory-stats', () => {
    const db = getDB();
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    // Tasks completed this month
    const tasksCompleted = (db.prepare(`
      SELECT COUNT(*) as count FROM daily_tasks 
      WHERE is_completed = 1 AND date_id >= ?
    `).get(thirtyDaysAgo) as { count: number }).count;

    // Habit consistency this week
    const habitStats = db.prepare(`
      SELECT 
        (SELECT COUNT(*) FROM habit_completions WHERE date_id >= ?) as completed,
        (SELECT COUNT(*) FROM habits WHERE is_active = 1) * 7 as possible
    `).get(weekAgo) as { completed: number; possible: number };
    const habitsConsistency = habitStats.possible > 0
      ? Math.round((habitStats.completed / habitStats.possible) * 100)
      : 0;

    // Total notes
    const notesCreated = (db.prepare('SELECT COUNT(*) as count FROM notes').get() as { count: number }).count;

    // Calculate current streaks
    const habits = db.prepare('SELECT id FROM habits WHERE is_active = 1').all() as { id: string }[];
    let maxStreak = 0;
    for (const habit of habits) {
      const streak = calculateHabitStreak(db, habit.id);
      if (streak > maxStreak) maxStreak = streak;
    }

    // ===== PATTERN DETECTION =====
    const patterns: string[] = [];

    // Pattern 1: Weekday vs Weekend productivity
    const weekdayTasks = (db.prepare(`
      SELECT COUNT(*) as count FROM daily_tasks 
      WHERE is_completed = 1 AND date_id >= ?
      AND CAST(strftime('%w', date_id) AS INTEGER) BETWEEN 1 AND 5
    `).get(thirtyDaysAgo) as { count: number }).count;
    const weekendTasks = (db.prepare(`
      SELECT COUNT(*) as count FROM daily_tasks 
      WHERE is_completed = 1 AND date_id >= ?
      AND CAST(strftime('%w', date_id) AS INTEGER) IN (0, 6)
    `).get(thirtyDaysAgo) as { count: number }).count;
    if (weekdayTasks > weekendTasks * 2 && weekdayTasks > 5) {
      patterns.push("You tend to complete more tasks on weekdays than weekends.");
    } else if (weekendTasks > weekdayTasks && weekendTasks > 3) {
      patterns.push("You're more productive on weekends than weekdays.");
    }

    // Pattern 2: Note creation time patterns
    const eveningNotes = (db.prepare(`
      SELECT COUNT(*) as count FROM notes 
      WHERE CAST(strftime('%H', datetime(created_at, 'unixepoch', 'localtime')) AS INTEGER) >= 18
    `).get() as { count: number }).count;
    const morningNotes = (db.prepare(`
      SELECT COUNT(*) as count FROM notes 
      WHERE CAST(strftime('%H', datetime(created_at, 'unixepoch', 'localtime')) AS INTEGER) < 12
    `).get() as { count: number }).count;
    if (eveningNotes > morningNotes + 2 && eveningNotes > 3) {
      patterns.push("Most of your notes are created in the evening.");
    } else if (morningNotes > eveningNotes + 2 && morningNotes > 3) {
      patterns.push("You tend to capture thoughts in the morning.");
    }

    // Pattern 3: Habit consistency during range periods (projects)
    const rangesExist = (db.prepare('SELECT COUNT(*) as count FROM date_ranges').get() as { count: number }).count > 0;
    if (rangesExist && maxStreak > 5) {
      patterns.push("Your longest habit streaks tend to occur during focused project periods.");
    }

    // Pattern 4: Quick Thought usage
    const quickThoughts = (db.prepare(`
      SELECT COUNT(*) as count FROM notes WHERE title LIKE 'Quick Thought%'
    `).get() as { count: number }).count;
    if (quickThoughts > 5) {
      patterns.push(`You've captured ${quickThoughts} quick thoughts — fleeting ideas preserved.`);
    }

    // Pattern 5: Reflection habit
    const reflections = (db.prepare('SELECT COUNT(*) as count FROM day_reflections').get() as { count: number }).count;
    if (reflections > 7) {
      patterns.push("You regularly take time to reflect on your days.");
    }

    return {
      tasksCompleted,
      habitsConsistency,
      notesCreated,
      currentStreak: maxStreak,
      patterns
    };
  });

  // Helper function to calculate habit streak
  function calculateHabitStreak(db: any, habitId: string): number {
    const today = new Date().toISOString().split('T')[0];
    let streak = 0;
    let currentDate = new Date(today);

    while (true) {
      const dateId = currentDate.toISOString().split('T')[0];
      const completed = db.prepare(
        'SELECT 1 FROM habit_completions WHERE habit_id = ? AND date_id = ?'
      ).get(habitId, dateId);

      if (completed) {
        streak++;
        currentDate.setDate(currentDate.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }

  // ===== DATA EXPORT =====

  ipcMain.handle('export-day-summary', (_, dateId: string) => {
    const db = getDB();
    const tasks = db.prepare('SELECT * FROM daily_tasks WHERE date_id = ? ORDER BY is_completed ASC').all(dateId) as any[];
    const habits = db.prepare(`
      SELECT h.label, h.icon, CASE WHEN hc.habit_id IS NOT NULL THEN 1 ELSE 0 END as completed
      FROM habits h
      LEFT JOIN habit_completions hc ON h.id = hc.habit_id AND hc.date_id = ?
      WHERE h.is_active = 1
    `).all(dateId) as any[];
    const reflection = db.prepare('SELECT * FROM day_reflections WHERE date_id = ?').get(dateId) as any;

    let markdown = `# Day Summary: ${dateId}\n\n`;

    // Habits
    markdown += `## Habits\n`;
    for (const h of habits) {
      markdown += `- ${h.completed ? '✅' : '⬜'} ${h.icon || ''} ${h.label}\n`;
    }

    // Tasks
    markdown += `\n## Tasks\n`;
    for (const t of tasks) {
      markdown += `- ${t.is_completed ? '✅' : '⬜'} ${t.content}\n`;
    }

    // Reflection
    if (reflection) {
      markdown += `\n## Reflection\n`;
      if (reflection.went_well) markdown += `**What went well:** ${reflection.went_well}\n`;
      if (reflection.didnt_go_well) markdown += `**What didn't:** ${reflection.didnt_go_well}\n`;
    }

    return markdown;
  });

  ipcMain.handle('export-note-markdown', async (_, noteId: string) => {
    const db = getDB();
    const note = db.prepare('SELECT * FROM notes WHERE id = ?').get(noteId) as any;
    if (!note) return null;

    let markdown = `# ${note.title}\n\n`;
    markdown += `*Created: ${new Date(note.created_at * 1000).toLocaleDateString()}*\n\n`;

    try {
      const content = JSON.parse(note.content);
      for (const block of content.blocks || []) {
        if (block.type === 'text' && block.content) {
          // Strip HTML tags for plain text export
          const text = block.content.replace(/<[^>]*>/g, '');
          markdown += `${text}\n\n`;
        }
      }
    } catch {
      markdown += '*Note content could not be parsed*\n';
    }

    return markdown;
  });

  createWindow();
})
