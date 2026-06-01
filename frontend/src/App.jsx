import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import './App.css';

const API_ROOT = 'http://127.0.0.1:8000/api';
const TASKS_API = `${API_ROOT}/tasks/`;
const LISTS_API = `${API_ROOT}/lists/`;

const PRIORITIES = {
  high: { label: 'High', color: '#e24b4a' },
  medium: { label: 'Medium', color: '#ef9f27' },
  low: { label: 'Low', color: '#639922' },
};

const VIEWS = [
  { key: 'my_day', label: 'My Day', icon: 'ti-sun' },
  { key: 'planned', label: 'Planned', icon: 'ti-calendar' },
  { key: 'important', label: 'Important', icon: 'ti-star' },
  { key: 'all', label: 'All Tasks', icon: 'ti-layout-list' },
];

const ICONS = [
  'ti-list',
  'ti-book',
  'ti-briefcase',
  'ti-heart',
  'ti-heartbeat',
  'ti-barbell',
  'ti-school',
  'ti-code',
  'ti-bulb',
  'ti-wallet',
  'ti-plane',
  'ti-home',
  'ti-shopping-cart',
  'ti-music',
  'ti-palette',
];
const COLORS = ['#1e4d9b', '#7c3aed', '#0f766e', '#db2777', '#b45309', '#2563eb', '#4d7c0f'];
const LIST_PRESETS = [
  { words: ['health', 'doctor', 'medical', 'medicine', 'clinic', 'fitness'], icon: 'ti-heartbeat', color: '#dc2626' },
  { words: ['gym', 'workout', 'exercise', 'training', 'yoga', 'run', 'running'], icon: 'ti-barbell', color: '#ea580c' },
  { words: ['study', 'school', 'college', 'class', 'course', 'learn'], icon: 'ti-book', color: '#7c3aed' },
  { words: ['work', 'office', 'job', 'project', 'client'], icon: 'ti-briefcase', color: '#0f766e' },
  { words: ['personal', 'family', 'home'], icon: 'ti-home', color: '#2563eb' },
  { words: ['money', 'finance', 'budget', 'bank', 'bill'], icon: 'ti-wallet', color: '#16a34a' },
  { words: ['travel', 'trip', 'holiday', 'vacation'], icon: 'ti-plane', color: '#0284c7' },
  { words: ['shop', 'shopping', 'grocery', 'market'], icon: 'ti-shopping-cart', color: '#be123c' },
  { words: ['code', 'coding', 'dev', 'programming'], icon: 'ti-code', color: '#4f46e5' },
  { words: ['idea', 'ideas', 'plan'], icon: 'ti-bulb', color: '#ca8a04' },
];

