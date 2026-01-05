// js/create.js

import { databases, V_DATABASE_ID, V_LISTS_ID, V_USERS_ID, ID, Permission, Role } from './appwrite-config.js';

// --- DOM References ---
const authStatusMessage = document.getElementById('auth-status-message');
const createFormContainer = document.getElementById('create-form-container');
const createListForm = document.getElementById('create-list-form');
const peopleInputs = document.getElementById('people-inputs');
const addPersonBtn = document.getElementById('add-person-btn');
const listLimitInfo = document.getElementById('list-limit-info');
const listPeopleLimitInfo = document.getElementById('list-people-limit-info');

const MAX_FREE_LISTS = 3;
const MAX_FREE_PEOPLE = 10;
const MAX_PLUS_PEOPLE = 50;

let userProfile = null;

// --- Helper Functions ---

function getLimits(role) {
    return {
        maxLists: role === 'free' ? MAX_FREE_LISTS : Infinity,
        maxPeople: role === 'free' ? MAX_FREE_PEOPLE : MAX_PLUS_PEOPLE
    };
}

/**
 * Checks the user's limits and updates the UI.
 * @param {Object} profile - The user's profile document from Appwrite.
 */
function checkLimits(profile) {
    const role = profile.role || 'free';
    const listsCreated = profile.listsCreated || 0;
    const limits = getLimits(role);
    
    listLimitInfo.textContent = `List Creation Limit: ${listsCreated} / ${limits.maxLists === Infinity ? 'Unlimited' : limits.maxLists}`;
    listPeopleLimitInfo.textContent = `People per List Limit: Max ${limits.maxPeople}`;

    if (listsCreated >= limits.maxLists) {
        listLimitInfo.classList.add('error-text');
        authStatusMessage.innerHTML = '<p class="error-text">🛑 You have reached your list creation limit. Upgrade to Plus to create more.</p>';
        createFormContainer.style.display = 'none';
        return false;
    }

    listLimitInfo.classList.remove('error-text');
    return true;
}


function addPersonInput() {
    const limits = getLimits(userProfile.role);
    const currentCount = peopleInputs.children.length;

    if (currentCount >= limits.maxPeople) {
        alert(`You have reached the maximum of ${limits.maxPeople} people for your tier.`);
        return;
    }

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'person-name';
    input.placeholder = `Person ${currentCount + 1} Name`;
    input.required = true;
    
    // Add a remove button for lists over 1 person
    if (currentCount > 0) {
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.textContent = '-';
        removeBtn.className = 'remove-person-btn';
        removeBtn.onclick = () => {
            peopleInputs.removeChild(input);
            peopleInputs.removeChild(removeBtn);
        };
        peopleInputs.appendChild(input);
        peopleInputs.appendChild(removeBtn);
    } else {
        peopleInputs.appendChild(input);
    }
}

async function handleCreateList(e) {
    e.preventDefault();
    const publishBtn = document.getElementById('publish-btn');
    publishBtn.disabled = true;
    publishBtn.textContent = 'Publishing...';
    
    if (!checkLimits(userProfile)) {
        publishBtn.disabled = false;
        publishBtn.textContent = 'Publish List';
        return;
    }

    try {
        const title = document.getElementById('list-title').value;
        const description = document.getElementById('list-description').value;
        const isAnonymous = document.getElementById('is-anonymous').checked;
        const personInputs = Array.from(document.querySelectorAll('.person-name'));
        
        const peopleArray = personInputs
            .map(input => input.value.trim())
            .filter(name => name.length > 0)
            .map(name => ({
                name: name,
                score: 0 // Initial score is 0
            }));
            
        if (peopleArray.length < 2) {
            alert('Please add at least two people to the list.');
            publishBtn.disabled = false;
            publishBtn.textContent = 'Publish List';
            return;
        }

        const userId = window.currentUser.$id;
        const creatorName = userProfile.username;

        // --- Appwrite Database Write (Replaces Firestore doc.set) ---
        const newList = await databases.createDocument(
            V_DATABASE_ID,
            V_LISTS_ID,
            ID.unique(),
            {
                title,
                description,
                creatorId: userId,
                creatorName: creatorName,
                isAnonymous: isAnonymous,
                people: peopleArray,
                voteCount: 0,
            },
            [
                Permission.read(Role.any()), // Anyone can read
                Permission.update(Role.user(userId)), // Only creator can update (e.g., delete)
                Permission.delete(Role.user(userId)), // Only creator can delete
                Permission.write(Role.function('processVote')) // Allow the voting function to write
            ]
        );
        
        // --- Update User's list count (Replaces Firebase Transaction on user profile) ---
        await databases.updateDocument(
            V_DATABASE_ID,
            V_USERS_ID,
            userId,
            { listsCreated: userProfile.listsCreated + 1 }
        );

        alert(`List "${newList.title}" published successfully!`);
        window.location.href = 'voting.html'; // Go to the voting page
        
    } catch (error) {
        console.error("Error creating list:", error);
        alert('Failed to publish list. Check console for details.');
    } finally {
        publishBtn.disabled = false;
        publishBtn.textContent = 'Publish List';
    }
}


// --- Initialization ---
async function initializeCreatePage() {
    // Wait for window.currentUser to be set by auth.js
    if (!window.currentUser || !window.currentUser.profile) {
        authStatusMessage.innerHTML = '<p class="error-text">Redirecting to login...</p>';
        setTimeout(() => window.location.href = 'index.html', 100);
        return;
    }

    userProfile = window.currentUser.profile;
    
    if (checkLimits(userProfile)) {
        authStatusMessage.style.display = 'none';
        createFormContainer.style.display = 'block';
    }
    
    // Check for the initial default input element before adding the listener
    if (peopleInputs.children.length === 0) {
        addPersonInput(); // Ensure at least one input exists
    }
}

addPersonBtn.addEventListener('click', addPersonInput);
createListForm.addEventListener('submit', handleCreateList);
document.addEventListener('DOMContentLoaded', initializeCreatePage);