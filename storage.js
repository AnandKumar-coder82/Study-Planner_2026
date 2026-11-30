/**
 * ============================================================================
 * STUDYFLOW - STORAGE MODULE (storage.js)
 * Manages LocalStorage persistence, default starter dataset, export/import JSON,
 * CSV generation, and settings synchronization.
 * ============================================================================
 */

const Storage = (() => {
  'use strict';

  const KEYS = {
    TASKS: 'studyflow_tasks_v1',
    HISTORY: 'studyflow_history_v1',
    SETTINGS: 'studyflow_settings_v1',
    THEME: 'studyflow_theme_v1',
  };

  /**
   * Helper to compute dynamic relative dates for starter data
   * so sample tasks are always realistically positioned relative to today.
   */
  const getOffsetDateStr = (dayOffset) => {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  };

  /**
   * Default starter dataset for new sessions / first run.
   */
  const getDefaultTasks = () => [
    {
      id: 'task_sample_1',
      title: 'Complete Data Structures Binary Tree Assignment',
      subject: 'Computer Science',
      priority: 'high',
      dueDate: getOffsetDateStr(0), // Today
      dueTime: '23:59',
      estimatedTime: 90,
      notes: 'Implement In-Order, Pre-Order traversals and AVL rebalancing tests.',
      status: 'in-progress',
      createdAt: new Date().toISOString(),
      completedAt: null,
    },
    {
      id: 'task_sample_2',
      title: 'Calculus III Problem Set: Multivariable Integrals',
      subject: 'Mathematics',
      priority: 'high',
      dueDate: getOffsetDateStr(1), // Tomorrow
      dueTime: '17:00',
      estimatedTime: 60,
      notes: 'Solve exercises 14 through 28 on Stokes Theorem and Surface Integrals.',
      status: 'todo',
      createdAt: new Date().toISOString(),
      completedAt: null,
    },
    {
      id: 'task_sample_3',
      title: 'Review Electromagnetism Lecture Notes & Quiz Prep',
      subject: 'Physics',
      priority: 'medium',
      dueDate: getOffsetDateStr(2),
      dueTime: '14:30',
      estimatedTime: 45,
      notes: 'Re-read Faraday Law of Induction and Lenz Law chapter summary.',
      status: 'todo',
      createdAt: new Date().toISOString(),
      completedAt: null,
    },
    {
      id: 'task_sample_4',
      title: 'Cellular Respiration Synthesis & Concept Map',
      subject: 'Biology',
      priority: 'medium',
      dueDate: getOffsetDateStr(3),
      dueTime: '18:00',
      estimatedTime: 50,
      notes: 'Diagram glycolysis, Krebs cycle, and electron transport chain step-by-step.',
      status: 'completed',
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    },
    {
      id: 'task_sample_5',
      title: 'Write Introduction Draft for World History Essay',
      subject: 'History',
      priority: 'low',
      dueDate: getOffsetDateStr(5),
      dueTime: '20:00',
      estimatedTime: 40,
      notes: 'Focus on trade routes impact on Renaissance cultural exchange.',
      status: 'todo',
      createdAt: new Date().toISOString(),
      completedAt: null,
    },
  ];

  /**
   * Default starter study history logs for analytics demo.
   */
  const getDefaultHistory = () => [
    {
      id: 'hist_1',
      description: 'Focused on Computer Science: Binary Trees',
      durationMinutes: 50,
      subject: 'Computer Science',
      timestamp: new Date(Date.now() - 86400000 * 2).toISOString(), // 2 days ago
      type: 'Pomodoro Focus',
    },
    {
      id: 'hist_2',
      description: 'Calculus Practice Exercises',
      durationMinutes: 45,
      subject: 'Mathematics',
      timestamp: new Date(Date.now() - 86400000).toISOString(), // Yesterday
      type: 'Pomodoro Focus',
    },
    {
      id: 'hist_3',
      description: 'Biology Cellular Respiration Study',
      durationMinutes: 30,
      subject: 'Biology',
      timestamp: new Date().toISOString(), // Today
      type: 'Pomodoro Focus',
    },
  ];

  /**
   * Default timer durations.
   */
  const defaultSettings = {
    focusDuration: 25,
    shortBreakDuration: 5,
    longBreakDuration: 15,
    dailyGoalMinutes: 240, // 4 hours
    soundEnabled: true,
  };

  /**
   * Initializes LocalStorage if empty.
   */
  const init = () => {
    if (!localStorage.getItem(KEYS.TASKS)) {
      localStorage.setItem(KEYS.TASKS, JSON.stringify(getDefaultTasks()));
    }
    if (!localStorage.getItem(KEYS.HISTORY)) {
      localStorage.setItem(KEYS.HISTORY, JSON.stringify(getDefaultHistory()));
    }
    if (!localStorage.getItem(KEYS.SETTINGS)) {
      localStorage.setItem(KEYS.SETTINGS, JSON.stringify(defaultSettings));
    }
  };

  /**
   * Reads all tasks from LocalStorage.
   * @returns {Array<Object>} List of tasks
   */
  const getTasks = () => {
    try {
      const data = localStorage.getItem(KEYS.TASKS);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Error parsing tasks from LocalStorage:', e);
      return [];
    }
  };

  /**
   * Writes all tasks to LocalStorage.
   * @param {Array<Object>} tasks
   */
  const saveTasks = (tasks) => {
    try {
      localStorage.setItem(KEYS.TASKS, JSON.stringify(tasks));
    } catch (e) {
      console.error('Error saving tasks to LocalStorage:', e);
    }
  };

  /**
   * Inserts a new task.
   */
  const addTask = (task) => {
    const tasks = getTasks();
    tasks.unshift(task);
    saveTasks(tasks);
    return task;
  };

  /**
   * Updates an existing task by ID.
   */
  const updateTask = (updatedTask) => {
    const tasks = getTasks();
    const index = tasks.findIndex((t) => t.id === updatedTask.id);
    if (index !== -1) {
      tasks[index] = { ...tasks[index], ...updatedTask };
      saveTasks(tasks);
      return tasks[index];
    }
    return null;
  };

  /**
   * Deletes a task by ID.
   */
  const deleteTask = (taskId) => {
    let tasks = getTasks();
    tasks = tasks.filter((t) => t.id !== taskId);
    saveTasks(tasks);
  };

  /**
   * Gets study session history.
   */
  const getHistory = () => {
    try {
      const data = localStorage.getItem(KEYS.HISTORY);
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Error parsing study history:', e);
      return [];
    }
  };

  /**
   * Logs a completed focus session into history.
   */
  const addStudySession = (session) => {
    const history = getHistory();
    history.unshift({
      id: 'session_' + Date.now(),
      timestamp: new Date().toISOString(),
      ...session,
    });
    localStorage.setItem(KEYS.HISTORY, JSON.stringify(history));
  };

  /**
   * Clears all study session history.
   */
  const clearHistory = () => {
    localStorage.setItem(KEYS.HISTORY, JSON.stringify([]));
  };

  /**
   * Reads settings.
   */
  const getSettings = () => {
    try {
      const data = localStorage.getItem(KEYS.SETTINGS);
      return data ? { ...defaultSettings, ...JSON.parse(data) } : defaultSettings;
    } catch (e) {
      return defaultSettings;
    }
  };

  /**
   * Saves settings.
   */
  const saveSettings = (newSettings) => {
    const current = getSettings();
    const updated = { ...current, ...newSettings };
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(updated));
    return updated;
  };

  /**
   * Gets current theme string.
   */
  const getTheme = () => {
    return localStorage.getItem(KEYS.THEME) || 'light';
  };

  /**
   * Saves theme string.
   */
  const saveTheme = (theme) => {
    localStorage.setItem(KEYS.THEME, theme);
  };

  /**
   * Exports entire state to a downloadable JSON file.
   */
  const exportToJson = () => {
    const exportData = {
      app: 'StudyFlow',
      version: '1.0',
      exportedAt: new Date().toISOString(),
      tasks: getTasks(),
      history: getHistory(),
      settings: getSettings(),
    };

    const jsonString = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(exportData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', jsonString);
    downloadAnchor.setAttribute('download', `studyflow_backup_${getOffsetDateStr(0)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  /**
   * Exports tasks to a spreadsheet-friendly CSV format.
   */
  const exportToCsv = () => {
    const tasks = getTasks();
    if (tasks.length === 0) {
      Utils.showToast('No tasks to export.', 'warning');
      return;
    }

    const headers = ['ID', 'Title', 'Subject', 'Priority', 'Status', 'DueDate', 'DueTime', 'EstimatedMinutes', 'Notes'];
    const rows = tasks.map((t) => [
      `"${t.id}"`,
      `"${(t.title || '').replace(/"/g, '""')}"`,
      `"${(t.subject || '').replace(/"/g, '""')}"`,
      `"${t.priority || 'medium'}"`,
      `"${t.status || 'todo'}"`,
      `"${t.dueDate || ''}"`,
      `"${t.dueTime || ''}"`,
      `"${t.estimatedTime || 0}"`,
      `"${(t.notes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', encodeURI(csvContent));
    downloadAnchor.setAttribute('download', `studyflow_tasks_${getOffsetDateStr(0)}.csv`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  /**
   * Imports state from uploaded JSON text.
   */
  const importFromJson = (jsonText) => {
    try {
      const parsed = JSON.parse(jsonText);
      if (Array.isArray(parsed.tasks)) {
        saveTasks(parsed.tasks);
      }
      if (Array.isArray(parsed.history)) {
        localStorage.setItem(KEYS.HISTORY, JSON.stringify(parsed.history));
      }
      if (parsed.settings) {
        saveSettings(parsed.settings);
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  /**
   * Resets data to fresh default sample dataset.
   */
  const resetToDefaultData = () => {
    localStorage.setItem(KEYS.TASKS, JSON.stringify(getDefaultTasks()));
    localStorage.setItem(KEYS.HISTORY, JSON.stringify(getDefaultHistory()));
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(defaultSettings));
  };

  return {
    init,
    getTasks,
    saveTasks,
    addTask,
    updateTask,
    deleteTask,
    getHistory,
    addStudySession,
    clearHistory,
    getSettings,
    saveSettings,
    getTheme,
    saveTheme,
    exportToJson,
    exportToCsv,
    importFromJson,
    resetToDefaultData,
  };
})();
