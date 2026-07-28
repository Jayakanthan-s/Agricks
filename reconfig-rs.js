const { MongoClient } = require('mongodb');

async function main() {
  const client = new MongoClient('mongodb://127.0.0.1:27018/?directConnection=true');
  try {
    await client.connect();
    console.log('Connected to MongoDB. Reconfiguring replica set...');
    const admin = client.db('admin');

    // Get current config
    const conf = await admin.command({ replSetGetConfig: 1 });
    console.log('Current Config:', JSON.stringify(conf.config));

    // Update config members port to 27018
    conf.config.version++;
    conf.config.members[0].host = '127.0.0.1:27018';

    // Run reconfig
    const result = await admin.command({
      replSetReconfig: conf.config,
      force: true
    });
    console.log('Replica set reconfigured successfully:', result);
  } catch (err) {
    console.error('Failed to reconfigure replica set:', err);
  } finally {
    await client.close();
  }
}

main();