function todayString() {
  return new Date().toISOString().split('T')[0];
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function formatDateLabel(value) {
  if (!value) return '';
  const today = new Date(`${todayString()}T00:00:00`);
  const date = new Date(`${value}T00:00:00`);
  const diff = Math.round((date - today) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function plannedGroups(tasks) {
  const today = todayString();
  const tomorrow = addDays(new Date(`${today}T00:00:00`), 1).toISOString().split('T')[0];
  const weekEnd = addDays(new Date(`${today}T00:00:00`), 7);
  const groups = { Today: [], Tomorrow: [], 'This week': [], Later: [] };

  tasks.forEach((task) => {
    if (task.due_date === today) groups.Today.push(task);
    else if (task.due_date === tomorrow) groups.Tomorrow.push(task);
    else if (new Date(`${task.due_date}T00:00:00`) <= weekEnd) groups['This week'].push(task);
    else groups.Later.push(task);
  });

  return groups;
}

function slugify(value) {
  const base = value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  return base || `list-${Date.now()}`;
}

function getListStyle(name, fallbackIndex) {
  const normalized = name.toLowerCase();
  const preset = LIST_PRESETS.find((item) => item.words.some((word) => normalized.includes(word)));
  if (preset) return { icon: preset.icon, color: preset.color };
  return {
    icon: ICONS[fallbackIndex % ICONS.length],
    color: COLORS[fallbackIndex % COLORS.length],
  };
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [lists, setLists] = useState([]);
  const [activeKey, setActiveKey] = useState('all');
  const [detail, setDetail] = useState(null);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('order');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [newTask, setNewTask] = useState({ title: '', priority: 'medium', list_name: 'tasks', due_date: '', reminder_time: '' });
  const [showAddExtra, setShowAddExtra] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [newListName, setNewListName] = useState('');
  const [showListForm, setShowListForm] = useState(false);
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [draggingId, setDraggingId] = useState(null);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('taskflow-theme') === 'dark');
  const addInputRef = useRef(null);

  const loadData = useCallback(async () => {
    const [taskRes, listRes] = await Promise.all([
      axios.get(TASKS_API),
      axios.get(LISTS_API),
    ]);
    setTasks(taskRes.data);
    setLists(listRes.data);
    setDetail((current) => {
      if (!current) return current;
      return taskRes.data.find((task) => task.id === current.id) || null;
    });
  }, []);

  useEffect(() => {
    document.body.classList.toggle('dark-mode', darkMode);
    localStorage.setItem('taskflow-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData();
  }, [loadData]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setDetail(null);
        setEditingId(null);
      }
      if (event.key.toLowerCase() === 'n' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
        event.preventDefault();
        addInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function addTask(event) {
    event.preventDefault();
    if (!newTask.title.trim()) return;
    const dueDate = newTask.due_date || (activeKey === 'my_day' ? todayString() : null);
    await axios.post(TASKS_API, {
      ...newTask,
      title: newTask.title.trim(),
      list_name: activeList?.key || newTask.list_name || 'tasks',
      due_date: dueDate,
      reminder_time: newTask.reminder_time || null,
      completed: false,
      starred: false,
      notes: '',
      repeat: 'none',
      attachment: '',
    });
    setNewTask((current) => ({ ...current, title: '', due_date: '', reminder_time: '' }));
    setShowAddExtra(false);
    await loadData();
  }

  async function updateTask(task, changes) {
    const payload = { ...task, ...changes };
    const res = await axios.put(`${TASKS_API}${task.id}/`, payload);
    setDetail(res.data.id === detail?.id ? res.data : detail);
    await loadData();
  }

  async function deleteTask(id) {
    await axios.delete(`${TASKS_API}${id}/`);
    if (detail?.id === id) setDetail(null);
    await loadData();
  }

  async function saveInlineTitle(task) {
    const title = editingTitle.trim();
    setEditingId(null);
    if (!title || title === task.title) return;
    await updateTask(task, { title });
  }

  async function createList(event) {
    event.preventDefault();
    if (!newListName.trim()) return;
    const name = newListName.trim();
    const key = slugify(name);
    const style = getListStyle(name, lists.length);
    await axios.post(LISTS_API, {
      key,
      name,
      icon: style.icon,
      color: style.color,
    });
    setNewListName('');
    setShowListForm(false);
    setActiveKey(key);
    setNewTask((task) => ({ ...task, list_name: key }));
    await loadData();
  }

  async function updateList(list, changes) {
    const next = { ...list, ...changes };
    await axios.put(`${LISTS_API}${list.id}/`, next);
    await loadData();
  }

  async function deleteList(list) {
    if (list.key === 'tasks') return;
    await axios.delete(`${LISTS_API}${list.id}/`);
    if (activeKey === list.key) setActiveKey('all');
    await loadData();
  }

  async function addSubtask(event) {
    event.preventDefault();
    if (!detail || !subtaskTitle.trim()) return;
    const res = await axios.post(`${TASKS_API}${detail.id}/subtasks/`, { title: subtaskTitle.trim(), completed: false });
    setSubtaskTitle('');
    setDetail(res.data);
    await loadData();
  }

  async function updateSubtask(subtask, changes) {
    const res = await axios.put(`${API_ROOT}/subtasks/${subtask.id}/`, { ...subtask, ...changes });
    setDetail(res.data);
    await loadData();
  }

  async function deleteSubtask(id) {
    const res = await axios.delete(`${API_ROOT}/subtasks/${id}/`);
    setDetail(res.data);
    await loadData();
  }

  async function reorderTask(targetId) {
    if (!draggingId || draggingId === targetId || sortBy !== 'order') return;
    const visibleIds = visibleTasks.map((task) => task.id);
    const from = visibleIds.indexOf(draggingId);
    const to = visibleIds.indexOf(targetId);
    if (from < 0 || to < 0) return;
    const nextVisible = [...visibleIds];
    nextVisible.splice(to, 0, nextVisible.splice(from, 1)[0]);
    const hiddenIds = tasks.filter((task) => !nextVisible.includes(task.id)).map((task) => task.id);
    await axios.post(`${TASKS_API}reorder/`, { ids: [...nextVisible, ...hiddenIds] });
    setDraggingId(null);
    await loadData();
  }

  const activeList = lists.find((list) => list.key === activeKey);
  const activeView = VIEWS.find((view) => view.key === activeKey);
  const today = todayString();

  let visibleTasks = [...tasks];

  if (activeKey === 'my_day') visibleTasks = visibleTasks.filter((task) => task.due_date === today);
  else if (activeKey === 'planned') visibleTasks = visibleTasks.filter((task) => task.due_date);
  else if (activeKey === 'important') visibleTasks = visibleTasks.filter((task) => task.starred);
  else if (activeKey !== 'all') visibleTasks = visibleTasks.filter((task) => task.list_name === activeKey);

  if (search.trim()) {
    const needle = search.toLowerCase();
    visibleTasks = visibleTasks.filter((task) => `${task.title} ${task.notes}`.toLowerCase().includes(needle));
  }
  if (statusFilter !== 'all') visibleTasks = visibleTasks.filter((task) => statusFilter === 'complete' ? task.completed : !task.completed);
  if (priorityFilter !== 'all') visibleTasks = visibleTasks.filter((task) => task.priority === priorityFilter);

  visibleTasks = visibleTasks.sort((a, b) => {
    if (sortBy === 'priority') return ['high', 'medium', 'low'].indexOf(a.priority) - ['high', 'medium', 'low'].indexOf(b.priority);
    if (sortBy === 'due') return (a.due_date || '9999-99-99').localeCompare(b.due_date || '9999-99-99');
    if (sortBy === 'alpha') return a.title.localeCompare(b.title);
    if (sortBy === 'created') return new Date(b.created_at) - new Date(a.created_at);
    return a.order - b.order;
  });

  const pending = visibleTasks.filter((task) => !task.completed);
  const completed = visibleTasks.filter((task) => task.completed);
  const overdue = tasks.filter((task) => !task.completed && task.due_date && task.due_date < today).length;
  const weekDone = tasks.filter((task) => {
    const created = new Date(task.created_at);
    const start = addDays(new Date(), -7);
    return task.completed && created >= start;
  }).length;
  const activeTotal = visibleTasks.length;
  const donePct = activeTotal ? Math.round((completed.length / activeTotal) * 100) : 0;
  const allDoneToday = tasks.filter((task) => task.due_date === today).every((task) => task.completed);
  const streak = allDoneToday && tasks.some((task) => task.due_date === today) ? 1 : 0;
  const selectedListKey = activeList ? activeList.key : 'tasks';

  const title = activeView?.label || activeList?.name || 'All Tasks';
  const titleIcon = activeView?.icon || activeList?.icon || 'ti-layout-list';

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-header">
          <i className="ti ti-circle-check" aria-hidden="true"></i>
          <span>TaskFlow</span>
        </div>

        <nav className="nav-group">
          {VIEWS.map((view) => (
            <button key={view.key} className={`nav-item${activeKey === view.key ? ' active' : ''}`} onClick={() => setActiveKey(view.key)}>
              <i className={`ti ${view.icon}`} aria-hidden="true"></i>
              <span>{view.label}</span>
              <span className="nav-badge">{view.key === 'important' ? tasks.filter((task) => task.starred).length || '' : view.key === 'my_day' ? tasks.filter((task) => task.due_date === today).length || '' : view.key === 'planned' ? tasks.filter((task) => task.due_date).length || '' : tasks.length || ''}</span>
            </button>
          ))}
        </nav>

        <div className="nav-section">
          <span>My lists</span>
          <button className="icon-btn" onClick={() => setShowListForm((open) => !open)} title="Create list">
            <i className="ti ti-plus"></i>
          </button>
        </div>

        {showListForm && (
          <form className="new-list-form" onSubmit={createList}>
            <input value={newListName} onChange={(event) => setNewListName(event.target.value)} placeholder="New list" autoFocus />
            <button type="submit"><i className="ti ti-check"></i></button>
          </form>
        )}

        <nav className="nav-group list-nav">
          {lists.map((list) => (
            <button key={list.id} className={`nav-item${activeKey === list.key ? ' active' : ''}`} onClick={() => setActiveKey(activeKey === list.key ? 'all' : list.key)}>
              <i className={`ti ${list.icon}`} style={{ color: list.color }} aria-hidden="true"></i>
              <span>{list.name}</span>
              <span className="nav-badge">{tasks.filter((task) => task.list_name === list.key).length || ''}</span>
              {list.key !== 'tasks' && (
                <span className="list-delete-icon" onClick={async (event) => {
                  event.stopPropagation();
                  if (window.confirm(`Delete list "${list.name}"? Tasks will move back to All Tasks.`)) {
                    await deleteList(list);
                  }
                }}>
                  <i className="ti ti-trash"></i>
                </span>
              )}
            </button>
          ))}
        </nav>

        <button className="theme-toggle" onClick={() => setDarkMode((enabled) => !enabled)}>
          <i className={`ti ${darkMode ? 'ti-sun' : 'ti-moon'}`}></i>
          <span>{darkMode ? 'Light mode' : 'Dark mode'}</span>
        </button>
      </aside>

      <main className="main">
        <header className="main-header">
          <div>
            <h1 className="list-title">
              <i className={`ti ${titleIcon}`} aria-hidden="true"></i>
              {title}
            </h1>
            <p className="list-meta">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
          </div>
          <div className="progress-ring" style={{ '--pct': `${donePct}%` }}>
            <span>{donePct}%</span>
          </div>
        </header>

        <div className="toolbar">
          <label className="search-box">
            <i className="ti ti-search" aria-hidden="true"></i>
            <input placeholder="Search tasks..." value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} title="Sort by">
            <option value="order">Manual</option>
            <option value="due">Due date</option>
            <option value="priority">Priority</option>
            <option value="alpha">Alphabetical</option>
            <option value="created">Creation date</option>
          </select>
          <select value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)} title="Filter priority">
            <option value="all">All priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} title="Filter status">
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="complete">Complete</option>
          </select>
        </div>

        <section className="task-area">
          <form onSubmit={addTask}>
            <div className="add-task-row">
              <i className="ti ti-plus" aria-hidden="true"></i>
              <input
                ref={addInputRef}
                placeholder="Add a task"
                value={newTask.title}
                onFocus={() => setShowAddExtra(true)}
                onChange={(event) => setNewTask((task) => ({ ...task, title: event.target.value }))}
              />
              {newTask.title && <button type="submit" className="add-quick-btn">Add</button>}
            </div>
            {showAddExtra && (
              <div className="add-extra">
                <select value={newTask.priority} onChange={(event) => setNewTask((task) => ({ ...task, priority: event.target.value }))}>
                  {Object.entries(PRIORITIES).map(([key, priority]) => <option key={key} value={key}>{priority.label}</option>)}
                </select>
                <select value={newTask.list_name || selectedListKey} onChange={(event) => setNewTask((task) => ({ ...task, list_name: event.target.value }))}>
                  {lists.map((list) => <option key={list.key} value={list.key}>{list.name}</option>)}
                </select>
                <input type="date" value={newTask.due_date} onChange={(event) => setNewTask((task) => ({ ...task, due_date: event.target.value }))} />
                <input type="time" value={newTask.reminder_time} onChange={(event) => setNewTask((task) => ({ ...task, reminder_time: event.target.value }))} />
                <button type="button" className="cancel-btn" onClick={() => setShowAddExtra(false)}>Cancel</button>
              </div>
            )}
          </form>

          {activeKey === 'planned' ? (
            Object.entries(plannedGroups(pending)).map(([group, groupTasks]) => groupTasks.length > 0 && (
              <TaskSection key={group} label={group} tasks={groupTasks} renderTask={(task) => (
                <TaskRow key={task.id} task={task} lists={lists} today={today} editingId={editingId} editingTitle={editingTitle}
                  setEditingId={setEditingId} setEditingTitle={setEditingTitle} saveInlineTitle={saveInlineTitle}
                  updateTask={updateTask} deleteTask={deleteTask} setDetail={setDetail} draggingId={draggingId}
                  setDraggingId={setDraggingId} reorderTask={reorderTask} />
              )} />
            ))
          ) : (
            pending.length > 0 && (
              <TaskSection label="Tasks" tasks={pending} renderTask={(task) => (
                <TaskRow key={task.id} task={task} lists={lists} today={today} editingId={editingId} editingTitle={editingTitle}
                  setEditingId={setEditingId} setEditingTitle={setEditingTitle} saveInlineTitle={saveInlineTitle}
                  updateTask={updateTask} deleteTask={deleteTask} setDetail={setDetail} draggingId={draggingId}
                  setDraggingId={setDraggingId} reorderTask={reorderTask} />
              )} />
            )
          )}

          {completed.length > 0 && (
            <TaskSection label={`Completed (${completed.length})`} tasks={completed} renderTask={(task) => (
              <TaskRow key={task.id} task={task} lists={lists} today={today} editingId={editingId} editingTitle={editingTitle}
                setEditingId={setEditingId} setEditingTitle={setEditingTitle} saveInlineTitle={saveInlineTitle}
                updateTask={updateTask} deleteTask={deleteTask} setDetail={setDetail} draggingId={draggingId}
                setDraggingId={setDraggingId} reorderTask={reorderTask} />
            )} />
          )}

          {visibleTasks.length === 0 && <div className="empty-msg">No tasks here. Add one above.</div>}
        </section>

        <footer className="stats-bar">
          <Stat label="Pending" value={pending.length} />
          <Stat label="Completed" value={completed.length} />
          <Stat label="Week done" value={weekDone} />
          <Stat label="Streak" value={streak} />
          <Stat label="Overdue" value={overdue} danger={overdue > 0} />
        </footer>
      </main>

      {detail && (
        <TaskDetailPanel
          task={detail}
          lists={lists}
          subtaskTitle={subtaskTitle}
          setSubtaskTitle={setSubtaskTitle}
          onClose={() => setDetail(null)}
          updateTask={updateTask}
          deleteTask={deleteTask}
          addSubtask={addSubtask}
          updateSubtask={updateSubtask}
          deleteSubtask={deleteSubtask}
          updateList={updateList}
          deleteList={deleteList}
        />
      )}
    </div>
  );
}

