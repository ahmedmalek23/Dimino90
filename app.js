document.addEventListener('DOMContentLoaded', () => {
  const TARGET_SCORE = 100;

  // عناصر الواجهة
  const video = document.getElementById('video');
  const overlayCanvas = document.getElementById('overlayCanvas');
  const processCanvas = document.getElementById('processCanvas');
  const cameraPlaceholder = document.getElementById('cameraPlaceholder');

  const btnToggleCamera = document.getElementById('btnToggleCamera');
  const btnScanNow = document.getElementById('btnScanNow');
  const thresholdSlider = document.getElementById('thresholdSlider');
  const thresholdVal = document.getElementById('thresholdVal');

  const detectedTilesCountEl = document.getElementById('detectedTilesCount');
  const detectedPointsEl = document.getElementById('detectedPoints');
  const btnMinusPoint = document.getElementById('btnMinusPoint');
  const btnPlusPoint = document.getElementById('btnPlusPoint');

  const team1NameInput = document.getElementById('team1Name');
  const team2NameInput = document.getElementById('team2Name');
  const team1ScoreEl = document.getElementById('team1Score');
  const team2ScoreEl = document.getElementById('team2Score');
  const team1ProgressEl = document.getElementById('team1Progress');
  const team2ProgressEl = document.getElementById('team2Progress');
  const team1RemainingEl = document.getElementById('team1Remaining');
  const team2RemainingEl = document.getElementById('team2Remaining');

  const btnAddTeam1 = document.getElementById('btnAddTeam1');
  const btnAddTeam2 = document.getElementById('btnAddTeam2');
  const lblBtnTeam1 = document.getElementById('lblBtnTeam1');
  const lblBtnTeam2 = document.getElementById('lblBtnTeam2');

  const historyList = document.getElementById('historyList');
  const btnUndo = document.getElementById('btnUndo');
  const btnResetMatch = document.getElementById('btnResetMatch');

  const winnerModal = document.getElementById('winnerModal');
  const winnerTitle = document.getElementById('winnerTitle');
  const winnerDetails = document.getElementById('winnerDetails');
  const btnNewGameAfterWin = document.getElementById('btnNewGameAfterWin');

  // حالة التطبيق
  let stream = null;
  let currentDetectedPoints = 0;
  let state = loadState();

  function loadState() {
    const saved = localStorage.getItem('domino_100_state');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return {
      team1Name: 'الفريق الأول',
      team2Name: 'الفريق الثاني',
      team1Score: 0,
      team2Score: 0,
      history: []
    };
  }

  function saveState() {
    localStorage.setItem('domino_100_state', JSON.stringify(state));
  }

  function renderUI() {
    team1NameInput.value = state.team1Name;
    team2NameInput.value = state.team2Name;
    lblBtnTeam1.textContent = state.team1Name || 'الفريق الأول';
    lblBtnTeam2.textContent = state.team2Name || 'الفريق الثاني';

    team1ScoreEl.textContent = state.team1Score;
    team2ScoreEl.textContent = state.team2Score;

    const p1 = Math.min(100, (state.team1Score / TARGET_SCORE) * 100);
    const p2 = Math.min(100, (state.team2Score / TARGET_SCORE) * 100);
    team1ProgressEl.style.width = p1 + '%';
    team2ProgressEl.style.width = p2 + '%';

    team1RemainingEl.textContent = `متبقي: ${Math.max(0, TARGET_SCORE - state.team1Score)}`;
    team2RemainingEl.textContent = `متبقي: ${Math.max(0, TARGET_SCORE - state.team2Score)}`;

    // تحديث سجل الجولات
    historyList.innerHTML = '';
    if (state.history.length === 0) {
      historyList.innerHTML = '<li class="empty-msg">لا توجد جولات مسجلة بعد</li>';
      btnUndo.disabled = true;
    } else {
      btnUndo.disabled = false;
      [...state.history].reverse().forEach((item, idx) => {
        const roundNum = state.history.length - idx;
        const li = document.createElement('li');
        const teamLabel = item.team === 1 ? state.team1Name : state.team2Name;
        const badgeClass = item.team === 1 ? 'badge-t1' : 'badge-t2';
        li.innerHTML = `
          <span>جولة #${roundNum} - <span class="${badgeClass}">${teamLabel}</span></span>
          <strong>+${item.points} نقطة</strong>
        `;
        historyList.appendChild(li);
      });
    }

    checkWinner();
  }

  function checkWinner() {
    if (state.team1Score >= TARGET_SCORE) {
      showWinner(state.team1Name, state.team1Score, state.team2Score);
    } else if (state.team2Score >= TARGET_SCORE) {
      showWinner(state.team2Name, state.team2Score, state.team1Score);
    } else {
      winnerModal.classList.add('hidden');
    }
  }

  function showWinner(winnerName, winScore, loseScore) {
    winnerTitle.textContent = `🏆 فاز ${winnerName}!`;
    winnerDetails.textContent = `النتيجة النهائية: ${winScore} مقابل ${loseScore}`;
    winnerModal.classList.remove('hidden');
  }

  // تحديث أسماء الفريقين
  team1NameInput.addEventListener('input', () => {
    state.team1Name = team1NameInput.value.trim() || 'الفريق الأول';
    lblBtnTeam1.textContent = state.team1Name;
    saveState();
    renderUI();
  });

  team2NameInput.addEventListener('input', () => {
    state.team2Name = team2NameInput.value.trim() || 'الفريق الثاني';
    lblBtnTeam2.textContent = state.team2Name;
    saveState();
    renderUI();
  });

  // التحكم بالكاميرا
  btnToggleCamera.addEventListener('click', async () => {
    if (stream) {
      stopCamera();
    } else {
      await startCamera();
    }
  });

  async function startCamera() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      video.srcObject = stream;
      cameraPlaceholder.style.display = 'none';
      btnToggleCamera.textContent = '⏹ إيقاف الكاميرا';
      btnScanNow.disabled = false;
    } catch (err) {
      alert('تعذر فتح الكاميرا. تأكد من منح صلاحية الكاميرا للتطبيق أو المتصفح.');
      console.error(err);
    }
  }

  function stopCamera() {
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
    video.srcObject = null;
    cameraPlaceholder.style.display = 'flex';
    btnToggleCamera.textContent = '📷 تشغيل الكاميرا';
    btnScanNow.disabled = true;
  }

  thresholdSlider.addEventListener('input', () => {
    thresholdVal.textContent = thresholdSlider.value;
    if (stream) runScan();
  });

  btnScanNow.addEventListener('click', () => {
    if (!stream) return;
    runScan();
  });

  function runScan() {
    const threshold = parseInt(thresholdSlider.value, 10);
    const res = DominoVision.analyzeFrame(video, processCanvas, overlayCanvas, threshold);
    detectedTilesCountEl.textContent = res.tilesCount;
    currentDetectedPoints = res.pipsCount;
    detectedPointsEl.textContent = currentDetectedPoints;
  }

  // تعديل يدوي سريع للنقاط
  btnMinusPoint.addEventListener('click', () => {
    if (currentDetectedPoints > 0) {
      currentDetectedPoints--;
      detectedPointsEl.textContent = currentDetectedPoints;
    }
  });

  btnPlusPoint.addEventListener('click', () => {
    currentDetectedPoints++;
    detectedPointsEl.textContent = currentDetectedPoints;
  });

  // تسجيل النقاط باسم الفريق
  function assignPointsToTeam(teamNumber) {
    if (currentDetectedPoints <= 0) {
      alert('لا توجد نقاط محسوبة لتسجيلها! التقط صورة بالحجارة أو أضف النقاط يدوياً.');
      return;
    }
    if (teamNumber === 1) {
      state.team1Score += currentDetectedPoints;
    } else {
      state.team2Score += currentDetectedPoints;
    }
    state.history.push({
      team: teamNumber,
      points: currentDetectedPoints,
      timestamp: Date.now()
    });

    // تصفير عداد الفحص استعداداً للجولة القادمة
    currentDetectedPoints = 0;
    detectedPointsEl.textContent = '0';
    detectedTilesCountEl.textContent = '0';
    const oCtx = overlayCanvas.getContext('2d');
    oCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

    saveState();
    renderUI();
  }

  btnAddTeam1.addEventListener('click', () => assignPointsToTeam(1));
  btnAddTeam2.addEventListener('click', () => assignPointsToTeam(2));

  // تراجع عن آخر جولة
  btnUndo.addEventListener('click', () => {
    if (state.history.length === 0) return;
    const last = state.history.pop();
    if (last.team === 1) {
      state.team1Score = Math.max(0, state.team1Score - last.points);
    } else {
      state.team2Score = Math.max(0, state.team2Score - last.points);
    }
    saveState();
    renderUI();
  });

  function resetMatch() {
    state.team1Score = 0;
    state.team2Score = 0;
    state.history = [];
    currentDetectedPoints = 0;
    detectedPointsEl.textContent = '0';
    detectedTilesCountEl.textContent = '0';
    saveState();
    renderUI();
  }

  btnResetMatch.addEventListener('click', () => {
    if (confirm('هل تريد تصفير نقاط الفريقين وبدء مباراة جديدة؟')) {
      resetMatch();
    }
  });

  btnNewGameAfterWin.addEventListener('click', resetMatch);

  renderUI();
});
