/**
 * ============================================================================
 * STUDYFLOW - MAIN APPLICATION ORCHESTRATOR (app.js)
 * Coordinates modular views, tab switching, responsive sidebar navigation,
 * theme management, modals, data import/export, and global event listeners.
 * ============================================================================
 */

const App = (() => {
  'use strict';

  // Available view keys matching section IDs: view-{key}
  const VIEWS = ['dashboard', 'tasks', 'timetable', 'pomodoro', 'analytics'];
  const VIEW_TITLES = {
    dashboard: 'Dashboard Overview',
    tasks: 'Task Board & Management',
    timetable: 'Weekly Study Schedule',
    pomodoro: 'Pomodoro Focus Timer',
    analytics: 'Analytics & Habits',
  };

  let currentView = 'dashboard';

  /**
   * Initializes application on DOMContentLoaded.
   */
  const init = () => {
    // 1. Initialize persistent storage
    Storage.init();

    // 2. Set theme from storage or system preference
    initTheme();

    // 3. Update header live date
    updateLiveDateHeader();

    // 4. Initialize child modules
    Tasks.init();
    Timer.init();
    Analytics.init();

    // 5. Setup core event listeners
    setupNavigation();
    setupSidebarToggle();
    setupModals();
    setupDataManagement();
    setupNotificationButton();
    setupKeyboardShortcuts();

    // 6. Check URL hash for direct view routing
    handleHashRouting();

    console.log('🚀 StudyFlow Web Application initialized successfully.');
  };

  /**
   * Updates current date display in header.
   */
  const updateLiveDateHeader = () => {
    const el = document.getElementById('currentDateDisplay');
    if (!el) return;
    const now = new Date();
    const options = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' };
    el.textContent = now.toLocaleDateString(undefined, options);
  };

  /**
   * Sets up view switching navigation for sidebar links and internal buttons.
   */
  const setupNavigation = () => {
    const navLinks = document.querySelectorAll('.nav-link, .footer-nav-link');

    navLinks.forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetView = link.dataset.view;
        if (targetView && VIEWS.includes(targetView)) {
          switchView(targetView);
          closeMobileSidebar();
        }
      });
    });

    // Dashboard Banner Quick Focus Button
    const bannerStartStudyBtn = document.getElementById('bannerStartStudyBtn');
    if (bannerStartStudyBtn) {
      bannerStartStudyBtn.addEventListener('click', () => {
        switchView('pomodoro');
        Timer.start();
      });
    }

    // View All Tasks button in dashboard
    const viewAllTasksBtn = document.getElementById('viewAllTasksBtn');
    if (viewAllTasksBtn) {
      viewAllTasksBtn.addEventListener('click', () => switchView('tasks'));
    }

    // Expand Pomodoro button in dashboard
    const goToPomodoroBtn = document.getElementById('goToPomodoroBtn');
    if (goToPomodoroBtn) {
      goToPomodoroBtn.addEventListener('click', () => switchView('pomodoro'));
    }

    // Browser back/forward navigation support
    window.addEventListener('hashchange', handleHashRouting);
  };

  /**
   * Switches the active view section.
   * @param {string} viewName - 'dashboard' | 'tasks' | 'timetable' | 'pomodoro' | 'analytics'
   */
  const switchView = (viewName) => {
    if (!VIEWS.includes(viewName)) return;

    currentView = viewName;
    window.location.hash = viewName;

    // Toggle active class on sections
    VIEWS.forEach((name) => {
      const section = document.getElementById(`view-${name}`);
      if (section) {
        section.classList.toggle('active', name === viewName);
      }
    });

    // Update sidebar navigation active links
    document.querySelectorAll('.nav-link').forEach((link) => {
      link.classList.toggle('active', link.dataset.view === viewName);
    });

    // Update Header View Title
    const titleEl = document.getElementById('pageTitle');
    if (titleEl) {
      titleEl.textContent = VIEW_TITLES[viewName] || 'StudyFlow';
    }

    // Scroll to top of main view
    const main = document.getElementById('main-content');
    if (main) main.scrollTop = 0;

    // View-specific refreshes
    if (viewName === 'analytics') {
      Analytics.renderCharts();
    } else if (viewName === 'timetable') {
      Tasks.renderAll();
    }
  };

  /**
   * Reads URL hash and switches to corresponding view if valid.
   */
  const handleHashRouting = () => {
    const hash = window.location.hash.replace('#view-', '').replace('#', '');
    if (VIEWS.includes(hash)) {
      switchView(hash);
    } else {
      switchView('dashboard');
    }
  };

  /**
   * Initializes theme (Light / Dark mode).
   */
  const initTheme = () => {
    const savedTheme = Storage.getTheme();
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const activeTheme = savedTheme || (prefersDark ? 'dark' : 'light');

    applyTheme(activeTheme);

    const themeToggleBtn = document.getElementById('themeToggleBtn');
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') || 'light';
        const next = current === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        Storage.saveTheme(next);
        Utils.showToast(`Switched to ${next} theme`, 'info', 2000);
      });
    }
  };

  /**
   * Applies theme attribute and re-renders theme-dependent elements (like Canvas charts).
   */
  const applyTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    // Refresh Canvas charts with new theme colors
    setTimeout(() => {
      if (Analytics && Analytics.renderCharts) {
        Analytics.renderCharts();
      }
    }, 50);
  };

  /**
   * Sets up responsive sidebar open/close behavior.
   */
  const setupSidebarToggle = () => {
    const sidebar = document.getElementById('appSidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    const menuBtn = document.getElementById('menuToggleBtn');
    const closeBtn = document.getElementById('sidebarCloseBtn');

    const openSidebar = () => {
      sidebar.classList.add('open');
      backdrop.classList.add('active');
      document.body.style.overflow = 'hidden';
    };

    const closeSidebar = () => {
      sidebar.classList.remove('open');
      backdrop.classList.remove('active');
      document.body.style.overflow = '';
    };

    if (menuBtn) menuBtn.addEventListener('click', openSidebar);
    if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
    if (backdrop) backdrop.addEventListener('click', closeSidebar);
  };

  const closeMobileSidebar = () => {
    const sidebar = document.getElementById('appSidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (sidebar) sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('active');
    document.body.style.overflow = '';
  };

  /**
   * Sets up Task Add/Edit modal dialog listeners.
   */
  const setupModals = () => {
    const modal = document.getElementById('taskModal');
    const openBtns = [
      document.getElementById('quickAddTaskBtn'),
      document.getElementById('openTaskModalBtn'),
      document.getElementById('emptyStateAddBtn'),
      document.getElementById('timetableAddTaskBtn'),
    ];
    const closeBtn = document.getElementById('closeTaskModalBtn');
    const cancelBtn = document.getElementById('cancelTaskModalBtn');
    const form = document.getElementById('taskForm');

    const openCreateModal = () => {
      // Reset form
      form.reset();
      document.getElementById('taskIdHidden').value = '';
      document.getElementById('modalTaskTitle').textContent = 'Add New Study Task';
      document.getElementById('customSubjectGroup').style.display = 'none';

      // Default due date to today
      const todayStr = new Date().toISOString().split('T')[0];
      document.getElementById('taskDueDate').value = todayStr;

      // Remove validation error classes
      form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));

      if (modal.showModal) {
        modal.showModal();
      } else {
        modal.setAttribute('open', '');
      }

      setTimeout(() => document.getElementById('taskTitle').focus(), 100);
    };

    const closeModal = () => {
      if (modal.close) {
        modal.close();
      } else {
        modal.removeAttribute('open');
      }
    };

    openBtns.forEach((btn) => {
      if (btn) btn.addEventListener('click', openCreateModal);
    });

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

    // Close when clicking modal backdrop
    if (modal) {
      modal.addEventListener('click', (e) => {
        const dialogDimensions = modal.getBoundingClientRect();
        if (
          e.clientX < dialogDimensions.left ||
          e.clientX > dialogDimensions.right ||
          e.clientY < dialogDimensions.top ||
          e.clientY > dialogDimensions.bottom
        ) {
          closeModal();
        }
      });
    }

    if (form) {
      form.addEventListener('submit', Tasks.handleFormSubmit);
    }
  };

  /**
   * Sets up data management dropdown: Export JSON, Export CSV, Import JSON, and Reset to Sample.
   */
  const setupDataManagement = () => {
    const dataMenuBtn = document.getElementById('dataMenuBtn');
    const dataDropdownMenu = document.getElementById('dataDropdownMenu');
    const exportJsonBtn = document.getElementById('exportJsonBtn');
    const exportCsvBtn = document.getElementById('exportCsvBtn');
    const importInput = document.getElementById('importJsonInput');
    const resetDataBtn = document.getElementById('resetDataBtn');

    // Toggle dropdown
    if (dataMenuBtn && dataDropdownMenu) {
      dataMenuBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        dataDropdownMenu.classList.toggle('show');
      });

      // Close dropdown when clicking outside
      document.addEventListener('click', () => {
        dataDropdownMenu.classList.remove('show');
      });
    }

    // Export JSON
    if (exportJsonBtn) {
      exportJsonBtn.addEventListener('click', () => {
        Storage.exportToJson();
        Utils.showToast('StudyFlow backup downloaded (JSON)', 'success');
      });
    }

    // Export CSV
    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', () => {
        Storage.exportToCsv();
        Utils.showToast('Tasks exported to CSV format', 'success');
      });
    }

    // Import JSON File
    if (importInput) {
      importInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
          const result = Storage.importFromJson(event.target.result);
          if (result.success) {
            Tasks.renderAll();
            Analytics.renderCharts();
            Timer.init();
            Utils.showToast('Backup restored successfully!', 'success');
          } else {
            Utils.showToast(`Import failed: ${result.error}`, 'error');
          }
          importInput.value = ''; // Reset input
        };
        reader.readAsText(file);
      });
    }

    // Reset Data
    if (resetDataBtn) {
      resetDataBtn.addEventListener('click', () => {
        if (confirm('Reset all study tasks and focus history back to original sample data? This will replace any unsaved tasks.')) {
          Storage.resetToDefaultData();
          Tasks.renderAll();
          Analytics.renderCharts();
          Timer.init();
          Utils.showToast('Application restored to sample dataset.', 'info');
        }
      });
    }
  };

  /**
   * Sets up header notification permission prompt.
   */
  const setupNotificationButton = () => {
    const notifBtn = document.getElementById('notificationBtn');
    if (!notifBtn) return;

    if (!('Notification' in window)) {
      notifBtn.style.display = 'none';
      return;
    }

    if (Notification.permission === 'granted') {
      notifBtn.classList.add('btn-active');
      notifBtn.title = 'Desktop notifications enabled';
    }

    notifBtn.addEventListener('click', () => {
      Notification.requestPermission().then((permission) => {
        if (permission === 'granted') {
          Utils.showToast('Desktop study alerts enabled! 🔔', 'success');
          notifBtn.classList.add('btn-active');
        } else {
          Utils.showToast('Notifications blocked or denied.', 'warning');
        }
      });
    });
  };

  /**
   * Sets up keyboard shortcuts for enhanced accessibility.
   */
  const setupKeyboardShortcuts = () => {
    document.addEventListener('keydown', (e) => {
      // Don't trigger shortcuts if user is typing in an input
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
        return;
      }

      // 'N' or 'n' key opens New Task modal
      if (e.key === 'n' || e.key === 'N') {
        const quickAddBtn = document.getElementById('quickAddTaskBtn');
        if (quickAddBtn) quickAddBtn.click();
      }

      // 'Space' key toggles Timer if in Pomodoro view
      if (e.code === 'Space' && currentView === 'pomodoro') {
        e.preventDefault();
        const toggleBtn = document.getElementById('timerToggleBtn');
        if (toggleBtn) toggleBtn.click();
      }
    });
  };

  return {
    init,
    switchView,
  };
})();

// Bootstrap app once DOM is ready
document.addEventListener('DOMContentLoaded', App.init);
