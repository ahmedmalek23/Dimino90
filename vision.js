/**
 * DominoVision: محرك تحليل الصور لاكتشاف حجارة الدومينو البيضاء
 * وعدّ النقاط السوداء الدائرية بدقة مع تجاهل الخط الفاصل المستطيل والمسمار المعدني.
 */
const DominoVision = (() => {
  function analyzeFrame(videoEl, processCanvas, overlayCanvas, darkThreshold = 85) {
    const width = 480;
    const aspect = videoEl.videoHeight ? (videoEl.videoHeight / videoEl.videoWidth) : 0.75;
    const height = Math.round(width * aspect);

    processCanvas.width = width;
    processCanvas.height = height;
    overlayCanvas.width = width;
    overlayCanvas.height = height;

    const ctx = processCanvas.getContext('2d', { willReadFrequently: true });
    const oCtx = overlayCanvas.getContext('2d');
    oCtx.clearRect(0, 0, width, height);

    ctx.drawImage(videoEl, 0, 0, width, height);
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    const totalPixels = width * height;

    // 1. تصنيف البكسلات إلى: جسم حجر أبيض (1) أو نقطة سوداء (2) أو خلفية (0)
    const whiteMask = new Uint8Array(totalPixels);
    const darkMask = new Uint8Array(totalPixels);

    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      // حساب السطوع (Luminance)
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      if (lum > 155) {
        whiteMask[i] = 1; // جسم حجر الدومينو الأبيض
      } else if (lum < darkThreshold) {
        darkMask[i] = 1;  // نقطة سوداء أو خط فاصل
      }
    }

    // 2. اكتشاف الحجارة البيضاء عبر Connected Components
    const visitedWhite = new Uint8Array(totalPixels);
    const tiles = [];
    const stack = new Int32Array(totalPixels);

    for (let y = 2; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        const startIdx = y * width + x;
        if (whiteMask[startIdx] === 1 && visitedWhite[startIdx] === 0) {
          let top = 0;
          stack[top++] = startIdx;
          visitedWhite[startIdx] = 1;

          let minX = x, maxX = x, minY = y, maxY = y;
          let area = 0;

          while (top > 0) {
            const curr = stack[--top];
            const cx = curr % width;
            const cy = (curr - cx) / width;
            area++;

            if (cx < minX) minX = cx;
            if (cx > maxX) maxX = cx;
            if (cy < minY) minY = cy;
            if (cy > maxY) maxY = cy;

            // فحص الجيران الـ 4
            const neighbors = [curr - 1, curr + 1, curr - width, curr + width];
            for (let n = 0; n < 4; n++) {
              const nIdx = neighbors[n];
              if (nIdx >= 0 && nIdx < totalPixels && visitedWhite[nIdx] === 0 && whiteMask[nIdx] === 1) {
                visitedWhite[nIdx] = 1;
                stack[top++] = nIdx;
              }
            }
          }

          const boxW = maxX - minX + 1;
          const boxH = maxY - minY + 1;
          // تصفية الضوضاء الصغيرة جداً أو الخلفيات الضخمة
          if (area > 900 && area < totalPixels * 0.45 && boxW > 24 && boxH > 24) {
            tiles.push({ minX, maxX, minY, maxY, boxW, boxH, area });
          }
        }
      }
    }

    // 3. داخل كل حجر مكتشف، نحسب النقاط السوداء الدائرية فقط
    const visitedDark = new Uint8Array(totalPixels);
    let totalPips = 0;
    const detectedPipsCoords = [];

    for (const tile of tiles) {
      // رسم إطار أخضر حول كل حجر دومينو
      oCtx.strokeStyle = '#10b981';
      oCtx.lineWidth = 2.5;
      oCtx.strokeRect(tile.minX, tile.minY, tile.boxW, tile.boxH);

      const pad = 3;
      const x0 = Math.max(1, tile.minX + pad);
      const x1 = Math.min(width - 2, tile.maxX - pad);
      const y0 = Math.max(1, tile.minY + pad);
      const y1 = Math.min(height - 2, tile.maxY - pad);

      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const startIdx = y * width + x;
          if (darkMask[startIdx] === 1 && visitedDark[startIdx] === 0) {
            let top = 0;
            stack[top++] = startIdx;
            visitedDark[startIdx] = 1;

            let pMinX = x, pMaxX = x, pMinY = y, pMaxY = y;
            let pArea = 0;
            let sumX = 0, sumY = 0;

            while (top > 0) {
              const curr = stack[--top];
              const cx = curr % width;
              const cy = (curr - cx) / width;
              pArea++;
              sumX += cx;
              sumY += cy;

              if (cx < pMinX) pMinX = cx;
              if (cx > pMaxX) pMaxX = cx;
              if (cy < pMinY) pMinY = cy;
              if (cy > pMaxY) pMaxY = cy;

              const neighbors = [curr - 1, curr + 1, curr - width, curr + width];
              for (let n = 0; n < 4; n++) {
                const nIdx = neighbors[n];
                if (nIdx >= 0 && nIdx < totalPixels && visitedDark[nIdx] === 0 && darkMask[nIdx] === 1) {
                  visitedDark[nIdx] = 1;
                  stack[top++] = nIdx;
                }
              }
            }

            const pw = pMaxX - pMinX + 1;
            const ph = pMaxY - pMinY + 1;
            const aspectRatio = pw / ph;

            // النقطة السوداء تكون شبه دائرية (aspectRatio بين 0.55 و 1.75)
            // أما الخط الفاصل في وسط الحجر فيكون مستطيلاً طويلاً (نسبته أكبر من 2.5 أو أقل من 0.4) فيتم تجاهله!
            const minPipArea = Math.max(14, tile.area * 0.004);
            const maxPipArea = tile.area * 0.09;

            if (
              pArea >= minPipArea &&
              pArea <= maxPipArea &&
              aspectRatio >= 0.55 &&
              aspectRatio <= 1.75
            ) {
              totalPips++;
              detectedPipsCoords.push({
                x: sumX / pArea,
                y: sumY / pArea,
                r: Math.max(pw, ph) / 2
              });
            }
          }
        }
      }
    }

    // رسم دائرة حمراء/صفراء على كل نقطة سوداء تم احتسابها
    for (const pip of detectedPipsCoords) {
      oCtx.beginPath();
      oCtx.arc(pip.x, pip.y, Math.max(4, pip.r), 0, Math.PI * 2);
      oCtx.strokeStyle = '#facc15';
      oCtx.lineWidth = 2;
      oCtx.stroke();
      oCtx.fillStyle = 'rgba(239, 68, 68, 0.45)';
      oCtx.fill();
    }

    return {
      tilesCount: tiles.length,
      pipsCount: totalPips
    };
  }

  return { analyzeFrame };
})();
