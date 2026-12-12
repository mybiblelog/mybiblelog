import type { AnalyticsSink } from '../analytics';

/** Dev-only sink: logs events so instrumentation can be checked without GA. */
export function createConsoleSink(): AnalyticsSink {
  return {
    name: 'console',
    track(event, properties) {
      // eslint-disable-next-line no-console
      console.debug('[analytics]', event, properties);
    },
    setUserProperties(properties) {
      // eslint-disable-next-line no-console
      console.debug('[analytics] user properties', properties);
    },
  };
}
