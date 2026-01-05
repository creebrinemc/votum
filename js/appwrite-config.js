// js/appwrite-config.js

import { Client, Account, Databases, Functions, ID, Permission, Role } from 'appwrite';

// ----------------------------------------------------------------------
// ⚠️ ACTION REQUIRED: REPLACE THESE PLACEHOLDERS WITH YOUR ACTUAL IDs
// ----------------------------------------------------------------------
const V_PROJECT_ID      = '695c02890012f6f07493';       // Your Appwrite Project ID
const V_ENDPOINT        = 'https://cloud.appwrite.io/v1'; // Appwrite Cloud Endpoint
const V_DATABASE_ID     = '695c040a002a2e5d3c85';      // Database ID (e.g., VotumDB)
const V_LISTS_ID        = 'lists';// Collection ID for Votum Lists
const V_USERS_ID        = 'users';// Collection ID for User Profiles
const V_VOTE_FUNCTION_ID = 'processVote';               // ID of the Function for voting

// Initialize the Appwrite client
const client = new Client()
    .setEndpoint(V_ENDPOINT)
    .setProject(V_PROJECT_ID);

// Initialize Appwrite services
export const account = new Account(client);
export const databases = new Databases(client);
export const functions = new Functions(client);

// Export constants for use in other files
export { 
    V_DATABASE_ID, 
    V_LISTS_ID, 
    V_USERS_ID, 
    V_VOTE_FUNCTION_ID, 
    ID, 
    Permission, 
    Role 
};