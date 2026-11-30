/**
 * ============================================================================
 * STUDYFLOW - UTILITIES MODULE (utils.js)
 * Helper functions: ID generator, date formatting, Web Audio synthesizer chime,
 * string sanitization, debouncing, and toast notifications.
 * ============================================================================
 */

const Utils = (() => {
  'use strict';

  /**
   * Generates a unique pseudo-UUID string.
   * @returns {string} Unique identifier
   */
  const generateId = () => {
    return 'task_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 7);
  };

  /**
   * Sanitizes string to prevent HTML/XSS injection when rendering into innerHTML.
   * @param {string} str - Raw input text
   * @returns {string} Escaped safe HTML string
   */
  const escapeHtml = (str) => {
    if (!str && str !== 0) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  };

  /**
   * Debounce utility to prevent high-frequency event spam (e.g. search input).
   * @param {Function} func - Function to execute
   * @param {number} wait - Delay in ms
   * @returns {Function} Debounced function
   */
  const debounce = (func, wait = 250) => {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  };

  /**
   * Formats a YYYY-MM-DD date string into a friendly localized string.
   * @param {string} dateStr - Date string (YYYY-MM-DD)
   * @param {string} timeStr - Time string (HH:MM) optional
   * @returns {string} Friendly date (e.g., "Today", "Tomorrow", "Wed, Nov 12")
   */
  const formatFriendlyDate = (dateStr, timeStr = '') => {
    if (!dateStr) return 'No due date';
    const targetDate = new Date(dateStr + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diffTime = targetDate.getTime() - today.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    let dateLabel = '';
    if (diffDays < 0) {
      dateLabel = `Overdue (${Math.abs(diffDays)}d ago)`;
    } else if (diffDays === 0) {
      dateLabel = 'Today';
    } else if (diffDays === 1) {
      dateLabel = 'Tomorrow';
    } else {
      const options = { month: 'short', day: 'numeric', weekday: 'short' };
      dateLabel = targetDate.toLocaleDateString(undefined, options);
    }

    if (timeStr) {
      const [h, m] = timeStr.split(':');
      const hour = parseInt(h, 10);
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const formattedHour = hour % 12 || 12;
      return `${dateLabel} at ${formattedHour}:${m} ${ampm}`;
    }

    return dateLabel;
  };

  /**
   * Evaluates due date relative urgency status.
   * @param {string} dateStr - YYYY-MM-DD
   * @returns {'overdue' | 'today' | 'upcoming' | 'none'}
   */
  const getUrgencyStatus = (dateStr) => {
    if (!dateStr) return 'none';
    const target = new Date(dateStr + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return 'overdue';
    if (diffDays === 0) return 'today';
    return 'upcoming';
  };

  /**
   * Formats seconds into MM:SS display.
   * @param {number} totalSeconds
   * @returns {string} e.g. "25:00"
   */
  const formatTimerDigits = (totalSeconds) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  /**
   * Synthesizes an alert chime using Web Audio API.
   * Eliminates need for external sound files or missing asset 404 errors.
   */
  const playNotificationChime = () => {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();

      // Play pleasant two-tone study chime
      const now = ctx.currentTime;

      // Note 1: E5
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(659.25, now);
      gain1.gain.setValueAtTime(0.3, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.6);

      // Note 2: A5 (Harmonic chime)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880.00, now + 0.2);
      gain2.gain.setValueAtTime(0.3, now + 0.2);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.2);
      osc2.stop(now + 0.9);
    } catch (e) {
      console.warn('Web Audio chime not permitted or supported yet:', e);
    }
  };

  /**
   * Displays toast notification in the UI.
   * @param {string} message - Notification text
   * @param {'success' | 'error' | 'warning' | 'info'} type
   * @param {number} duration - Auto dismiss time in ms
   */
  const showToast = (message, type = 'info', duration = 3500) => {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.setAttribute('role', 'status');

    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '⚠️';
    if (type === 'warning') icon = '🔔';

    toast.innerHTML = `
      <span><strong>${icon}</strong> ${escapeHtml(message)}</span>
      <button class="toast-close-btn" aria-label="Dismiss toast">&times;</button>
    `;

    const closeBtn = toast.querySelector('.toast-close-btn');
    const removeToast = () => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      setTimeout(() => toast.remove(), 250);
    };

    closeBtn.addEventListener('click', removeToast);
    container.appendChild(toast);

    if (duration > 0) {
      setTimeout(removeToast, duration);
    }
  };

  /**
   * Returns a persistent color code for a given subject.
   * @param {string} subject
   * @returns {string} Hex color
   */
  const getSubjectColor = (subject) => {
    const map = {
      'Computer Science': '#4f46e5',
      'Mathematics': '#0ea5e9',
      'Physics': '#8b5cf6',
      'Literature': '#ec4899',
      'Biology': '#10b981',
      'History': '#f59e0b',
    };
    if (map[subject]) return map[subject];

    // Generate stable hash-based color for custom subjects
    let hash = 0;
    for (let i = 0; i < (subject || '').length; i++) {
      hash = subject.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h = Math.abs(hash % 360);
    return `hsl(${h}, 70%, 50%)`;
  };

  return {
    generateId,
    escapeHtml,
    debounce,
    formatFriendlyDate,
    getUrgencyStatus,
    formatTimerDigits,
    playNotificationChime,
    showToast,
    getSubjectColor,
  };
})();
