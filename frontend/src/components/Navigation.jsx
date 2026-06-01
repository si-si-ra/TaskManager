import '../styles/Navigation.css';

function Navigation({ currentView, onViewChange }) {
  const views = [
    { id: 'all', label: 'All Tasks', icon: '📋' },
    { id: 'my_day', label: 'My Day', icon: '⭐' },
    { id: 'planned', label: 'Planned', icon: '📅' },
  ];

  return (
    <nav className="navigation">
      <div className="nav-header">
        <h1>✅ Task Manager</h1>
        <p className="subtitle">Day 1 of 100 Projects</p>
      </div>

      <div className="nav-views">
        {views.map((view) => (
          <button
            key={view.id}
            className={`nav-item ${currentView === view.id ? 'active' : ''}`}
            onClick={() => onViewChange(view.id)}
          >
            <span className="nav-icon">{view.icon}</span>
            <span className="nav-label">{view.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

export default Navigation;
