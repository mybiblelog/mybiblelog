/**
 * Derives a dedicated test-database URI from the base `MONGODB_URI`, replacing
 * any database name with `dbName` and forcing `authSource=admin` (the docker
 * root user authenticates against the admin database). Test suites that touch
 * MongoDB point the data layer here, so dev data is never touched.
 *
 * Must not import `config` or `useCollections`: callers run before those
 * modules first read `MONGODB_URI`.
 */
export const deriveTestDatabaseUri = (uri: string, dbName: string): string => {
  const match = uri.match(/^(mongodb(?:\+srv)?:\/\/[^/?]+)(?:\/[^?]*)?(?:\?(.*))?$/);
  if (!match) {
    throw new Error(`Could not parse MONGODB_URI for tests: ${uri}`);
  }
  const [, schemeAndAuthority, query] = match;
  const params = new URLSearchParams(query ?? '');
  if (!params.has('authSource')) {
    params.set('authSource', 'admin');
  }
  return `${schemeAndAuthority}/${dbName}?${params.toString()}`;
};
