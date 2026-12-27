try {
  rs.status();
  print('Replica set rs0 already initialized');
} catch (error) {
  if (error.codeName !== 'NotYetInitialized' && error.codeName !== 'ReplicaSetNotFound') throw error;
  rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: 'mongo:27017' }] });
  print('Replica set rs0 initialized');
}

let primary = false;
for (let attempt = 0; attempt < 60; attempt += 1) {
  try {
    const hello = db.adminCommand({ hello: 1 });
    if (hello.isWritablePrimary || hello.ismaster) {
      primary = true;
      break;
    }
  } catch (_) {}
  sleep(1000);
}
if (!primary) throw new Error('Timed out waiting for rs0 primary');
print('Replica set rs0 primary elected');
