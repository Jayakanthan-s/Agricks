const { MongoClient, ObjectId } = require('mongodb');

async function main() {
    const client = new MongoClient('mongodb://127.0.0.1:27018/?directConnection=true');
    try {
        await client.connect();
        console.log("Connected to MongoDB on 27018.");
        const db = client.db('agrobrick');

        // 1. Get or create default project
        const projectColl = db.collection('Project');
        let project = await projectColl.findOne();
        if (!project) {
            const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
            const insertRes = await projectColl.insertOne({
                name: "Default Workspace",
                inviteCode: inviteCode
            });
            project = { _id: insertRes.insertedId, name: "Default Workspace", inviteCode };
            console.log("Created default project:", project);
        } else {
            console.log("Found existing project:", project);
        }

        const projectId = project._id;

        // 2. Fix Material collection
        const matResult = await db.collection('Material').updateMany(
            { $or: [{ projectId: { $exists: false } }, { projectId: null }] },
            { $set: { projectId: projectId } }
        );
        console.log("Fixed materials count:", matResult.modifiedCount);

        // 3. Fix Batch collection
        const batchResult = await db.collection('Batch').updateMany(
            { $or: [{ projectId: { $exists: false } }, { projectId: null }] },
            { $set: { projectId: projectId } }
        );
        console.log("Fixed batches count:", batchResult.modifiedCount);

        console.log("Migration complete!");
    } catch (err) {
        console.error(err);
    } finally {
        await client.close();
    }
}

main();
