import { useState } from 'react';
import axios from 'axios';
import '../styles/TaskDetail.css';

const API = 'http://localhost:8000/api/tasks/';

function TaskDetail({ task, onClose, onUpdate }) {
  const [editTitle, setEditTitle] = useState(task.title);
  const [editDueDate, setEditDueDate] = useState(task.due_date || '');
  const [editPriority, setPriority] = useState(task.priority);
  const [editNotes, setNotes] = useState(task.notes);
  const [editList, setList] = useState(task.list_name);

  const handleSave = async () => {
    try {
      await axios.put(`${API}${task.id}/`, {
        ...task,
        title: editTitle,
        due_date: editDueDate || null,
        priority: editPriority,
        notes: editNotes,
        list_name: editList,
      });
      onUpdate();
      onClose();
    } catch (error) {
      console.error('Error updating task:', error);
    }
  };

  return (
    <div className="task-detail-overlay" onClick={onClose}>
      <div className="task-detail-panel" onClick={(e) => e.stopPropagation()}>
        <div className="detail-header">
          <h2>Edit Task</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="detail-body">
          <div className="detail-field">
            <label>Title</label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="Task title"
            />
          </div>

          <div className="detail-row">
            <div className="detail-field">
              <label>Due Date</label>
              <input
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
              />
            </div>

            <div className="detail-field">
              <label>Priority</label>
              <select value={editPriority} onChange={(e) => setPriority(e.target.value)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div className="detail-field">
              <label>List</label>
              <select value={editList} onChange={(e) => setList(e.target.value)}>
                <option value="tasks">Tasks</option>
                <option value="study">Study</option>
                <option value="work">Work</option>
                <option value="personal">Personal</option>
              </select>
            </div>
          </div>

          <div className="detail-field">
            <label>Notes</label>
            <textarea
              value={editNotes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add notes..."
              rows="4"
            />
          </div>
        </div>

        <div className="detail-footer">
          <button className="btn-cancel" onClick={onClose}>Cancel</button>
          <button className="btn-save" onClick={handleSave}>Save</button>
        </div>
      </div>
    </div>
  );
}

export default TaskDetail;
