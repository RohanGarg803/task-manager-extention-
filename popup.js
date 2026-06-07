let tasks = [];
let floatingMochiEnabled = true;

document.addEventListener('DOMContentLoaded', () => {
  loadSettingsAndTasks();
  setupListeners();
});

function loadSettingsAndTasks() {
  chrome.storage.local.get(['taskzen_data', 'floatingMochiEnabled'], (result) => {
    // Load toggle setting
    if (result.floatingMochiEnabled !== undefined) {
      floatingMochiEnabled = result.floatingMochiEnabled;
    } else {
      floatingMochiEnabled = true; // default enabled
      chrome.storage.local.set({ floatingMochiEnabled: true });
    }
    document.getElementById('mochi-toggle').checked = floatingMochiEnabled;

    // Load tasks
    const data = result.taskzen_data || {};
    tasks = data.tasks || [];
    renderTasks();
  });
}

function setupListeners() {
  // Toggle switch listener
  document.getElementById('mochi-toggle').addEventListener('change', (e) => {
    floatingMochiEnabled = e.target.checked;
    chrome.storage.local.set({ floatingMochiEnabled });
  });

  // Open Cockpit Dashboard listener
  document.getElementById('btn-open-dashboard').addEventListener('click', () => {
    chrome.tabs.create({ url: 'dashboard.html' });
  });

  // Quick task input listeners
  const taskInp = document.getElementById('quick-task-input');
  document.getElementById('btn-quick-add').addEventListener('click', addQuickTask);
  taskInp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addQuickTask();
  });

  // Checklist item toggle and delete click handlers
  const listEl = document.getElementById('quick-task-list');
  listEl.addEventListener('click', (e) => {
    const checkEl = e.target.closest('.task-checkbox');
    if (checkEl) {
      const id = parseInt(checkEl.getAttribute('data-id'));
      toggleDone(id);
      return;
    }
  });

  // Listen for changes from other contexts (like the dashboard tab)
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local') {
      if (changes.taskzen_data) {
        tasks = (changes.taskzen_data.newValue && changes.taskzen_data.newValue.tasks) || [];
        renderTasks();
      }
      if (changes.floatingMochiEnabled) {
        floatingMochiEnabled = changes.floatingMochiEnabled.newValue;
        document.getElementById('mochi-toggle').checked = floatingMochiEnabled;
      }
    }
  });
}

function addQuickTask() {
  const inp = document.getElementById('quick-task-input');
  const text = inp.value.trim();
  if (!text) return;

  const now = new Date();
  const newTask = {
    id: Date.now(),
    text: text,
    priority: 'med', // default medium
    done: false,
    deadline: null,
    created: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };

  tasks.push(newTask);
  inp.value = '';

  saveTasks();
  renderTasks();
}

function toggleDone(id) {
  const t = tasks.find(x => x.id === id);
  if (!t) return;
  t.done = !t.done;

  // Streak adjustments on check-off
  let streakCount = 0;
  let lastCompletionDate = null;

  chrome.storage.local.get(['taskzen_data'], (result) => {
    const data = result.taskzen_data || {};
    streakCount = data.streakCount || 0;
    lastCompletionDate = data.lastCompletionDate || null;

    if (t.done) {
      const todayStr = getLocalDateString();
      if (!lastCompletionDate) {
        streakCount = 1;
        lastCompletionDate = todayStr;
      } else if (lastCompletionDate !== todayStr) {
        // Increment streak if last completion was yesterday or earlier (but reset yesterday check performed on load)
        const lastDate = new Date(lastCompletionDate + 'T00:00:00');
        const todayDate = new Date(todayStr + 'T00:00:00');
        const diffDays = Math.ceil(Math.abs(todayDate - lastDate) / (1000 * 60 * 60 * 24));
        if (diffDays === 1) {
          streakCount++;
        } else if (diffDays > 1) {
          streakCount = 1;
        }
        lastCompletionDate = todayStr;
      }
    }

    saveTasks(streakCount, lastCompletionDate);
    renderTasks();
  });
}

function saveTasks(streak = null, lastCompletion = null) {
  chrome.storage.local.get(['taskzen_data'], (result) => {
    const data = result.taskzen_data || {};
    const updatedData = {
      ...data,
      tasks: tasks,
      lastSave: new Date().toISOString()
    };
    if (streak !== null) updatedData.streakCount = streak;
    if (lastCompletion !== null) updatedData.lastCompletionDate = lastCompletion;

    chrome.storage.local.set({ taskzen_data: updatedData });
  });
}

function renderTasks() {
  const list = document.getElementById('quick-task-list');
  const pending = tasks.filter(t => !t.done);
  
  if (!pending.length) {
    list.innerHTML = '<div class="empty-state">No pending tasks! 🎉</div>';
    return;
  }

  // Sort: Urgent first
  const sorted = [...pending].sort((a,b) => {
    return ({'high':0,'med':1,'low':2}[a.priority] - {'high':0,'med':1,'low':2}[b.priority]);
  });

  list.innerHTML = sorted.map(t => {
    return `<div class="task-item">
      <div class="priority-dot ${t.priority}"></div>
      <div class="task-checkbox" data-id="${t.id}"></div>
      <div class="task-text">${escapeHtml(t.text)}</div>
    </div>`;
  }).join('');
}

function getLocalDateString() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function escapeHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}
