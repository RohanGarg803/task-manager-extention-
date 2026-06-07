window.onerror = function(msg, url, line, col, error) {
  alert("TaskZen Script Error: " + msg + "\nLine: " + line + ":" + col + "\nStack: " + (error ? error.stack : ""));
};

(function(){

  const canvas = document.getElementById('cat-canvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;

  let moodPct = 60;
  let tasks = [];
  let filter = 'all';
  let reminderTime = '20:00';
  let reminderFired = false;
  let selectedPriority = 'med';
  let streakCount = 0;
  let lastCompletionDate = null;
  let petT = 0;
  let catAnim = 0;
  let tailSwing = 0;
  let earWiggle = 0;
  let blinkT = 0;
  let blinkState = 0;
  let purring = false;
  let purrT = 0;
  let isDragging = false, lastMouseX = 0;
  let catRotY = 0, catRotTarget = 0;
  let bounceY = 0, bounceV = 0;
  let particles = [];
  let sadTears = [];
  let currentMoodState = 'content';
  let catScale = 1;
  let catScaleTarget = 1;
  let whiskerTwitch = 0;
  let floatingHearts = [];
  let stars = [];
  let breathing = 0;
  let consecutiveDone = 0;
  let lastMotivationTime = 0;
  let chatHistory = [];
  let tailAngle = 0;
  let headTilt = 0;
  let pawLift = 0;
  let eyeSize = 1;
  let glowPulse = 0;
  let accessoryFloat = 0;

  // Interactive sleeping / idle variables
  let lastUserInteractionTime = Date.now();
  let isSleeping = false;
  let zzzs = [];

  // ===== AUDIO SYNTHESIZER (Web Audio API) =====
  let audioCtx = null;
  function initAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
  }

  function playSynthSound(type) {
    try {
      initAudio();
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      const now = audioCtx.currentTime;

      if (type === 'click') {
        // Subtle clean click pop
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.exponentialRampToValueAtTime(10, now + 0.08);
        gainNode.gain.setValueAtTime(0.08, now);
        gainNode.gain.linearRampToValueAtTime(0.001, now + 0.08);
        osc.start(now);
        osc.stop(now + 0.08);
      } 
      else if (type === 'meow') {
        // Cute cat chirp/meow frequency sweep
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.quadraticRampToValueAtTime(950, now + 0.1);
        osc.frequency.quadraticRampToValueAtTime(800, now + 0.22);
        
        gainNode.gain.setValueAtTime(0.0, now);
        gainNode.gain.linearRampToValueAtTime(0.08, now + 0.04);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        
        osc.start(now);
        osc.stop(now + 0.22);
      } 
      else if (type === 'success') {
        // Delightful retro 8-bit major arpeggio chime (C5 -> E5 -> G5 -> C6)
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        notes.forEach((freq, idx) => {
          const oscNote = audioCtx.createOscillator();
          const gainNote = audioCtx.createGain();
          oscNote.connect(gainNote);
          gainNote.connect(audioCtx.destination);
          
          oscNote.type = 'sine';
          oscNote.frequency.setValueAtTime(freq, now + idx * 0.07);
          
          gainNote.gain.setValueAtTime(0.0, now);
          gainNote.gain.linearRampToValueAtTime(0.05, now + idx * 0.07 + 0.02);
          gainNote.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.22);
          
          oscNote.start(now + idx * 0.07);
          oscNote.stop(now + idx * 0.07 + 0.22);
        });
      } 
      else if (type === 'alert') {
        // Soft double-pulse electronic synth
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.setValueAtTime(880, now + 0.15);
        
        gainNode.gain.setValueAtTime(0.05, now);
        gainNode.gain.linearRampToValueAtTime(0.001, now + 0.12);
        
        gainNode.gain.setValueAtTime(0.05, now + 0.15);
        gainNode.gain.linearRampToValueAtTime(0.001, now + 0.27);
        
        osc.start(now);
        osc.stop(now + 0.3);
      }
    } catch (e) {
      console.log('Audio Context block or error:', e);
    }
  }

  function updateActivity() {
    lastUserInteractionTime = Date.now();
    if (isSleeping) {
      isSleeping = false;
      addChatBubble('bot', '*yawns and stretches* Meow! You woke me up! Let\'s do this! 🐾');
      playSynthSound('meow');
      updateBot();
    }
  }
  window.addEventListener('mousemove', updateActivity);
  window.addEventListener('keydown', updateActivity);
  canvas.addEventListener('mousedown', updateActivity);

  // ===== CHROME STORAGE SAVE/LOAD =====
  function loadData(){
    try{
      chrome.storage.local.get(['taskzen_data'], (result) => {
        const data = result.taskzen_data || {};
        tasks = data.tasks || [];
        reminderTime = data.reminderTime || '20:00';
        if(data.reminderDateTime){
          reminderDateTime = new Date(data.reminderDateTime);
          // Format for datetime-local input: YYYY-MM-DDTHH:MM
          const d = reminderDateTime;
          const isoStr = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')+'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
          const remindInput = document.getElementById('remind-datetime');
          if (remindInput) remindInput.value = isoStr;
        }
        moodPct = data.moodPct || 60;
        chatHistory = data.chatHistory || [];
        streakCount = data.streakCount || 0;
        lastCompletionDate = data.lastCompletionDate || null;
        
        // Trigger asynchronous initialization hook
        initDashboardAsync();
      });
    }catch(e){ 
      console.log('No saved data', e);
      initDashboardAsync();
    }
  }
  loadData();

  function saveData(){
    try{
      chrome.storage.local.set({
        taskzen_data: {
          tasks: tasks,
          reminderTime: reminderTime,
          reminderDateTime: reminderDateTime ? reminderDateTime.toISOString() : null,
          moodPct: moodPct,
          chatHistory: chatHistory,
          streakCount: streakCount,
          lastCompletionDate: lastCompletionDate,
          lastSave: new Date().toISOString()
        }
      }, () => {
        showSaveIndicator();
      });
    }catch(e){ console.log('Save failed', e); }
  }

  // ===== STREAK & GREETING & CHIP UTILITIES =====
  function getLocalDateString(date) {
    const d = date || new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function updateStreakUI() {
    const el = document.getElementById('streak-count');
    const flame = document.querySelector('.streak-flame');
    if (el) {
      el.textContent = streakCount;
    }
    if (flame) {
      if (streakCount > 0) {
        flame.style.filter = '';
        flame.style.animationPlayState = 'running';
        flame.style.opacity = '1';
      } else {
        flame.style.filter = 'grayscale(1) opacity(0.3)';
        flame.style.animationPlayState = 'paused';
      }
    }
  }

  function checkAndUpdateStreakLoad() {
    if (!lastCompletionDate) {
      streakCount = 0;
      updateStreakUI();
      return;
    }
    const todayStr = getLocalDateString();
    if (lastCompletionDate === todayStr) {
      updateStreakUI();
      return;
    }
    const lastDate = new Date(lastCompletionDate + 'T00:00:00');
    const todayDate = new Date(todayStr + 'T00:00:00');
    const diffTime = Math.abs(todayDate - lastDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays > 1) {
      streakCount = 0;
    }
    updateStreakUI();
  }

  function incrementStreak() {
    const todayStr = getLocalDateString();
    if (!lastCompletionDate) {
      streakCount = 1;
    } else if (lastCompletionDate === todayStr) {
      return;
    } else {
      const lastDate = new Date(lastCompletionDate + 'T00:00:00');
      const todayDate = new Date(todayStr + 'T00:00:00');
      const diffTime = Math.abs(todayDate - lastDate);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        streakCount++;
        if (streakCount === 3 || streakCount === 5 || streakCount % 10 === 0) {
          triggerStreakMilestone(streakCount);
        }
      } else {
        streakCount = 1;
      }
    }
    lastCompletionDate = todayStr;
    updateStreakUI();
    saveData();
  }

  function triggerStreakMilestone(count) {
    playSynthSound('success');
    spawnParticles(20, '#f0abfc');
    spawnFloatingHearts(8);
    spawnStars(8);
    const msgs = [
      `🐾 Nya~! Incredible! You've reached a ${count}-day streak! 🌟`,
      `🔥 Purrrr~! A ${count}-day streak! You are on fire, hooman!`,
      `⭐ Magnificent! ${count} days of consistency! Mochi is so proud! 😻`
    ];
    const msg = msgs[Math.floor(Math.random() * msgs.length)];
    addChatBubble('bot', msg);
    showMotivation('🔥 Streak Milestone!', msg);
  }

  function updateGreeting() {
    const titleEl = document.getElementById('greeting-title');
    if (titleEl) {
      const tod = getTimeOfDay();
      let greet = 'Good morning, <span>hooman!</span>';
      if (tod === 'midday') greet = 'Good day, <span>hooman!</span>';
      if (tod === 'afternoon') greet = 'Good afternoon, <span>hooman!</span>';
      if (tod === 'evening') greet = 'Good evening, <span>hooman!</span>';
      titleEl.innerHTML = greet;
    }
  }

  window.selectPriorityChip = function(pri, element) {
    selectedPriority = pri;
    document.querySelectorAll('.priority-chip').forEach(chip => {
      chip.classList.remove('active');
    });
    element.classList.add('active');
    playSynthSound('click');
  };

  function showSaveIndicator(){
    const ind = document.getElementById('save-indicator');
    ind.classList.add('show');
    setTimeout(() => ind.classList.remove('show'), 1500);
  }

  // ===== MOTIVATIONAL CONTENT =====
  const quotes = [
    "The secret of getting ahead is getting started. - Mark Twain",
    "Don't watch the clock; do what it does. Keep going. - Sam Levenson",
    "Start where you are. Use what you have. Do what you can. - Arthur Ashe",
    "Your future is created by what you do today, not tomorrow. - Robert Kiyosaki",
    "Small progress is still progress! 🌟",
    "You are doing amazing! Keep that momentum! ✨",
    "Every task completed is a step toward your goals! 🎯",
    "Believe you can and you are halfway there. - Theodore Roosevelt",
    "The only way to do great work is to love what you do. - Steve Jobs",
    "Success is the sum of small efforts repeated day in and day out. - Robert Collier",
    "You are not just completing tasks, you are building a better future! 🚀",
    "One task at a time, one day at a time. You have got this! 💪",
    "Progress, not perfection. Every step counts! 🐾",
    "Your dedication today creates your success tomorrow! ⭐",
    "Champions keep playing until they get it right. - Billie Jean King"
  ];

  const timeBasedMessages = {
    morning: [
      "Good morning! ☀️ Let's make today pawsome!",
      "Rise and shine! Mochi believes in you! 🌅",
      "New day, new opportunities! Let's crush it! 💪",
      "The morning is yours! Start with your most important task! 🎯"
    ],
    midday: [
      "Halfway through the day! You are doing great! 🌟",
      "Keep that momentum going! Mochi is proud! 😺",
      "Lunch break soon? Don't forget to hydrate! 💧",
      "You are making real progress! Keep it up! 🚀"
    ],
    afternoon: [
      "Afternoon energy! Let's finish strong! ⚡",
      "Almost there! Push through the afternoon slump! 💪",
      "Mochi sees your hard work! You are amazing! ⭐",
      "Stay focused! The finish line is in sight! 🏁"
    ],
    evening: [
      "Great work today! Time to wind down! 🌙",
      "You did your best today! Be proud! 🌟",
      "Tomorrow is a new day! Rest well! 😴",
      "Mochi gives you a gold star for today! ⭐"
    ]
  };

  function getTimeOfDay(){
    const hour = new Date().getHours();
    if(hour < 12) return 'morning';
    if(hour < 17) return 'midday';
    if(hour < 20) return 'afternoon';
    return 'evening';
  }

  function showMotivation(title, text){
    const popup = document.getElementById('motivation-popup');
    document.getElementById('m-title').textContent = title;
    document.getElementById('m-text').textContent = text;
    popup.classList.add('show');
    setTimeout(() => popup.classList.remove('show'), 8000);
  }

  window.closeMotivation = function(){
    document.getElementById('motivation-popup').classList.remove('show');
  };

  // ===== SMART REMINDERS =====
  function sendSmartReminder(){
    const now = new Date();
    const hour = now.getHours();
    const pending = tasks.filter(t => !t.done);
    const done = tasks.filter(t => t.done).length;
    const total = tasks.length;

    if(total === 0) return;

    if(hour === 9 && !reminderFired){
      const msg = timeBasedMessages.morning[Math.floor(Math.random()*timeBasedMessages.morning.length)];
      showNotif('🌅 Good Morning!', msg);
      addChatBubble('bot', msg);
      return;
    }

    if(hour === 13 && pending.length > 0){
      const msg = 'You have '+pending.length+' tasks left! '+timeBasedMessages.midday[Math.floor(Math.random()*timeBasedMessages.midday.length)];
      showNotif('⏰ Midday Check-in', msg);
      addChatBubble('bot', msg);
      return;
    }

    if(hour === 16 && pending.length > 0){
      const msg = timeBasedMessages.afternoon[Math.floor(Math.random()*timeBasedMessages.afternoon.length)];
      showNotif('⚡ Afternoon Push!', msg);
      addChatBubble('bot', msg);
      return;
    }

    if(done > 0 && done % 3 === 0 && done !== lastMotivationTime){
      lastMotivationTime = done;
      const quote = quotes[Math.floor(Math.random()*quotes.length)];
      showMotivation('🎉 Milestone!', quote);
      addChatBubble('bot', '*excited purr* '+quote);
      spawnParticles(10, '#f0abfc');
      return;
    }

    if(consecutiveDone >= 3){
      const msgs = [
        "🔥 Streak alert! You are on fire!",
        "🌟 Consistency is key! You are building great habits!",
        "⭐ Look at you go! Task after task!",
        "🎯 Focus mode activated! You are unstoppable!"
      ];
      const msg = msgs[Math.floor(Math.random()*msgs.length)];
      showMotivation('🔥 Streak!', msg);
      addChatBubble('bot', '*does victory dance* '+msg);
      spawnParticles(15, '#f0abfc');
      spawnFloatingHearts(5);
      consecutiveDone = 0;
      return;
    }
  }

  // ===== CAT INTERACTION =====
  canvas.addEventListener('mousedown', e=>{isDragging=true; lastMouseX=e.clientX; bounceV=-3;});
  window.addEventListener('mouseup', ()=>{isDragging=false;});
  window.addEventListener('mousemove', e=>{
    if(!isDragging) return;
    const dx = e.clientX - lastMouseX;
    catRotTarget += dx * 0.04;
    lastMouseX = e.clientX;
  });

  canvas.addEventListener('click', ()=>{
    updateActivity();
    bounceV = -6; // gentler bounce
    catScaleTarget = 1.1;
    petT = 60; // 1 second of happy expression!
    setTimeout(() => catScaleTarget = 1, 200);
    if(moodPct > 50){
      spawnParticles(8, '#c084fc');
      spawnFloatingHearts(3);
    }
    playSynthSound('meow');
    addChatBubble('bot', catChirp());
  });

  canvas.addEventListener('dblclick', ()=>{
    updateActivity();
    catScaleTarget = 1.2;
    bounceV = -10; // reduced from -15 to prevent flying off
    petT = 120; // 2 seconds of super happy expression!
    spawnParticles(15, '#f0abfc');
    spawnFloatingHearts(5);
    playSynthSound('meow');
    // Sweet delayed double chirp
    setTimeout(() => playSynthSound('meow'), 120);
    addChatBubble('bot', '*super excited zoomies* NYAA~! You found the secret double-tap! ✨');
    setTimeout(() => catScaleTarget = 1, 400);
  });

  function catChirp(){
    const ms = [
      'Meow! *purrs happily*',
      'Prrrr~ pet me more! 🐾',
      'Mrrrow! You are the best!',
      '*head bonks screen affectionately*',
      'Nya~ let us be productive together!',
      '*slow blink* I trust you, hooman!',
      '*kneads paws* Comfy~',
      'Mew! *does tiny spin*'
    ];
    return ms[Math.floor(Math.random()*ms.length)];
  }

  function spawnParticles(n, col){
    for(let i=0;i<n;i++){
      particles.push({
        x: W/2+20, y: H/2-10,
        vx: (Math.random()-0.5)*6,
        vy: -Math.random()*5-2,
        life: 1,
        col,
        size: Math.random()*4+2,
        rot: Math.random()*Math.PI*2,
        rotSpeed: (Math.random()-0.5)*0.2
      });
    }
  }

  function spawnFloatingHearts(n){
    for(let i=0;i<n;i++){
      floatingHearts.push({
        x: W/2 + (Math.random()-0.5)*40,
        y: H/2 - 20,
        vy: -1 - Math.random()*2,
        vx: (Math.random()-0.5)*1,
        life: 1,
        size: Math.random()*8+8
      });
    }
  }

  function spawnStars(n){
    for(let i=0;i<n;i++){
      stars.push({
        x: Math.random()*W,
        y: Math.random()*H,
        life: Math.random()*0.5+0.5,
        size: Math.random()*2+1,
        twinkle: Math.random()*Math.PI*2
      });
    }
  }

  function spawnTear(){
    sadTears.push({x: W/2+Math.random()*20-10+20, y: H/2+10, vy: 1.5+Math.random(), life: 1});
  }

  function spawnZzz() {
    if (zzzs.length < 3 && Math.random() < 0.02) {
      zzzs.push({
        x: W/2 + 25,
        y: H/2 - 40,
        vy: -0.6 - Math.random()*0.5,
        vx: (Math.random() - 0.5) * 0.4,
        size: 8 + Math.random()*6,
        life: 1,
        text: 'Z' + ('z'.repeat(Math.floor(Math.random()*2)))
      });
    }
  }

  function triggerConfetti() {
    const container = document.getElementById('app');
    const colors = ['#f472b6', '#a78bfa', '#38bdf8', '#fbbf24', '#34d399', '#f43f5e'];
    for (let i = 0; i < 40; i++) {
      const confetti = document.createElement('div');
      confetti.className = 'html-confetti';
      
      const size = Math.random() * 8 + 6;
      confetti.style.width = size + 'px';
      confetti.style.height = (Math.random() * 4 + size) + 'px';
      confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
      confetti.style.left = (Math.random() * 80 + 10) + '%';
      confetti.style.top = '0px';
      confetti.style.opacity = Math.random() * 0.7 + 0.3;
      
      const duration = Math.random() * 1.5 + 1.5;
      const delay = Math.random() * 0.3;
      const angle = Math.random() * 360;
      
      confetti.style.transform = `rotate(${angle}deg)`;
      confetti.style.setProperty('--fall-duration', duration + 's');
      confetti.style.setProperty('--fall-delay', delay + 's');
      confetti.style.setProperty('--drift', (Math.random() * 100 - 50) + 'px');
      
      container.appendChild(confetti);
      setTimeout(() => confetti.remove(), (duration + delay) * 1000);
    }
  }

  function getMoodState(){
    if(isSleeping) return 'sleeping';
    if(petT > 0) return 'happy';
    const done = tasks.filter(t=>t.done).length, total = tasks.length;
    const highPending = tasks.filter(t=>!t.done&&t.priority==='high').length;
    const overdue = tasks.filter(t=>!t.done&&t.deadline&&new Date(t.deadline)<new Date()).length;
    if(total===0) return 'content';
    if(overdue>=2) return 'sad';
    if(highPending>=2) return 'anxious';
    if(moodPct>=85) return 'happy';
    if(moodPct>=60) return 'content';
    if(moodPct>=40) return 'neutral';
    return 'sad';
  }

  function getMoodEmoji(mood){
    const emojis = {happy:'😸', content:'😊', neutral:'😐', sad:'😿', anxious:'😰', sleeping:'😴'};
    return emojis[mood] || '😊';
  }

  function getMoodAccessory(mood){
    const accs = {happy:'✨', content:'🌸', neutral:'💭', sad:'💧', anxious:'⚡', sleeping:'💤'};
    return accs[mood] || '✨';
  }

  function drawCat(t){
    ctx.clearRect(0,0,W,H);
    const mood = getMoodState();
    currentMoodState = mood;

    const cx = W/2, cy = H/2 + 20;
    const rot = catRotY;
    const by = bounceY;
    const sc = catScale;
    const breath = Math.sin(breathing)*2;
    const headBobAmt = Math.sin(breathing*1.3)*1.5;

    // Update glow
    const glowEl = document.getElementById('cat-glow');
    if(glowEl){
      glowEl.className = 'cat-glow '+mood;
    }

    // Update accessory
    const accEl = document.getElementById('cat-accessory');
    if(accEl){
      accEl.textContent = getMoodAccessory(mood);
    }

    ctx.save();
    ctx.translate(cx, cy+by);
    ctx.scale(sc, sc);

    const skewX = Math.sin(rot)*0.15;

    // ===== SHADOW =====
    const shadowScale = 1 - (by / -30) * 0.3;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 62, 35*shadowScale, 8*shadowScale, 0, 0, Math.PI*2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath();
    ctx.ellipse(0, 62, 45*shadowScale, 10*shadowScale, 0, 0, Math.PI*2);
    ctx.fill();

    // ===== AURA GLOW =====
    if(mood==='happy'||mood==='content'){
      const glowAlpha = 0.08 + Math.sin(t*0.04)*0.04;
      const glow = ctx.createRadialGradient(0,-10,10,0,-10,70);
      glow.addColorStop(0, 'rgba(192,132,252,'+glowAlpha+')');
      glow.addColorStop(0.5, 'rgba(168,85,247,'+(glowAlpha*0.5)+')');
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0,-10,70,0,Math.PI*2);
      ctx.fill();
    }
    if(mood==='anxious'){
      const glow = ctx.createRadialGradient(0,-10,10,0,-10,60);
      glow.addColorStop(0, 'rgba(248,113,113,0.06)');
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0,-10,60,0,Math.PI*2);
      ctx.fill();
    }

    // ===== TAIL (drawn behind body) =====
    function drawTail(){
      ctx.save();
      ctx.transform(1,0,skewX*0.8,1,0,0);
      const sw = tailSwing;
      const tailCurve = Math.sin(t*0.03)*8;

      // Tail shadow
      ctx.strokeStyle='rgba(0,0,0,0.2)';
      ctx.lineWidth=8;
      ctx.lineCap='round';
      ctx.beginPath();
      ctx.moveTo(-12,42);
      ctx.quadraticCurveTo(-45+sw, 65+tailCurve, -35+sw*1.5, 38);
      ctx.stroke();

      // Tail base
      ctx.strokeStyle='#6d28d9';
      ctx.lineWidth=7;
      ctx.beginPath();
      ctx.moveTo(-12,42);
      ctx.quadraticCurveTo(-45+sw, 65+tailCurve, -35+sw*1.5, 38);
      ctx.stroke();

      // Tail mid
      ctx.strokeStyle='#7c3aed';
      ctx.lineWidth=5;
      ctx.stroke();

      // Tail highlight
      ctx.strokeStyle='#a855f7';
      ctx.lineWidth=3;
      ctx.stroke();

      // Tail tip
      if(mood==='happy'){
        ctx.fillStyle='rgba(240,171,252,0.7)';
        ctx.beginPath();
        ctx.arc(-35+sw*1.5, 38, 5, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle='rgba(255,255,255,0.4)';
        ctx.beginPath();
        ctx.arc(-35+sw*1.5, 38, 2, 0, Math.PI*2);
        ctx.fill();
      }

      // Tail stripes
      ctx.strokeStyle='rgba(0,0,0,0.15)';
      ctx.lineWidth=2;
      for(let i=0; i<3; i++){
        const tPos = i/3;
        const tx = -12 + (-35+sw*1.5 - (-12))*tPos;
        const ty = 42 + (38 - 42)*tPos;
        ctx.beginPath();
        ctx.arc(tx, ty, 4, 0, Math.PI*2);
        ctx.stroke();
      }

      ctx.restore();
    }

    // ===== BACK LEGS =====
    function drawBackLegs(){
      ctx.save();
      ctx.transform(1,0,skewX,1,0,0);
      const stride = Math.sin(t*0.05)*2;

      // Left back leg
      ctx.fillStyle='#5b21b6';
      ctx.beginPath();
      ctx.ellipse(-18, 48+stride, 9, 12, 0.15, 0, Math.PI*2);
      ctx.fill();

      // Right back leg
      ctx.beginPath();
      ctx.ellipse(18, 48-stride, 9, 12, -0.15, 0, Math.PI*2);
      ctx.fill();

      // Back paws
      ctx.fillStyle='#4c1d95';
      ctx.beginPath();
      ctx.ellipse(-18, 55+stride, 8, 6, 0, 0, Math.PI*2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(18, 55-stride, 8, 6, 0, 0, Math.PI*2);
      ctx.fill();

      // Back paw pads
      ctx.fillStyle='rgba(255,180,220,0.35)';
      ctx.beginPath();
      ctx.ellipse(-18, 56+stride, 3, 2, 0, 0, Math.PI*2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(18, 56-stride, 3, 2, 0, 0, Math.PI*2);
      ctx.fill();

      ctx.restore();
    }

    // ===== BODY =====
    function drawBody(){
      ctx.save();
      ctx.transform(1, 0, skewX, 1, 0, 0);

      const bodyGrad = ctx.createLinearGradient(-30,-35,30,35);
      if(mood==='happy'||mood==='content'){
        bodyGrad.addColorStop(0,'#c084fc');
        bodyGrad.addColorStop(0.4,'#9b4dca');
        bodyGrad.addColorStop(0.8,'#7c3aed');
        bodyGrad.addColorStop(1,'#6d28d9');
      } else if(mood==='sad'){
        bodyGrad.addColorStop(0,'#8b7aa8');
        bodyGrad.addColorStop(0.5,'#5a4a7e');
        bodyGrad.addColorStop(1,'#3d2d5e');
      } else if(mood==='anxious'){
        bodyGrad.addColorStop(0,'#d87ca6');
        bodyGrad.addColorStop(0.5,'#b0528a');
        bodyGrad.addColorStop(1,'#8a3d6e');
      } else {
        bodyGrad.addColorStop(0,'#a78bfa');
        bodyGrad.addColorStop(0.5,'#8b5cf6');
        bodyGrad.addColorStop(1,'#6d28d9');
      }

      // Main body - more organic shape
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.ellipse(0, 18+breath, 28, 32, 0, 0, Math.PI*2);
      ctx.fill();

      // Body shading (left)
      const sideL = ctx.createLinearGradient(-30,0,0,0);
      sideL.addColorStop(0,'rgba(0,0,0,0.3)');
      sideL.addColorStop(0.6,'rgba(0,0,0,0.1)');
      sideL.addColorStop(1,'transparent');
      ctx.fillStyle = sideL;
      ctx.beginPath();
      ctx.ellipse(0,18+breath,28,32,0,0,Math.PI*2);
      ctx.fill();

      // Body highlight (right)
      const sideR = ctx.createLinearGradient(0,0,30,0);
      sideR.addColorStop(0,'transparent');
      sideR.addColorStop(0.5,'rgba(255,255,255,0.08)');
      sideR.addColorStop(1,'rgba(255,255,255,0.15)');
      ctx.fillStyle = sideR;
      ctx.beginPath();
      ctx.ellipse(0,18+breath,28,32,0,0,Math.PI*2);
      ctx.fill();

      // Belly patch (lighter)
      ctx.fillStyle = 'rgba(220,180,255,0.2)';
      ctx.beginPath();
      ctx.ellipse(-6, 10+breath, 16, 18, -0.15, 0, Math.PI*2);
      ctx.fill();

      // Body stripes (subtle)
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 2;
      for(let i=-1; i<=1; i++){
        ctx.beginPath();
        ctx.moveTo(-18+i*6, -5+breath);
        ctx.quadraticCurveTo(-12+i*6, 15+breath, -8+i*6, 30+breath);
        ctx.stroke();
      }

      // Chest fur detail
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.lineWidth = 1;
      for(let i=0; i<3; i++){
        ctx.beginPath();
        ctx.moveTo(-8+i*8, 0+breath);
        ctx.lineTo(-6+i*8, 8+breath);
        ctx.stroke();
      }

      ctx.restore();
    }

    // ===== FRONT LEGS =====
    function drawFrontLegs(){
      ctx.save();
      ctx.transform(1,0,skewX,1,0,0);
      const stride = Math.sin(t*0.05)*1.5;

      // Left front leg
      ctx.fillStyle='#6d28d9';
      ctx.beginPath();
      ctx.ellipse(-12, 50+stride, 7, 11, 0.1, 0, Math.PI*2);
      ctx.fill();

      // Right front leg
      ctx.beginPath();
      ctx.ellipse(12, 50-stride, 7, 11, -0.1, 0, Math.PI*2);
      ctx.fill();

      // Front paws
      ctx.fillStyle='#5b21b6';
      ctx.beginPath();
      ctx.ellipse(-12, 56+stride, 7, 5, 0, 0, Math.PI*2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(12, 56-stride, 7, 5, 0, 0, Math.PI*2);
      ctx.fill();

      // Front paw pads (detailed)
      ctx.fillStyle='rgba(255,180,220,0.4)';
      // Main pad
      ctx.beginPath();
      ctx.ellipse(-12, 57+stride, 3, 2, 0, 0, Math.PI*2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(12, 57-stride, 3, 2, 0, 0, Math.PI*2);
      ctx.fill();
      // Toe beans
      ctx.fillStyle='rgba(255,180,220,0.5)';
      for(let i=-1; i<=1; i++){
        ctx.beginPath();
        ctx.arc(-12+i*2.5, 55+stride, 1.2, 0, Math.PI*2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(12+i*2.5, 55-stride, 1.2, 0, Math.PI*2);
        ctx.fill();
      }

      ctx.restore();
    }

    // ===== HEAD =====
    function drawHead(){
      ctx.save();
      ctx.transform(1,0,skewX*0.6,1,0,0);
      ctx.translate(0,-45+headBobAmt+breath*0.3);

      const headGrad = ctx.createRadialGradient(-5,-5,3,0,0,26);
      if(mood==='happy'||mood==='content'){
        headGrad.addColorStop(0,'#e0aaff');
        headGrad.addColorStop(0.5,'#c77dff');
        headGrad.addColorStop(0.8,'#9d4edd');
        headGrad.addColorStop(1,'#7c3aed');
      } else if(mood==='sad'){
        headGrad.addColorStop(0,'#a89bc4');
        headGrad.addColorStop(0.5,'#7a6a9e');
        headGrad.addColorStop(1,'#4a3a6e');
      } else if(mood==='anxious'){
        headGrad.addColorStop(0,'#e8a0cc');
        headGrad.addColorStop(0.5,'#c77da8');
        headGrad.addColorStop(1,'#a34d7a');
      } else {
        headGrad.addColorStop(0,'#c4a0f0');
        headGrad.addColorStop(0.5,'#a78bfa');
        headGrad.addColorStop(1,'#8b5cf6');
      }

      // Main head shape - slightly more organic
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.ellipse(0,0,24,21,0,0,Math.PI*2);
      ctx.fill();

      // Forehead highlight
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.ellipse(-6,-8,12,9,-.3,0,Math.PI*2);
      ctx.fill();

      // Cheek fluff (left)
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.ellipse(-20,5,6,8,0.3,0,Math.PI*2);
      ctx.fill();
      // Cheek fluff (right)
      ctx.beginPath();
      ctx.ellipse(20,5,6,8,-0.3,0,Math.PI*2);
      ctx.fill();

      const ew = earWiggle;

      // LEFT EAR
      ctx.save();
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.moveTo(-18+ew,-14);
      ctx.lineTo(-26+ew,-32);
      ctx.lineTo(-8,-20);
      ctx.closePath();
      ctx.fill();
      // Inner ear
      ctx.fillStyle='rgba(255,180,220,0.6)';
      ctx.beginPath();
      ctx.moveTo(-17+ew,-15);
      ctx.lineTo(-23+ew,-28);
      ctx.lineTo(-10,-19);
      ctx.closePath();
      ctx.fill();
      // Ear highlight
      ctx.fillStyle='rgba(255,255,255,0.15)';
      ctx.beginPath();
      ctx.moveTo(-16+ew,-16);
      ctx.lineTo(-20+ew,-24);
      ctx.lineTo(-12,-20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // RIGHT EAR
      ctx.save();
      ctx.fillStyle = headGrad;
      ctx.beginPath();
      ctx.moveTo(18-ew,-14);
      ctx.lineTo(26-ew,-32);
      ctx.lineTo(8,-20);
      ctx.closePath();
      ctx.fill();
      // Inner ear
      ctx.fillStyle='rgba(255,180,220,0.6)';
      ctx.beginPath();
      ctx.moveTo(17-ew,-15);
      ctx.lineTo(23-ew,-28);
      ctx.lineTo(10,-19);
      ctx.closePath();
      ctx.fill();
      // Ear highlight
      ctx.fillStyle='rgba(255,255,255,0.15)';
      ctx.beginPath();
      ctx.moveTo(16-ew,-16);
      ctx.lineTo(20-ew,-24);
      ctx.lineTo(12,-20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      drawFace(mood);

      // WHISKERS (improved)
      ctx.strokeStyle='rgba(200,160,255,0.6)';
      ctx.lineWidth=0.9;
      const wt = whiskerTwitch;
      for(let i=0;i<3;i++){
        const yo = i*5-5;
        // Left whiskers
        ctx.beginPath();
        ctx.moveTo(-24+skewX*2,yo+wt);
        ctx.quadraticCurveTo(-35, yo-2+wt, -42, yo+wt*2);
        ctx.stroke();
        // Right whiskers
        ctx.beginPath();
        ctx.moveTo(24-skewX*2,yo-wt);
        ctx.quadraticCurveTo(35, yo-2-wt, 42, yo-wt*2);
        ctx.stroke();
      }

      // Chin
      ctx.fillStyle='rgba(255,200,220,0.3)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 8, 4, 0, 0, Math.PI*2);
      ctx.fill();

      // Accessories based on completion percentage
      const totalTasks = tasks.length;
      const doneTasks = tasks.filter(x=>x.done).length;
      const pctTasks = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
      if (totalTasks > 0 && pctTasks >= 80) {
        // Glow Crown
        ctx.save();
        ctx.translate(0, -22);
        
        // Draw crown base
        ctx.fillStyle = 'rgba(251, 191, 36, 0.95)';
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 1.5;
        ctx.shadowColor = 'rgba(251, 191, 36, 0.8)';
        ctx.shadowBlur = 10;
        
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-12, -8);
        ctx.lineTo(-5, -4);
        ctx.lineTo(0, -12); // peak
        ctx.lineTo(5, -4);
        ctx.lineTo(12, -8);
        ctx.lineTo(10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        // Jewels
        ctx.fillStyle = '#ef4444'; // Red gem
        ctx.beginPath();
        ctx.arc(0, -12, 1.8, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle = '#3b82f6'; // Blue gem
        ctx.beginPath();
        ctx.arc(-12, -8, 1.2, 0, Math.PI*2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(12, -8, 1.2, 0, Math.PI*2);
        ctx.fill();
        
        ctx.restore();
      } else if (totalTasks > 0 && pctTasks >= 40) {
        // Wizard Hat
        ctx.save();
        ctx.translate(0, -20);
        ctx.rotate(-0.1);
        
        // Hat brim
        ctx.fillStyle = '#3b0764';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 15, 3.5, 0, 0, Math.PI*2);
        ctx.fill();
        ctx.stroke();
        
        // Hat cone
        const hatGrad = ctx.createLinearGradient(0, 0, 0, -18);
        hatGrad.addColorStop(0, '#581c87');
        hatGrad.addColorStop(1, '#1e1b4b');
        ctx.fillStyle = hatGrad;
        
        ctx.beginPath();
        ctx.moveTo(-10, -1);
        ctx.quadraticCurveTo(0, -2, 10, -1);
        ctx.lineTo(1, -20);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        
        // Golden star on hat
        ctx.fillStyle = '#fbbf24';
        ctx.shadowColor = '#fbbf24';
        ctx.shadowBlur = 4;
        ctx.beginPath();
        ctx.arc(0, -10, 2, 0, Math.PI*2);
        ctx.fill();
        
        ctx.restore();
      } else {
        // Scholar Glasses
        ctx.save();
        ctx.translate(0, 2);
        ctx.strokeStyle = 'rgba(240, 171, 252, 0.85)';
        ctx.lineWidth = 2;
        ctx.shadowColor = 'rgba(240, 171, 252, 0.4)';
        ctx.shadowBlur = 3;
        
        // Left lens
        ctx.beginPath();
        ctx.arc(-8, 1, 5, 0, Math.PI*2);
        ctx.stroke();
        // Right lens
        ctx.beginPath();
        ctx.arc(8, 1, 5, 0, Math.PI*2);
        ctx.stroke();
        // Bridge
        ctx.beginPath();
        ctx.moveTo(-3, 1);
        ctx.quadraticCurveTo(0, -1, 3, 1);
        ctx.stroke();
        
        ctx.restore();
      }

      ctx.restore();
    }

    // ===== FACE =====
    function drawFace(mood){
      const blink = blinkState===1;
      const eyeW = eyeSize;

      ctx.save();
      if (isSleeping) {
        // Sleepy curved closed eyes (uu)
        ctx.strokeStyle = 'rgba(124, 58, 237, 0.75)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-8, 2, 2.5, 0, Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(8, 2, 2.5, 0, Math.PI);
        ctx.stroke();
        
        // Peaceful mouth
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 10, 1.5, 0, Math.PI);
        ctx.stroke();
        
        ctx.restore();
        return;
      }

      if(mood==='sad'){
        // Tear-filled eyes with droop
        ctx.fillStyle='rgba(150,200,255,0.7)';
        ctx.beginPath();
        ctx.ellipse(-8,3,4,3.5,0.1,0,Math.PI*2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(8,3,4,3.5,-0.1,0,Math.PI*2);
        ctx.fill();

        ctx.fillStyle='#1a0a2e';
        if(!blink){
          ctx.beginPath();
          ctx.ellipse(-8,3,2,1.8,0.1,0,Math.PI*2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(8,3,2,1.8,-0.1,0,Math.PI*2);
          ctx.fill();
        } else {
          ctx.fillStyle='rgba(150,200,255,0.7)';
          ctx.fillRect(-11,2,7,1.5);
          ctx.fillRect(5,2,7,1.5);
        }

        // Sad eyebrows
        ctx.strokeStyle='rgba(100,80,140,0.5)';
        ctx.lineWidth=1.5;
        ctx.beginPath();
        ctx.moveTo(-12,-3);
        ctx.lineTo(-4,-1);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(12,-3);
        ctx.lineTo(4,-1);
        ctx.stroke();

        // Sad mouth
        ctx.strokeStyle='rgba(255,255,255,0.8)';
        ctx.lineWidth=1.5;
        ctx.beginPath();
        ctx.arc(-10,12,5,0.2,Math.PI-0.2);
        ctx.stroke();

        // Nose
        ctx.fillStyle='#c084fc';
        ctx.beginPath();
        ctx.moveTo(0,8);
        ctx.lineTo(-3,11);
        ctx.lineTo(0,12);
        ctx.lineTo(3,11);
        ctx.closePath();
        ctx.fill();

        // Tear drops
        ctx.fillStyle='rgba(150,200,255,0.8)';
        ctx.beginPath();
        ctx.arc(-12,8,2,0,Math.PI*2);
        ctx.fill();

      } else if(mood==='anxious'){
        // Wide worried eyes
        ctx.fillStyle='rgba(255,200,200,0.8)';
        ctx.beginPath();
        ctx.ellipse(-8,2,4.5,4,0,0,Math.PI*2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(8,2,4.5,4,0,0,Math.PI*2);
        ctx.fill();

        ctx.fillStyle='#1a0a2e';
        if(!blink){
          ctx.beginPath();
          ctx.arc(-8,1,2.5,0,Math.PI*2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(8,1,2.5,0,Math.PI*2);
          ctx.fill();
          // Tiny pupils
          ctx.fillStyle='rgba(255,255,255,0.3)';
          ctx.beginPath();
          ctx.arc(-8.5,0.5,0.8,0,Math.PI*2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(7.5,0.5,0.8,0,Math.PI*2);
          ctx.fill();
        } else {
          ctx.fillStyle='rgba(255,200,200,0.8)';
          ctx.fillRect(-11,1,7,1.5);
          ctx.fillRect(5,1,7,1.5);
        }

        // Worried eyebrows
        ctx.strokeStyle='rgba(200,100,100,0.5)';
        ctx.lineWidth=1.5;
        ctx.beginPath();
        ctx.moveTo(-12,-4);
        ctx.lineTo(-4,-2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(12,-4);
        ctx.lineTo(4,-2);
        ctx.stroke();

        // Tight mouth
        ctx.strokeStyle='rgba(255,255,255,0.8)';
        ctx.lineWidth=1.5;
        ctx.beginPath();
        ctx.moveTo(-4,13);
        ctx.lineTo(4,13);
        ctx.stroke();

        // Sweat drops
        ctx.fillStyle='rgba(150,200,255,0.6)';
        ctx.beginPath();
        ctx.arc(-15,-5,2.5,0,Math.PI*2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(15,-5,2,0,Math.PI*2);
        ctx.fill();

      } else if(mood==='happy'){
        // Sparkly happy eyes
        ctx.fillStyle='rgba(240,210,255,0.9)';
        ctx.beginPath();
        ctx.ellipse(-8,2,4,4,0,0,Math.PI*2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(8,2,4,4,0,0,Math.PI*2);
        ctx.fill();

        ctx.fillStyle='#1a0a2e';
        if(!blink && petT === 0){
          // Large pupils
          ctx.beginPath();
          ctx.arc(-8,2,2.5,0,Math.PI*2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(8,2,2.5,0,Math.PI*2);
          ctx.fill();

          // Eye shines
          ctx.fillStyle='rgba(255,255,255,0.95)';
          ctx.beginPath();
          ctx.arc(-7,1,1.2,0,Math.PI*2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(9,1,1.2,0,Math.PI*2);
          ctx.fill();

          // Extra sparkles
          ctx.fillStyle='rgba(255,255,255,0.8)';
          ctx.beginPath();
          ctx.arc(-10,0,0.8,0,Math.PI*2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(6,0,0.8,0,Math.PI*2);
          ctx.fill();
        } else {
          // Happy closed eyes (^)
          ctx.strokeStyle='#4a1e8a';
          ctx.lineWidth=2;
          ctx.beginPath();
          ctx.moveTo(-11,2);
          ctx.lineTo(-8,-1);
          ctx.lineTo(-5,2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(5,2);
          ctx.lineTo(8,-1);
          ctx.lineTo(11,2);
          ctx.stroke();
        }

        // Happy raised eyebrows
        ctx.strokeStyle='rgba(255,255,255,0.6)';
        ctx.lineWidth=1.5;
        ctx.beginPath();
        ctx.moveTo(-12,-5);
        ctx.quadraticCurveTo(-8,-8,-4,-5);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(4,-5);
        ctx.quadraticCurveTo(8,-8,12,-5);
        ctx.stroke();

        // Big smile
        ctx.strokeStyle='rgba(255,255,255,0.9)';
        ctx.lineWidth=2;
        ctx.beginPath();
        ctx.arc(-10,10,5,Math.PI+0.2,-0.2);
        ctx.stroke();
        ctx.fillStyle='rgba(255,180,220,0.3)';
        ctx.beginPath();
        ctx.arc(-10,10,5,Math.PI+0.2,-0.2);
        ctx.lineTo(-10,10);
        ctx.closePath();
        ctx.fill();

        // Nose
        ctx.fillStyle='#ffb5e8';
        ctx.beginPath();
        ctx.moveTo(0,7);
        ctx.lineTo(-3,10);
        ctx.lineTo(0,11);
        ctx.lineTo(3,10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle='rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.arc(-1,8,1,0,Math.PI*2);
        ctx.fill();

        // Blush
        ctx.fillStyle='rgba(255,150,200,0.35)';
        ctx.beginPath();
        ctx.ellipse(-14,6,5,3,0,0,Math.PI*2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(14,6,5,3,0,0,Math.PI*2);
        ctx.fill();

      } else {
        // Normal eyes
        ctx.fillStyle='rgba(210,190,255,0.85)';
        ctx.beginPath();
        ctx.ellipse(-8,2,3.8,3.5,0,0,Math.PI*2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(8,2,3.8,3.5,0,0,Math.PI*2);
        ctx.fill();

        ctx.fillStyle='#1a0a2e';
        if(!blink){
          ctx.beginPath();
          ctx.arc(-8,2,2,0,Math.PI*2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(8,2,2,0,Math.PI*2);
          ctx.fill();

          ctx.fillStyle='rgba(255,255,255,0.9)';
          ctx.beginPath();
          ctx.arc(-7,1,0.8,0,Math.PI*2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(9,1,0.8,0,Math.PI*2);
          ctx.fill();
        } else {
          ctx.strokeStyle='#4a1e8a';
          ctx.lineWidth=2;
          ctx.beginPath();
          ctx.arc(-8,2,2.5,Math.PI,0);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(8,2,2.5,Math.PI,0);
          ctx.stroke();
        }

        // Neutral eyebrows
        ctx.strokeStyle='rgba(180,160,220,0.4)';
        ctx.lineWidth=1.2;
        ctx.beginPath();
        ctx.moveTo(-12,-4);
        ctx.lineTo(-4,-3);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(12,-4);
        ctx.lineTo(4,-3);
        ctx.stroke();

        // Gentle smile
        ctx.strokeStyle='rgba(255,255,255,0.8)';
        ctx.lineWidth=1.5;
        ctx.beginPath();
        ctx.arc(-10,11,4,0.2,Math.PI-0.2);
        ctx.stroke();

        // Nose
        ctx.fillStyle='#c084fc';
        ctx.beginPath();
        ctx.moveTo(0,8);
        ctx.lineTo(-2.5,11);
        ctx.lineTo(0,12);
        ctx.lineTo(2.5,11);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // ===== PURR EFFECTS =====
    function drawPurr(){
      if(!purring) return;
      const alpha = (Math.sin(purrT*0.2)*0.5+0.5)*0.7;
      ctx.save();
      ctx.font='bold 11px sans-serif';
      ctx.fillStyle='rgba(192,132,252,'+alpha+')';
      ctx.fillText('♪ purr', 28, -40);
      ctx.fillStyle='rgba(240,171,252,'+(alpha*0.7)+')';
      ctx.fillText('♪', 40, -45+Math.sin(t*0.1)*4);
      ctx.fillStyle='rgba(200,160,255,'+(alpha*0.5)+')';
      ctx.fillText('~', 50, -38+Math.sin(t*0.15)*3);
      ctx.restore();
    }

    // ===== DRAW ORDER =====
    drawTail();
    drawBackLegs();
    drawBody();
    drawFrontLegs();
    drawHead();
    drawPurr();
    ctx.restore();

    // ===== PARTICLES =====
    particles = particles.filter(p=>p.life>0);
    particles.forEach(p=>{
      p.x+=p.vx; p.y+=p.vy; p.vy+=0.15; p.life-=0.04; p.rot+=p.rotSpeed;
      ctx.save();
      ctx.globalAlpha=p.life;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle=p.col;
      ctx.beginPath();
      ctx.moveTo(0, -p.size);
      ctx.lineTo(p.size*0.6, 0);
      ctx.lineTo(0, p.size);
      ctx.lineTo(-p.size*0.6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    // ===== FLOATING HEARTS =====
    floatingHearts = floatingHearts.filter(h=>h.life>0);
    floatingHearts.forEach(h=>{
      h.y+=h.vy; h.x+=h.vx; h.life-=0.02;
      ctx.save();
      ctx.globalAlpha=h.life;
      ctx.font=h.size+'px sans-serif';
      ctx.fillStyle='#ff6b9d';
      ctx.fillText('❤', h.x, h.y);
      ctx.restore();
    });

    // ===== BACKGROUND STARS =====
    stars = stars.filter(s=>s.life>0);
    stars.forEach(s=>{
      s.twinkle += 0.05;
      ctx.save();
      ctx.globalAlpha = s.life * (0.5 + Math.sin(s.twinkle)*0.5);
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI*2);
      ctx.fill();
      ctx.restore();
    });
    if(stars.length < 6) spawnStars(1);

    // ===== TEARS WHEN SAD =====
    if(mood==='sad'){
      sadTears = sadTears.filter(p=>p.life>0);
      sadTears.forEach(p=>{
        p.y+=p.vy; p.life-=0.025;
        ctx.save();
        ctx.globalAlpha=p.life*0.7;
        ctx.fillStyle='#93c5fd';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle='rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.arc(p.x-0.5, p.y-0.5, 1, 0, Math.PI*2);
        ctx.fill();
        ctx.restore();
      });
    }

    // ===== ZZZ PARTICLES WHEN SLEEPING =====
    if(isSleeping){
      zzzs = zzzs.filter(z=>z.life>0);
      zzzs.forEach(z=>{
        z.y += z.vy; z.x += z.vx; z.life -= 0.012;
        ctx.save();
        ctx.globalAlpha = z.life * 0.8;
        ctx.font = 'bold ' + z.size + 'px sans-serif';
        ctx.fillStyle = '#c084fc';
        ctx.fillText(z.text, z.x, z.y);
        ctx.restore();
      });
    } else {
      zzzs = [];
    }
  }

  let lastT = 0;
  function animate(ts){
    const dt = ts-lastT; lastT=ts;
    catAnim++;
    if(petT > 0) petT--;
    
    // Inactivity check for sleeping state
    if (Date.now() - lastUserInteractionTime > 15000) {
      if (!isSleeping) {
        isSleeping = true;
        updateBot();
      }
    }
    if (isSleeping) {
      spawnZzz();
    }

    tailSwing = Math.sin(catAnim*0.035)*14;
    earWiggle = Math.sin(catAnim*0.06)*2.5;
    whiskerTwitch = Math.sin(catAnim*0.1)*0.6;
    breathing = catAnim*0.025;
    headTilt = Math.sin(catAnim*0.02)*0.05;
    accessoryFloat = Math.sin(catAnim*0.03)*3;
    glowPulse = Math.sin(catAnim*0.04)*0.05;

    blinkT++;
    if(blinkT>200){blinkState=1;}
    if(blinkT>206){blinkState=0;blinkT=0;}

    if(currentMoodState==='happy') purring=true;
    else if(catAnim%140===0) purring=false;
    if(purring) purrT++;

    // FIXED BOUNCE PHYSICS - prevent cat from flying away
    bounceV += 0.6; // gentler gravity
    bounceY += bounceV;

    // Hard floor collision
    if(bounceY > 0){
      bounceY = 0;
      bounceV *= -0.35; // dampened bounce
      if(Math.abs(bounceV) < 0.5) bounceV = 0; // stop micro-bouncing
    }

    // Ceiling/ceiling check - prevent going too high
    if(bounceY < -80){
      bounceY = -80;
      bounceV = Math.abs(bounceV) * 0.3; // push down gently
    }

    catScale += (catScaleTarget - catScale)*0.1;
    // Clamp scale
    if(catScale < 0.5) catScale = 0.5;
    if(catScale > 1.5) catScale = 1.5;

    if(currentMoodState==='sad' && catAnim%50===0) spawnTear();

    catRotY += (catRotTarget - catRotY)*0.08;
    catRotTarget *= 0.97;
    // Clamp rotation
    if(catRotY > 0.8) catRotY = 0.8;
    if(catRotY < -0.8) catRotY = -0.8;

    if(!isDragging){
      const idleRot = Math.sin(catAnim*0.007)*0.12;
      catRotY += (idleRot - catRotY)*0.01;
    }

    drawCat(catAnim);
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);

  function calcMood(){
    if(!tasks.length){moodPct=60;return;}
    const done = tasks.filter(t=>t.done).length;
    const highPending = tasks.filter(t=>!t.done&&t.priority==='high').length;
    const overdue = tasks.filter(t=>!t.done&&t.deadline&&new Date(t.deadline)<new Date()).length;
    moodPct = Math.max(5, Math.min(100, 
      (done/tasks.length)*100 - highPending*8 - overdue*12 + 20
    ));
  }

  function updateBot(){
    document.getElementById('mood-fill').style.width = Math.round(moodPct)+'%';
    document.getElementById('mood-pct').textContent = Math.round(moodPct)+'%';
    const mood = getMoodState();
    document.getElementById('cat-mood-emoji').textContent = getMoodEmoji(mood);
    const done = tasks.filter(t=>t.done).length, total = tasks.length;
    const highP = tasks.filter(t=>!t.done&&t.priority==='high').length;
    const overdue = tasks.filter(t=>!t.done&&t.deadline&&new Date(t.deadline)<new Date()).length;
    let status;
    if(isSleeping) status = '😴 Mochi is sleeping... (move mouse or press any key to wake her up! 🐾)';
    else if(!total) status = 'Meow! Ready to help you conquer today! 🐾';
    else if(overdue>0) status = '😿 '+overdue+' task'+(overdue>1?'s':'')+' overdue! Let us fix that!';
    else if(highP>0) status = '⚡ '+highP+' urgent task'+(highP>1?'s':'')+' meowing for attention!';
    else if(done===total) status = '🎉 ALL DONE! You are paw-some! *happy spin*';
    else status = '✨ '+done+'/'+total+' done. Keep going, I believe in you!';
    document.getElementById('bot-status').textContent = status;
    if(done===total && total>0){
      spawnParticles(12,'#f0abfc');
      spawnFloatingHearts(5);
    }
  }

  function updateStats(){
    document.getElementById('s-high').textContent = tasks.filter(t=>!t.done&&t.priority==='high').length;
    document.getElementById('s-med').textContent = tasks.filter(t=>!t.done&&t.priority==='med').length;
    document.getElementById('s-done').textContent = tasks.filter(t=>t.done).length;
    updateProductivity();
  }

  function updateProductivity(){
    const total = tasks.length;
    const done = tasks.filter(t=>t.done).length;
    
    const scoreEl = document.getElementById('prod-score');
    if (scoreEl) {
      scoreEl.textContent = done;
    }
    
    const pct = total ? Math.round((done / total) * 100) : 0;
    const fillRing = document.getElementById('prod-gauge-fill');
    if(fillRing){
      const radius = 40;
      const circumference = 2 * Math.PI * radius;
      const offset = circumference - (pct / 100) * circumference;
      fillRing.style.strokeDashoffset = offset;
    }
  }

  function escHtml(s){const d=document.createElement('div');d.textContent=s;return d.innerHTML;}

  function getTimeRemaining(deadline){
    if(!deadline) return null;
    const now = new Date();
    const end = new Date(deadline);
    const diff = end - now;
    const days = Math.floor(diff / (1000*60*60*24));
    const hours = Math.floor((diff % (1000*60*60*24)) / (1000*60*60));
    if(diff < 0) return {text: 'Overdue!', cls: 'countdown-urgent', overdue: true};
    if(days === 0) return {text: hours+'h left', cls: hours < 3 ? 'countdown-urgent' : 'countdown-soon', overdue: false};
    return {text: days+'d '+hours+'h left', cls: days < 2 ? 'countdown-soon' : 'countdown-ok', overdue: false};
  }

  window.addTask = function(){
    const inp = document.getElementById('task-input');
    const text = inp.value.trim();
    if(!text) return;
    const priority = selectedPriority;
    const deadline = document.getElementById('deadline-input').value;
    tasks.push({
      id: Date.now(),
      text: text,
      priority: priority,
      done: false,
      deadline: deadline || null,
      created: new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
    });
    inp.value = '';
    const deadlineInput = document.getElementById('deadline-input');
    if (deadlineInput) deadlineInput.value = '';
    
    // Reset priority to medium
    selectedPriority = 'med';
    document.querySelectorAll('.priority-chip').forEach(chip => {
      chip.classList.remove('active');
      if (chip.classList.contains('med')) {
        chip.classList.add('active');
      }
    });
    
    const commandBar = document.getElementById('command-bar-container');
    if (commandBar) {
      commandBar.classList.remove('has-content');
    }
    
    playSynthSound('click');
    renderTasks(); calcMood(); updateBot(); updateStats();
    saveData();
    addChatBubble('bot', '*sniffs task* "'+text+'" added! Meow~ 🐾');
  };

  window.toggleDone = function(id){
    const t = tasks.find(x=>x.id===id);
    if(!t) return;
    t.done = !t.done;
    if(t.done){
      consecutiveDone++;
      incrementStreak(); // increment streak counter!
      bounceV = -10;
      spawnParticles(7,'#c084fc');
      playSynthSound('success');
      triggerConfetti();
      const msgs = [
        'Purrfect! *does zoomies*',
        'Meow!! You did it! *head bonks*',
        '*rolls happily* Task complete!',
        'Nyaa~ one down! You are amazing!'
      ];
      addChatBubble('bot', msgs[Math.floor(Math.random()*msgs.length)]);
      sendSmartReminder();
    } else {
      consecutiveDone = 0;
      playSynthSound('click');
      addChatBubble('bot', 'Mew? Unchecked! No worries, you will get it! *pats paw*');
    }
    calcMood(); renderTasks(); updateBot(); updateStats();
    saveData();
  };

  window.deleteTask = function(id, btn){
    playSynthSound('click');
    let card = null;
    if (btn) {
      card = btn.closest('.task-card');
    }
    if (card) {
      card.classList.add('deleting');
      setTimeout(() => {
        tasks = tasks.filter(x=>x.id!==id);
        calcMood(); renderTasks(); updateBot(); updateStats();
        saveData();
      }, 300);
    } else {
      tasks = tasks.filter(x=>x.id!==id);
      calcMood(); renderTasks(); updateBot(); updateStats();
      saveData();
    }
  };

  window.setFilter = function(f,btn){
    filter = f;
    document.querySelectorAll('.filter-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    
    // Position sliding pill
    const pill = document.getElementById('sliding-pill');
    if (pill) {
      pill.style.left = btn.offsetLeft + 'px';
      pill.style.width = btn.offsetWidth + 'px';
    }
    renderTasks();
  };

  function renderTasks(){
    const list = document.getElementById('task-list');
    let vis = tasks;
    if(filter==='done') vis = tasks.filter(t=>t.done);
    else if(filter==='high') vis = tasks.filter(t=>!t.done&&t.priority==='high');
    else if(filter==='med') vis = tasks.filter(t=>!t.done&&t.priority==='med');
    else if(filter==='low') vis = tasks.filter(t=>!t.done&&t.priority==='low');
    else if(filter==='overdue') vis = tasks.filter(t=>!t.done&&t.deadline&&new Date(t.deadline)<new Date());
    else vis = [...tasks.filter(t=>!t.done).sort((a,b)=>({'high':0,'med':1,'low':2}[a.priority]-{'high':0,'med':1,'low':2}[b.priority])),...tasks.filter(t=>t.done)];

    if(!vis.length){
      const msgs = {done:'No tasks done yet!', overdue:'No overdue tasks! Great job!', all:'All clear! Add a task above.'};
      list.innerHTML = '<div class="empty-state"><div class="big">'+(filter==='done'?'🐾':'🌟')+'</div>'+(msgs[filter]||msgs.all)+'</div>';
      return;
    }

    list.innerHTML = vis.map(t=>{
      const timeInfo = getTimeRemaining(t.deadline);
      const deadlineHtml = timeInfo ? '<span class="task-countdown '+timeInfo.cls+'">⏰ '+escHtml(timeInfo.text)+'</span>' : '';
      const deadlineDate = t.deadline ? '<span class="task-deadline">📅 '+escHtml(new Date(t.deadline).toLocaleDateString())+'</span>' : '';

      return '<div class="task-card p-'+t.priority+(t.done?' done':'')+'">'+
        '<div class="task-check" data-id="'+t.id+'">'+
          '<span class="check-icon">✓</span>'+
          '<span class="check-empty"></span>'+
        '</div>'+
        '<div class="task-body">'+
          '<div class="task-text">'+escHtml(t.text)+'</div>'+
          '<div class="task-meta">'+
            '<span class="priority-badge pb-'+t.priority+'">'+(t.priority==='high'?'Urgent':t.priority==='med'?'Medium':'Low')+'</span>'+
            '<span class="task-time">'+t.created+'</span>'+
            deadlineDate+
            deadlineHtml+
          '</div>'+
        '</div>'+
        '<button class="task-del" data-id="'+t.id+'" title="Delete">✕</button>'+
      '</div>';
    }).join('');
  }

  function addChatBubble(who, text){
    if (who === 'bot') {
      const statusEl = document.getElementById('bot-status');
      if (statusEl) {
        statusEl.innerHTML = text;
      }
      showNotif('🐱 Mochi', text);
    }
    if(chatHistory.length > 50) chatHistory.shift();
    chatHistory.push({who, text, time: new Date().toISOString()});
  }

  function showLoading(){}
  function removeLoading(){}

  // ===== SMART AI CHAT (NO API NEEDED) =====
  window.sendChat = async function(){
    updateActivity();
    const inp = document.getElementById('chat-in');
    const msg = inp.value.trim();
    if(!msg) return;
    inp.value = '';
    playSynthSound('click');
    addChatBubble('user', msg);
    showLoading();

    await new Promise(r => setTimeout(r, 800));
    removeLoading();

    const mood = getMoodState();
    const pending = tasks.filter(t => !t.done);
    const done = tasks.filter(t => t.done);
    const lowerMsg = msg.toLowerCase();

    let response = '';

    if(/hi|hello|hey|morning|evening|night|good day/.test(lowerMsg)){
      const greetings = [
        '*perks up ears* Meow! Hello there, hooman! 🐾',
        '*slow blink* Hi! I was just napping... but I am awake now!',
        'Mrrrow! Welcome back! Ready to be productive?',
        '*stretches* Hello! I missed you! Let us tackle those tasks!'
      ];
      response = greetings[Math.floor(Math.random()*greetings.length)];
    }
    else if(/task|work|todo|do|complete|finish/.test(lowerMsg)){
      if(pending.length === 0){
        response = '*happy dance* All tasks done! You are incredible! 🎉';
      } else if(pending.length <= 3){
        response = 'Almost there! Just '+pending.length+' task'+(pending.length>1?'s':'')+' left! You can do it! 💪';
      } else {
        response = 'You have '+pending.length+' tasks waiting! Start with the urgent ones! I believe in you! ⚡';
      }
    }
    else if(/motivate|motivation|inspire|quote|encourage/.test(lowerMsg)){
      const quote = quotes[Math.floor(Math.random()*quotes.length)];
      response = '*purrs softly* Here is some motivation: "'+quote+'" 🌟';
    }
    else if(/how are you|how is it going|how do you feel/.test(lowerMsg)){
      const moodResponses = {
        happy: '*super happy* I am ecstatic! You are doing amazing! 🌟',
        content: '*purrs* I am feeling good! Things are going well! 😊',
        neutral: '*blinks* I am okay... could be better, but I am here for you!',
        sad: '*sad meow* I am a bit worried... we have some overdue tasks...',
        anxious: '*nervous twitch* I am anxious! Too many urgent tasks! Help! 😰',
        sleeping: '*yawns* I was sleeping peacefully... but I feel comfy! 😴'
      };
      response = moodResponses[mood] || '*meows* I am here and ready to help!';
    }
    else if(/deadline|time|when|due|late/.test(lowerMsg)){
      const overdue = tasks.filter(t => !t.done && t.deadline && new Date(t.deadline) < new Date());
      if(overdue.length > 0){
        response = '😿 You have '+overdue.length+' overdue task'+(overdue.length>1?'s':'')+'! Let us tackle them together!';
      } else {
        response = '*checks watch* No overdue tasks! You are on track! ⏰';
      }
    }
    else if(/cat|kitty|meow|purr|mew|nya/.test(lowerMsg)){
      const catResponses = [
        '*purrs loudly* Meow meow! I love cat talk! 🐱',
        '*rolls on back* Mrrrow! Tell me more!',
        '*does happy feet* Nya nya! Cat language is the best!',
        '*slow blink* That is cat for "I love you"! 💕'
      ];
      response = catResponses[Math.floor(Math.random()*catResponses.length)];
    }
    else if(/help|what can you do|features|how/.test(lowerMsg)){
      response = 'I can help you manage tasks, send reminders, give motivation, and keep you company! Try asking me about your tasks or for a quote! 💡';
    }
    else if(/joke|funny|laugh|humor/.test(lowerMsg)){
      const jokes = [
        'Why did the cat sit on the computer? Because it wanted to keep an eye on the mouse! 😹',
        'What do you call a cat who loves to bowl? An alley cat! 🎳',
        'Why do cats always get their way? They are very purr-suasive! 😸',
        'What is a cat is favorite color? Purr-ple! 💜'
      ];
      response = jokes[Math.floor(Math.random()*jokes.length)];
    }
    else {
      const defaults = [
        '*tilts head* Meow? I am not sure I understand, but I am here for you!',
        '*paws at screen* That is interesting! Tell me more!',
        '*yawns* Sorry, I was napping... what were you saying?',
        '*curious sniff* Hmm, let me think about that... *purrs*',
        'Mew! I heard you! I may be a cat, but I am listening! 🐾'
      ];
      response = defaults[Math.floor(Math.random()*defaults.length)];
    }

    if(mood === 'happy'){
      response = '*does happy spin* ' + response;
    } else if(mood === 'sad'){
      response = '*sad meow* ' + response;
    } else if(mood === 'anxious'){
      response = '*nervous tail twitch* ' + response;
    }

    playSynthSound('meow');
    addChatBubble('bot', response);
  };

  function showNotif(title, body){
    const n = document.getElementById('notif');
    document.getElementById('notif-title').textContent = title;
    document.getElementById('notif-body').textContent = body;
    n.classList.add('show');
    setTimeout(() => n.classList.remove('show'), 7000);
  }

  let reminderDateTime = null;

  window.setReminder = function(){
    updateActivity();
    const dtInput = document.getElementById('remind-datetime').value;
    if(!dtInput){
      playSynthSound('alert');
      showNotif('Oops!', 'Please pick a date and time first!');
      return;
    }
    playSynthSound('click');
    reminderDateTime = new Date(dtInput);
    reminderTime = String(reminderDateTime.getHours()).padStart(2,'0') + ':' + String(reminderDateTime.getMinutes()).padStart(2,'0');
    reminderFired = false;
    updateReminderCountdown();

    const h = reminderDateTime.getHours();
    const m = String(reminderDateTime.getMinutes()).padStart(2,'0');
    const h12 = h % 12 || 12;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const dateStr = reminderDateTime.toLocaleDateString('en-US', {weekday:'short', month:'short', day:'numeric'});

    showNotif('Meow! Reminder Set!', 'Mochi will alert you on '+dateStr+' at '+h12+':'+m+' '+ampm+'!');
    addChatBubble('bot', '*sets watch* Mew! I will remind you on '+dateStr+' at '+h12+':'+m+' '+ampm+'. Purr~');
    saveData();
  };

  function updateReminderCountdown(){
    const countdownEl = document.getElementById('reminder-countdown');
    if(!reminderDateTime || !countdownEl) return;

    const now = new Date();
    const diff = reminderDateTime - now;

    if(diff <= 0){
      countdownEl.innerHTML = '<span style="color:var(--warn)">⚠️ Reminder time has passed!</span>';
      return;
    }

    const days = Math.floor(diff / (1000*60*60*24));
    const hours = Math.floor((diff % (1000*60*60*24)) / (1000*60*60));
    const minutes = Math.floor((diff % (1000*60*60)) / (1000*60));
    const seconds = Math.floor((diff % (1000*60)) / 1000);

    const h = reminderDateTime.getHours();
    const m = String(reminderDateTime.getMinutes()).padStart(2,'0');
    const h12 = h % 12 || 12;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const dateStr = reminderDateTime.toLocaleDateString('en-US', {weekday:'short', month:'short', day:'numeric'});

    let timeStr = '';
    if(days > 0) timeStr += days + 'd ';
    if(hours > 0 || days > 0) timeStr += hours + 'h ';
    if(minutes > 0 || hours > 0 || days > 0) timeStr += minutes + 'm ';
    timeStr += seconds + 's';

    countdownEl.innerHTML = '⏳ <span style="color:var(--p5)">'+timeStr+'</span> left until '+dateStr+' '+h12+':'+m+' '+ampm;
  }

  function updateClock(){
    const now = new Date();
    const h24 = now.getHours();
    const h12 = h24 % 12 || 12;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const m = String(now.getMinutes()).padStart(2,'0');
    document.getElementById('clock').textContent = h12+':'+m+' '+ampm;

    // Update date
    const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const dateStr = days[now.getDay()]+', '+months[now.getMonth()]+' '+now.getDate()+' '+now.getFullYear();
    document.getElementById('clock-date').textContent = dateStr;

    // Update reminder countdown every second
    updateReminderCountdown();

    // Check reminder - compare full datetime
    if(reminderDateTime && !reminderFired){
      const now2 = new Date();
      const diff = reminderDateTime - now2;
      if(diff <= 0 && diff > -60000){
        reminderFired = true;
        playSynthSound('alert');
        const pending = tasks.filter(t => !t.done);
        if(pending.length > 0){
          const names = pending.slice(0,3).map(t => t.text).join(', ')+(pending.length>3?'...':'');
          showNotif('Meow! Reminder time!', pending.length+' tasks still pending: '+names);
          addChatBubble('bot', '*sad meow* '+pending.length+' tasks still left! Mew~');
        } else {
          showNotif('Purrrr~ All Done!', 'You finished everything! Mochi is SO happy!');
          addChatBubble('bot', '*does happy zoomies* PURRRR~ ALL DONE! You are the best hooman!');
          bounceV = -12;
          spawnParticles(12,'#f0abfc');
        }
        setTimeout(() => { reminderFired = false; }, 60000);
      }
    }

    if(now.getMinutes() === 0){
      sendSmartReminder();
    }
  }

  // ===== INITIALIZATION =====
  const taskInpEl = document.getElementById('task-input');
  if (taskInpEl) {
    taskInpEl.addEventListener('keydown', e => {
      if(e.key === 'Enter') addTask();
    });
  }

  // Handle Spotlight console container expand/collapse states
  const commandBar = document.getElementById('command-bar-container');
  if (taskInpEl && commandBar) {
    taskInpEl.addEventListener('input', () => {
      if (taskInpEl.value.trim().length > 0) {
        commandBar.classList.add('has-content');
      } else {
        commandBar.classList.remove('has-content');
      }
    });
  }

  // Card mouse-coordinate 3D tilt calculation
  const taskListContainer = document.getElementById('task-list');
  if (taskListContainer) {
    taskListContainer.addEventListener('mousemove', e => {
      const card = e.target.closest('.task-card');
      if (!card || card.classList.contains('done')) return;
      
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      
      const rx = -(y - rect.height / 2) / (rect.height / 2) * 8; // max 8 deg
      const ry = (x - rect.width / 2) / (rect.width / 2) * 8;   // max 8 deg
      
      card.style.transform = `perspective(800px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
    });
    
    taskListContainer.addEventListener('mouseleave', e => {
      const cards = taskListContainer.querySelectorAll('.task-card');
      cards.forEach(c => {
        c.style.transform = 'perspective(800px) rotateX(0deg) rotateY(0deg) translateY(0px)';
      });
    }, true);
    
    taskListContainer.addEventListener('mouseout', e => {
      const card = e.target.closest('.task-card');
      if (card && !card.contains(e.relatedTarget)) {
        card.style.transform = 'perspective(800px) rotateX(0deg) rotateY(0deg) translateY(0px)';
      }
    });
  }

  // Sliding filter pill positioning
  window.addEventListener('resize', () => {
    const activeBtn = document.querySelector('.filter-btn.active');
    const pill = document.getElementById('sliding-pill');
    if (activeBtn && pill) {
      pill.style.left = activeBtn.offsetLeft + 'px';
      pill.style.width = activeBtn.offsetWidth + 'px';
    }
  });

  // Initial pill positioning
  setTimeout(() => {
    const activeBtn = document.querySelector('.filter-btn.active');
    const pill = document.getElementById('sliding-pill');
    if (activeBtn && pill) {
      pill.style.left = activeBtn.offsetLeft + 'px';
      pill.style.width = activeBtn.offsetWidth + 'px';
    }
  }, 200);

  function initDashboardAsync() {
    setInterval(updateClock, 1000);
    updateClock();
    renderTasks();
    checkAndUpdateStreakLoad();
    updateGreeting();
    calcMood();
    updateBot();
    updateStats();

    if(chatHistory.length > 0){
      const lastMsg = chatHistory[chatHistory.length - 1];
      if (lastMsg && lastMsg.who === 'bot') {
        const statusEl = document.getElementById('bot-status');
        if (statusEl) statusEl.innerHTML = lastMsg.text;
      }
    } else {
      addChatBubble('bot', '*stretches and yawns* Meow! I am Mochi! Click me, double-click for surprise, or drag to spin! Purr! 🐾');
    }

    setTimeout(() => {
      const tod = getTimeOfDay();
      const msg = timeBasedMessages[tod][Math.floor(Math.random()*timeBasedMessages[tod].length)];
      addChatBubble('bot', msg);
    }, 2000);

    // Initial pill positioning
    setTimeout(() => {
      const activeBtn = document.querySelector('.filter-btn.active');
      const pill = document.getElementById('sliding-pill');
      if (activeBtn && pill) {
        pill.style.left = activeBtn.offsetLeft + 'px';
        pill.style.width = activeBtn.offsetWidth + 'px';
      }
    }, 200);

    setupEventHandlers();
  }

  function setupEventHandlers() {
    // Add task button
    const btnAddTask = document.getElementById('btn-add-task');
    if (btnAddTask) {
      btnAddTask.addEventListener('click', addTask);
    }

    // Set reminder button
    const btnSetReminder = document.getElementById('btn-set-reminder');
    if (btnSetReminder) {
      btnSetReminder.addEventListener('click', setReminder);
    }

    // Close motivation button
    const btnCloseMotivation = document.getElementById('btn-close-motivation');
    if (btnCloseMotivation) {
      btnCloseMotivation.addEventListener('click', closeMotivation);
    }

    // Priority chips click handlers
    document.querySelectorAll('.priority-chips .priority-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const pri = chip.getAttribute('data-priority');
        selectPriorityChip(pri, chip);
      });
    });

    // Filter buttons click handlers
    document.querySelectorAll('.filter-row .filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const filterName = btn.getAttribute('data-filter');
        setFilter(filterName, btn);
      });
    });

    // Event delegation for #task-list clicks
    const taskListEl = document.getElementById('task-list');
    if (taskListEl) {
      taskListEl.addEventListener('click', (e) => {
        const checkEl = e.target.closest('.task-check');
        if (checkEl) {
          const id = parseInt(checkEl.getAttribute('data-id'));
          toggleDone(id);
          return;
        }

        const delEl = e.target.closest('.task-del');
        if (delEl) {
          const id = parseInt(delEl.getAttribute('data-id'));
          deleteTask(id, delEl);
          return;
        }
      });
    }

    // Sync extension states across popup and dashboard page
    chrome.storage.onChanged.addListener((changes, namespace) => {
      if (namespace === 'local' && changes.taskzen_data) {
        const data = changes.taskzen_data.newValue || {};
        tasks = data.tasks || [];
        reminderTime = data.reminderTime || '20:00';
        if (data.reminderDateTime) {
          reminderDateTime = new Date(data.reminderDateTime);
        }
        moodPct = data.moodPct || 60;
        chatHistory = data.chatHistory || [];
        streakCount = data.streakCount || 0;
        lastCompletionDate = data.lastCompletionDate || null;
        
        renderTasks();
        calcMood();
        updateBot();
        updateStats();
      }
    });
  }

})();