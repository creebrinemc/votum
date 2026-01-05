// js/auth.js

import { account, databases, V_DATABASE_ID, V_USERS_ID, ID } from './appwrite-config.js';

let isLoginMode = true; 

// --- Shared DOM Elements ---
const navLoggedIn = document.getElementById('logged-in-nav');
const navLoggedOut = document.getElementById('logged-out-nav');
const authForm = document.getElementById('auth-form');
const authSubmitBtn = document.getElementById('auth-submit-btn');
const toggleAuthLink = document.getElementById('toggle-auth');
const authErrorMsg = document.getElementById('auth-error-message');

// --- Helper Functions ---
function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'block';
}

function closeModal(event) {
    if (event.target.classList.contains('modal')) {
        document.getElementById('login-modal').style.display = 'none';
        if (authErrorMsg) authErrorMsg.style.display = 'none'; // Clear error
    }
}

function displayAuthError(message) {
    if (authErrorMsg) {
        // Appwrite errors are often in an object, so we normalize the message
        const normalizedMessage = message.includes('failed') ? 'Login/Sign-up failed. Check email and password.' : message;
        authErrorMsg.textContent = normalizedMessage;
        authErrorMsg.style.display = 'block';
    }
}

function toggleAuthMode() {
    isLoginMode = !isLoginMode;
    if (authSubmitBtn) {
        authSubmitBtn.textContent = isLoginMode ? 'Login' : 'Sign Up';
    }
    if (toggleAuthLink) {
        toggleAuthLink.innerHTML = isLoginMode 
            ? 'Need an account? <a href="#" onclick="toggleAuthMode()">Sign Up</a>'
            : 'Already have an account? <a href="#" onclick="toggleAuthMode()">Login</a>';
    }
    if (authErrorMsg) authErrorMsg.style.display = 'none'; // Clear error on switch
}

/**
 * Creates the user profile document in the database after signup.
 * In Firebase, this was done via a Cloud Function. In Appwrite, we do it
 * immediately after successful account creation.
 * @param {string} userId - The unique ID of the newly created Appwrite user.
 * @param {string} email - The user's email.
 */
async function createInitialUserProfile(userId, email) {
    const username = email.split('@')[0];
    
    // Create a new document in the 'users' collection with initial role 'free'
    await databases.createDocument(
        V_DATABASE_ID,
        V_USERS_ID,
        userId, // Use the user's ID as the document ID
        { 
            username: username,
            email: email,
            role: 'free', // Initial role/subscription tier
            listsCreated: 0
        },
        [
            // Set read/write permissions for the document owner only
            Permission.read(Role.user(userId)),
            Permission.update(Role.user(userId)),
            Permission.delete(Role.user(userId))
        ]
    );
}

// --- Main Auth Handler ---
async function handleAuthSubmit(e) {
    e.preventDefault();
    const email = document.getElementById('auth-email').value;
    const password = document.getElementById('auth-password').value;
    authSubmitBtn.disabled = true;

    try {
        if (isLoginMode) {
            // LOGIN: Replaces firebase.auth().signInWithEmailAndPassword
            await account.createEmailSession(email, password);
            window.location.href = 'voting.html'; // Redirect on successful login

        } else {
            // SIGN UP: Replaces firebase.auth().createUserWithEmailAndPassword
            const newUser = await account.create(
                ID.unique(), // Let Appwrite generate a unique user ID
                email,
                password
            );
            
            // Log the user in immediately after creation
            await account.createEmailSession(email, password);
            
            // Create the corresponding user profile document
            await createInitialUserProfile(newUser.$id, email); 

            alert('Account created successfully! You are now logged in.');
            window.location.href = 'voting.html'; // Redirect after signup/login
        }
    } catch (error) {
        console.error("Auth Error:", error);
        displayAuthError(error.message || 'An authentication error occurred.');
    } finally {
        authSubmitBtn.disabled = false;
    }
}

async function logoutUser() {
    try {
        await account.deleteSession('current'); // Log out of the current session
        window.location.href = 'index.html'; // Redirect to landing page
    } catch (error) {
        console.error("Logout Error:", error);
    }
}

// Attach event listeners
if (authForm) authForm.addEventListener('submit', handleAuthSubmit);
// Make helper functions globally accessible to HTML event handlers
window.showModal = showModal;
window.closeModal = closeModal;
window.toggleAuthMode = toggleAuthMode;
window.logoutUser = logoutUser;


// --- Main Authentication State Listener (Core Logic) ---
// Replaces firebase.auth().onAuthStateChanged 
async function checkAuthStatus() {
    try {
        // Appwrite's way to check auth status is to try and get the current user session
        const user = await account.get(); 
        
        // 1. Update Navigation to LOGGED IN state
        if (navLoggedIn) navLoggedIn.style.display = 'flex';
        if (navLoggedOut) navLoggedOut.style.display = 'none';

        // 2. Fetch User Profile (to get role/tier, replacing Firebase Custom Claims)
        const userProfile = await databases.getDocument(
            V_DATABASE_ID,
            V_USERS_ID,
            user.$id
        );
        
        console.log(`User Logged In. Tier: ${userProfile.role}`);
        // Store user data globally for other scripts to use (e.g., account.js)
        window.currentUser = { ...user, profile: userProfile };
        
    } catch (error) {
        // Not authenticated
        if (navLoggedIn) navLoggedIn.style.display = 'none';
        if (navLoggedOut) navLoggedOut.style.display = 'flex';

        // If on a restricted page, redirect
        const restrictedPages = ['account.html', 'create.html'];
        const currentPage = window.location.pathname.split('/').pop();
        
        if (restrictedPages.includes(currentPage)) {
            window.location.href = 'index.html';
        }
        
    }
}

checkAuthStatus();