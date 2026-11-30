/**
 * ============================================================================
 * STUDYFLOW - ANALYTICS MODULE (analytics.js)
 * High-performance, pure vanilla HTML5 Canvas charts (Donut & Bar chart),
 * study habit streak calculation, and study session log table.
 * Zero external libraries required.
 * ============================================================================
 */

const Analytics = (() => {
  'use strict';

  /**
   * Initializes analytics module.
   */
  const init = () => {
    setupHistoryClearBtn();
    renderAllAnalytics();
  };

  /**
   * Sets up clear history button listener.
   */
  const setupHistoryClearBtn = () => {
    const clearBtn = document.getElementById('clearStudyHistoryBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to clear your study history log?')) {
          Storage.clearHistory();
          renderAllAnalytics();
          Utils.showToast('Study session history cleared.', 'info');
        }
      });
    }
  };

  /**
   * High-DPI Canvas scaler to ensure crisp retina rendering on all displays.
   */
  const setupCanvasHiDPI = (canvas) => {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();

    // Use explicit width/height if set on element, otherwise bounding rect
    const displayWidth = canvas.getAttribute('width') || rect.width || 340;
    const displayHeight = canvas.getAttribute('height') || rect.height || 260;

    canvas.width = displayWidth * dpr;
    canvas.height = displayHeight * dpr;
    canvas.style.width = `${displayWidth}px`;
    canvas.style.height = `${displayHeight}px`;

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    return { ctx, width: Number(displayWidth), height: Number(displayHeight) };
  };

  /**
   * Calculates study streak in consecutive active days.
   */
  const calculateStreak = () => {
    const history = Storage.getHistory();
    if (history.length === 0) return 1;

    // Collect distinct date strings (YYYY-MM-DD)
    const dates = Array.from(new Set(history.map((h) => h.timestamp.split('T')[0]))).sort().reverse();
    if (dates.length === 0) return 1;

    const todayStr = new Date().toISOString().split('T')[0];
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    // Must have studied today or yesterday to maintain active streak
    let streak = 0;
    let checkDate = new Date();

    if (!dates.includes(todayStr) && !dates.includes(yesterdayStr)) {
      return 0; // streak broken
    }

    if (!dates.includes(todayStr)) {
      checkDate = yesterday;
    }

    while (true) {
      const yyyy = checkDate.getFullYear();
      const mm = String(checkDate.getMonth() + 1).padStart(2, '0');
      const dd = String(checkDate.getDate()).padStart(2, '0');
      const curStr = `${yyyy}-${mm}-${dd}`;

      if (dates.includes(curStr)) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }

    return Math.max(streak, 1);
  };

  /**
   * Draws modern Donut Chart for Subject Time Distribution using HTML5 Canvas.
   */
  const drawSubjectDonut = () => {
    const canvas = document.getElementById('subjectDonutChart');
    const legend = document.getElementById('subjectChartLegend');
    if (!canvas) return;

    const { ctx, width, height } = setupCanvasHiDPI(canvas);
    ctx.clearRect(0, 0, width, height);

    const history = Storage.getHistory();
    const tasks = Storage.getTasks();

    // Aggregate time by subject
    const subjectMap = {};
    history.forEach((h) => {
      const sub = h.subject || 'General';
      subjectMap[sub] = (subjectMap[sub] || 0) + (h.durationMinutes || 0);
    });

    // Also include estimated times from tasks if history is low
    if (Object.keys(subjectMap).length === 0) {
      tasks.forEach((t) => {
        subjectMap[t.subject] = (subjectMap[t.subject] || 0) + (t.estimatedTime || 30);
      });
    }

    const subjects = Object.keys(subjectMap);
    const totalMinutes = subjects.reduce((sum, s) => sum + subjectMap[s], 0);

    // If completely empty
    if (totalMinutes === 0 || subjects.length === 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('No study logs recorded yet', width / 2, height / 2);
      if (legend) legend.innerHTML = '';
      return;
    }

    // Geometry
    const centerX = width / 2;
    const centerY = height / 2 - 10;
    const outerRadius = Math.min(centerX, centerY) - 15;
    const innerRadius = outerRadius * 0.62;

    let startAngle = -0.5 * Math.PI;

    if (legend) legend.innerHTML = '';

    subjects.forEach((subject) => {
      const value = subjectMap[subject];
      const sliceAngle = (value / totalMinutes) * 2 * Math.PI;
      const color = Utils.getSubjectColor(subject);

      // Draw Arc Slice
      ctx.beginPath();
      ctx.arc(centerX, centerY, outerRadius, startAngle, startAngle + sliceAngle);
      ctx.arc(centerX, centerY, innerRadius, startAngle + sliceAngle, startAngle, true);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      // Thin separator line
      ctx.lineWidth = 2;
      ctx.strokeStyle = document.documentElement.getAttribute('data-theme') === 'dark' ? '#131b2e' : '#ffffff';
      ctx.stroke();

      startAngle += sliceAngle;

      // Add to HTML legend
      if (legend) {
        const percent = Math.round((value / totalMinutes) * 100);
        const item = document.createElement('div');
        item.className = 'legend-item';
        item.innerHTML = `
          <span class="legend-color-dot" style="background-color: ${color};"></span>
          <span>${Utils.escapeHtml(subject)} (${percent}%)</span>
        `;
        legend.appendChild(item);
      }
    });

    // Center hole text
    const totalHours = (totalMinutes / 60).toFixed(1);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = document.documentElement.getAttribute('data-theme') === 'dark' ? '#f8fafc' : '#0f172a';
    ctx.font = '800 20px "JetBrains Mono", monospace';
    ctx.fillText(`${totalHours}h`, centerX, centerY - 4);

    ctx.fillStyle = '#64748b';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('TOTAL TIME', centerX, centerY + 16);

    // Update Dashboard Top Subject
    let topSub = 'General';
    let maxMin = 0;
    subjects.forEach((s) => {
      if (subjectMap[s] > maxMin) {
        maxMin = subjectMap[s];
        topSub = s;
      }
    });
    const dashTopSubject = document.getElementById('dashTopSubject');
    if (dashTopSubject) {
      dashTopSubject.textContent = `Top: ${topSub}`;
    }
  };

  /**
   * Draws Weekly Focus Hours Bar Chart using HTML5 Canvas.
   */
  const drawWeeklyBarChart = () => {
    const canvas = document.getElementById('weeklyBarChart');
    if (!canvas) return;

    const { ctx, width, height } = setupCanvasHiDPI(canvas);
    ctx.clearRect(0, 0, width, height);

    const history = Storage.getHistory();
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    // Calculate daily minutes for the current 7 days (Monday - Sunday)
    const now = new Date();
    const currentDay = now.getDay();
    const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay;

    const monday = new Date(now);
    monday.setDate(now.getDate() + mondayOffset);
    monday.setHours(0, 0, 0, 0);

    const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const dayValues = [0, 0, 0, 0, 0, 0, 0];
    const todayIndex = currentDay === 0 ? 6 : currentDay - 1;

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dStr = d.toISOString().split('T')[0];

      // Sum minutes for that date
      const daysSessions = history.filter((h) => h.timestamp.startsWith(dStr));
      dayValues[i] = daysSessions.reduce((acc, curr) => acc + (curr.durationMinutes || 0), 0);
    }

    // Chart margins and layout
    const paddingLeft = 40;
    const paddingRight = 20;
    const paddingTop = 25;
    const paddingBottom = 35;

    const chartWidth = width - paddingLeft - paddingRight;
    const chartHeight = height - paddingTop - paddingBottom;

    const maxVal = Math.max(...dayValues, 60); // Minimum 60 mins baseline
    const roundedMax = Math.ceil(maxVal / 30) * 30; // Round up to clean 30-min increments

    // Draw horizontal gridlines & Y-Axis values
    const gridSteps = 3;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = '500 10px "JetBrains Mono", monospace';

    for (let i = 0; i <= gridSteps; i++) {
      const yVal = Math.round((roundedMax / gridSteps) * i);
      const yPos = paddingTop + chartHeight - (i / gridSteps) * chartHeight;

      ctx.strokeStyle = isDark ? '#1e293b' : '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(paddingLeft, yPos);
      ctx.lineTo(width - paddingRight, yPos);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#64748b' : '#94a3b8';
      ctx.fillText(`${yVal}m`, paddingLeft - 8, yPos);
    }

    // Draw bars
    const barCount = 7;
    const slotWidth = chartWidth / barCount;
    const barWidth = Math.min(32, slotWidth * 0.55);

    dayLabels.forEach((label, idx) => {
      const val = dayValues[idx];
      const barHeight = (val / roundedMax) * chartHeight;
      const xPos = paddingLeft + idx * slotWidth + (slotWidth - barWidth) / 2;
      const yPos = paddingTop + chartHeight - barHeight;

      const isToday = idx === todayIndex;

      // Draw background bar track
      ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.04)' : '#f1f5f9';
      drawRoundedRect(ctx, xPos, paddingTop, barWidth, chartHeight, 4);
      ctx.fill();

      // Draw active filled bar
      if (val > 0) {
        ctx.fillStyle = isToday ? '#4f46e5' : '#818cf8';
        drawRoundedRect(ctx, xPos, yPos, barWidth, barHeight, 4);
        ctx.fill();

        // Draw value above bar
        ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
        ctx.textAlign = 'center';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText(`${val}m`, xPos + barWidth / 2, yPos - 8);
      }

      // Day Label on X Axis
      ctx.fillStyle = isToday ? '#4f46e5' : isDark ? '#94a3b8' : '#64748b';
      ctx.font = isToday ? '700 12px "Plus Jakarta Sans", sans-serif' : '500 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, xPos + barWidth / 2, height - paddingBottom + 18);
    });
  };

  /**
   * Utility to draw rounded rectangle on Canvas context.
   */
  const drawRoundedRect = (ctx, x, y, width, height, radius) => {
    if (height < radius * 2) radius = height / 2;
    if (width < radius * 2) radius = width / 2;
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height);
    ctx.lineTo(x, y + height);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  };

  /**
   * Renders study history table rows in View 5.
   */
  const renderStudyHistoryTable = () => {
    const tbody = document.getElementById('studyHistoryTableBody');
    if (!tbody) return;

    const history = Storage.getHistory();
    tbody.innerHTML = '';

    if (history.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="4" style="text-align: center; color: var(--text-muted); padding: 24px;">
            No study sessions logged yet. Complete a Pomodoro session to see your records!
          </td>
        </tr>
      `;
      return;
    }

    history.slice(0, 15).forEach((session) => {
      const tr = document.createElement('tr');
      const date = new Date(session.timestamp);
      const dateStr = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const timeStr = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

      tr.innerHTML = `
        <td>${dateStr} at ${timeStr}</td>
        <td>
          <span style="font-weight: 600;">${Utils.escapeHtml(session.description || 'Study Session')}</span>
          ${session.subject ? `<span class="badge-subject" style="background-color: ${Utils.getSubjectColor(session.subject)}; margin-left: 8px; font-size: 0.68rem;">${Utils.escapeHtml(session.subject)}</span>` : ''}
        </td>
        <td><span style="font-family: 'JetBrains Mono', monospace; font-weight: 700;">${session.durationMinutes} mins</span></td>
        <td><span class="stat-pill success">${session.type || 'Pomodoro'}</span></td>
      `;

      tbody.appendChild(tr);
    });
  };

  /**
   * Master renderer for all analytics, charts, streaks, and tables.
   */
  const renderAllAnalytics = () => {
    const streak = calculateStreak();
    const streakSidebar = document.getElementById('sidebarStreakCount');
    const streakAnalytics = document.getElementById('analyticsStreakDays');

    if (streakSidebar) streakSidebar.textContent = `${streak} ${streak === 1 ? 'Day' : 'Days'}`;
    if (streakAnalytics) streakAnalytics.textContent = `${streak} ${streak === 1 ? 'Day' : 'Days'}`;

    drawSubjectDonut();
    drawWeeklyBarChart();
    renderStudyHistoryTable();
  };

  return {
    init,
    renderCharts: renderAllAnalytics,
  };
})();
