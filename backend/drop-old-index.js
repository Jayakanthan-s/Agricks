const { MongoClient } = require('mongodb');

async function main() {
    const client = new MongoClient('mongodb://127.0.0.1:27018/?directConnection=true');
    try {
        await client.connect();
        const db = client.db('agrobrick');
        const collection = db.collection('Batch');

        // List indexes
        const indexes = await collection.indexes();
        console.log("Current indexes on Batch:", indexes);

        // Drop the single-field batch_code index which was previous unique constraint
        const batchCodeIndex = indexes.find(idx => idx.key && idx.key.batch_code && Object.keys(idx.key).length === 1);
        if (batchCodeIndex) {
            console.log("Found unique index to drop:", batchCodeIndex.name);
            await collection.dropIndex(batchCodeIndex.name);
            console.log("Dropped index successfully!");
        } else {
            console.log("No single-key batch_code index found.");
        }
    } catch (err) {
        console.error(err);
    } finally {
        await client.close();
    }
}

main();
