import { getConfig } from '../config';
import useRepositories from '../repositories/useRepositories';
import deleteAccount from '../http/helpers/delete-account';

const DAY_MS = 24 * 60 * 60 * 1000;

export const deleteExpiredUnverifiedAccounts = async (now = new Date()): Promise<number> => {
  const { requireEmailVerification, unverifiedAccountTtlDays } = getConfig();
  if (!requireEmailVerification || unverifiedAccountTtlDays === 0) {
    return 0;
  }
  const { users } = await useRepositories();
  const cutoff = new Date(now.getTime() - unverifiedAccountTtlDays * DAY_MS);
  const expired = await users.findUnverifiedCreatedBefore(cutoff);
  let deleted = 0;
  for (const user of expired) {
    if (await deleteAccount(user.email)) {
      deleted += 1;
    }
  }
  return deleted;
};

const init = (): void => {
  const run = () => {
    deleteExpiredUnverifiedAccounts()
      .then((count) => {
        if (count > 0) {
          console.log(`Deleted ${count} unverified account(s)`);
        }
      })
      .catch((err) => {
        console.error('Unhandled error in deleteExpiredUnverifiedAccounts:', err);
      });
  };
  run();
  // unref() so the interval never holds the process open once the HTTP server has shut down.
  setInterval(run, 60 * 60 * 1000).unref();
};

export default init;
