// js/voting.js

import { databases, functions, V_DATABASE_ID, V_LISTS_ID, V_VOTE_FUNCTION_ID, Query } from './appwrite-config.js';

// --- Global DOM References ---
const listsDisplay = document.getElementById('lists-display');

// --- Global Variable --
let activeLists = []; // Array to hold all fetched lists

/**
 * Renders the HTML structure for a single voting list.
 * @param {Object} listDoc - Appwrite document of the list.
 */
function renderList(listDoc) {
    const listData = listDoc;
    const listId = listDoc.$id;
    const userId = window.currentUser ? window.currentUser.$id : null;

    const listElement = document.createElement('div');
    listElement.className = 'votum-list';
    
    // Check if the current user has already voted
    // NOTE: We assume the voting history check will happen securely in the Appwrite Function,
    // but for the UI, we'll check if a 'voted' class exists (placeholder logic, will rely on Function output)
    const hasVoted = false; // We can't know this until we try to vote or fetch a user-specific list of votes.

    listElement.innerHTML = `
        <h3>${listData.title}</h3>
        <p class="creator-info">Created by: 
            <strong>${listData.isAnonymous ? 'Anonymous' : listData.creatorName}</strong> 
            (Total Votes: ${listData.voteCount || 0})
        </p>
        <p>${listData.description}</p>
        
        <div class="people-container" id="people-${listId}">
        </div>
        
        <button class="vote-submit-btn" id="submit-${listId}" disabled>
            ${hasVoted ? 'VOTE ALREADY SUBMITTED' : 'Select a Person Above to Vote'}
        </button>
        <p id="message-${listId}" class="message-text"></p>
    `;

    // --- Sort people by score (Highest score is Rank 1) ---
    listData.people.sort((a, b) => (b.score || 0) - (a.score || 0));

    const peopleContainer = listElement.querySelector(`#people-${listId}`);
    let selectedPersonName = null;

    listData.people.forEach((person, index) => {
        const personEl = document.createElement('div');
        personEl.className = 'person-option';
        
        // Add rank display based on score
        const rankDisplay = (person.score || 0) > 0 ? `<span class="rank-badge">Rank ${index + 1}</span>` : '';
        
        personEl.innerHTML = `
            ${rankDisplay}
            <span class="person-name-display">${person.name}</span>
            <span class="person-score">${person.score || 0} Votes</span>
        `;
        
        if (!hasVoted) {
            personEl.addEventListener('click', () => {
                // Clear previous selection
                peopleContainer.querySelectorAll('.person-option').forEach(p => p.classList.remove('selected'));
                // Select current one
                personEl.classList.add('selected');
                selectedPersonName = person.name;
                
                const submitBtn = listElement.querySelector(`#submit-${listId}`);
                submitBtn.disabled = false;
                submitBtn.textContent = `Vote for ${person.name}`;
            });
        }
        
        peopleContainer.appendChild(personEl);
    });
    
    if (hasVoted) {
        peopleContainer.style.pointerEvents = 'none';
        listElement.querySelector(`#submit-${listId}`).disabled = true;
    }
    
    // Attach vote handler to the submit button
    const submitBtn = listElement.querySelector(`#submit-${listId}`);
    submitBtn.addEventListener('click', () => handleVote(listId, selectedPersonName, submitBtn));

    listsDisplay.appendChild(listElement);
}


/**
 * Handles the voting action by calling the Appwrite Server Function securely.
 * @param {string} listId - The document ID of the list being voted on.
 * @param {string} selectedPersonName - The name of the person being voted for.
 * @param {HTMLElement} submitBtn - The button element to update state on.
 */
async function handleVote(listId, selectedPersonName, submitBtn) {
    if (!window.currentUser) {
        alert("You must be logged in to vote.");
        return;
    }

    if (!selectedPersonName) {
        alert("Please select a person before submitting your vote.");
        return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Casting Vote...";
    const messageEl = document.getElementById(`message-${listId}`);
    messageEl.textContent = '';
    
    const userId = window.currentUser.$id;

    try {
        // --- Appwrite Function Execution (Replaces Firestore Transaction) ---
        // This executes the server-side logic securely, which is crucial for atomicity.
        const execution = await functions.createExecution(
            V_VOTE_FUNCTION_ID,
            JSON.stringify({ 
                listId: listId, 
                personName: selectedPersonName, 
                userId: userId 
            }),
            false // async: false for immediate feedback
        );
        
        const responseData = JSON.parse(execution.responseBody);

        if (execution.status === 'completed' && responseData.success) {
            messageEl.textContent = "Vote Submitted Successfully!";
            messageEl.style.color = 'green';
            document.getElementById(`people-${listId}`).style.pointerEvents = 'none';
            submitBtn.textContent = 'VOTE SUBMITTED';
            // Simple page refresh to see updated scores
            setTimeout(() => window.location.reload(), 1500); 
        } else {
             // Handle custom error messages from the function
            const errorMessage = responseData.error || 'Voting failed due to an unexpected server issue.';
            messageEl.textContent = errorMessage;
            messageEl.style.color = 'red';
            submitBtn.textContent = 'Vote Failed. Try again.';
            submitBtn.disabled = false;
        }


    } catch (error) {
        let errorMessage = "An error occurred during voting. Check console.";
        messageEl.textContent = errorMessage;
        messageEl.style.color = 'red';
        console.error("Voting Function Call Failed:", error);
        submitBtn.disabled = false;
        submitBtn.textContent = 'Vote Failed. Try again.';
    }
}


/**
 * Fetches the lists from Appwrite and renders them.
 */
async function fetchAndRenderLists() {
    listsDisplay.innerHTML = '<p>Fetching Votum lists...</p>';
    
    try {
        // Query to get the latest 20 lists
        const response = await databases.listDocuments(
            V_DATABASE_ID,
            V_LISTS_ID,
            [
                Query.orderDesc('$createdAt'),
                Query.limit(20)
            ]
        );

        if (response.documents.length === 0) {
            listsDisplay.innerHTML = '<p>No lists have been created yet. Be the first!</p>';
            return;
        }

        listsDisplay.innerHTML = ''; // Clear loading message
        response.documents.forEach(doc => {
            activeLists.push(doc);
            renderList(doc);
        });
        
    } catch (error) {
        console.error("Error fetching lists:", error);
        listsDisplay.innerHTML = '<p class="error-text">Failed to load lists due to an error.</p>';
    }
}

// Wait for Auth to confirm user status before loading data
async function initializeVotingPage() {
    // A small delay allows auth.js to set window.currentUser
    setTimeout(fetchAndRenderLists, 100);
    // TODO: Add logic to show/hide ads based on user role from window.currentUser.profile.role
}

document.addEventListener('DOMContentLoaded', initializeVotingPage);