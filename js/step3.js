// Step 3: APNG Assembly
function initStep3() {
    const delayInput = document.getElementById('s3-delayInput');
    const loopInput = document.getElementById('s3-loopInput');
    const previewBtn = document.getElementById('s3-previewBtn');
    const downloadBtn = document.getElementById('s3-downloadBtn');
    const resultImg = document.getElementById('s3-resultImg');
    const placeholder = document.getElementById('s3-placeholder');
    
    // Resize Controls
    const sizeRadios = document.getElementsByName('sizeMode');
    const customSizeDiv = document.getElementById('s3-customSize');
    const widthInput = document.getElementById('s3-width');
    const heightInput = document.getElementById('s3-height');

    let currentApngUrl = null;

    // Toggle custom size inputs
    sizeRadios.forEach(radio => {
        radio.addEventListener('change', (e) => {
            if (e.target.value === 'custom') {
                customSizeDiv.classList.remove('hidden');
            } else {
                customSizeDiv.classList.add('hidden');
            }
        });
    });

    previewBtn.addEventListener('click', async () => {
        const validFrames = State.processedFrames.filter(f => f.status === 'completed');
        if (validFrames.length === 0) {
            showToast('沒有可用的去背圖片', 'error');
            return;
        }

        previewBtn.disabled = true;
        previewBtn.innerHTML = '<i class="animate-spin" data-lucide="loader-2"></i> 處理中...';
        lucide.createIcons();
        showToast('正在合成 APNG...', 'info');

        try {
            const delay = parseInt(delayInput.value) || 100;
            const loop = parseInt(loopInput.value) || 0; 
            const sizeMode = document.querySelector('input[name="sizeMode"]:checked').value;
            
            // Prepare frames
            const buffers = [];
            let targetW = 0, targetH = 0;

            // Load first image to determine base size
            const firstImg = await loadImage(validFrames[0].processedUrl);
            const origW = firstImg.width;
            const origH = firstImg.height;

            // Determine Target Size
            if (sizeMode === 'auto') {
                targetW = origW;
                targetH = origH;
            } else if (sizeMode === 'line') {
                // Max 320x270, keep aspect ratio
                const maxW = 320;
                const maxH = 270;
                const scale = Math.min(maxW / origW, maxH / origH, 1); // Don't upscale
                targetW = Math.round(origW * scale);
                targetH = Math.round(origH * scale);
                // Ensure even numbers for better compatibility sometimes, but mostly not required for APNG
                // LINE requires: W 320 max, H 270 max. Even size is generally safer for video but PNG is fine.
            } else if (sizeMode === 'custom') {
                targetW = parseInt(widthInput.value) || origW;
                targetH = parseInt(heightInput.value) || origH;
            }

            for (let i = 0; i < validFrames.length; i++) {
                const img = await loadImage(validFrames[i].processedUrl);
                
                const canvas = document.createElement('canvas');
                canvas.width = targetW;
                canvas.height = targetH;
                const ctx = canvas.getContext('2d');
                
                // Draw and Resize
                // We use standard drawImage scaling. For pixel art, imageSmoothingEnabled = false might be needed.
                // Assuming standard video frames, smooth scaling is better.
                ctx.drawImage(img, 0, 0, targetW, targetH);
                
                const buffer = ctx.getImageData(0, 0, targetW, targetH).data.buffer;
                buffers.push(buffer);
            }

            const delays = new Array(buffers.length).fill(delay);

            // Encode
            const apngBuffer = UPNG.encode(buffers, targetW, targetH, 0, delays);
            
            const blob = new Blob([apngBuffer], { type: 'image/png' });
            
            if (currentApngUrl) URL.revokeObjectURL(currentApngUrl);
            currentApngUrl = URL.createObjectURL(blob);

            // Update UI
            resultImg.src = currentApngUrl;
            resultImg.classList.remove('hidden');
            if(placeholder) placeholder.classList.add('hidden');
            
            downloadBtn.disabled = false;
            showToast(`預覽已產生 (${targetW}x${targetH})`, 'success');

        } catch (e) {
            console.error(e);
            showToast('合成失敗：' + e.message, 'error');
        } finally {
            previewBtn.disabled = false;
            previewBtn.innerHTML = '<i data-lucide="play-circle"></i> 產生預覽';
            lucide.createIcons();
        }
    });

    downloadBtn.addEventListener('click', () => {
        if (!currentApngUrl) return;
        const timestamp = new Date().getTime();
        downloadFile(currentApngUrl, `line_sticker_${timestamp}.png`);
        showToast('下載已開始', 'success');
    });
}
