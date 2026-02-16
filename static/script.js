// File handling
let selectedFiles = [];

const imageInput = document.getElementById('imageInput');
const uploadArea = document.getElementById('uploadArea');
const fileList = document.getElementById('fileList');
const processBtn = document.getElementById('processBtn');
const previewSection = document.getElementById('previewSection');
const previewGrid = document.getElementById('previewGrid');
const progressContainer = document.getElementById('progressContainer');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const downloadAllBtn = document.getElementById('downloadAllBtn');
const clearPreviewBtn = document.getElementById('clearPreviewBtn');
const baseDatetimeInput = document.getElementById('base_datetime');
const timestampFormatInput = document.getElementById('timestamp_format');
const incrementTimeBtn = document.getElementById('incrementTimeBtn');

// File input change handler
imageInput.addEventListener('change', handleFileSelect);

// Drag and drop handlers
uploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadArea.classList.add('dragover');
});

uploadArea.addEventListener('dragleave', () => {
    uploadArea.classList.remove('dragover');
});

uploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    const files = Array.from(e.dataTransfer.files).filter(file => file.type.startsWith('image/'));
    handleFiles(files);
});

// Click to upload
uploadArea.addEventListener('click', () => {
    imageInput.click();
});

// Manual +1 minute for date/time
incrementTimeBtn.addEventListener('click', async () => {
    const payload = {
        base_datetime: baseDatetimeInput.value || '',
        timestamp_format: timestampFormatInput.value || '%Y-%m-%d %H:%M:%S'
    };

    incrementTimeBtn.disabled = true;
    try {
        const response = await fetch('/increment-time', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const result = await response.json();
        if (!response.ok) {
            throw new Error(result.error || 'Failed to increment time');
        }

        baseDatetimeInput.value = result.base_datetime;
    } catch (error) {
        showError(error.message);
    } finally {
        incrementTimeBtn.disabled = false;
    }
});

function handleFileSelect(e) {
    const files = Array.from(e.target.files).filter(file => file.type.startsWith('image/'));
    handleFiles(files);
}

function handleFiles(files) {
    selectedFiles = files;
    displayFileList();
    processBtn.disabled = files.length === 0;
}

function displayFileList() {
    fileList.innerHTML = '';
    selectedFiles.forEach((file, index) => {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        fileItem.innerHTML = `
            <span class="file-name">${file.name}</span>
            <span class="file-size">${formatFileSize(file.size)}</span>
        `;
        fileList.appendChild(fileItem);
    });
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// Process images
processBtn.addEventListener('click', async () => {
    if (selectedFiles.length === 0) return;

    // Get settings
    const settings = {
        location1: document.getElementById('location1').value || '',
        location2: document.getElementById('location2').value || '',
        base_datetime: document.getElementById('base_datetime').value || '',
        timestamp_format: document.getElementById('timestamp_format').value || '%Y-%m-%d %H:%M:%S',
        coordinates: document.getElementById('coordinates').value || '',
        font_size: document.getElementById('font_size').value || 24,
        font_color: document.getElementById('font_color').value || '#FFFFFF',
        margin: document.getElementById('margin').value || 10
    };

    // Show progress
    progressContainer.style.display = 'block';
    progressFill.style.width = '0%';
    progressText.textContent = 'Uploading and processing...';
    processBtn.disabled = true;
    previewSection.style.display = 'none';

    try {
        // Prepare form data
        const formData = new FormData();
        selectedFiles.forEach(file => {
            formData.append('images[]', file);
        });
        
        Object.keys(settings).forEach(key => {
            formData.append(key, settings[key]);
        });

        // Send request
        const response = await fetch('/process', {
            method: 'POST',
            body: formData
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || 'Failed to process images');
        }

        // Update progress
        progressFill.style.width = '100%';
        progressText.textContent = 'Processing complete!';

        // Display previews
        displayPreviews(result.images);

        // Clear file list and reset file input (but keep settings)
        selectedFiles = [];
        fileList.innerHTML = '';
        imageInput.value = '';
        processBtn.disabled = true;

    } catch (error) {
        progressContainer.style.display = 'none';
        showError(error.message);
        processBtn.disabled = false;
    }
});

function displayPreviews(images) {
    previewGrid.innerHTML = '';
    images.forEach((image, index) => {
        const previewItem = document.createElement('div');
        previewItem.className = 'preview-item';
        previewItem.innerHTML = `
            <img src="data:${image.mime_type};base64,${image.data}" alt="${image.filename}">
            <div class="preview-filename">${image.filename}</div>
            <button class="btn-download" onclick="downloadImage('${image.data}', '${image.filename}')">
                Download
            </button>
        `;
        previewGrid.appendChild(previewItem);
    });

    previewSection.style.display = 'block';
    progressContainer.style.display = 'none';
    processBtn.disabled = false;

    // Scroll to preview section
    previewSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Make downloadImage globally accessible
window.downloadImage = function(base64Data, filename) {
    // Convert base64 to blob
    const byteCharacters = atob(base64Data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: 'image/jpeg' });

    // Create download link
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename.replace(/\.[^/.]+$/, '') + '_stamped.jpg';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

// Download all images
downloadAllBtn.addEventListener('click', () => {
    const downloadButtons = previewGrid.querySelectorAll('.btn-download');
    downloadButtons.forEach((btn, index) => {
        setTimeout(() => {
            btn.click();
        }, index * 300); // Stagger downloads
    });
});

// Clear preview section
clearPreviewBtn.addEventListener('click', () => {
    previewGrid.innerHTML = '';
    previewSection.style.display = 'none';
});

function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message;
    
    const uploadPanel = document.querySelector('.upload-panel');
    uploadPanel.insertBefore(errorDiv, uploadPanel.firstChild);
    
    setTimeout(() => {
        errorDiv.remove();
    }, 5000);
}

// Settings preview update (optional - could update preview in real-time)
// For now, settings are applied when processing
