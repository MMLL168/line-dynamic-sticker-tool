// Step 2: Background Removal
let isStep2Initialized = false;
// State specific to Step 2 (Module Level)
let s2_currentEditId = null;
let s2_editHistory = [];
let s2_isProcessing = false;

function initStep2() {
    const gallery = document.getElementById('s2-gallery');
    
    // Always check for data/render on entry
    if (State.croppedFrames.length === 0 && State.processedFrames.length === 0) {
        gallery.innerHTML = '<div class="col-span-full text-center text-slate-400 py-10">無圖片可處理，請先回上一步。</div>';
    } else if (State.processedFrames.length === 0) {
        // First entry, init from Step 1 data
        State.processedFrames = State.croppedFrames.map((url, idx) => ({
            id: idx.toString(),
            name: `frame_${idx+1}`,
            originalUrl: url,
            processedUrl: null,
            status: 'idle'
        }));
        renderGallery();
    } else {
        renderGallery(); // Re-render if coming back
    }

    if (isStep2Initialized) return;
    isStep2Initialized = true;

    const processAllBtn = document.getElementById('s2-processAllBtn');
    const toleranceInput = document.getElementById('s2-tolerance');
    const toleranceVal = document.getElementById('s2-toleranceVal');
    const goToStep3Btn = document.getElementById('goToStep3Btn');

    // Modal Elements
    const editModal = document.getElementById('editModal');
    const editCanvas = document.getElementById('editCanvas');
    const editSaveBtn = document.getElementById('edit-saveBtn');
    const editCloseBtn = document.getElementById('edit-closeBtn');
    const editUndoBtn = document.getElementById('edit-undoBtn');
    const editToleranceInput = document.getElementById('edit-tolerance');
    const editToleranceVal = document.getElementById('edit-toleranceVal');
    
    // Tools
    const toolMagic = document.getElementById('tool-magic');
    const toolEraser = document.getElementById('tool-eraser');
    const eraserSettings = document.getElementById('eraser-settings');
    const eraserSizeInput = document.getElementById('eraser-size');
    const editBgToggleBtn = document.getElementById('edit-bg-toggle');
    const editCanvasContainer = document.getElementById('editCanvasContainer');

    let currentTool = 'magic'; // 'magic', 'eraser'
    let isDrawing = false;
    let isLightBg = false;

    // --- Events ---
    toleranceInput.addEventListener('input', (e) => toleranceVal.innerText = e.target.value);
    
    // BG Toggle
    if (editBgToggleBtn && editCanvasContainer) {
        editBgToggleBtn.addEventListener('click', () => {
            isLightBg = !isLightBg;
            if (isLightBg) {
                editCanvasContainer.classList.remove('bg-zinc-950', 'bg-checkerboard-dark');
                editCanvasContainer.classList.add('bg-white', 'bg-checkerboard');
                editBgToggleBtn.innerHTML = '<i data-lucide="moon" class="w-3 h-3"></i> 背景';
            } else {
                editCanvasContainer.classList.add('bg-zinc-950', 'bg-checkerboard-dark');
                editCanvasContainer.classList.remove('bg-white', 'bg-checkerboard');
                editBgToggleBtn.innerHTML = '<i data-lucide="sun" class="w-3 h-3"></i> 背景';
            }
            lucide.createIcons();
        });
    }

    // Tool Switching
    toolMagic.addEventListener('click', () => setTool('magic'));
    toolEraser.addEventListener('click', () => setTool('eraser'));

    function setTool(tool) {
        currentTool = tool;
        if(tool === 'magic') {
            toolMagic.classList.add('bg-indigo-600', 'text-white', 'shadow-sm');
            toolMagic.classList.remove('text-zinc-400', 'hover:text-white', 'hover:bg-zinc-700');
            toolEraser.classList.remove('bg-indigo-600', 'text-white', 'shadow-sm');
            toolEraser.classList.add('text-zinc-400', 'hover:text-white', 'hover:bg-zinc-700');
            eraserSettings.classList.add('hidden');
            editCanvas.style.cursor = 'crosshair';
        } else {
            toolEraser.classList.add('bg-indigo-600', 'text-white', 'shadow-sm');
            toolEraser.classList.remove('text-zinc-400', 'hover:text-white', 'hover:bg-zinc-700');
            toolMagic.classList.remove('bg-indigo-600', 'text-white', 'shadow-sm');
            toolMagic.classList.add('text-zinc-400', 'hover:text-white', 'hover:bg-zinc-700');
            eraserSettings.classList.remove('hidden');
            editCanvas.style.cursor = 'cell'; // or custom cursor
        }
    }
    
    processAllBtn.addEventListener('click', async () => {
        if (s2_isProcessing) return;
        s2_isProcessing = true;
        processAllBtn.disabled = true;
        processAllBtn.innerHTML = '<i class="animate-spin" data-lucide="loader-2"></i> 處理中...';
        lucide.createIcons();

        const tol = parseInt(toleranceInput.value);
        
        for (let img of State.processedFrames) {
            // Update UI status
            const el = document.getElementById(`card-${img.id}`);
            if(el) el.querySelector('.status-badge').innerHTML = '<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i>';
            lucide.createIcons();

            // Process: For grid, we try to detect background from corners. 
            // Often (0,0) works, but maybe check 4 corners
            img.processedUrl = await processWithWand(img.originalUrl, null, null, tol, true); // true = auto mode (4 corners)
            
            img.status = 'completed';
            
            // Update UI result
            if(el) {
                el.querySelector('img').src = img.processedUrl;
                el.querySelector('.status-badge').innerHTML = '<i data-lucide="check-circle" class="w-4 h-4 text-green-500"></i>';
                lucide.createIcons();
            }
        }

        s2_isProcessing = false;
        processAllBtn.disabled = false;
        processAllBtn.innerHTML = '<i data-lucide="play"></i> 全部自動去背';
        lucide.createIcons();
        showToast('批次處理完成', 'success');
    });

    goToStep3Btn.addEventListener('click', () => {
        if (State.processedFrames.filter(i => i.status === 'completed').length === 0) {
            showToast('請至少處理一張圖片', 'warning');
            return;
        }
        navigateToStep(3);
    });

    // --- Modal Logic ---
    window.openEditModal = async (id) => {
        s2_currentEditId = id;
        const imgObj = State.processedFrames.find(i => i.id === id);
        if(!imgObj) return;

        editModal.classList.remove('opacity-0', 'pointer-events-none');
        
        // Load image to canvas
        const ctx = editCanvas.getContext('2d');
        const img = await loadImage(imgObj.processedUrl || imgObj.originalUrl);
        
        editCanvas.width = img.width;
        editCanvas.height = img.height;
        ctx.clearRect(0,0, editCanvas.width, editCanvas.height);
        ctx.drawImage(img, 0, 0);

        // Init history
        s2_editHistory = [ctx.getImageData(0,0, editCanvas.width, editCanvas.height)];
    };

    const closeEditModal = () => {
        editModal.classList.add('opacity-0', 'pointer-events-none');
        s2_currentEditId = null;
        s2_editHistory = [];
    };

    editCloseBtn.addEventListener('click', closeEditModal);
    
    editSaveBtn.addEventListener('click', () => {
        if(!s2_currentEditId) return;
        const newDataUrl = editCanvas.toDataURL('image/png');
        
        const idx = State.processedFrames.findIndex(i => i.id === s2_currentEditId);
        if(idx !== -1) {
            State.processedFrames[idx].processedUrl = newDataUrl;
            State.processedFrames[idx].status = 'completed';
        }
        
        renderGallery();
        closeEditModal();
        showToast('變更已儲存', 'success');
    });

    editUndoBtn.addEventListener('click', () => {
        if(s2_editHistory.length <= 1) return;
        s2_editHistory.pop(); // Remove current state
        const prevData = s2_editHistory[s2_editHistory.length - 1];
        const ctx = editCanvas.getContext('2d');
        ctx.putImageData(prevData, 0, 0);
    });

    editCanvas.addEventListener('mousedown', (e) => {
        if(currentTool === 'magic') {
            const rect = editCanvas.getBoundingClientRect();
            const scaleX = editCanvas.width / rect.width;
            const scaleY = editCanvas.height / rect.height;
            
            const x = Math.floor((e.clientX - rect.left) * scaleX);
            const y = Math.floor((e.clientY - rect.top) * scaleY);

            const ctx = editCanvas.getContext('2d');
            const imgData = ctx.getImageData(0, 0, editCanvas.width, editCanvas.height);
            const tol = parseInt(editToleranceInput.value);

            const newImgData = floodFill(imgData, x, y, tol);
            ctx.putImageData(newImgData, 0, 0);
            
            s2_editHistory.push(newImgData);
        } else {
            isDrawing = true;
            // Save state before starting stroke
            const ctx = editCanvas.getContext('2d');
            s2_editHistory.push(ctx.getImageData(0, 0, editCanvas.width, editCanvas.height));
            handleEraser(e);
        }
    });

    editCanvas.addEventListener('mousemove', (e) => {
        if(currentTool === 'eraser' && isDrawing) {
            handleEraser(e);
        }
    });

    window.addEventListener('mouseup', () => {
        if(isDrawing) isDrawing = false;
    });

    function handleEraser(e) {
        const rect = editCanvas.getBoundingClientRect();
        const scaleX = editCanvas.width / rect.width;
        const scaleY = editCanvas.height / rect.height;
        
        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;
        const size = parseInt(eraserSizeInput.value);

        const ctx = editCanvas.getContext('2d');
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
    }

    editToleranceInput.addEventListener('input', (e) => editToleranceVal.innerText = e.target.value);
}

