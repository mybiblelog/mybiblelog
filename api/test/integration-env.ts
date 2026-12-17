/** Database the in-process integration suites run against. */
export const API_TEST_DB_NAME = 'mybiblelog_api_test';

/** `API_TEST_MODE=live` sends requests over HTTP to the API at TEST_API_URL. */
export const isLiveMode = (): boolean => process.env.API_TEST_MODE === 'live';

/**
 * `DATA_STORE=memory` runs the in-process suites against the in-memory backend,
 * so no MongoDB is needed. Each test file gets a fresh module graph, and so an
 * empty store, which stands in for dropping the test database.
 */
export const isMemoryStore = (): boolean => process.env.DATA_STORE === 'memory';
