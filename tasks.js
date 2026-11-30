/**
 * ============================================================================
 * STUDYFLOW - TASKS MODULE (tasks.js)
 * Manages Task CRUD operations, form validation, real-time filtering & sorting,
 * HTML5 Drag-and-Drop Kanban board, and Weekly Timetable rendering.
 * ============================================================================
 */

const Tasks = (() => {
  'use strict';

  // Module state
  let currentFilter = {
    search: '',
    subject: 'all',
    priority: 'all',
  };
  let currentSort = 'date-asc';
  let viewMode = 'list'; // 'list' or 'kanban'
  let currentWeekOffset = 0; // 0 = current week, -1 = prev week, +1 = next week

  // Standard subjects list
  const DEFAULT_SUBJECTS = ['Computer Science', 'Mathematics', 'Physics', 'Literature', 'Biology', 'History'];

  /**
   * Initializes task module listeners, filters, and drag-and-drop.
   */
  const init = () => {
    setupFormValidation();
    setupFiltersAndSearch();
    setupKanbanDragDrop();
    setupTimetableNavigation();
    renderAll();
  };

  /**
   * Validates task modal form fields and displays real-time inline errors.
   * Demonstrates strict client-side form validation.
   */
  const validateForm = () => {
    let isValid = true;
    const titleInput = document.getElementById('taskTitle');
    const subjectSelect = document.getElementById('taskSubject');
    const customSubjectInput = document.getElementById('customSubjectInput');
    const dueDateInput = document.getElementById('taskDueDate');

    // Title validation (required, min 3 chars)
    if (!titleInput.value || titleInput.value.trim().length < 3) {
      titleInput.classList.add('is-invalid');
      isValid = false;
    } else {
      titleInput.classList.remove('is-invalid');
    }

    // Subject validation
    if (!subjectSelect.value) {
      subjectSelect.classList.add('is-invalid');
      isValid = false;
    } else if (subjectSelect.value === 'Custom' && (!customSubjectInput.value || customSubjectInput.value.trim().length < 2)) {
      customSubjectInput.classList.add('is-invalid');
      isValid = false;
    } else {
      subjectSelect.classList.remove('is-invalid');
      customSubjectInput.classList.remove('is-invalid');
    }

    // Due date validation
    if (!dueDateInput.value) {
      dueDateInput.classList.add('is-invalid');
      isValid = false;
    } else {
      dueDateInput.classList.remove('is-invalid');
    }

    return isValid;
  };

  /**
   * Binds real-time input listeners to remove error classes as user types.
   */
  const setupFormValidation = () => {
    const titleInput = document.getElementById('taskTitle');
    const subjectSelect = document.getElementById('taskSubject');
    const customSubjectInput = document.getElementById('customSubjectInput');
    const dueDateInput = document.getElementById('taskDueDate');
    const customSubjectGroup = document.getElementById('customSubjectGroup');

    titleInput.addEventListener('input', () => {
      if (titleInput.value.trim().length >= 3) {
        titleInput.classList.remove('is-invalid');
      }
    });

    dueDateInput.addEventListener('change', () => {
      if (dueDateInput.value) {
        dueDateInput.classList.remove('is-invalid');
      }
    });

    subjectSelect.addEventListener('change', () => {
      subjectSelect.classList.remove('is-invalid');
      if (subjectSelect.value === 'Custom') {
        customSubjectGroup.style.display = 'block';
        customSubjectInput.focus();
      } else {
        customSubjectGroup.style.display = 'none';
      }
    });

    customSubjectInput.addEventListener('input', () => {
      if (customSubjectInput.value.trim().length >= 2) {
        customSubjectInput.classList.remove('is-invalid');
      }
    });
  };

  /**
   * Sets up search, filter, and sorting controls.
   */
  const setupFiltersAndSearch = () => {
    const searchInput = document.getElementById('taskSearchInput');
    const filterSubject = document.getElementById('filterSubject');
    const filterPriority = document.getElementById('filterPriority');
    const sortTasksBy = document.getElementById('sortTasksBy');
    const btnListView = document.getElementById('btnListView');
    const btnKanbanView = document.getElementById('btnKanbanView');
    const clearAllFiltersBtn = document.getElementById('clearAllFiltersBtn');

    // Debounced search
    searchInput.addEventListener('input', Utils.debounce((e) => {
      currentFilter.search = e.target.value.toLowerCase().trim();
      renderAll();
    }, 200));

    // Subject filter
    filterSubject.addEventListener('change', (e) => {
      currentFilter.subject = e.target.value;
      renderAll();
    });

    // Priority filter
    filterPriority.addEventListener('change', (e) => {
      currentFilter.priority = e.target.value;
      renderAll();
    });

    // Sort
    sortTasksBy.addEventListener('change', (e) => {
      currentSort = e.target.value;
      renderAll();
    });

    // View toggles
    btnListView.addEventListener('click', () => {
      viewMode = 'list';
      btnListView.classList.add('active');
      btnKanbanView.classList.remove('active');
      document.getElementById('tasksListContainer').style.display = 'block';
      document.getElementById('tasksKanbanContainer').style.display = 'none';
      renderTasksList();
    });

    btnKanbanView.addEventListener('click', () => {
      viewMode = 'kanban';
      btnKanbanView.classList.add('active');
      btnListView.classList.remove('active');
      document.getElementById('tasksListContainer').style.display = 'none';
      document.getElementById('tasksKanbanContainer').style.display = 'block';
      renderKanbanBoard();
    });

    // Clear filters button
    if (clearAllFiltersBtn) {
      clearAllFiltersBtn.addEventListener('click', () => {
        searchInput.value = '';
        filterSubject.value = 'all';
        filterPriority.value = 'all';
        currentFilter = { search: '', subject: 'all', priority: 'all' };
        renderAll();
      });
    }
  };

  /**
   * Returns list of filtered and sorted tasks according to current controls.
   */
  const getFilteredTasks = () => {
    let tasks = Storage.getTasks();

    // Text search
    if (currentFilter.search) {
      tasks = tasks.filter((t) =>
        t.title.toLowerCase().includes(currentFilter.search) ||
        (t.notes && t.notes.toLowerCase().includes(currentFilter.search)) ||
        t.subject.toLowerCase().includes(currentFilter.search)
      );
    }

    // Subject filter
    if (currentFilter.subject !== 'all') {
      tasks = tasks.filter((t) => t.subject === currentFilter.subject);
    }

    // Priority filter
    if (currentFilter.priority !== 'all') {
      tasks = tasks.filter((t) => t.priority === currentFilter.priority);
    }

    // Sorting
    tasks.sort((a, b) => {
      if (currentSort === 'date-asc') {
        return new Date(a.dueDate + 'T' + (a.dueTime || '00:00')) - new Date(b.dueDate + 'T' + (b.dueTime || '00:00'));
      }
      if (currentSort === 'date-desc') {
        return new Date(b.dueDate + 'T' + (b.dueTime || '23:59')) - new Date(a.dueDate + 'T' + (a.dueTime || '23:59'));
      }
      if (currentSort === 'priority-desc') {
        const pWeight = { high: 3, medium: 2, low: 1 };
        return (pWeight[b.priority] || 0) - (pWeight[a.priority] || 0);
      }
      if (currentSort === 'title-asc') {
        return a.title.localeCompare(b.title);
      }
      return 0;
    });

    return tasks;
  };

  /**
   * Refreshes subject filter dropdown options.
   */
  const updateSubjectFilterOptions = () => {
    const filterSubject = document.getElementById('filterSubject');
    const allTasks = Storage.getTasks();
    const taskSubjects = allTasks.map((t) => t.subject);
    const combined = Array.from(new Set([...DEFAULT_SUBJECTS, ...taskSubjects])).filter(Boolean);

    const prevSelected = filterSubject.value;
    filterSubject.innerHTML = '<option value="all">All Subjects</option>';
    combined.forEach((sub) => {
      const opt = document.createElement('option');
      opt.value = sub;
      opt.textContent = sub;
      filterSubject.appendChild(opt);
    });
    filterSubject.value = prevSelected;
  };

  /**
   * Renders the List Table View.
   */
  const renderTasksList = () => {
    const tbody = document.getElementById('tasksTableBody');
    const emptyState = document.getElementById('tasksListEmptyState');
    const tasks = getFilteredTasks();

    tbody.innerHTML = '';

    if (tasks.length === 0) {
      emptyState.style.display = 'block';
      return;
    }
    emptyState.style.display = 'none';

    tasks.forEach((task) => {
      const isCompleted = task.status === 'completed';
      const urgency = Utils.getUrgencyStatus(task.dueDate);
      const subjectColor = Utils.getSubjectColor(task.subject);

      const tr = document.createElement('tr');
      tr.className = isCompleted ? 'completed-row' : '';
      tr.id = `task-row-${task.id}`;

      tr.innerHTML = `
        <td>
          <input 
            type="checkbox" 
            class="task-cell-checkbox" 
            data-id="${task.id}" 
            ${isCompleted ? 'checked' : ''} 
            aria-label="Mark task ${Utils.escapeHtml(task.title)} as complete"
          >
        </td>
        <td>
          <div class="task-cell-info">
            <span class="task-cell-title">${Utils.escapeHtml(task.title)}</span>
            ${task.notes ? `<span class="task-cell-notes" title="${Utils.escapeHtml(task.notes)}">${Utils.escapeHtml(task.notes)}</span>` : ''}
          </div>
        </td>
        <td>
          <span class="badge-subject" style="background-color: ${subjectColor};">${Utils.escapeHtml(task.subject)}</span>
        </td>
        <td>
          <span class="badge-priority ${task.priority}">${task.priority}</span>
        </td>
        <td>
          <span class="due-date-pill ${urgency}">${Utils.formatFriendlyDate(task.dueDate, task.dueTime)}</span>
        </td>
        <td>
          <span class="text-muted" style="font-size: 0.85rem;">⏱️ ${task.estimatedTime || 30}m</span>
        </td>
        <td>
          <div class="table-actions">
            <button class="action-btn btn-focus" data-action="focus" data-id="${task.id}" title="Focus on this task in Pomodoro">
              🎯 Focus
            </button>
            <button class="action-btn btn-edit" data-action="edit" data-id="${task.id}" title="Edit Task">
              ✏️
            </button>
            <button class="action-btn btn-delete" data-action="delete" data-id="${task.id}" title="Delete Task">
              🗑️
            </button>
          </div>
        </td>
      `;

      tbody.appendChild(tr);
    });

    // Delegate row actions
    tbody.querySelectorAll('.task-cell-checkbox').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        toggleComplete(e.target.dataset.id);
      });
    });

    tbody.querySelectorAll('.action-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const action = e.currentTarget.dataset.action;
        const id = e.currentTarget.dataset.id;
        if (action === 'edit') openEditModal(id);
        if (action === 'delete') promptDelete(id);
        if (action === 'focus') linkTaskToTimer(id);
      });
    });
  };

  /**
   * Renders the Drag & Drop Kanban Board.
   */
  const renderKanbanBoard = () => {
    const tasks = getFilteredTasks();
    const dropTodo = document.getElementById('kanbanDropTodo');
    const dropProgress = document.getElementById('kanbanDropProgress');
    const dropCompleted = document.getElementById('kanbanDropCompleted');

    dropTodo.innerHTML = '';
    dropProgress.innerHTML = '';
    dropCompleted.innerHTML = '';

    let countTodo = 0;
    let countProgress = 0;
    let countCompleted = 0;

    tasks.forEach((task) => {
      const card = createKanbanCardElement(task);
      if (task.status === 'completed') {
        dropCompleted.appendChild(card);
        countCompleted++;
      } else if (task.status === 'in-progress') {
        dropProgress.appendChild(card);
        countProgress++;
      } else {
        dropTodo.appendChild(card);
        countTodo++;
      }
    });

    document.getElementById('kanbanCountTodo').textContent = countTodo;
    document.getElementById('kanbanCountProgress').textContent = countProgress;
    document.getElementById('kanbanCountCompleted').textContent = countCompleted;
  };

  /**
   * Builds an individual draggable Kanban card node.
   */
  const createKanbanCardElement = (task) => {
    const card = document.createElement('div');
    card.className = 'kanban-card';
    card.setAttribute('draggable', 'true');
    card.dataset.id = task.id;

    const subjectColor = Utils.getSubjectColor(task.subject);
    const urgency = Utils.getUrgencyStatus(task.dueDate);

    card.innerHTML = `
      <div class="kanban-card-header">
        <span class="badge-subject" style="background-color: ${subjectColor}; font-size: 0.7rem;">${Utils.escapeHtml(task.subject)}</span>
        <span class="badge-priority ${task.priority}" style="font-size: 0.68rem;">${task.priority}</span>
      </div>
      <h4 class="kanban-card-title">${Utils.escapeHtml(task.title)}</h4>
      ${task.notes ? `<p class="kanban-card-notes">${Utils.escapeHtml(task.notes)}</p>` : ''}
      <div class="kanban-card-footer">
        <span class="due-date-pill ${urgency}" style="font-size: 0.72rem;">📅 ${Utils.formatFriendlyDate(task.dueDate)}</span>
        <div class="kanban-card-actions">
          <button class="action-btn btn-focus" data-action="focus" data-id="${task.id}" title="Focus" style="padding: 2px 5px; font-size: 0.75rem;">🎯</button>
          <button class="action-btn btn-edit" data-action="edit" data-id="${task.id}" title="Edit" style="padding: 2px 5px; font-size: 0.75rem;">✏️</button>
          <button class="action-btn btn-delete" data-action="delete" data-id="${task.id}" title="Delete" style="padding: 2px 5px; font-size: 0.75rem;">🗑️</button>
        </div>
      </div>
    `;

    // Drag events
    card.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('text/plain', task.id);
      e.dataTransfer.effectAllowed = 'move';
      card.classList.add('dragging');
    });

    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
    });

    // Card buttons
    card.querySelectorAll('.action-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const action = e.currentTarget.dataset.action;
        const id = e.currentTarget.dataset.id;
        if (action === 'edit') openEditModal(id);
        if (action === 'delete') promptDelete(id);
        if (action === 'focus') linkTaskToTimer(id);
      });
    });

    return card;
  };

  /**
   * Sets up HTML5 Drag and Drop listeners on Kanban columns.
   */
  const setupKanbanDragDrop = () => {
    const dropzones = document.querySelectorAll('.kanban-dropzone');

    dropzones.forEach((zone) => {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        zone.classList.add('drag-over');
      });

      zone.addEventListener('dragleave', () => {
        zone.classList.remove('drag-over');
      });

      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('drag-over');
        const taskId = e.dataTransfer.getData('text/plain');
        const newStatus = zone.dataset.status;

        if (taskId && newStatus) {
          updateTaskStatus(taskId, newStatus);
        }
      });
    });
  };

  /**
   * Changes status of task (e.g. via drag and drop).
   */
  const updateTaskStatus = (taskId, newStatus) => {
    const tasks = Storage.getTasks();
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    task.status = newStatus;
    if (newStatus === 'completed') {
      task.completedAt = new Date().toISOString();
      Utils.showToast(`Completed "${task.title}"! 🎉`, 'success');
    } else {
      task.completedAt = null;
    }

    Storage.updateTask(task);
    renderAll();
  };

  /**
   * Toggles task between completed and todo.
   */
  const toggleComplete = (taskId) => {
    const tasks = Storage.getTasks();
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    const newStatus = task.status === 'completed' ? 'todo' : 'completed';
    updateTaskStatus(taskId, newStatus);
  };

  /**
   * Prompts user before deletion.
   */
  const promptDelete = (taskId) => {
    const tasks = Storage.getTasks();
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    if (confirm(`Are you sure you want to delete "${task.title}"?`)) {
      Storage.deleteTask(taskId);
      Utils.showToast('Task removed.', 'info');
      renderAll();
    }
  };

  /**
   * Links a task to the Pomodoro timer and navigates to the timer view.
   */
  const linkTaskToTimer = (taskId) => {
    const tasks = Storage.getTasks();
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    // Switch view to Pomodoro
    if (window.App && window.App.switchView) {
      window.App.switchView('pomodoro');
    }
    if (window.Timer && window.Timer.setActiveTask) {
      window.Timer.setActiveTask(task.id);
    }
    Utils.showToast(`Active focus set to: "${task.title}"`, 'info');
  };

  /**
   * Opens modal in Edit Mode.
   */
  const openEditModal = (taskId) => {
    const tasks = Storage.getTasks();
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    const modal = document.getElementById('taskModal');
    document.getElementById('modalTaskTitle').textContent = 'Edit Study Task';
    document.getElementById('taskIdHidden').value = task.id;
    document.getElementById('taskTitle').value = task.title;

    const subjectSelect = document.getElementById('taskSubject');
    const customGroup = document.getElementById('customSubjectGroup');
    const customInput = document.getElementById('customSubjectInput');

    if (DEFAULT_SUBJECTS.includes(task.subject)) {
      subjectSelect.value = task.subject;
      customGroup.style.display = 'none';
      customInput.value = '';
    } else {
      subjectSelect.value = 'Custom';
      customGroup.style.display = 'block';
      customInput.value = task.subject;
    }

    document.getElementById('taskPriority').value = task.priority || 'medium';
    document.getElementById('taskDueDate').value = task.dueDate || '';
    document.getElementById('taskDueTime').value = task.dueTime || '';
    document.getElementById('taskEstimatedTime').value = task.estimatedTime || 50;
    document.getElementById('taskStatus').value = task.status || 'todo';
    document.getElementById('taskNotes').value = task.notes || '';

    // Remove any leftover invalid markers
    document.querySelectorAll('#taskForm .is-invalid').forEach((el) => el.classList.remove('is-invalid'));

    if (modal.showModal) {
      modal.showModal();
    } else {
      modal.setAttribute('open', '');
    }
  };

  /**
   * Handles task form submission (both Add & Edit).
   */
  const handleFormSubmit = (e) => {
    e.preventDefault();
    if (!validateForm()) {
      Utils.showToast('Please correct form validation errors.', 'warning');
      return;
    }

    const taskId = document.getElementById('taskIdHidden').value;
    const title = document.getElementById('taskTitle').value.trim();
    const subjectSelect = document.getElementById('taskSubject').value;
    const customSubject = document.getElementById('customSubjectInput').value.trim();
    const subject = subjectSelect === 'Custom' ? customSubject : subjectSelect;

    const priority = document.getElementById('taskPriority').value;
    const dueDate = document.getElementById('taskDueDate').value;
    const dueTime = document.getElementById('taskDueTime').value;
    const estimatedTime = parseInt(document.getElementById('taskEstimatedTime').value, 10) || 30;
    const status = document.getElementById('taskStatus').value;
    const notes = document.getElementById('taskNotes').value.trim();

    if (taskId) {
      // Edit existing
      const updated = {
        id: taskId,
        title,
        subject,
        priority,
        dueDate,
        dueTime,
        estimatedTime,
        status,
        notes,
      };
      if (status === 'completed') {
        updated.completedAt = new Date().toISOString();
      }
      Storage.updateTask(updated);
      Utils.showToast('Task updated successfully!', 'success');
    } else {
      // Create new
      const newTask = {
        id: Utils.generateId(),
        title,
        subject,
        priority,
        dueDate,
        dueTime,
        estimatedTime,
        status,
        notes,
        createdAt: new Date().toISOString(),
        completedAt: status === 'completed' ? new Date().toISOString() : null,
      };
      Storage.addTask(newTask);
      Utils.showToast('New study task created!', 'success');
    }

    // Close modal
    const modal = document.getElementById('taskModal');
    if (modal.close) {
      modal.close();
    } else {
      modal.removeAttribute('open');
    }

    renderAll();
  };

  /**
   * Renders the Today Priority Agenda in View 1 (Dashboard).
   */
  const renderDashboardAgenda = () => {
    const list = document.getElementById('dashTodayTasksList');
    if (!list) return;

    const allTasks = Storage.getTasks();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Filter tasks due today or overdue, or high priority pending
    const agendaTasks = allTasks.filter((t) => {
      if (t.status === 'completed') return false;
      const urgency = Utils.getUrgencyStatus(t.dueDate);
      return urgency === 'today' || urgency === 'overdue' || t.priority === 'high';
    }).slice(0, 5);

    list.innerHTML = '';
    if (agendaTasks.length === 0) {
      list.innerHTML = `
        <li style="text-align: center; color: var(--text-muted); padding: 24px;">
          🎉 No urgent tasks pending! Great job staying ahead of your studies.
        </li>
      `;
      return;
    }

    agendaTasks.forEach((t) => {
      const subjectColor = Utils.getSubjectColor(t.subject);
      const urgency = Utils.getUrgencyStatus(t.dueDate);

      const li = document.createElement('li');
      li.className = 'mini-task-item';
      li.style.borderLeftColor = subjectColor;

      li.innerHTML = `
        <div class="mini-task-info">
          <span class="mini-task-title">${Utils.escapeHtml(t.title)}</span>
          <div class="mini-task-meta">
            <span class="badge-subject" style="background-color: ${subjectColor}; font-size: 0.68rem; padding: 1px 6px;">${Utils.escapeHtml(t.subject)}</span>
            <span class="due-date-pill ${urgency}">${Utils.formatFriendlyDate(t.dueDate, t.dueTime)}</span>
          </div>
        </div>
        <button class="action-btn btn-focus" data-id="${t.id}" title="Focus on this task">🎯 Start</button>
      `;

      li.querySelector('.btn-focus').addEventListener('click', () => {
        linkTaskToTimer(t.id);
      });

      list.appendChild(li);
    });
  };

  /**
   * Sets up weekly timetable previous/next week navigation.
   */
  const setupTimetableNavigation = () => {
    const prevBtn = document.getElementById('prevWeekBtn');
    const nextBtn = document.getElementById('nextWeekBtn');
    const printBtn = document.getElementById('printTimetableBtn');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        currentWeekOffset--;
        renderTimetable();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        currentWeekOffset++;
        renderTimetable();
      });
    }

    if (printBtn) {
      printBtn.addEventListener('click', () => {
        window.print();
      });
    }
  };

  /**
   * Renders the 7-day visual timetable grid in View 3.
   */
  const renderTimetable = () => {
    const grid = document.getElementById('weeklyGridContainer');
    const weekLabel = document.getElementById('currentWeekRange');
    if (!grid) return;

    grid.innerHTML = '';

    // Compute dates for the target week (Monday through Sunday)
    const now = new Date();
    const currentDay = now.getDay(); // 0 is Sunday, 1 is Monday...
    const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay; // distance to Monday

    const monday = new Date(now);
    monday.setDate(now.getDate() + mondayOffset + (currentWeekOffset * 7));
    monday.setHours(0, 0, 0, 0);

    const weekDates = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      weekDates.push(d);
    }

    // Update week title
    const firstDay = weekDates[0];
    const lastDay = weekDates[6];
    const options = { month: 'short', day: 'numeric' };
    weekLabel.textContent = `${firstDay.toLocaleDateString(undefined, options)} — ${lastDay.toLocaleDateString(undefined, options)} ${firstDay.getFullYear()}`;

    const allTasks = Storage.getTasks();
    const todayStr = new Date().toISOString().split('T')[0];

    const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

    weekDates.forEach((dateObj, idx) => {
      const yyyy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dd = String(dateObj.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}-${mm}-${dd}`;
      const isToday = dateStr === todayStr;

      // Filter tasks matching this date
      const daysTasks = allTasks.filter((t) => t.dueDate === dateStr);

      const col = document.createElement('div');
      col.className = `day-column ${isToday ? 'today-col' : ''}`;

      col.innerHTML = `
        <div class="day-header">
          <span class="day-name">${dayNames[idx]}</span>
          <span class="day-date-number">${dateObj.getDate()}</span>
        </div>
        <div class="day-tasks-list"></div>
      `;

      const listContainer = col.querySelector('.day-tasks-list');
      if (daysTasks.length === 0) {
        listContainer.innerHTML = '<span style="font-size: 0.72rem; color: var(--text-subtle); text-align: center; margin-top: 10px;">Free Day</span>';
      } else {
        daysTasks.forEach((t) => {
          const chip = document.createElement('div');
          chip.className = `day-task-chip ${t.status === 'completed' ? 'chip-completed' : ''}`;
          chip.style.borderLeftColor = Utils.getSubjectColor(t.subject);

          chip.innerHTML = `
            <div class="day-task-chip-title" title="${Utils.escapeHtml(t.title)}">${Utils.escapeHtml(t.title)}</div>
            <div style="font-size: 0.7rem; color: var(--text-muted); display: flex; justify-content: space-between;">
              <span>${t.dueTime || 'Anytime'}</span>
              <span>${t.estimatedTime || 30}m</span>
            </div>
          `;

          chip.addEventListener('click', () => {
            openEditModal(t.id);
          });

          listContainer.appendChild(chip);
        });
      }

      grid.appendChild(col);
    });
  };

  /**
   * Refreshes dashboard statistics and metric cards.
   */
  const updateDashboardStats = () => {
    const tasks = Storage.getTasks();
    const completed = tasks.filter((t) => t.status === 'completed').length;
    const total = tasks.length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

    const dashCompleted = document.getElementById('dashCompletedTasks');
    const dashTotal = document.getElementById('dashTotalTasks');
    const taskProgressBar = document.getElementById('taskProgressBar');
    const pendingBadge = document.getElementById('pendingTasksBadge');

    if (dashCompleted) dashCompleted.textContent = completed;
    if (dashTotal) dashTotal.textContent = `/ ${total} Total`;
    if (taskProgressBar) taskProgressBar.style.width = `${percent}%`;

    const pendingCount = total - completed;
    if (pendingBadge) pendingBadge.textContent = pendingCount;

    // Upcoming deadlines in 48 hours
    const urgentTasks = tasks.filter((t) => {
      if (t.status === 'completed') return false;
      const urg = Utils.getUrgencyStatus(t.dueDate);
      return urg === 'today' || urg === 'overdue';
    });

    const overdueCount = tasks.filter((t) => t.status !== 'completed' && Utils.getUrgencyStatus(t.dueDate) === 'overdue').length;

    const dashUrgentTasks = document.getElementById('dashUrgentTasks');
    const dashOverdueNotice = document.getElementById('dashOverdueNotice');
    if (dashUrgentTasks) dashUrgentTasks.textContent = urgentTasks.length;
    if (dashOverdueNotice) {
      dashOverdueNotice.textContent = overdueCount > 0 ? `⚠️ ${overdueCount} Overdue Tasks` : 'All tasks on schedule';
    }

    // Active subjects count
    const subjects = new Set(tasks.map((t) => t.subject));
    const dashSubjectCount = document.getElementById('dashSubjectCount');
    if (dashSubjectCount) dashSubjectCount.textContent = subjects.size;
  };

  /**
   * Master render method: updates all views and dependencies.
   */
  const renderAll = () => {
    updateSubjectFilterOptions();
    if (viewMode === 'list') {
      renderTasksList();
    } else {
      renderKanbanBoard();
    }
    renderDashboardAgenda();
    renderTimetable();
    updateDashboardStats();

    // Trigger Analytics & Timer sync if loaded
    if (window.Analytics && window.Analytics.renderCharts) {
      window.Analytics.renderCharts();
    }
    if (window.Timer && window.Timer.updateTaskDropdown) {
      window.Timer.updateTaskDropdown();
    }
  };

  return {
    init,
    renderAll,
    handleFormSubmit,
    openEditModal,
    updateTaskStatus,
    toggleComplete,
    promptDelete,
    linkTaskToTimer,
  };
})();
