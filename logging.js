// A dedicated module for handling persistent logging.

export async function log(message) {
    const timestamp = new Date().toISOString();
    const formattedMessage = `[${timestamp}] ${message}`;

    // Log to the background console for immediate debugging by the developer
    console.log(formattedMessage);

    // Get the current log history, add the new message, and save it back to persistent storage.
    try {
        const data = await chrome.storage.local.get('logHistory');
        const logs = data.logHistory || [];
        logs.push(formattedMessage);
        await chrome.storage.local.set({ logHistory: logs });
    } catch (error) {
        console.error("Failed to write to chrome.storage:", error);
    }
}