// Render Gallery function needs to be outside or available
function renderGallery() {
    const gallery = document.getElementById('s2-gallery');
    gallery.innerHTML = '';
    State.processedFrames.forEach(img => {
        const div = document.createElement('div');
        div.id = `card-${img.id}`;
        div.className = "group relative bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 aspect-square shadow-sm hover:shadow-md transition bg-checkerboard";
        div.innerHTML = `
            <div class="absolute inset-0 p-4 flex items-center justify-center">
                <img src="${img.processedUrl || img.originalUrl}" class="max-w-full max-h-full object-contain">
            </div>
            
            <div class="absolute top-2 right-2 status-badge bg-white rounded-full p-1 shadow-sm">
                ${img.status === 'completed' 
                    ? '<i data-lucide="check-circle" class="w-4 h-4 text-green-500"></i>' 
                    : '<div class="w-4 h-4 rounded-full border-2 border-slate-200"></div>'}
            </div>

            <div class="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center gap-2 backdrop-blur-[2px]">
                <button onclick="openEditModal('${img.id}')" class="bg-white text-slate-800 p-2 rounded-xl shadow-lg hover:scale-110 transition">
                    <i data-lucide="wand-2" class="w-5 h-5"></i>
                </button>
            </div>
        `;
        gallery.appendChild(div);
    });
    lucide.createIcons();
}

