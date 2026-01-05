// js/account.js

import { account, databases, V_DATABASE_ID, V_USERS_ID, V_LISTS_ID, Query } from './appwrite-config.js';

// --- Global DOM References ---
const userUsernameDisplay = document.getElementById('user-username-display');
const userEmailDisplay = document.getElementById('user-email-display');
const subscriptionStatus = document.getElementById('subscription-status');
const upgradeButton = document.getElementById('upgrade-button');
const myListsDisplay = document.getElementById('my-lists-display');
const listsCreatedCount = document.getElementById('lists-created-count');


/**
 * Renders the profile details and status.
 * @param {Object} userData - Data from the Appwrite /users/{uid} document.
 */
function renderAccountDetails(userData) {
    // 1. Display Basic Info
    userEmailDisplay.textContent = userData.email;
    userUsernameDisplay.textContent = userData.username;

    // 2. Display Tier Status
    const tier = userData.role || 'free';
    
    if (tier === 'owner') {
        subscriptionStatus.textContent = "OWNER/MAX TIER: All features unlocked.";
        subscriptionStatus.className = 'limit-status owner-tier';
        upgradeButton.style.display = 'none';
    } else {
        const displayTier = tier.toUpperCase() + ' Tier';
        subscriptionStatus.textContent = `Current Status: ${displayTier}`;
        subscriptionStatus.className = tier === 'plus' ? 'limit-status plus-tier' : 'limit-status free-tier';

        if (tier === 'free') {
            upgradeButton.style.display = 'inline-block';
            upgradeButton.onclick = () => alert("Upgrade process initiated (You would implement a payment flow here).");
        } else {
            upgradeButton.style.display = 'none';
        }
    }
    
    // 3. Update List Count
    listsCreatedCount.textContent = userData.listsCreated || 0;
}


/**
 * Fetches the user's created lists and renders them on the account page.
 * @param {string} userId - The ID of the current user.
 */
async function fetchAndRenderUserLists(userId) {
    if (!myListsDisplay) return;

    try {
        // Query Appwrite for lists where the creatorId matches the current user's ID
        const response = await databases.listDocuments(
            V_DATABASE_ID,
            V_LISTS_ID,
            [
                Query.equal('creatorId', userId),
                Query.orderDesc('$createdAt')
            ]
        );

        const lists = response.documents;
        myListsDisplay.innerHTML = ''; // Clear loading message

        if (lists.length === 0) {
            myListsDisplay.innerHTML = '<li><p>You haven\'t created any lists yet.</p></li>';
            return;
        }

        lists.forEach(list => {
            const listItem = document.createElement('li');
            listItem.className = 'my-list-item';
            listItem.innerHTML = `
                <h4>${list.title}</h4>
                <p>Status: Published</p>
                <p>Total Votes: <strong>${list.voteCount || 0}</strong></p>
                <button onclick="viewListDetails('${list.$id}')" class="secondary-btn">View Results</button>
            `;
            myListsDisplay.appendChild(listItem);
        });

    } catch (error) {
        console.error("Error fetching user lists:", error);
        myListsDisplay.innerHTML = '<li><p class="error-text">Failed to load your lists.</p></li>';
    }
}

// Function to view results (placeholder)
window.viewListDetails = function(listId) {
    // For now, redirect to the voting page but eventually link to a dedicated results page
    alert(`Viewing results for List ID: ${listId}. You would implement a detailed results view here.`);
    // window.location.href = `results.html?listId=${listId}`; 
}


// --- Main Initialization when user is logged in (Waits for Auth.js to finish) --
// We wait for the window.currentUser object to be populated by auth.js
async function initializeAccountPage() {
    // Check if the auth state has been processed and user is available
    if (window.currentUser && window.currentUser.profile) {
        const userId = window.currentUser.$id;
        const userProfile = window.currentUser.profile;

        renderAccountDetails(userProfile);
        fetchAndRenderUserLists(userId);
    } else {
        // Small delay to wait for auth.js to finish
        setTimeout(initializeAccountPage, 100); 
    }
}

document.addEventListener('DOMContentLoaded', initializeAccountPage);