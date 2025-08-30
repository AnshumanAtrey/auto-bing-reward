import { log } from './logging.js';

async function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

async function waitForTabLoad(tabId) {
    return new Promise(resolve => {
        const listener = (updatedTabId, changeInfo) => {
            if (updatedTabId === tabId && changeInfo.status === 'complete') {
                chrome.tabs.onUpdated.removeListener(listener);
                resolve();
            }
        };
        chrome.tabs.onUpdated.addListener(listener);
    });
}

// Clicks the first available element and manages the new tab.
async function clickNextAvailable(tabId, selector) {
    await log(`🔎 Searching for task with selector: ${selector}`);
    
    // *** CRITICAL FIX: Re-inject the content script before every action ***
    // This ensures the worker is always present, even if the page reloaded.
    await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content.js']
    });

    // Now, send the command to the (guaranteed to be present) worker script
    const clickResult = await chrome.tabs.sendMessage(tabId, {
        action: 'findAndClickNext',
        selector: selector
    });

    if (clickResult && clickResult.clicked) {
        await log(`  ✅ Click simulated for task: "${clickResult.title}"`);
        const newTab = await new Promise(resolve => {
            chrome.tabs.onCreated.addListener(function listener(tab) {
                chrome.tabs.update(tabId, { active: true });
                chrome.tabs.onCreated.removeListener(listener);
                resolve(tab);
            });
        });
        
        await log(`    Tab opened (ID: ${newTab.id}). Waiting 5 seconds...`);
        await sleep(5000);
        try { await chrome.tabs.remove(newTab.id); await log(`    Tab closed.`); } catch (e) { await log(`    Tab was already closed.`); }
        await sleep(2000);
        return true; // We successfully processed an item
    }
    
    await log(`👍 No more tasks found for this selector.`);
    return false; // No more items to process
}

async function handlePunchCards(tabId, DASHBOARD_URL) {
    await log("--- Phase 1: Checking for Punch Cards ---");
    // We need to inject the script here first to check for the punch card
    await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content.js']
    });
    const punchCardUrl = await chrome.tabs.sendMessage(tabId, { action: 'findPunchCardUrl' });

    if (!punchCardUrl) {
        await log("✅ No active punch cards found.");
        return;
    }

    await log(`➡️ Found punch card. Navigating to: ${punchCardUrl}`);
    await chrome.tabs.update(tabId, { url: punchCardUrl });
    await waitForTabLoad(tabId);
    await sleep(3000);

    const subTaskSelector = '.punchcard-row:not(:has(.punchcard-complete)) a.offer-cta';
    while (await clickNextAvailable(tabId, subTaskSelector)) {
        await log(`  ↻ Checking for more punch card sub-tasks...`);
        await sleep(3000);
    }
    
    await log(`➡️ Punch card processed. Returning to dashboard...`);
    await chrome.tabs.update(tabId, { url: DASHBOARD_URL });
    await waitForTabLoad(tabId);
}

async function handleDailySets(tabId) {
    await log("--- Phase 2: Checking for Daily Activities ---");
    await sleep(3000);
    const dailySetSelector = '#daily-sets mee-card:not(.task-clicked), #more-activities mee-card:not(.task-clicked)';
    
    while (await clickNextAvailable(tabId, dailySetSelector)) {
        await log(`  ↻ Checking for more daily activities...`);
        await sleep(2000);
    }
}

// Main Controller
async function runRewardTasks() {
    await log("--- Auto Reward Script Initialized (v10 - Resilient) ---");
    const DASHBOARD_URL = "https://rewards.bing.com/";
    let rewardsTab;

    try {
        let tabs = await chrome.tabs.query({ url: `${DASHBOARD_URL}*` });
        rewardsTab = tabs.length > 0 ? tabs[0] : await chrome.tabs.create({ url: DASHBOARD_URL });
        await chrome.tabs.update(rewardsTab.id, { url: DASHBOARD_URL, active: true });
        await waitForTabLoad(rewardsTab.id);
    } catch (error) {
        await log(`❌ Error setting up rewards tab: ${error.message}`);
        return;
    }

    await log(`Successfully located rewards tab (ID: ${rewardsTab.id}).`);
    
    await handlePunchCards(rewardsTab.id, DASHBOARD_URL);
    await handleDailySets(rewardsTab.id);

    await log("✅ Automation Complete. Reloading page.");
    await sleep(2000);
    chrome.tabs.reload(rewardsTab.id);
}

// Listeners
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'runTasks') {
        runRewardTasks().then(() => sendResponse({ message: "Automation Started..." }));
        return true;
    }
    if (request.action === 'getLogs') {
        chrome.storage.local.get('logHistory').then(data => {
            sendResponse({ logs: data.logHistory || [] });
        });
        return true;
    }
    if (request.action === 'clearLogs') {
        chrome.storage.local.set({ logHistory: [] }).then(() => {
            log("📋 Log history cleared by user.");
            sendResponse({ success: true });
        });
        return true;
    }
});