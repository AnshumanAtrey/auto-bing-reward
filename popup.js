document.addEventListener('DOMContentLoaded', () => {
    const runBtn = document.getElementById('runBtn');
    const downloadBtn = document.getElementById('downloadBtn');
    const clearBtn = document.getElementById('clearBtn');
    const statusDiv = document.getElementById('status');

    // --- Check for existing logs to show/hide buttons ---
    chrome.storage.local.get('logHistory', (data) => {
        if (data.logHistory && data.logHistory.length > 0) {
            downloadBtn.style.display = 'block';
            clearBtn.style.display = 'block';
        }
    });

    // --- Manual Run Button ---
    runBtn.addEventListener('click', () => {
        statusDiv.textContent = 'Manual run initiated...';
        runBtn.disabled = true;
        chrome.runtime.sendMessage({ action: 'runTasks' }, (response) => {
            statusDiv.textContent = "Automation started...";
            runBtn.disabled = false;
        });
    });

    // --- Download Logs Button ---
    downloadBtn.addEventListener('click', () => {
        statusDiv.textContent = 'Preparing log file...';
        chrome.runtime.sendMessage({ action: 'getLogs' }, (response) => {
            if (response && response.logs && response.logs.length > 0) {
                const logData = response.logs.join('\r\n');
                const blob = new Blob([logData], { type: 'text/plain' });
                const url = URL.createObjectURL(blob);
                const now = new Date();
                const timestamp = now.toISOString().slice(0, 19).replace(/:/g, '-');
                const filename = `auto-bing-reward-log-${timestamp}.txt`;
                chrome.downloads.download({ url: url, filename: filename, saveAs: true }, () => {
                    URL.revokeObjectURL(url);
                    statusDiv.textContent = 'Log file ready!';
                });
            } else {
                statusDiv.textContent = 'No logs to download.';
            }
        });
    });

    // --- Clear Logs Button ---
    clearBtn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ action: 'clearLogs' }, () => {
            statusDiv.textContent = 'Logs cleared!';
            downloadBtn.style.display = 'none';
            clearBtn.style.display = 'none';
        });
    });
});