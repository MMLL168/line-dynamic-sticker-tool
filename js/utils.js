// State Management
const State = {
    // Step 1 -> Step 2
    rawFrames: [],     // Array of { dataUrl, time }
    croppedFrames: [], // Array of dataUrl (processed in Step 1)
    
    // Step 2 -> Step 3
    processedFrames: [], // Array of { id, originalUrl, processedUrl, status }
    
    // Step 3
    apngUrl: null
};

// Toast Notification System
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    
    const bgColors = {
        'info': 'bg-slate-800',
        'success': 'bg-green-600',
        'error': 'bg-red-500',
        'warning': 'bg-amber-500'
    };
    
    const icons = {
        'info': 'info',
        'success': 'check-circle',
        'error': 'alert-circle',
        'warning': 'alert-triangle'
    };

    toast.className = `${bgColors[type]} text-white px-6 py-3 rounded-full shadow-lg flex items-center gap-3 transform transition-all duration-300 pointer-events-auto translate-x-full opacity-0 min-w-[300px] z-50`;
    toast.innerHTML = `
        <i data-lucide="${icons[type]}" class="w-5 h-5"></i>
        <span class="font-medium text-sm">${message}</span>
    `;

    container.appendChild(toast);
    lucide.createIcons();

    // Trigger animation
    requestAnimationFrame(() => {
        toast.classList.remove('translate-x-full', 'opacity-0');
    });

    setTimeout(() => {
        toast.classList.add('translate-x-full', 'opacity-0');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Utility to load image from URL
function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

// Helper to download file
function downloadFile(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

