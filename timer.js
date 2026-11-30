/**
 * ============================================================================
 * STUDYFLOW - TIMER MODULE (timer.js)
 * Implements Pomodoro focus timer, circular SVG progress animation,
 * synchronized header capsule and mini-dashboard timer, audio alerts,
 * browser desktop notifications, and study session logging.
 * ============================================================================
 */

const Timer = (() => {
  'use strict';

  // Timer Modes
  const MODES = {
    POMODORO: 'pomodoro',
    SHORT_BREAK: 'shortBreak',
    LONG_BREAK: 'longBreak',
  };

  // State
  let currentMode = MODES.POMODORO;
  let isRunning = false;
  let intervalId = null;
  let totalTime = 25 * 60; // in seconds
  let timeLeft = 25 * 60;
  let activeTaskId = '';
  let completedPomodorosToday = 0;
  let totalFocusMinutesToday = 0;

  // SVG Circumference for r=140
  const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * 140; // ~879.64

  /**
   * Initializes timer listeners, settings, and displays.
   */
  const init = () => {
    loadSettings();
    setupControls();
    setupDurationSettingsForm();
    updateTaskDropdown();
    updateAllDisplays();
    calculateTodayFocusMetrics();
  };

  /**
   * Loads custom durations from Storage.
   */
  const loadSettings = () => {
    const settings = Storage.getSettings();
    document.getElementById('inputFocusDuration').value = settings.focusDuration || 25;
    document.getElementById('inputShortBreak').value = settings.shortBreakDuration || 5;
    document.getElementById('inputLongBreak').value = settings.longBreakDuration || 15;

    setMode(MODES.POMODORO, false);
  };

  /**
   * Computes today's focus metrics from storage history.
   */
  const calculateTodayFocusMetrics = () => {
    const history = Storage.getHistory();
    const todayStr = new Date().toISOString().split('T')[0];

    const todaySessions = history.filter((h) => h.timestamp.startsWith(todayStr));
    completedPomodorosToday = todaySessions.length;
    totalFocusMinutesToday = todaySessions.reduce((acc, curr) => acc + (curr.durationMinutes || 0), 0);

    const pomodorosDisplay = document.getElementById('pomodorosCompletedCount');
    const minutesDisplay = document.getElementById('pomodoroMinutesCount');
    const dashFocusTime = document.getElementById('dashFocusTime');
    const dashPomodoroCount = document.getElementById('dashPomodoroCount');
    const progressBar = document.getElementById('dailyPomodoroProgress');

    const hours = Math.floor(totalFocusMinutesToday / 60);
    const mins = totalFocusMinutesToday % 60;

    if (pomodorosDisplay) pomodorosDisplay.textContent = completedPomodorosToday;
    if (minutesDisplay) minutesDisplay.textContent = `${totalFocusMinutesToday} mins`;
    if (dashFocusTime) dashFocusTime.textContent = `${hours}h ${mins}m`;
    if (dashPomodoroCount) dashPomodoroCount.textContent = `${completedPomodorosToday} Pomodoros completed`;

    const settings = Storage.getSettings();
    const goal = settings.dailyGoalMinutes || 240;
    const goalPercent = Math.min(100, Math.round((totalFocusMinutesToday / goal) * 100));
    if (progressBar) progressBar.style.width = `${goalPercent}%`;
  };

  /**
   * Updates task dropdown selector so user can attribute focus time.
   */
  const updateTaskDropdown = () => {
    const select = document.getElementById('timerTaskSelect');
    if (!select) return;

    const tasks = Storage.getTasks().filter((t) => t.status !== 'completed');
    const prev = select.value;

    select.innerHTML = '<option value="">General Study (No Specific Task)</option>';
    tasks.forEach((t) => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = `${t.subject}: ${t.title}`;
      select.appendChild(opt);
    });

    if (prev && tasks.some((t) => t.id === prev)) {
      select.value = prev;
    }
  };

  /**
   * Sets linked active task.
   */
  const setActiveTask = (taskId) => {
    activeTaskId = taskId;
    const select = document.getElementById('timerTaskSelect');
    if (select) select.value = taskId;

    const task = Storage.getTasks().find((t) => t.id === taskId);
    const activeLabel = document.getElementById('dashActiveTaskName');
    if (activeLabel) {
      activeLabel.textContent = task ? task.title : 'General Study Session';
    }
  };

  /**
   * Switches timer mode (Pomodoro, Short Break, Long Break).
   */
  const setMode = (mode, shouldStart = false) => {
    pause();
    currentMode = mode;
    const settings = Storage.getSettings();

    if (mode === MODES.POMODORO) {
      totalTime = (settings.focusDuration || 25) * 60;
    } else if (mode === MODES.SHORT_BREAK) {
      totalTime = (settings.shortBreakDuration || 5) * 60;
    } else if (mode === MODES.LONG_BREAK) {
      totalTime = (settings.longBreakDuration || 15) * 60;
    }

    timeLeft = totalTime;

    // Update active tab styles
    document.querySelectorAll('.timer-tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.mode === mode);
      tab.setAttribute('aria-selected', tab.dataset.mode === mode ? 'true' : 'false');
    });

    // Update labels
    const label = document.getElementById('timerCurrentStatus');
    const dashLabel = document.getElementById('dashTimerMode');
    if (mode === MODES.POMODORO) {
      if (label) label.textContent = 'Focus Session';
      if (dashLabel) dashLabel.textContent = 'Pomodoro';
    } else if (mode === MODES.SHORT_BREAK) {
      if (label) label.textContent = 'Short Break';
      if (dashLabel) dashLabel.textContent = 'Short Break';
    } else {
      if (label) label.textContent = 'Long Break';
      if (dashLabel) dashLabel.textContent = 'Long Break';
    }

    updateAllDisplays();

    if (shouldStart) {
      start();
    }
  };

  /**
   * Starts the countdown timer.
   */
  const start = () => {
    if (isRunning) return;
    isRunning = true;

    // Request notification permission on first user play gesture
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    intervalId = setInterval(tick, 1000);
    updateControlsUI();
  };

  /**
   * Pauses the countdown timer.
   */
  const pause = () => {
    if (!isRunning) return;
    isRunning = false;
    clearInterval(intervalId);
    intervalId = null;
    updateControlsUI();
  };

  /**
   * Resets the countdown to the start of current mode.
   */
  const reset = () => {
    pause();
    timeLeft = totalTime;
    updateAllDisplays();
  };

  /**
   * Skips to the next logical mode.
   */
  const skip = () => {
    pause();
    if (currentMode === MODES.POMODORO) {
      if ((completedPomodorosToday + 1) % 4 === 0) {
        setMode(MODES.LONG_BREAK, false);
      } else {
        setMode(MODES.SHORT_BREAK, false);
      }
    } else {
      setMode(MODES.POMODORO, false);
    }
  };

  /**
   * Timer tick handler invoked once per second.
   */
  const tick = () => {
    if (timeLeft > 0) {
      timeLeft--;
      updateAllDisplays();
    } else {
      handleComplete();
    }
  };

  /**
   * Session finished handler.
   */
  const handleComplete = () => {
    pause();
    Utils.playNotificationChime();

    const isFocus = currentMode === MODES.POMODORO;
    const sessionMins = Math.round(totalTime / 60);

    // Browser Notification
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(isFocus ? '🎯 Focus Session Complete!' : '☕ Break Ended!', {
        body: isFocus
          ? `Great job! You finished a ${sessionMins}-minute study interval.`
          : 'Break is over. Ready to dive back in?',
        icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">📚</text></svg>',
      });
    }

    if (isFocus) {
      // Find linked task details
      let desc = 'General Study Session';
      let subject = 'General';
      if (activeTaskId) {
        const task = Storage.getTasks().find((t) => t.id === activeTaskId);
        if (task) {
          desc = `Task: ${task.title}`;
          subject = task.subject;
        }
      }

      // Record in storage history
      Storage.addStudySession({
        description: desc,
        durationMinutes: sessionMins,
        subject,
        type: 'Pomodoro Focus',
      });

      calculateTodayFocusMetrics();
      Utils.showToast(`Pomodoro session finished! Logged +${sessionMins}m focus time.`, 'success', 5000);

      // Offer break
      if ((completedPomodorosToday + 1) % 4 === 0) {
        setMode(MODES.LONG_BREAK, false);
      } else {
        setMode(MODES.SHORT_BREAK, false);
      }
    } else {
      Utils.showToast('Break finished! Ready to focus?', 'info');
      setMode(MODES.POMODORO, false);
    }

    // Refresh analytics
    if (window.Analytics && window.Analytics.renderCharts) {
      window.Analytics.renderCharts();
    }
    if (window.Tasks && window.Tasks.renderAll) {
      window.Tasks.renderAll();
    }
  };

  /**
   * Updates all UI elements with current time.
   */
  const updateAllDisplays = () => {
    const formatted = Utils.formatTimerDigits(timeLeft);

    // Main Big Display
    const bigDisplay = document.getElementById('timerBigDisplay');
    if (bigDisplay) bigDisplay.textContent = formatted;

    // Header Capsule
    const headerDisplay = document.getElementById('headerTimerDisplay');
    const headerCapsule = document.getElementById('headerTimerCapsule');
    if (headerDisplay) headerDisplay.textContent = formatted;
    if (headerCapsule) {
      headerCapsule.classList.toggle('active', isRunning);
    }

    // Dashboard Mini Timer
    const dashDisplay = document.getElementById('dashTimerDisplay');
    if (dashDisplay) dashDisplay.textContent = formatted;

    // SVG Ring Progress
    const circle = document.getElementById('timerCircleProgress');
    if (circle) {
      const progressFraction = totalTime > 0 ? (totalTime - timeLeft) / totalTime : 0;
      const offset = CIRCLE_CIRCUMFERENCE * (1 - progressFraction);
      circle.style.strokeDasharray = CIRCLE_CIRCUMFERENCE;
      circle.style.strokeDashoffset = offset;
    }

    // Browser Tab Title
    const modeLabel = currentMode === MODES.POMODORO ? 'Focus' : 'Break';
    document.title = `(${formatted}) ${modeLabel} — StudyFlow`;

    // Sidebar Dot indicator
    const dot = document.getElementById('timerIndicatorDot');
    if (dot) {
      dot.style.display = isRunning ? 'inline-block' : 'none';
    }
  };

  /**
   * Synchronizes play/pause button state.
   */
  const updateControlsUI = () => {
    const mainBtn = document.getElementById('timerToggleBtn');
    const dashBtn = document.getElementById('dashTimerToggleBtn');
    const playIcon = mainBtn ? mainBtn.querySelector('.play-icon') : null;
    const pauseIcon = mainBtn ? mainBtn.querySelector('.pause-icon') : null;
    const btnText = document.getElementById('timerBtnText');

    if (isRunning) {
      if (playIcon) playIcon.style.display = 'none';
      if (pauseIcon) pauseIcon.style.display = 'inline-block';
      if (btnText) btnText.textContent = 'Pause';
      if (dashBtn) dashBtn.textContent = 'Pause';
    } else {
      if (playIcon) playIcon.style.display = 'inline-block';
      if (pauseIcon) pauseIcon.style.display = 'none';
      if (btnText) btnText.textContent = timeLeft < totalTime ? 'Resume' : 'Start Focus';
      if (dashBtn) dashBtn.textContent = timeLeft < totalTime ? 'Resume' : 'Start Focus';
    }
  };

  /**
   * Sets up event listeners for timer controls.
   */
  const setupControls = () => {
    const mainToggle = document.getElementById('timerToggleBtn');
    const mainReset = document.getElementById('timerResetBtn');
    const mainSkip = document.getElementById('timerSkipBtn');

    const dashToggle = document.getElementById('dashTimerToggleBtn');
    const dashReset = document.getElementById('dashTimerResetBtn');

    const headerCapsule = document.getElementById('headerTimerCapsule');
    const taskSelect = document.getElementById('timerTaskSelect');

    const tabPomodoro = document.getElementById('tabPomodoro');
    const tabShortBreak = document.getElementById('tabShortBreak');
    const tabLongBreak = document.getElementById('tabLongBreak');

    const toggleHandler = () => {
      if (isRunning) pause();
      else start();
    };

    if (mainToggle) mainToggle.addEventListener('click', toggleHandler);
    if (dashToggle) dashToggle.addEventListener('click', toggleHandler);

    if (mainReset) mainReset.addEventListener('click', reset);
    if (dashReset) dashReset.addEventListener('click', reset);

    if (mainSkip) mainSkip.addEventListener('click', skip);

    // Clicking header capsule jumps to Pomodoro view
    if (headerCapsule) {
      headerCapsule.addEventListener('click', () => {
        if (window.App && window.App.switchView) {
          window.App.switchView('pomodoro');
        }
      });
    }

    // Tabs
    if (tabPomodoro) tabPomodoro.addEventListener('click', () => setMode(MODES.POMODORO, false));
    if (tabShortBreak) tabShortBreak.addEventListener('click', () => setMode(MODES.SHORT_BREAK, false));
    if (tabLongBreak) tabLongBreak.addEventListener('click', () => setMode(MODES.LONG_BREAK, false));

    // Task select
    if (taskSelect) {
      taskSelect.addEventListener('change', (e) => {
        setActiveTask(e.target.value);
      });
    }
  };

  /**
   * Sets up duration settings form listener.
   */
  const setupDurationSettingsForm = () => {
    const form = document.getElementById('timerSettingsForm');
    if (!form) return;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const focus = parseInt(document.getElementById('inputFocusDuration').value, 10) || 25;
      const shortB = parseInt(document.getElementById('inputShortBreak').value, 10) || 5;
      const longB = parseInt(document.getElementById('inputLongBreak').value, 10) || 15;

      Storage.saveSettings({
        focusDuration: focus,
        shortBreakDuration: shortB,
        longBreakDuration: longB,
      });

      setMode(currentMode, false);
      Utils.showToast('Timer settings saved!', 'success');
    });
  };

  return {
    init,
    start,
    pause,
    reset,
    skip,
    setMode,
    setActiveTask,
    updateTaskDropdown,
    calculateTodayFocusMetrics,
  };
})();