function TaskSection({ label, tasks, renderTask }) {
  return (
    <div className="task-section">
      <div className="section-label">{label}</div>
      {tasks.map(renderTask)}
    </div>
  );
}

function TaskRow({ task, lists, today, editingId, editingTitle, setEditingId, setEditingTitle, saveInlineTitle, updateTask, deleteTask, setDetail, draggingId, setDraggingId, reorderTask }) {
  const list = lists.find((item) => item.key === task.list_name);
  const isOverdue = !task.completed && task.due_date && task.due_date < today;
  const subtasksDone = task.subtasks?.filter((item) => item.completed).length || 0;

  return (
    <div
      className={`task-row${task.completed ? ' done-row' : ''}${draggingId === task.id ? ' dragging' : ''}`}
      draggable
      onDragStart={() => setDraggingId(task.id)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={() => reorderTask(task.id)}
      onClick={() => setDetail(task)}
    >
      <button className={`task-check${task.completed ? ' done' : ''}`} onClick={(event) => { event.stopPropagation(); updateTask(task, { completed: !task.completed }); }}>
        {task.completed && <i className="ti ti-check"></i>}
      </button>
      <span className={`priority-dot p-${task.priority}`}></span>
      <div className="task-body">
        {editingId === task.id ? (
          <input
            className="inline-edit"
            autoFocus
            value={editingTitle}
            onClick={(event) => event.stopPropagation()}
            onChange={(event) => setEditingTitle(event.target.value)}
            onBlur={() => saveInlineTitle(task)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') saveInlineTitle(task);
              if (event.key === 'Escape') setEditingId(null);
            }}
          />
        ) : (
          <div className={`task-title-text${task.completed ? ' done' : ''}`}>{task.title}</div>
        )}
        <div className="task-sub">
          {task.due_date && <Chip icon="ti-calendar" danger={isOverdue} text={formatDateLabel(task.due_date)} />}
          {task.reminder_time && <Chip icon="ti-clock" text={task.reminder_time.slice(0, 5)} />}
          {task.repeat !== 'none' && <Chip icon="ti-repeat" text={task.repeat} />}
          {list && <Chip icon={list.icon} text={list.name} />}
          {task.subtasks?.length > 0 && <Chip icon="ti-subtask" text={`${subtasksDone}/${task.subtasks.length}`} />}
          {task.notes && <Chip icon="ti-notes" text="note" />}
        </div>
      </div>
      <div className="task-actions" onClick={(event) => event.stopPropagation()}>
        <button className="action-btn" onClick={() => { setEditingId(task.id); setEditingTitle(task.title); }} title="Edit title">
          <i className="ti ti-edit"></i>
        </button>
        <button className="action-btn" onClick={() => deleteTask(task.id)} title="Delete task">
          <i className="ti ti-trash"></i>
        </button>
      </div>
      <button className={`star-btn${task.starred ? ' starred' : ''}`} onClick={(event) => { event.stopPropagation(); updateTask(task, { starred: !task.starred }); }} title="Important">
        <i className={`ti ti-star${task.starred ? '-filled' : ''}`}></i>
      </button>
    </div>
  );
}