// --- Algorithms ---

function processWithWand(url, startX, startY, tolerance, isAuto = false) {
    return new Promise((resolve) => {
        const img = new Image();
        img.src = url;
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            
            let imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            
            if (isAuto) {
                // Auto mode: Robust sampling strategy
                const w = canvas.width;
                const h = canvas.height;
                
                // Sample points: Corners, Inner Corners (to avoid borders), and Edge Midpoints
                const points = [
                    [0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1], // Exact corners
                    [8, 8], [w - 8, 8], [8, h - 8], [w - 8, h - 8], // 8px inwards (skips potential borders)
                    [w / 2, 5], [w / 2, h - 5], [5, h / 2], [w - 5, h / 2] // Edge midpoints
                ];
                
                points.forEach(([px, py]) => {
                    const x = Math.floor(Math.max(0, Math.min(w - 1, px)));
                    const y = Math.floor(Math.max(0, Math.min(h - 1, py)));
                    imgData = floodFill(imgData, x, y, tolerance);
                });
            } else {
                // Manual mode: Single point
                imgData = floodFill(imgData, startX, startY, tolerance);
            }
            
            ctx.putImageData(imgData, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
    });
}

function floodFill(imgData, startX, startY, tolerance) {
    const { width, height, data } = imgData;
    const stack = [[startX, startY]];
    const visited = new Uint8Array(width * height);
    
    // Get target color
    const startIdx = (startY * width + startX) * 4;
    const tR = data[startIdx];
    const tG = data[startIdx + 1];
    const tB = data[startIdx + 2];
    const tA = data[startIdx + 3];

    // If already transparent, do nothing
    if (tA === 0) return imgData;

    while (stack.length > 0) {
        const [x, y] = stack.pop();
        const idx = (y * width + x) * 4;
        const vIdx = y * width + x;

        if (visited[vIdx]) continue;
        visited[vIdx] = 1;

        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const a = data[idx + 3];

        if (a === 0) continue; // Boundary hit (already transparent)

        // Calculate Color Difference (Euclidean distance)
        const diff = Math.sqrt(
            Math.pow(r - tR, 2) +
            Math.pow(g - tG, 2) +
            Math.pow(b - tB, 2)
        );

        if (diff <= tolerance) {
            data[idx + 3] = 0; // Set Alpha to 0

            // Add neighbors
            if (x > 0) stack.push([x - 1, y]);
            if (x < width - 1) stack.push([x + 1, y]);
            if (y > 0) stack.push([x, y - 1]);
            if (y < height - 1) stack.push([x, y + 1]);
        }
    }
    return imgData;
}
