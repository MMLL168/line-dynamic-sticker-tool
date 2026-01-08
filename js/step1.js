// Step 1: Video Frame Extraction
function initStep1(mode = 'video') {
    // Video elements
    const videoInput = document.getElementById('videoInput');
    const hiddenVideo = document.getElementById('hiddenVideo');
    const hiddenCanvas = document.getElementById('hiddenCanvas');
    const startBtn = document.getElementById('startExtractBtn');
    const gallery = document.getElementById('s1-gallery');
    const frameRange = document.getElementById('frameRange');
    const frameCountInput = document.getElementById('frameCount');
    const progressBar = document.getElementById('s1-progressBar');
    const percentText = document.getElementById('s1-percentText');
    const controls = document.getElementById('s1-controls');
    const resultsArea = document.getElementById('s1-resultsArea');
    const progressWrapper = document.getElementById('s1-progressWrapper');
    const videoFileName = document.getElementById('videoFileName');
    const videoDurationText = document.getElementById('videoDurationText');
    const resultCount = document.getElementById('s1-resultCount');
    
    // Upload Zones
    const uploadZone = document.getElementById('s1-uploadZone');
    const gridUploadZone = document.getElementById('s1-gridUploadZone');
    const sliceUploadZone = document.getElementById('s1-sliceUploadZone');
    
    const goToStep2Btn = document.getElementById('goToStep2Btn');

    // Crop Elements
    const openCropBtn = document.getElementById('openCropModalBtn');
    const cropModal = document.getElementById('cropModal');
    const cropPreviewImg = document.getElementById('cropPreviewImg');
    const cropOverlay = document.getElementById('cropOverlay');
    const cropBox = document.getElementById('cropBox');
    const applyCropBtn = document.getElementById('applyCropBtn');
    const closeCropBtn = document.getElementById('closeCropModal');
    const cancelCropBtn = document.getElementById('cancelCrop');
    const cropRatioSelect = document.getElementById('cropRatioSelect');
    const cropCustomRatioInputs = document.getElementById('cropCustomRatioInputs');
    const cropCustomW = document.getElementById('cropCustomW');
    const cropCustomH = document.getElementById('cropCustomH');
    
    // Inputs
    const gridInput = document.getElementById('gridInput');
    const sliceInput = document.getElementById('sliceInput');

    let isProcessing = false;
    let deletedFramesHistory = []; // Stack for undo functionality
    let currentMode = mode; // 'video', 'grid', 'slice'

    // Clean up old listeners (simple way: clone node or re-bind carefully, 
    // but here we just re-bind as initStep1 is called once per mode switch usually)
    // Ideally we should removeEventListener but for this scope let's just ensure we bind correctly based on mode.

    // --- Video Mode Logic ---
    if(uploadZone && currentMode === 'video') {
        uploadZone.onclick = () => videoInput.click();

        // Drag and Drop
        uploadZone.ondragover = (e) => {
            e.preventDefault();
            uploadZone.classList.add('bg-slate-100', 'border-blue-400');
        };

        uploadZone.ondragleave = (e) => {
            e.preventDefault();
            uploadZone.classList.remove('bg-slate-100', 'border-blue-400');
        };

        uploadZone.ondrop = (e) => {
            e.preventDefault();
            uploadZone.classList.remove('bg-slate-100', 'border-blue-400');
            
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('video/')) {
                handleVideoFile(file);
            } else {
                showToast('請上傳影片檔案', 'warning');
            }
        };
        
        // Sync Range and Number inputs
        if(frameRange) frameRange.oninput = (e) => frameCountInput.value = e.target.value;
        if(frameCountInput) frameCountInput.oninput = (e) => frameRange.value = e.target.value;

        videoInput.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;
            handleVideoFile(file);
        };
    }

    // --- Grid Mode Logic ---
    if (gridUploadZone && currentMode === 'grid') {
        gridUploadZone.onclick = () => gridInput.click();

        gridInput.onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            handleGridFile(file, false);
        };

        // Grid Drag and Drop
        gridUploadZone.ondragover = (e) => {
            e.preventDefault();
            gridUploadZone.classList.add('bg-slate-100', 'border-blue-400');
        };

        gridUploadZone.ondragleave = (e) => {
            e.preventDefault();
            gridUploadZone.classList.remove('bg-slate-100', 'border-blue-400');
        };

        gridUploadZone.ondrop = (e) => {
            e.preventDefault();
            gridUploadZone.classList.remove('bg-slate-100', 'border-blue-400');
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('image/')) {
                handleGridFile(file, false);
            } else {
                showToast('請上傳圖片檔案', 'warning');
            }
        };
    }

    // --- Slice Mode Logic ---
    if (sliceUploadZone && currentMode === 'slice') {
        sliceUploadZone.onclick = () => sliceInput.click();

        sliceInput.onchange = async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            handleGridFile(file, true);
        };

        sliceUploadZone.ondragover = (e) => {
            e.preventDefault();
            sliceUploadZone.classList.add('bg-slate-100', 'border-blue-400');
        };

        sliceUploadZone.ondragleave = (e) => {
            e.preventDefault();
            sliceUploadZone.classList.remove('bg-slate-100', 'border-blue-400');
        };

        sliceUploadZone.ondrop = (e) => {
            e.preventDefault();
            sliceUploadZone.classList.remove('bg-slate-100', 'border-blue-400');
            const file = e.dataTransfer.files[0];
            if (file && file.type.startsWith('image/')) {
                handleGridFile(file, true);
            } else {
                showToast('請上傳圖片檔案', 'warning');
            }
        };
    }

    async function handleGridFile(file, isSliceOnly) {
        showToast('處理九宮格圖片中...', 'info');
        
        try {
            const imgUrl = URL.createObjectURL(file);
            const img = await loadImage(imgUrl);
            
            // Assume 3x3 grid
            const cols = 3;
            const rows = 3;
            const cellW = Math.floor(img.width / cols);
            const cellH = Math.floor(img.height / rows);
            
            // Reset State
            State.rawFrames = [];
            State.croppedFrames = [];
            State.processedFrames = [];
            State.apngUrl = null;
            deletedFramesHistory = [];

            const tempCanvas = document.createElement('canvas');
            const ctx = tempCanvas.getContext('2d');
            tempCanvas.width = cellW;
            tempCanvas.height = cellH;

            const slicedImages = [];

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    ctx.clearRect(0, 0, cellW, cellH);
                    ctx.drawImage(img, c * cellW, r * cellH, cellW, cellH, 0, 0, cellW, cellH);
                    const cellDataUrl = tempCanvas.toDataURL('image/png');
                    
                    slicedImages.push(cellDataUrl);
                    
                    // Always add to state for preview
                    State.rawFrames.push({ dataUrl: cellDataUrl, time: 0 });
                    State.croppedFrames.push(cellDataUrl);
                }
            }

            // Switch UI to show results
            if(gridUploadZone) gridUploadZone.classList.add('hidden');
            if(sliceUploadZone) sliceUploadZone.classList.add('hidden');
            if(resultsArea) resultsArea.classList.remove('hidden');

            // Handle Buttons Visibility
            const resultsHeader = resultsArea.querySelector('.flex.justify-between');
            const buttonContainer = resultsHeader.querySelector('.flex.gap-2');
            
            // Standard buttons (Crop, Next Step)
            const openCropBtn = document.getElementById('openCropModalBtn');
            const nextStepBtn = document.getElementById('goToStep2Btn');
            
            // Remove any temp buttons from previous runs
            const oldDownloadBtn = document.getElementById('tempDownloadBtn');
            if(oldDownloadBtn) oldDownloadBtn.remove();

            if (isSliceOnly) {
                // Hide standard buttons
                if(openCropBtn) openCropBtn.classList.add('hidden');
                if(nextStepBtn) nextStepBtn.classList.add('hidden');

                // Add Download All button
                const downloadAllBtn = document.createElement('button');
                downloadAllBtn.id = 'tempDownloadBtn';
                downloadAllBtn.className = 'bg-line-base hover:bg-line-dark text-white px-6 py-2 rounded-lg text-sm font-bold flex items-center gap-2 shadow-md transition';
                downloadAllBtn.innerHTML = '<i data-lucide="download" class="w-4 h-4"></i> 下載全部 (9張)';
                downloadAllBtn.onclick = () => {
                    State.croppedFrames.forEach((url, i) => {
                        setTimeout(() => {
                            downloadFile(url, `slice_${i + 1}.png`);
                        }, i * 200);
                    });
                    showToast('開始下載所有圖片', 'success');
                };
                
                buttonContainer.appendChild(downloadAllBtn);
                showToast('預覽已產生，請點擊下載', 'success');
            } else {
                // Show standard buttons
                if(openCropBtn) openCropBtn.classList.remove('hidden');
                if(nextStepBtn) nextStepBtn.classList.remove('hidden');
                showToast('九宮格切割完成', 'success');
            }

            renderGallery();
            lucide.createIcons();

            
        } catch (e) {
            console.error(e);
            showToast('圖片處理失敗', 'error');
        }
    }

    function handleVideoFile(file) {
        // Reset UI
        gallery.innerHTML = '';
        resultsArea.classList.add('hidden');
        State.rawFrames = [];
        State.croppedFrames = [];
        State.processedFrames = [];
        State.apngUrl = null;
        deletedFramesHistory = [];

        const url = URL.createObjectURL(file);
        hiddenVideo.src = url;
        videoFileName.innerText = file.name;
        
        hiddenVideo.onloadedmetadata = () => {
            const d = hiddenVideo.duration;
            const min = Math.floor(d / 60);
            const sec = Math.floor(d % 60).toString().padStart(2, '0');
            videoDurationText.innerText = `${min}:${sec}`;
            
            uploadZone.classList.add('hidden');
            controls.classList.remove('hidden');
            showToast('影片載入成功', 'success');
        };
    }

    if(startBtn && currentMode === 'video') {
        startBtn.onclick = async () => {
            if (isProcessing) return;
            const count = parseInt(frameCountInput.value);
            const duration = hiddenVideo.duration;
            
            if (!duration || isNaN(count)) return;

            isProcessing = true;
            startBtn.disabled = true;
            startBtn.classList.add('opacity-50');
            
            State.rawFrames = [];
            State.croppedFrames = []; // Reset previous crops
            State.processedFrames = [];
            State.apngUrl = null;
            gallery.innerHTML = '';
            
            progressWrapper.classList.remove('hidden');
            resultsArea.classList.remove('hidden');
            
            const ctx = hiddenCanvas.getContext('2d');
            hiddenCanvas.width = hiddenVideo.videoWidth;
            hiddenCanvas.height = hiddenVideo.videoHeight;

            const interval = duration / (count + 1);

            try {
                for (let i = 1; i <= count; i++) {
                    const time = i * interval;
                    hiddenVideo.currentTime = time;
                    await new Promise(r => hiddenVideo.onseeked = r);

                    ctx.drawImage(hiddenVideo, 0, 0);
                    const dataUrl = hiddenCanvas.toDataURL('image/jpeg', 0.95);
                    
                    State.rawFrames.push({ dataUrl, time });
                    // Initially, cropped frames are just raw frames
                    State.croppedFrames.push(dataUrl);

                    const p = Math.round((i / count) * 100);
                    progressBar.style.width = `${p}%`;
                    percentText.innerText = `${p}%`;
                }
                
                renderGallery();
                showToast('抽幀完成', 'success');
            } catch (err) {
                console.error(err);
                showToast('處理發生錯誤', 'error');
            } finally {
                isProcessing = false;
                startBtn.disabled = false;
                startBtn.classList.remove('opacity-50');
                progressWrapper.classList.add('hidden');
            }
        };
    }

    function renderGallery() {
        if(!gallery) return;
        gallery.innerHTML = '';
        const framesToRender = State.croppedFrames.length > 0 ? State.croppedFrames : State.rawFrames.map(f => f.dataUrl);
        
        framesToRender.forEach((src, idx) => {
            const div = document.createElement('div');
            div.className = "group relative bg-slate-100 rounded-xl overflow-hidden border border-slate-200 aspect-square shadow-sm hover:shadow-md transition-all";
            div.innerHTML = `
                <img src="${src}" class="w-full h-full object-contain">
                <div class="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                    <span class="text-white font-bold text-sm">#${idx + 1}</span>
                    <button class="delete-btn bg-red-500 hover:bg-red-600 text-white p-2 rounded-full shadow-lg transition-transform hover:scale-110" data-idx="${idx}" title="刪除此張">
                        <i data-lucide="trash-2" class="w-4 h-4"></i>
                    </button>
                </div>
            `;
            gallery.appendChild(div);
        });

        // Add event listeners for delete buttons
        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation(); // Prevent other clicks if any
                const idx = parseInt(btn.dataset.idx);
                deleteFrame(idx);
            });
        });

        if(resultCount) {
            resultCount.innerHTML = `
                ${framesToRender.length} 
                ${deletedFramesHistory.length > 0 ? `<button id="undoDeleteBtn" class="ml-2 bg-yellow-100 hover:bg-yellow-200 text-yellow-700 text-xs px-2 py-0.5 rounded-full transition flex items-center gap-1 inline-flex"><i data-lucide="rotate-ccw" class="w-3 h-3"></i> 復原刪除 (${deletedFramesHistory.length})</button>` : ''}
            `;
        }
        
        const undoBtn = document.getElementById('undoDeleteBtn');
        if (undoBtn) {
            undoBtn.onclick = undoDelete;
        }

        lucide.createIcons();
    }

    function deleteFrame(index) {
        // No confirm needed
        const raw = State.rawFrames[index];
        const cropped = State.croppedFrames[index];
        
        deletedFramesHistory.push({
            index: index,
            raw: raw,
            cropped: cropped
        });

        State.rawFrames.splice(index, 1);
        if (State.croppedFrames.length > 0) {
            State.croppedFrames.splice(index, 1);
        }
        
        // Clear downstream data because frame sequence changed
        if (State.processedFrames.length > 0) {
            State.processedFrames = [];
            showToast('因變更圖片，請重新進行去背步驟', 'info');
        }
        
        renderGallery();
        showToast('已刪除圖片', 'success');
    }

    function undoDelete() {
        if (deletedFramesHistory.length === 0) return;
        
        const item = deletedFramesHistory.pop();
        
        // Insert back
        State.rawFrames.splice(item.index, 0, item.raw);
        if (State.croppedFrames.length > 0 || item.cropped) {
            if (item.cropped) {
                State.croppedFrames.splice(item.index, 0, item.cropped);
            } else {
                 if(State.croppedFrames.length > 0) {
                     State.croppedFrames.splice(item.index, 0, item.raw.dataUrl); 
                 }
            }
        }

        if (State.processedFrames.length > 0) {
            State.processedFrames = [];
            showToast('因變更圖片，請重新進行去背步驟', 'info');
        }

        renderGallery();
        showToast('已復原圖片', 'success');
    }

    if(goToStep2Btn) {
        goToStep2Btn.onclick = () => {
            if (State.croppedFrames.length === 0) {
                showToast('請先進行抽幀或上傳圖片', 'warning');
                return;
            }
            navigateToStep(2);
        };
    }

    // --- Crop Logic ---
    let cropState = {
        startX: 0, startY: 0,
        currX: 0, currY: 0,
        currW: 0, currH: 0,
        mode: 'none' // 'none', 'drawing', 'moving', 'resizing'
    };

    function getCropRatio() {
        if (cropRatioSelect.value === 'custom') {
            const w = parseFloat(cropCustomW.value) || 1;
            const h = parseFloat(cropCustomH.value) || 1;
            return w / h;
        }
        return parseFloat(cropRatioSelect.value);
    }

    if(cropRatioSelect) {
        cropRatioSelect.onchange = () => {
            if (cropRatioSelect.value === 'custom') {
                cropCustomRatioInputs.classList.remove('hidden');
            } else {
                cropCustomRatioInputs.classList.add('hidden');
            }
        };
    }

    if(openCropBtn) {
        openCropBtn.onclick = () => {
            if (State.rawFrames.length === 0) return;
            cropPreviewImg.src = State.rawFrames[0].dataUrl;
            cropModal.classList.remove('opacity-0', 'pointer-events-none');
            cropBox.style.display = 'none';
            cropState.mode = 'none';
            
            // Reset/Check custom visibility
            if (cropRatioSelect.value === 'custom') {
                cropCustomRatioInputs.classList.remove('hidden');
            } else {
                cropCustomRatioInputs.classList.add('hidden');
            }
        };
    }

    const closeModal = () => cropModal.classList.add('opacity-0', 'pointer-events-none');
    if(closeCropBtn) closeCropBtn.onclick = closeModal;
    if(cancelCropBtn) cancelCropBtn.onclick = closeModal;

    if(cropOverlay) {
        cropOverlay.onmousedown = (e) => {
            const rect = cropOverlay.getBoundingClientRect();
            cropState.mode = 'drawing';
            cropState.startX = e.clientX - rect.left;
            cropState.startY = e.clientY - rect.top;
            cropBox.style.display = 'block';
            updateCropBoxUI(cropState.startX, cropState.startY, 0, 0);
        };
    }

    if(cropBox) {
        cropBox.onmousedown = (e) => {
            e.stopPropagation();
            const rect = cropOverlay.getBoundingClientRect();
            if (e.target.classList.contains('handle')) {
                cropState.mode = 'resizing';
            } else {
                cropState.mode = 'moving';
            }
            cropState.startX = e.clientX - rect.left;
            cropState.startY = e.clientY - rect.top;
            
            cropState.initX = parseFloat(cropBox.style.left);
            cropState.initY = parseFloat(cropBox.style.top);
            cropState.initW = parseFloat(cropBox.style.width);
            cropState.initH = parseFloat(cropBox.style.height);
        };
    }

    window.onmousemove = (e) => {
        if (cropState.mode === 'none' || !cropModal || cropModal.classList.contains('opacity-0')) return;
        
        const rect = cropOverlay.getBoundingClientRect();
        const currentX = e.clientX - rect.left;
        const currentY = e.clientY - rect.top;
        const ratioVal = getCropRatio();

        if (cropState.mode === 'drawing') {
            let w = currentX - cropState.startX;
            let h = currentY - cropState.startY;
            
            if (ratioVal > 0) {
                // Fixed ratio
                const absW = Math.abs(w);
                h = (w >= 0 ? 1 : -1) * (absW / ratioVal) * (h >= 0 ? 1 : -1);
            }

            const finalX = w > 0 ? cropState.startX : cropState.startX + w;
            const finalY = h > 0 ? cropState.startY : cropState.startY + h;
            updateCropBoxUI(finalX, finalY, Math.abs(w), Math.abs(h));
        } else if (cropState.mode === 'moving') {
            const dx = currentX - cropState.startX;
            const dy = currentY - cropState.startY;
            let newX = Math.max(0, Math.min(rect.width - cropState.initW, cropState.initX + dx));
            let newY = Math.max(0, Math.min(rect.height - cropState.initH, cropState.initY + dy));
            updateCropBoxUI(newX, newY, cropState.initW, cropState.initH);
        } else if (cropState.mode === 'resizing') {
            let newW = Math.max(10, cropState.initW + (currentX - cropState.startX));
            let newH = cropState.initH + (currentY - cropState.startY);
            
            if (ratioVal > 0) {
                newH = newW / ratioVal;
            }

            // Boundary checks roughly
            updateCropBoxUI(cropState.initX, cropState.initY, Math.max(10, newW), Math.max(10, newH));
        }
    };

    window.onmouseup = () => {
        if (cropState.mode !== 'none') cropState.mode = 'none';
    };

    function updateCropBoxUI(x, y, w, h) {
        if(!cropBox) return;
        cropBox.style.left = x + 'px';
        cropBox.style.top = y + 'px';
        cropBox.style.width = w + 'px';
        cropBox.style.height = h + 'px';
    }

    if(applyCropBtn) {
        applyCropBtn.onclick = async () => {
            const rect = cropOverlay.getBoundingClientRect();
            const bX = parseFloat(cropBox.style.left);
            const bY = parseFloat(cropBox.style.top);
            const bW = parseFloat(cropBox.style.width);
            const bH = parseFloat(cropBox.style.height);

            if (!bW || bW < 5) {
                showToast('請先劃出裁切範圍', 'warning');
                return;
            }

            const config = {
                xP: bX / rect.width,
                yP: bY / rect.height,
                wP: bW / rect.width,
                hP: bH / rect.height
            };

            applyCropBtn.disabled = true;
            applyCropBtn.innerText = '裁切中...';

            const tempCanvas = document.createElement('canvas');
            const tempCtx = tempCanvas.getContext('2d');
            const newFrames = [];

            try {
                for (const f of State.rawFrames) {
                    const img = await loadImage(f.dataUrl);
                    const rX = img.width * config.xP;
                    const rY = img.height * config.yP;
                    const rW = img.width * config.wP;
                    const rH = img.height * config.hP;
                    
                    tempCanvas.width = rW;
                    tempCanvas.height = rH;
                    tempCtx.drawImage(img, rX, rY, rW, rH, 0, 0, rW, rH);
                    newFrames.push(tempCanvas.toDataURL('image/jpeg', 0.95));
                }

                State.croppedFrames = newFrames;
                State.processedFrames = []; // Clear processed because size changed
                renderGallery();
                closeModal();
                showToast('裁切已套用至所有圖片', 'success');
            } catch (e) {
                console.error(e);
                showToast('裁切失敗', 'error');
            } finally {
                applyCropBtn.disabled = false;
                applyCropBtn.innerText = '套用至所有圖片';
            }
        };
    }
}
