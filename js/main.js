// Main Application Logic
document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();
    // initStep1 will be called after mode selection now, or init handled inside
    
    const welcomeScreen = document.getElementById('welcome-screen');
    const step1Section = document.getElementById('step1');
    const btnGridMode = document.getElementById('btn-grid-mode');
    const btnVideoMode = document.getElementById('btn-video-mode');
    const btnSliceMode = document.getElementById('btn-slice-mode');
    const globalResetBtn = document.getElementById('globalResetBtn');
    
    // Mode Selection Logic
    if (btnGridMode && btnVideoMode && btnSliceMode) {
        
        // 1. Slice Mode (Cut and Download)
        btnSliceMode.addEventListener('click', () => {
            enterMode('slice');
        });

        // 2. Grid APNG Mode
        btnGridMode.addEventListener('click', () => {
            enterMode('grid');
        });

        // 3. Video Mode
        btnVideoMode.addEventListener('click', () => {
            enterMode('video');
        });
    } else {
        // Fallback
        initStep1();
    }
    
    function enterMode(mode) {
        welcomeScreen.classList.add('hidden');
        step1Section.classList.remove('hidden');
        if(globalResetBtn) globalResetBtn.classList.remove('hidden');
        
        const uploadZone = document.getElementById('s1-uploadZone');
        const gridUploadZone = document.getElementById('s1-gridUploadZone');
        const sliceUploadZone = document.getElementById('s1-sliceUploadZone');

        // Hide all first
        uploadZone.classList.add('hidden');
        gridUploadZone.classList.add('hidden');
        if(sliceUploadZone) sliceUploadZone.classList.add('hidden');

        // Show relevant
        if (mode === 'video') {
            uploadZone.classList.remove('hidden');
            initStep1('video');
        } else if (mode === 'grid') {
            gridUploadZone.classList.remove('hidden');
            initStep1('grid');
        } else if (mode === 'slice') {
            if(sliceUploadZone) sliceUploadZone.classList.remove('hidden');
            initStep1('slice');
        }
    }

    if(globalResetBtn) {
        globalResetBtn.addEventListener('click', () => {
            if(confirm('確定要回到首頁嗎？目前的進度將會遺失。')) {
                location.reload();
            }
        });
    }

    // Setup Navigation (if needed, mainly controlled by buttons)
    window.navigateToStep = (stepNumber) => {
        // Update Indicators
        document.querySelectorAll('.step-indicator').forEach(el => {
            const step = parseInt(el.dataset.step);
            el.classList.remove('active', 'completed');
            if (step === stepNumber) el.classList.add('active');
            if (step < stepNumber) el.classList.add('completed');
        });

        // Update Mobile Progress
        const progress = document.getElementById('mobileProgress');
        if (progress) {
            progress.style.width = `${(stepNumber / 3) * 100}%`;
        }

        // Show/Hide Sections
        document.querySelectorAll('.step-section').forEach(el => el.classList.add('hidden'));
        
        const activeSection = document.getElementById(`step${stepNumber}`);
        if(activeSection) activeSection.classList.remove('hidden');

        // Trigger Init for specific steps if needed
        if (stepNumber === 2) initStep2();
        if (stepNumber === 3) initStep3();

        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // Global navigation handlers for debug/dev (optional)
    document.querySelectorAll('.step-indicator').forEach(el => {
        el.addEventListener('click', () => {
            const step = parseInt(el.dataset.step);
            // Allow navigation only if previous steps have data or for dev purposes
            // For now, we allow free navigation for testing, or restrict based on state?
            // User requested a strict step-by-step flow, so maybe restrict.
            // Let's restricting "forward" jumping if no data, but allow "backward".
            
            const currentStep = getCurrentStep();
            if (step < currentStep) {
                navigateToStep(step);
            } else if (step > currentStep) {
                 // Check if data exists to proceed
                 if (step === 2 && State.croppedFrames.length > 0) navigateToStep(2);
                 if (step === 3 && State.processedFrames.filter(f => f.status === 'completed').length > 0) navigateToStep(3);
            }
        });
    });
});

function getCurrentStep() {
    if (!document.getElementById('step1').classList.contains('hidden')) return 1;
    if (!document.getElementById('step2').classList.contains('hidden')) return 2;
    if (!document.getElementById('step3').classList.contains('hidden')) return 3;
    return 1;
}
