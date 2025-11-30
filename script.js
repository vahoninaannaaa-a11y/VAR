document.addEventListener('DOMContentLoaded', function() {
    const taskForm = document.getElementById('addTaskForm');
    const taskTitleInput = document.getElementById('taskTitle');
    const taskDescriptionInput = document.getElementById('taskDescription');
    const tasksContainer = document.getElementById('tasksContainer');
    const totalTasksElement = document.getElementById('totalTasks');
    const deleteModal = document.getElementById('deleteModal');
    const filterButtons = document.querySelectorAll('.filter-btn');

    let currentFilter = 'all';
    let taskToDelete = null;

    loadTasks();
    updateStats();

    taskForm.addEventListener('submit', handleAddTask);
    filterButtons.forEach(btn => {
        btn.addEventListener('click', handleFilterChange);
    });

    document.querySelector('.btn-cancel').addEventListener('click', closeModal);
    document.querySelector('.btn-confirm').addEventListener('click', confirmDelete);

    deleteModal.addEventListener('click', function(e) {
        if (e.target === deleteModal) {
            closeModal();
        }
    });

    function handleAddTask(e) {
        e.preventDefault();

        const title = taskTitleInput.value.trim();
        const description = taskDescriptionInput.value.trim();
        const color = document.querySelector('input[name="taskColor"]:checked').value;

        if (title === '') {
            showNotification('Пожалуйста, введите название задачи', 'error');
            taskTitleInput.focus();
            return;
        }

        const task = {
            id: Date.now().toString(),
            title: title,
            description: description,
            color: color,
            completed: false,
            createdAt: new Date().toISOString()
        };

        addTask(task);
        taskForm.reset();
        showNotification('Задача успешно добавлена!', 'success');
        taskTitleInput.focus();
    }

    function addTask(task) {
        saveTask(task);
        displayTask(task);
        updateStats();
        applyFilter();
    }

    function displayTask(task) {
        const emptyState = tasksContainer.querySelector('.empty-state');
        if (emptyState) {
            emptyState.remove();
        }

        const taskCard = document.createElement('div');
        taskCard.className = `task-card ${task.completed ? 'completed' : ''}`;
        taskCard.dataset.taskId = task.id;
        taskCard.style.borderLeftColor = task.color;

        const date = new Date(task.createdAt);
        const formattedDate = date.toLocaleDateString('ru-RU', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
        });

        taskCard.innerHTML = `
            <div class="task-header">
                <div class="task-title">${escapeHtml(task.title)}</div>
                <div class="task-actions">
                    <button class="task-btn btn-complete ${task.completed ? 'completed' : ''}"
                            onclick="toggleComplete('${task.id}')"
                            title="${task.completed ? 'Вернуть' : 'Выполнить'}">
                        <i class="fas ${task.completed ? 'fa-rotate-left' : 'fa-check'}"></i>
                    </button>
                    <button class="task-btn btn-delete"
                            onclick="openDeleteModal('${task.id}')"
                            title="Удалить">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
            ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ''}
            <div class="task-footer">
                <div class="task-color" style="background: ${task.color}"></div>
                <div class="task-date">
                    <i class="far fa-clock"></i>
                    ${formattedDate}
                </div>
            </div>
        `;

        tasksContainer.appendChild(taskCard);
    }

    function handleFilterChange(e) {
        const filter = e.target.dataset.filter;

        filterButtons.forEach(btn => btn.classList.remove('active'));
        e.target.classList.add('active');

        currentFilter = filter;
        applyFilter();
    }

    function applyFilter() {
        const tasks = document.querySelectorAll('.task-card');
        tasks.forEach(task => {
            const taskId = task.dataset.taskId;
            const taskData = getTaskFromStorage(taskId);

            if (!taskData) return;

            switch (currentFilter) {
                case 'active':
                    task.style.display = !taskData.completed ? 'block' : 'none';
                    break;
                case 'completed':
                    task.style.display = taskData.completed ? 'block' : 'none';
                    break;
                default:
                    task.style.display = 'block';
            }
        });

        const visibleTasks = Array.from(tasks).filter(task => task.style.display !== 'none');
        if (visibleTasks.length === 0) {
            showEmptyState();
        }
    }

    function showEmptyState() {
        const existingEmptyState = tasksContainer.querySelector('.empty-state');
        if (existingEmptyState) return;

        const emptyState = document.createElement('div');
        emptyState.className = 'empty-state';
        emptyState.innerHTML = `
            <i class="fas fa-clipboard-list"></i>
            <h3>${getEmptyStateMessage()}</h3>
            <p>${getEmptyStateDescription()}</p>
        `;
        tasksContainer.appendChild(emptyState);
    }

    function getEmptyStateMessage() {
        switch (currentFilter) {
            case 'active': return 'Нет активных задач';
            case 'completed': return 'Нет выполненных задач';
            default: return 'Пока нет задач';
        }
    }

    function getEmptyStateDescription() {
        switch (currentFilter) {
            case 'active': return 'Все задачи выполнены! Отличная работа!';
            case 'completed': return 'Вы еще не выполнили ни одной задачи';
            default: return 'Добавьте первую задачу и начните планировать свой день!';
        }
    }

    window.toggleComplete = function(taskId) {
        const tasks = getTasksFromStorage();
        const taskIndex = tasks.findIndex(task => task.id === taskId);

        if (taskIndex !== -1) {
            tasks[taskIndex].completed = !tasks[taskIndex].completed;
            localStorage.setItem('tasks', JSON.stringify(tasks));

            // Update UI
            const taskElement = document.querySelector(`[data-task-id="${taskId}"]`);
            const completeBtn = taskElement.querySelector('.btn-complete');

            taskElement.classList.toggle('completed');
            completeBtn.classList.toggle('completed');
            completeBtn.innerHTML = `<i class="fas ${tasks[taskIndex].completed ? 'fa-rotate-left' : 'fa-check'}"></i>`;
            completeBtn.title = tasks[taskIndex].completed ? 'Вернуть' : 'Выполнить';

            updateStats();
            applyFilter();

            const message = tasks[taskIndex].completed ? 'Задача выполнена!' : 'Задача активна';
            showNotification(message, 'success');
        }
    };

    window.openDeleteModal = function(taskId) {
        taskToDelete = taskId;
        deleteModal.classList.add('show');
    };

    function confirmDelete() {
        if (taskToDelete) {
            deleteTask(taskToDelete);
            closeModal();
            showNotification('Задача удалена', 'success');
        }
    }

    function closeModal() {
        deleteModal.classList.remove('show');
        taskToDelete = null;
    }

    function deleteTask(taskId) {
        const taskElement = document.querySelector(`[data-task-id="${taskId}"]`);
        if (taskElement) {
            taskElement.remove();
        }

        removeTaskFromStorage(taskId);

        updateStats();

        const tasks = getTasksFromStorage();
        const visibleTasks = tasks.filter(task => {
            switch (currentFilter) {
                case 'active': return !task.completed;
                case 'completed': return task.completed;
                default: return true;
            }
        });

        if (visibleTasks.length === 0) {
            showEmptyState();
        }
    }

    function updateStats() {
        const tasks = getTasksFromStorage();
        totalTasksElement.textContent = tasks.length;
    }

    function saveTask(task) {
        const tasks = getTasksFromStorage();
        tasks.push(task);
        localStorage.setItem('tasks', JSON.stringify(tasks));
    }

    function loadTasks() {
        const tasks = getTasksFromStorage();

        if (tasks.length === 0) {
            showEmptyState();
            return;
        }

        tasks.forEach(task => displayTask(task));
        applyFilter();
    }

    function getTasksFromStorage() {
        const tasksJSON = localStorage.getItem('tasks');
        return tasksJSON ? JSON.parse(tasksJSON) : [];
    }

    function getTaskFromStorage(taskId) {
        const tasks = getTasksFromStorage();
        return tasks.find(task => task.id === taskId);
    }

    function removeTaskFromStorage(taskId) {
        const tasks = getTasksFromStorage();
        const filteredTasks = tasks.filter(task => task.id !== taskId);
        localStorage.setItem('tasks', JSON.stringify(filteredTasks));
    }

    function escapeHtml(unsafe) {
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function showNotification(message, type) {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i>
            <span>${message}</span>
        `;

        if (!document.querySelector('.notification-styles')) {
            const styles = document.createElement('style');
            styles.className = 'notification-styles';
            styles.textContent = `
                .notification {
                    position: fixed;
                    top: 20px;
                    right: 20px;
                    padding: 16px 20px;
                    border-radius: 8px;
                    color: white;
                    font-weight: 500;
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    z-index: 10000;
                    animation: slideInRight 0.3s ease;
                    max-width: 300px;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                }
                .notification-success {
                    background: linear-gradient(135deg, #10b981, #059669);
                }
                .notification-error {
                    background: linear-gradient(135deg, #ef4444, #dc2626);
                }
                @keyframes slideInRight {
                    from {
                        transform: translateX(100%);
                        opacity: 0;
                    }
                    to {
                        transform: translateX(0);
                        opacity: 1;
                    }
                }
            `;
            document.head.appendChild(styles);
        }

        document.body.appendChild(notification);

        setTimeout(() => {
            notification.style.animation = 'slideInRight 0.3s ease reverse';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }
});