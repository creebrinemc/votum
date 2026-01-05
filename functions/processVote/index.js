// This code is the secure logic running on the Appwrite server.
const sdk = require('node-appwrite');

module.exports = async (req, res) => {
    // --- 1. INITIALIZATION & SECURITY SETUP ---
    const client = new sdk.Client()
        .setEndpoint(req.variables['APPWRITE_FUNCTION_ENDPOINT']) 
        .setProject(req.variables['APPWRITE_FUNCTION_PROJECT_ID'])
        .setKey(req.variables['APPWRITE_FUNCTION_API_KEY']) // Uses the function's secret key
        .setSelfSigned(true); 

    const databases = new sdk.Databases(client);
    
    // Get IDs from the environment variables you set in Step 2
    const databaseId = req.variables['V_DATABASE_ID']; 
    const listsCollectionId = req.variables['V_LISTS_ID']; 

    if (req.method === 'POST') {
        // Parse the data sent from the frontend (voting.js)
        const { listId, personName, userId } = JSON.parse(req.body); 
        
        if (!listId || !personName || !userId) {
            return res.json({ success: false, error: 'Missing required parameters.' }, 400);
        }

        try {
            // 2. FETCH AND SECURITY CHECK (ATOMIC OPERATION)
            const list = await databases.getDocument(databaseId, listsCollectionId, listId);
            const voters = list.voters || [];

            // DENY double-voting
            if (voters.includes(userId)) {
                return res.json({ success: false, error: 'You have already voted on this list.' }, 403);
            }
            
            // 3. UPDATE LOGIC
            let people = list.people;
            let found = false;

            people = people.map(p => {
                if (p.name === personName) {
                    p.score = (p.score || 0) + 1; // Increment the score
                    found = true;
                }
                return p;
            });
            
            if (!found) {
                return res.json({ success: false, error: 'Person not found on the list.' }, 404);
            }
            
            // 4. COMMIT TO DATABASE
            await databases.updateDocument(
                databaseId,
                listsCollectionId,
                listId,
                { 
                    people: people,
                    voters: [...voters, userId], // Record the user's vote
                    voteCount: (list.voteCount || 0) + 1
                }
            );

            return res.json({ success: true, message: 'Vote successfully recorded.' });

        } catch (error) {
            console.error("Function Error:", error);
            return res.json({ success: false, error: 'Server error during voting process.' }, 500);
        }
    }

    return res.json({ success: false, error: 'Method not allowed.' }, 405);
};