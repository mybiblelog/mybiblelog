/** Database the in-process integration suites run against. */
export const API_TEST_DB_NAME = 'mybiblelog_api_test';

/** `API_TEST_MODE=live` sends requests over HTTP to the API at TEST_API_URL. */
export const isLiveMode = (): boolean => process.env.API_TEST_MODE === 'live';
