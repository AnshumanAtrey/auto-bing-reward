// This script runs on the page and performs human-like clicks on command.

function simulateHumanClick(element) {
    element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    setTimeout(() => {
        element.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }, 500);
}

// This is the main listener for commands from the background script.
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    // This command finds the main punch card on the dashboard
    if (request.action === 'findPunchCardUrl') {
        const punchCardLink = document.querySelector('mee-rewards-punch-cards mee-hero-item a:not(:has(.mee-icon-StatusCircleCheckmark))');
        sendResponse(punchCardLink ? punchCardLink.href : null);
    }
    
    // This command finds and clicks the next available task based on a selector
    else if (request.action === 'findAndClickNext') {
        const selector = request.selector;
        let elementToClickContainer = null;

        // Find all potential elements (either mee-card or punchcard-row)
        const allElements = document.querySelectorAll(selector);

        // Find the first element that hasn't been marked as 'task-clicked' by our script
        if (selector.includes('mee-card')) {
            // Logic for daily sets: find the first one with "points" that we haven't clicked
            elementToClickContainer = Array.from(allElements).find(card => 
                !card.classList.contains('task-clicked') && card.innerText.toLowerCase().includes('points')
            );
        } else {
            // Logic for punch cards: find the first one we haven't clicked
            elementToClickContainer = Array.from(allElements).find(row => 
                !row.classList.contains('task-clicked')
            );
        }

        if (elementToClickContainer) {
            // Mark this element immediately so we don't find it again on the next run
            elementToClickContainer.classList.add('task-clicked');
            
            const linkElement = elementToClickContainer.querySelector('a');
            if (linkElement) {
                const title = elementToClickContainer.innerText.trim().split('\n')[0] || 'Untitled Task';
                simulateHumanClick(linkElement);
                sendResponse({ clicked: true, title: title });
            } else {
                sendResponse({ clicked: false });
            }
        } else {
            sendResponse({ clicked: false }); // No more tasks found
        }
    }
    return true; // Keep the message channel open for async response
});