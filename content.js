(function() {
  let tasks = [];
  let floatingMochiEnabled = true;
  let isSleeping = false;
  let lastUserInteractionTime = Date.now();
  let zzzs = [];
  let hearts = [];
  let stars = [];
  
  // Animation variables
  let catAnim = 0;
  let tailSwing = 0;
  let earWiggle = 0;
  let whiskerTwitch = 0;
  let breathing = 0;
  let headTilt = 0;
  let bounceY = 0;
  let bounceV = 0;
  let catScale = 1;
  let catScaleTarget = 1;
  let petT = 0;
  let blinkT = 0;
  let blinkState = 0;
  let currentMoodState = 'content';
  let catRotY = 0;
  let isDragging = false;
  let lastMouseX = 0;
  let catRotTarget = 0;
  
  // Mouse tracking for eyes
  let mouseX = 0;
  let mouseY = 0;
  let widgetContainer = null;
  let shadow = null;
  let canvas = null;
  let ctx = null;
  
  // Audio context
  let audioCtx = null;
  
  console.log("🐾 TaskZen Content Script initialized!");

  // Load configuration
  chrome.storage.local.get(['taskzen_data', 'floatingMochiEnabled'], (result) => {
    console.log("🐾 TaskZen Storage Loaded. Enabled State:", result.floatingMochiEnabled);
    if (result.floatingMochiEnabled !== undefined) {
      floatingMochiEnabled = result.floatingMochiEnabled;
    }
    const data = result.taskzen_data || {};
    tasks = data.tasks || [];
    
    if (floatingMochiEnabled) {
      mountWidget();
    }
  });

  // Listen for setting changes
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local') {
      if (changes.floatingMochiEnabled) {
        floatingMochiEnabled = changes.floatingMochiEnabled.newValue;
        if (floatingMochiEnabled) {
          mountWidget();
        } else {
          unmountWidget();
        }
      }
      if (changes.taskzen_data) {
        tasks = (changes.taskzen_data.newValue && changes.taskzen_data.newValue.tasks) || [];
        updateWidgetTasks();
      }
    }
  });

  // Track global interactions
  window.addEventListener('mousemove', handleInteraction);
  window.addEventListener('keydown', handleInteraction);
  window.addEventListener('click', handleInteraction);

  function handleInteraction(e) {
    lastUserInteractionTime = Date.now();
    if (isSleeping) {
      isSleeping = false;
      playSynthSound('meow');
      triggerHeartBurst(3);
    }
    if (e.type === 'mousemove') {
      mouseX = e.clientX;
      mouseY = e.clientY;
    }
  }

  function mountWidget() {
    if (widgetContainer) return;
    console.log("🐾 Mounting Mochi Widget...");

    // Create wrapper div
    widgetContainer = document.createElement('div');
    widgetContainer.id = 'taskzen-floating-mochi-container';
    widgetContainer.className = 'mochi-widget-container';
    
    // Attach Shadow DOM for encapsulation
    shadow = widgetContainer.attachShadow({ mode: 'open' });

    // Inject Stylesheet directly as a style tag (bypasses website CSP restrictions)
    const style = document.createElement('style');
    style.textContent = `
      .mochi-widget-container {
        position: fixed;
        bottom: 20px;
        right: 20px;
        z-index: 2147483647;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
        user-select: none;
      }
      .mochi-canvas {
        width: 120px;
        height: 120px;
        cursor: pointer;
        filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.4));
        transition: transform 0.2s;
      }
      .mochi-canvas:hover {
        transform: scale(1.05);
      }
      .mochi-canvas:active {
        transform: scale(0.95);
      }
      .tasks-bubble {
        position: absolute;
        bottom: 115px;
        right: 10px;
        width: 280px;
        max-height: 320px;
        background: rgba(15, 7, 32, 0.88);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(168, 85, 247, 0.35);
        border-radius: 14px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5), 0 0 16px rgba(168, 85, 247, 0.15);
        padding: 14px;
        box-sizing: border-box;
        opacity: 0;
        transform: scale(0.9) translateY(10px);
        transform-origin: bottom right;
        transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
        pointer-events: none;
        display: flex;
        flex-direction: column;
      }
      .tasks-bubble.show {
        opacity: 1;
        transform: scale(1) translateY(0);
        pointer-events: auto;
      }
      .tasks-bubble::after {
        content: "";
        position: absolute;
        bottom: -8px;
        right: 45px;
        border-width: 8px 8px 0;
        border-style: solid;
        border-color: rgba(15, 7, 32, 0.88) transparent;
        display: block;
        width: 0;
      }
      .bubble-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 10px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        padding-bottom: 6px;
      }
      .bubble-title {
        font-size: 13px;
        font-weight: 800;
        color: #f3e8ff;
        letter-spacing: 0.5px;
        text-transform: uppercase;
      }
      .bubble-title span {
        color: #d946ef;
      }
      .bubble-close {
        background: transparent;
        border: none;
        color: rgba(255, 255, 255, 0.4);
        font-size: 14px;
        cursor: pointer;
        padding: 0 4px;
        line-height: 1;
      }
      .bubble-close:hover {
        color: #f3e8ff;
      }
      .tasks-list {
        overflow-y: auto;
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding-right: 2px;
      }
      .tasks-list::-webkit-scrollbar {
        width: 3px;
      }
      .tasks-list::-webkit-scrollbar-track {
        background: transparent;
      }
      .tasks-list::-webkit-scrollbar-thumb {
        background: rgba(168, 85, 247, 0.3);
        border-radius: 1.5px;
      }
      .task-item {
        display: flex;
        align-items: center;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.04);
        padding: 8px 10px;
        border-radius: 6px;
        font-size: 12px;
        color: #f3e8ff;
        transition: all 0.2s;
        cursor: pointer;
      }
      .task-item:hover {
        background: rgba(255, 255, 255, 0.06);
        border-color: rgba(168, 85, 247, 0.2);
      }
      .task-checkbox {
        width: 14px;
        height: 14px;
        border: 1.5px solid #c084fc;
        border-radius: 3px;
        margin-right: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
      }
      .task-checkbox::after {
        content: "✓";
        font-size: 9px;
        color: white;
        display: none;
        font-weight: bold;
      }
      .task-text {
        flex: 1;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-weight: 500;
      }
      .priority-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        margin-left: 6px;
      }
      .priority-dot.high { background: #ef4444; box-shadow: 0 0 6px #ef4444; }
      .priority-dot.med { background: #eab308; }
      .priority-dot.low { background: #3b82f6; }
      .empty-state {
        text-align: center;
        padding: 30px 10px;
        color: #c084fc;
        font-size: 11px;
        font-weight: 500;
      }
    `;
    shadow.appendChild(style);

    // Create Mochi Canvas
    canvas = document.createElement('canvas');
    canvas.width = 120;
    canvas.height = 120;
    canvas.className = 'mochi-canvas';
    shadow.appendChild(canvas);
    
    ctx = canvas.getContext('2d');

    // Create Tasks Bubble
    const bubble = document.createElement('div');
    bubble.id = 'tasks-bubble';
    bubble.className = 'tasks-bubble';
    bubble.innerHTML = `
      <div class="bubble-header">
        <div class="bubble-title">🐾 Mochi <span>Goals</span></div>
        <button class="bubble-close" id="bubble-close-btn">&times;</button>
      </div>
      <div class="tasks-list" id="bubble-tasks-list">
        <div class="empty-state">All clear! 🌟</div>
      </div>
    `;
    shadow.appendChild(bubble);

    document.body.appendChild(widgetContainer);

    // Add UI Listeners
    canvas.addEventListener('click', toggleTasksBubble);
    shadow.getElementById('bubble-close-btn').addEventListener('click', closeTasksBubble);
    
    // Double click surprise zoomies
    canvas.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      bounceV = -9;
      catScaleTarget = 1.25;
      petT = 120; // 2 seconds of super happy winks
      triggerHeartBurst(8);
      playSynthSound('meow');
      setTimeout(() => playSynthSound('meow'), 120);
      setTimeout(() => catScaleTarget = 1.0, 400);
    });

    // Drag to spin Mochi
    canvas.addEventListener('mousedown', (e) => {
      isDragging = true;
      lastMouseX = e.clientX;
      bounceV = -3;
    });

    window.addEventListener('mouseup', () => {
      isDragging = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (isDragging) {
        const dx = e.clientX - lastMouseX;
        catRotTarget += dx * 0.04;
        lastMouseX = e.clientX;
      }
    });

    // Task checklist completion listener
    shadow.getElementById('bubble-tasks-list').addEventListener('click', (e) => {
      const taskItem = e.target.closest('.task-item');
      if (taskItem) {
        const id = parseInt(taskItem.getAttribute('data-id'));
        completeTask(id);
      }
    });

    // Start animation loop
    requestAnimationFrame(animate);
    updateWidgetTasks();
  }

  function unmountWidget() {
    if (widgetContainer) {
      widgetContainer.remove();
      widgetContainer = null;
      shadow = null;
      canvas = null;
      ctx = null;
    }
  }

  function toggleTasksBubble(e) {
    e.stopPropagation();
    playSynthSound('click');
    const bubble = shadow.getElementById('tasks-bubble');
    const showing = bubble.classList.toggle('show');
    
    // Trigger cat animations on click
    bounceV = -5;
    catScaleTarget = 1.15;
    petT = 50;
    setTimeout(() => catScaleTarget = 1.0, 200);
    
    if (showing && moodPct() > 50) {
      triggerHeartBurst(2);
    }
  }

  function closeTasksBubble(e) {
    e.stopPropagation();
    playSynthSound('click');
    shadow.getElementById('tasks-bubble').classList.remove('show');
  }

  function moodPct() {
    const pending = tasks.filter(t => !t.done).length;
    const total = tasks.length;
    if (!total) return 60;
    return Math.round(((total - pending) / total) * 100);
  }

  function getMoodState() {
    if (isSleeping) return 'sleeping';
    if (petT > 0) return 'happy';
    const total = tasks.length;
    const pending = tasks.filter(t => !t.done);
    if (total === 0) return 'content';
    
    const pct = moodPct();
    if (pct >= 85) return 'happy';
    if (pct >= 60) return 'content';
    if (pct >= 40) return 'neutral';
    return 'sad';
  }

  function updateWidgetTasks() {
    if (!shadow) return;
    const list = shadow.getElementById('bubble-tasks-list');
    const pending = tasks.filter(t => !t.done);
    
    if (!pending.length) {
      list.innerHTML = '<div class="empty-state">All tasks clear! 🎉</div>';
      return;
    }

    // Sort: High priority first
    const sorted = [...pending].sort((a,b) => {
      const priMap = {'high':0,'med':1,'low':2};
      return priMap[a.priority] - priMap[b.priority];
    });

    list.innerHTML = sorted.map(t => {
      return `
        <div class="task-item" data-id="${t.id}">
          <div class="task-checkbox"></div>
          <div class="task-text">${escapeHtml(t.text)}</div>
          <div class="priority-dot ${t.priority}"></div>
        </div>
      `;
    }).join('');
  }

  function completeTask(id) {
    const t = tasks.find(x => x.id === id);
    if (!t) return;
    t.done = true;
    
    // Trigger effects
    playSynthSound('meow');
    bounceV = -7;
    petT = 90;
    triggerHeartBurst(6);
    
    // Recalculate streak
    let streakCount = 0;
    let lastCompletionDate = null;
    
    chrome.storage.local.get(['taskzen_data'], (result) => {
      const data = result.taskzen_data || {};
      streakCount = data.streakCount || 0;
      lastCompletionDate = data.lastCompletionDate || null;
      
      const todayStr = getLocalDateString();
      if (!lastCompletionDate) {
        streakCount = 1;
        lastCompletionDate = todayStr;
      } else if (lastCompletionDate !== todayStr) {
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
      
      // Update and Save
      const updatedData = {
        ...data,
        tasks: tasks,
        streakCount: streakCount,
        lastCompletionDate: lastCompletionDate,
        lastSave: new Date().toISOString()
      };
      
      chrome.storage.local.set({ taskzen_data: updatedData }, () => {
        updateWidgetTasks();
      });
    });
  }

  // Draw loops
  function animate() {
    if (!widgetContainer || !canvas) return;
    
    catAnim++;
    if (petT > 0) petT--;

    // Sleep check
    if (Date.now() - lastUserInteractionTime > 15000) {
      if (!isSleeping) {
        isSleeping = true;
      }
    }
    
    if (isSleeping) {
      spawnZzz();
    }

    tailSwing = Math.sin(catAnim * 0.035) * 14;
    earWiggle = Math.sin(catAnim * 0.06) * 2.5;
    whiskerTwitch = Math.sin(catAnim * 0.1) * 0.6;
    breathing = catAnim * 0.025;
    headTilt = Math.sin(catAnim * 0.02) * 0.05;

    blinkT++;
    if (blinkT > 220) blinkState = 1;
    if (blinkT > 226) { blinkState = 0; blinkT = 0; }

    // Jump Physics
    bounceV += 0.5;
    bounceY += bounceV;
    if (bounceY > 0) {
      bounceY = 0;
      bounceV = 0;
    }

    catScale += (catScaleTarget - catScale) * 0.1;
    // Clamp scale
    if (catScale < 0.5) catScale = 0.5;
    if (catScale > 1.5) catScale = 1.5;

    // Rotation physics
    catRotY += (catRotTarget - catRotY) * 0.08;
    catRotTarget *= 0.97;
    if (catRotY > 0.8) catRotY = 0.8;
    if (catRotY < -0.8) catRotY = -0.8;

    if (!isDragging) {
      const idleRot = Math.sin(catAnim * 0.007) * 0.12;
      catRotY += (idleRot - catRotY) * 0.01;
    }

    drawCatScene();
    
    requestAnimationFrame(animate);
  }

  function drawCatScene() {
    ctx.clearRect(0, 0, 120, 120);
    const mood = getMoodState();
    
    // Center at (60, 80) and scale down to 50%
    ctx.save();
    ctx.translate(60, 75 + bounceY);
    ctx.scale(catScale * 0.45, catScale * 0.45);
    
    // Parameters
    const skewX = Math.sin(catRotY) * 0.15;
    const breath = Math.sin(breathing) * 2;
    const headBobAmt = Math.sin(breathing * 1.3) * 1.5;
    
    // Draw Platform Shadow
    const shadowScale = 1 - (bounceY / -30) * 0.3;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 60, 35 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 1. TAIL
    ctx.save();
    ctx.strokeStyle = '#6d28d9';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(14, 30);
    ctx.bezierCurveTo(24, 30 + tailSwing * 0.3, 32 + tailSwing * 0.6, 20 + tailSwing * 0.2, 36 + tailSwing, -8 + tailSwing * 0.3);
    ctx.stroke();
    ctx.restore();

    // 2. BACK LEGS
    ctx.fillStyle = '#5b21b6';
    ctx.beginPath();
    ctx.ellipse(-18, 42, 9, 13, -0.2, 0, Math.PI * 2);
    ctx.ellipse(18, 42, 9, 13, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // 3. BODY
    ctx.save();
    ctx.transform(1, 0, skewX, 1, 0, 0); // Apply skew rotation
    ctx.fillStyle = '#8b5cf6';
    ctx.beginPath();
    ctx.ellipse(0, 18 + breath, 28, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. FRONT LEGS
    ctx.save();
    ctx.transform(1, 0, skewX, 1, 0, 0); // Apply skew rotation
    ctx.fillStyle = '#6d28d9';
    ctx.beginPath();
    ctx.ellipse(-10, 48, 6, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(10, 48, 6, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 5. HEAD
    ctx.save();
    ctx.transform(1, 0, skewX * 0.6, 1, 0, 0); // Apply skew rotation
    ctx.translate(0, -42 + headBobAmt + breath * 0.3);
    
    // Head shape
    ctx.fillStyle = mood === 'sad' ? '#5b21b6' : '#8b5cf6';
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cheek fluffs
    ctx.beginPath();
    ctx.ellipse(-20, 5, 5, 8, 0.3, 0, Math.PI * 2);
    ctx.ellipse(20, 5, 5, 8, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Ears
    const ew = earWiggle;
    ctx.beginPath();
    ctx.moveTo(-18 + ew, -14);
    ctx.lineTo(-25 + ew, -32);
    ctx.lineTo(-8, -20);
    ctx.closePath();
    ctx.moveTo(18 - ew, -14);
    ctx.lineTo(25 - ew, -32);
    ctx.lineTo(8, -20);
    ctx.closePath();
    ctx.fill();

    // Inner ears
    ctx.fillStyle = 'rgba(255, 182, 193, 0.7)';
    ctx.beginPath();
    ctx.moveTo(-17 + ew, -15);
    ctx.lineTo(-22 + ew, -28);
    ctx.lineTo(-10, -19);
    ctx.closePath();
    ctx.moveTo(17 - ew, -15);
    ctx.lineTo(22 - ew, -28);
    ctx.lineTo(10, -19);
    ctx.closePath();
    ctx.fill();

    // Whiskers
    ctx.strokeStyle = 'rgba(200, 160, 255, 0.5)';
    ctx.lineWidth = 1;
    const wt = whiskerTwitch;
    for (let i = 0; i < 2; i++) {
      const yo = i * 6 - 3;
      ctx.beginPath();
      ctx.moveTo(-22, yo + wt);
      ctx.lineTo(-38, yo + wt * 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(22, yo - wt);
      ctx.lineTo(38, yo - wt * 1.5);
      ctx.stroke();
    }

    // FACE
    drawMochiFace(mood);

    // ACCESSORIES (Crown/Hat/Glasses)
    drawMochiAccessory();

    ctx.restore(); // end head
    ctx.restore(); // end center

    // Draw Float Particles (Zzz, hearts, etc.)
    drawParticles();
  }

  function drawMochiFace(mood) {
    if (isSleeping) {
      // Sleepy eyes (uu)
      ctx.strokeStyle = 'rgba(124, 58, 237, 0.8)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-8, 2, 2.5, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(8, 2, 2.5, 0, Math.PI);
      ctx.stroke();
      
      // Sleepy mouth
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 9, 1.5, 0, Math.PI);
      ctx.stroke();
      return;
    }

    // Eyes following cursor logic
    let pupilX = 0;
    let pupilY = 0;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const angle = Math.atan2(mouseY - cy, mouseX - cx);
      const dist = Math.min(2.0, Math.hypot(mouseX - cx, mouseY - cy) / 150);
      pupilX = Math.cos(angle) * dist;
      pupilY = Math.sin(angle) * dist;
    }

    if (mood === 'happy') {
      // Smiling ^ ^ eyes
      ctx.strokeStyle = '#1a0a2e';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-11, 4); ctx.lineTo(-8, 0); ctx.lineTo(-5, 4);
      ctx.moveTo(5, 4); ctx.lineTo(8, 0); ctx.lineTo(11, 4);
      ctx.stroke();
      
      // Happy cheeks
      ctx.fillStyle = 'rgba(255, 120, 180, 0.4)';
      ctx.beginPath();
      ctx.arc(-14, 6, 3.5, 0, Math.PI * 2);
      ctx.arc(14, 6, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Normal blinking eyes
      ctx.fillStyle = '#1a0a2e';
      if (blinkState === 0) {
        ctx.beginPath();
        ctx.arc(-8 + pupilX, 2 + pupilY, 2, 0, Math.PI * 2);
        ctx.arc(8 + pupilX, 2 + pupilY, 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Blink line
        ctx.strokeStyle = '#1a0a2e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-11, 2); ctx.lineTo(-5, 2);
        ctx.moveTo(5, 2); ctx.lineTo(11, 2);
        ctx.stroke();
      }
    }

    // Blush (always draw subtly)
    ctx.fillStyle = 'rgba(255,182,193,0.3)';
    ctx.beginPath();
    ctx.ellipse(-14, 6, 4, 2, 0, 0, Math.PI * 2);
    ctx.ellipse(14, 6, 4, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Smile mouth
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-1.5, 8, 2, 0, Math.PI);
    ctx.arc(1.5, 8, 2, 0, Math.PI);
    ctx.stroke();
  }

  function drawMochiAccessory() {
    const pct = moodPct();
    const total = tasks.length;

    if (total > 0 && pct >= 80) {
      // Gold Crown
      ctx.save();
      ctx.translate(0, -22);
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(-10, -6);
      ctx.lineTo(-4, -3);
      ctx.lineTo(0, -9);
      ctx.lineTo(4, -3);
      ctx.lineTo(10, -6);
      ctx.lineTo(8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (total > 0 && pct >= 40) {
      // Wizard Hat
      ctx.save();
      ctx.translate(0, -20);
      ctx.rotate(-0.1);
      ctx.fillStyle = '#3b0764';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      
      ctx.fillStyle = '#581c87';
      ctx.beginPath();
      ctx.moveTo(-7, -1);
      ctx.quadraticCurveTo(0, -1, 7, -1);
      ctx.lineTo(0, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      // Scholar Glasses
      ctx.save();
      ctx.translate(0, 2);
      ctx.strokeStyle = 'rgba(240, 171, 252, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-8, 1, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(8, 1, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-3.5, 1);
      ctx.lineTo(3.5, 1);
      ctx.stroke();
      ctx.restore();
    }
  }

  function spawnZzz() {
    if (catAnim % 65 === 0) {
      zzzs.push({
        x: 65,
        y: 40,
        vx: 0.15 + Math.random() * 0.25,
        vy: -0.4 - Math.random() * 0.3,
        size: 9 + Math.floor(Math.random() * 5),
        life: 1.0,
        text: Math.random() > 0.5 ? 'Z' : 'z'
      });
    }
  }

  function triggerHeartBurst(count) {
    for (let i = 0; i < count; i++) {
      hearts.push({
        x: 50 + Math.random() * 20,
        y: 55,
        vx: (Math.random() - 0.5) * 1.5,
        vy: -1.5 - Math.random() * 1.5,
        size: 10 + Math.floor(Math.random() * 8),
        life: 1.0
      });
    }
  }

  function drawParticles() {
    // Render Zzz
    zzzs = zzzs.filter(z => z.life > 0);
    zzzs.forEach(z => {
      z.x += z.vx;
      z.y += z.vy;
      z.life -= 0.012;
      ctx.save();
      ctx.globalAlpha = z.life * 0.8;
      ctx.font = 'bold ' + z.size + 'px sans-serif';
      ctx.fillStyle = '#a855f7';
      ctx.fillText(z.text, z.x, z.y);
      ctx.restore();
    });

    // Render Hearts
    hearts = hearts.filter(h => h.life > 0);
    hearts.forEach(h => {
      h.x += h.vx;
      h.y += h.vy;
      h.life -= 0.02;
      ctx.save();
      ctx.globalAlpha = h.life;
      ctx.font = h.size + 'px sans-serif';
      ctx.fillStyle = '#ff6b9d';
      ctx.fillText('❤', h.x, h.y);
      ctx.restore();
    });
  }

  // Audio synthesizer
  function playSynthSound(type) {
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      const now = audioCtx.currentTime;

      if (type === 'meow') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(380, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.14);
        gainNode.gain.setValueAtTime(0.05, now);
        gainNode.gain.linearRampToValueAtTime(0.001, now + 0.14);
        osc.start(now);
        osc.stop(now + 0.14);
      } else if (type === 'click') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(10, now + 0.05);
        gainNode.gain.setValueAtTime(0.04, now);
        gainNode.gain.linearRampToValueAtTime(0.001, now + 0.05);
        osc.start(now);
        osc.stop(now + 0.05);
      }
    } catch (e) {
      console.log('Audio synth error:', e);
    }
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
})();
