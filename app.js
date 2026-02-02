/**
 * YST ELITE PLANNER PRO | Core Engine v6.0
 * Features: AI NLP, Multi-platform Install, Pomodoro Logic, Persistence
 */

const STATE = {
    user: { name: 'Yosef' },
    tasks: [],
    pomodoro: { time: 25 * 60, initial: 25 * 60, running: false, interval: null, cycles: 0 },
    activeScreen: 'dashboard',
    theme: 'light'
};

const DB_NAME = 'YST_PRO_DB';

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

async function initApp() {
    loadData();
    setupInstallation();
    renderAll();
    startBackgroundService();

    // Theme setup
    document.body.dataset.theme = STATE.theme;
}

// === 1. INSTALLATION SYSTEM (CROSS-PLATFORM) ===
function setupInstallation() {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;

    if (isStandalone) return;

    if (isIOS) {
        // Show iOS specific "Add to Home Screen" instructions
        document.getElementById('iosInstallPopup').style.display = 'flex';
    } else {
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            window.deferredPrompt = e;
            document.getElementById('androidInstallPopup').style.display = 'flex';
        });
    }
}

function installAndroid() {
    if (window.deferredPrompt) {
        window.deferredPrompt.prompt();
        window.deferredPrompt = null;
        document.getElementById('androidInstallPopup').style.display = 'none';
    }
}

// === 2. AI & TASK ENGINE ===
function parseTaskAI(input) {
    const now = new Date();
    let priority = 'med';
    let time = '09:00';

    // Simple AI Parser (NLP)
    if (input.includes('عاجل') || input.includes('urgent')) priority = 'high';
    if (input.includes('بسيط') || input.includes('easy')) priority = 'low';

    // Time detection (Regex)
    const timeMatch = input.match(/(\d{1,2})[:\s](\d{2})/);
    if (timeMatch) time = `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`;

    return { title: input, time, priority, done: false, id: Date.now() };
}

function addTask() {
    const input = document.getElementById('taskInput').value.trim();
    if (!input) return;

    const task = parseTaskAI(input);
    STATE.tasks.push(task);
    saveData();
    renderAll();
    closeAddModal();
    document.getElementById('taskInput').value = '';

    triggerHaptic();
    showToast('Task added successfully ✨');
}

// === 3. POMODORO SYSTEM ===
function togglePomo() {
    const btn = document.getElementById('pomoToggleBtn');
    if (STATE.pomodoro.running) {
        clearInterval(STATE.pomodoro.interval);
        STATE.pomodoro.running = false;
        btn.innerHTML = '▶ Start';
    } else {
        STATE.pomodoro.running = true;
        btn.innerHTML = '⏸ Pause';
        STATE.pomodoro.interval = setInterval(() => {
            STATE.pomodoro.time--;
            updatePomoUI();
            if (STATE.pomodoro.time <= 0) {
                completePomo();
            }
        }, 1000);
    }
}

function completePomo() {
    clearInterval(STATE.pomodoro.interval);
    STATE.pomodoro.running = false;
    STATE.pomodoro.cycles++;
    STATE.pomodoro.time = STATE.pomodoro.initial;
    updatePomoUI();
    fireNotification('Time is up! Take a break 🍅');
    triggerHaptic();
}

// === 4. UI ENGINE ===
function renderAll() {
    renderDashboard();
    renderTasksList();
    updatePomoUI();
}

function renderDashboard() {
    const totalToday = STATE.tasks.length;
    const doneToday = STATE.tasks.filter(t => t.done).length;

    document.getElementById('dashSummary').innerText = `${doneToday}/${totalToday} Tasks Completed`;
    document.getElementById('dashGreeting').innerText = `Hello, ${STATE.user.name}`;
}

function renderTasksList() {
    const container = document.getElementById('tasksContainer');
    container.innerHTML = '';

    STATE.tasks.sort((a, b) => (a.priority === 'high' ? -1 : 1)).forEach(task => {
        const div = document.createElement('div');
        div.className = `task-item ${task.done ? 'done' : ''}`;
        div.innerHTML = `
            <div class="priority-indicator p-${task.priority}"></div>
            <div class="check-btn" onclick="toggleTask(${task.id})">${task.done ? '✔' : ''}</div>
            <div class="task-info">
                <div class="task-title" style="font-weight:700;">${task.title}</div>
                <div style="font-size:0.75rem; color:var(--primary);">${task.time}</div>
            </div>
            <div onclick="deleteTask(${task.id})" style="opacity:0.2; margin-left:auto;">🗑</div>
        `;
        container.appendChild(div);
    });
}

function navigateTo(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');

    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    const navItem = document.querySelector(`.nav-item[onclick="navigateTo('${screenId}')"]`);
    if (navItem) navItem.classList.add('active');

    STATE.activeScreen = screenId;
}

// === 5. SYSTEM & PERSISTENCE ===
function startBackgroundService() {
    setInterval(() => {
        const now = new Date();
        const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

        STATE.tasks.forEach(t => {
            if (t.time === timeStr && !t.done && !t.notified) {
                fireNotification(`⏰ Time for: ${t.title}`);
                t.notified = true;
                saveData();
            }
        });
    }, 1000);
}

function fireNotification(msg) {
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('YST Pro', { body: msg, icon: 'https://cdn-icons-png.flaticon.com/512/2693/2693507.png' });
    } else {
        alert(msg);
    }
    // Sound Engine
    const audio = new AudioContext();
    const osc = audio.createOscillator();
    osc.connect(audio.destination);
    osc.start(); osc.stop(audio.currentTime + 0.2);
}

function saveData() { localStorage.setItem(DB_NAME, JSON.stringify(STATE)); }
function loadData() {
    const data = localStorage.getItem(DB_NAME);
    if (data) Object.assign(STATE, JSON.parse(data));
}

function toggleTask(id) {
    const t = STATE.tasks.find(x => x.id === id);
    if (t) { t.done = !t.done; saveData(); renderAll(); }
}

function deleteTask(id) {
    STATE.tasks = STATE.tasks.filter(t => t.id !== id);
    saveData(); renderAll();
}

function updatePomoUI() {
    const m = Math.floor(STATE.pomodoro.time / 60).toString().padStart(2, '0');
    const s = (STATE.pomodoro.time % 60).toString().padStart(2, '0');
    document.getElementById('pomoTimeDisplay').innerText = `${m}:${s}`;
}

function triggerHaptic() { if (navigator.vibrate) navigator.vibrate(50); }
function showToast(msg) { console.log("Toast:", msg); } // Can implement visual toast later