function Chip({ icon, text, danger = false }) {
  return (
    <span className={`task-chip${danger ? ' overdue' : ''}`}>
      <i className={`ti ${icon}`}></i>
      {text}
    </span>
  );
}

function TaskDetailPanel({ task, lists, subtaskTitle, setSubtaskTitle, onClose, updateTask, deleteTask, addSubtask, updateSubtask, deleteSubtask, updateList, deleteList }) {
  const currentList = lists.find((list) => list.key === task.list_name);

  return (
    <aside className="detail-panel">
      <div className="detail-header">
        <span>Task details</span>
        <button className="detail-close" onClick={onClose}><i className="ti ti-x"></i></button>
      </div>
      <div className="detail-body">
        <input
          className="detail-title-input"
          defaultValue={task.title}
          onBlur={(event) => updateTask(task, { title: event.target.value.trim() || task.title })}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
        />

        <DetailRow icon="ti-flag">
          <select value={task.priority} onChange={(event) => updateTask(task, { priority: event.target.value })}>
            {Object.entries(PRIORITIES).map(([key, priority]) => <option key={key} value={key}>{priority.label} priority</option>)}
          </select>
        </DetailRow>

        <DetailRow icon="ti-calendar-due">
          <input type="date" value={task.due_date || ''} onChange={(event) => updateTask(task, { due_date: event.target.value || null })} />
        </DetailRow>

        <DetailRow icon="ti-clock">
          <input type="time" value={task.reminder_time ? task.reminder_time.slice(0, 5) : ''} onChange={(event) => updateTask(task, { reminder_time: event.target.value || null })} />
        </DetailRow>

        <DetailRow icon="ti-repeat">
          <select value={task.repeat} onChange={(event) => updateTask(task, { repeat: event.target.value })}>
            <option value="none">No repeat</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </DetailRow>

        <DetailRow icon="ti-folder">
          <select value={task.list_name} onChange={(event) => updateTask(task, { list_name: event.target.value })}>
            {lists.map((list) => <option key={list.key} value={list.key}>{list.name}</option>)}
          </select>
        </DetailRow>

        <div className="detail-notes">
          <label><i className="ti ti-subtask"></i> Sub-tasks</label>
          <div className="subtask-list">
            {task.subtasks?.map((subtask) => (
              <div className="subtask-row" key={subtask.id}>
                <input type="checkbox" checked={subtask.completed} onChange={(event) => updateSubtask(subtask, { completed: event.target.checked })} />
                <input
                  defaultValue={subtask.title}
                  onBlur={(event) => updateSubtask(subtask, { title: event.target.value.trim() || subtask.title })}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.currentTarget.blur();
                  }}
                />
                <button onClick={() => deleteSubtask(subtask.id)}><i className="ti ti-trash"></i></button>
              </div>
            ))}
          </div>
          <form className="subtask-add" onSubmit={addSubtask}>
            <input value={subtaskTitle} onChange={(event) => setSubtaskTitle(event.target.value)} placeholder="Add a step" />
            <button type="submit"><i className="ti ti-plus"></i></button>
          </form>
        </div>

        <div className="detail-notes">
          <label><i className="ti ti-notes"></i> Notes</label>
          <textarea rows={5} placeholder="Add a note" defaultValue={task.notes || ''} onBlur={(event) => updateTask(task, { notes: event.target.value })} />
        </div>

        <DetailRow icon="ti-link">
          <input placeholder="Attachment link" defaultValue={task.attachment || ''} onBlur={(event) => updateTask(task, { attachment: event.target.value })} />
        </DetailRow>

        {currentList && currentList.key !== 'tasks' && (
          <div className="list-editor">
            <div className="section-label">List settings</div>
            <input defaultValue={currentList.name} onBlur={(event) => updateList(currentList, { name: event.target.value.trim() || currentList.name })} />
            <select value={currentList.icon} onChange={(event) => updateList(currentList, { icon: event.target.value })}>
              {ICONS.map((icon) => <option key={icon} value={icon}>{icon.replace('ti-', '')}</option>)}
            </select>
            <div className="color-row">
              {COLORS.map((color) => (
                <button key={color} className={currentList.color === color ? 'active' : ''} style={{ background: color }} onClick={() => updateList(currentList, { color })}></button>
              ))}
            </div>
            <button className="detail-delete-btn" onClick={() => deleteList(currentList)}><i className="ti ti-trash"></i> Delete list</button>
          </div>
        )}

        <button className={`detail-star-btn${task.starred ? ' active' : ''}`} onClick={() => updateTask(task, { starred: !task.starred })}>
          <i className={`ti ti-star${task.starred ? '-filled' : ''}`}></i>
          {task.starred ? 'Important' : 'Add to Important'}
        </button>
        <button className="detail-delete-btn" onClick={() => deleteTask(task.id)}>
          <i className="ti ti-trash"></i>
          Delete task
        </button>
      </div>
    </aside>
  );
}

function DetailRow({ icon, children }) {
  return (
    <div className="detail-section">
      <i className={`ti ${icon}`}></i>
      {children}
    </div>
  );
}

function Stat({ label, value, danger = false }) {
  return (
    <div className="stat">
      <div className={`stat-num${danger ? ' danger' : ''}`}>{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
