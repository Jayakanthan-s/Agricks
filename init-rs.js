const { MongoClient } = require('mongodb');

async function main() {
  // Use directConnection to bypass replica set check during initialization
  const client = new MongoClient('mongodb://127.0.0.1:27018/?directConnection=true');
  try {
    await client.connect();
    console.log('Connected to MongoDB. Initiating replica set...');
    const admin = client.db('admin');
    const result = await admin.command({
      replSetInitiate: {
        _id: 'rs0',
        members: [{ _id: 0, host: '127.0.0.1:27018' }]
      }
    });
    console.log('Replica set initiated successfully:', result);
  } catch (err) {
    if (err.message && err.message.includes('already initialized')) {
      console.log('Replica set is already initialized.');
    } else {
      console.error('Failed to initiate replica set:', err);
    }
  } finally {
    await client.close();
  }
}

main();
