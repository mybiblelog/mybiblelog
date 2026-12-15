// TECH-DEBT(cloudflare-workers-blockers): native addon.
import bcrypt from 'bcrypt';
import { ObjectId } from 'mongodb';
import type { Collections } from '../mongo/useCollections';
import type { UserDocument, UserSettingsDocument } from '../mongo/documents';
import { ApiErrorDetailCode } from '../http/errors/error-codes';
import { NotFoundError } from '../http/errors/http-errors';
import { ValidationError } from '../http/errors/validation-errors';
import { ALLOWED_PLATFORMS, type Platform } from '../http/helpers/platform';
import { isDuplicateKeyError } from './helpers/duplicate-key-error';
import { hashPassword } from './helpers/user-auth';
import { buildDefaultUserSettings } from './helpers/user-settings';
import { CODE_TTL_MS, generateVerificationCode } from './helpers/verification-codes';
import { recordedPlatformsExpr, signupPlatformExpr } from './helpers/platform-expressions';
import {
  AdminUserListItem,
  AdminUserListQuery,
  AdminUserPlatformReport,
  UserCreateInput,
  UserRecord,
  UserSettingsRecord,
} from './helpers/types';

export const USER_SETTINGS_KEYS: (keyof UserSettingsRecord)[] = [
  'dailyVerseCountGoal',
  'lookBackDate',
  'preferredBibleVersion',
  'startPage',
  'passageNoteTagSortOrder',
  'locale',
  'includeDeuterocanonical',
];

export const toUserSettingsRecord = (settings: UserSettingsDocument): UserSettingsRecord => {
  return {
    dailyVerseCountGoal: settings.dailyVerseCountGoal,
    lookBackDate: settings.lookBackDate,
    preferredBibleVersion: settings.preferredBibleVersion,
    startPage: settings.startPage,
    passageNoteTagSortOrder: settings.passageNoteTagSortOrder,
    locale: settings.locale,
    // Default legacy documents (created before this field existed) to false.
    includeDeuterocanonical: settings.includeDeuterocanonical ?? false,
  };
};

export const toUserRecord = (user: UserDocument): UserRecord => {
  return {
    id: user._id.toString(),
    email: user.email,
    isAdmin: user.isAdmin,
    hasLocalAccount: Boolean(user.password),
    googleId: user.googleId ?? null,
    emailVerificationCode: user.emailVerificationCode,
    emailVerificationExpires: user.emailVerificationExpires,
    emailVerificationCodeLastSentAt: user.emailVerificationCodeLastSentAt,
    // Default legacy documents (created before the attempt counters existed) to
    // 0 so their outstanding codes are still redeemable.
    emailVerificationAttempts: user.emailVerificationAttempts ?? 0,
    // Default legacy documents (created before this field existed) to the epoch
    // so the notice cooldown treats them as "never sent".
    existingAccountNoticeLastSentAt: user.existingAccountNoticeLastSentAt ?? new Date(0),
    newEmail: user.newEmail ?? null,
    newEmailVerificationCode: user.newEmailVerificationCode,
    newEmailVerificationExpires: user.newEmailVerificationExpires,
    newEmailVerificationAttempts: user.newEmailVerificationAttempts ?? 0,
    oldEmails: [...user.oldEmails],
    passwordResetCode: user.passwordResetCode,
    passwordResetExpires: user.passwordResetExpires,
    passwordResetAttempts: user.passwordResetAttempts ?? 0,
    // Default legacy documents (created before this field existed) to 0 so their
    // still-valid tokens (which also carry no version) continue to match.
    tokenVersion: user.tokenVersion ?? 0,
    settings: toUserSettingsRecord(user.settings),
    // Default legacy documents (created before this field existed) to {}.
    platforms: user.platforms ?? {},
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
};

// A precomputed bcrypt hash used as a constant-time stand-in when an account
// (or its local password) is absent. Comparing every credential check against a
// real hash keeps the work — and therefore the response time — identical
// whether or not the email exists, defeating timing-based user enumeration.
export const DUMMY_PASSWORD_HASH = bcrypt.hashSync('mybiblelog-timing-safe-dummy-password', 10);

// Wraps bcrypt.compare in a boolean promise, treating any comparison error as a
// non-match rather than surfacing it.
export const comparePassword = (plain: string, hash: string): Promise<boolean> =>
  bcrypt.compare(plain, hash).then((isMatch) => isMatch, () => false);

export const emailInUseError = () =>
  new ValidationError([{ code: ApiErrorDetailCode.EmailInUse, field: 'email' }]);

export const createUserRepository = ({ users }: Collections) => {
  const requireDocById = async (id: string): Promise<UserDocument> => {
    const user = await users.findOne({ _id: new ObjectId(id) });
    if (!user) {
      throw new NotFoundError();
    }
    return user;
  };

  // Persists the given subset of fields, advancing updatedAt (Mongoose used to
  // maintain timestamps automatically).
  const persist = async (user: UserDocument, fields: Partial<UserDocument>): Promise<void> => {
    user.updatedAt = new Date();
    await users.updateOne({ _id: user._id }, { $set: { ...fields, updatedAt: user.updatedAt } });
  };

  return {
    async findById(id: string): Promise<UserRecord | null> {
      const user = await users.findOne({ _id: new ObjectId(id) });
      return user && toUserRecord(user);
    },

    async findByEmail(email: string): Promise<UserRecord | null> {
      const user = await users.findOne({ email: email.toLowerCase() });
      return user && toUserRecord(user);
    },

    async findByEmailVerificationCode(emailVerificationCode: string): Promise<UserRecord | null> {
      const user = await users.findOne({ emailVerificationCode });
      return user && toUserRecord(user);
    },

    async findByNewEmailVerificationCode(newEmailVerificationCode: string): Promise<UserRecord | null> {
      const user = await users.findOne({ newEmailVerificationCode });
      return user && toUserRecord(user);
    },

    async findByPasswordResetCode(passwordResetCode: string): Promise<UserRecord | null> {
      const user = await users.findOne({ passwordResetCode });
      return user && toUserRecord(user);
    },

    async create(input: UserCreateInput): Promise<UserRecord> {
      const email = input.email.toLowerCase();

      // Enforce email uniqueness manually; the unique index remains as a
      // backstop against the read-then-write race below.
      const existing = await users.findOne({ email }, { projection: { _id: 1 } });
      if (existing) {
        throw emailInUseError();
      }

      // Allow `null` to be set explicitly to create an OAuth-only account
      // without a local password. A real password is hashed before saving
      // (replacing the User pre-save hook); null/omitted is stored as null.
      let password: string | null = null;
      if (input.password) {
        password = await hashPassword(input.password);
      }

      // An empty verification code marks the account as already verified.
      const emailVerificationCode = input.emailVerificationCode ?? generateVerificationCode();
      const now = new Date();

      const user: UserDocument = {
        _id: new ObjectId(),
        email,
        isAdmin: Boolean(input.isAdmin),
        password,
        googleId: input.googleId ?? null,
        emailVerificationCode,
        emailVerificationExpires: new Date(Date.now() + CODE_TTL_MS),
        // Track when the initial verification email is sent so resend can enforce a cooldown.
        emailVerificationCodeLastSentAt: emailVerificationCode !== '' ? now : new Date(0),
        emailVerificationAttempts: 0,
        existingAccountNoticeLastSentAt: new Date(0),
        newEmail: null,
        newEmailVerificationCode: '',
        newEmailVerificationExpires: new Date(0),
        newEmailVerificationAttempts: 0,
        oldEmails: [],
        passwordResetCode: '',
        passwordResetExpires: new Date(0),
        passwordResetAttempts: 0,
        tokenVersion: 0,
        settings: buildDefaultUserSettings(input.locale),
        platforms: {},
        createdAt: now,
        updatedAt: now,
      };

      try {
        await users.insertOne(user);
      }
      catch (error) {
        if (isDuplicateKeyError(error)) {
          throw emailInUseError();
        }
        throw error;
      }
      return toUserRecord(user);
    },

    /**
     * Compares a plaintext password against the user's stored hash. Always runs
     * a bcrypt comparison — against a dummy hash when there is no local password
     * — so accounts without a local password take the same time as those with
     * one, avoiding a timing oracle. Resolves false when the password does not
     * match (including for users without a local password).
     */
    async verifyPassword(userId: string, password: string): Promise<boolean> {
      const user = await users.findOne({ _id: new ObjectId(userId) });
      return comparePassword(password, user?.password || DUMMY_PASSWORD_HASH);
    },

    /**
     * Authenticates an email + password pair for login. Always performs a
     * bcrypt comparison — against a dummy hash when the email is unknown or the
     * account has no local password — so every attempt does equivalent work and
     * the response time cannot be used to enumerate which emails have accounts.
     * Returns the user on success, or null when the credentials are invalid.
     */
    async verifyLogin(email: string, password: string): Promise<UserRecord | null> {
      const user = await users.findOne({ email: email.toLowerCase() });
      const passwordValid = await comparePassword(password, user?.password || DUMMY_PASSWORD_HASH);
      if (!user || !passwordValid) {
        return null;
      }
      return toUserRecord(user);
    },

    /**
     * Sets a new password hash and bumps tokenVersion in one write so any
     * previously issued token is revoked. Returns the updated record so the
     * caller can re-mint the acting session's token (keeping it signed in).
     */
    async setPassword(userId: string, newPassword: string): Promise<UserRecord> {
      const user = await requireDocById(userId);
      user.password = await hashPassword(newPassword);
      await users.updateOne(
        { _id: user._id },
        { $set: { password: user.password, updatedAt: new Date() }, $inc: { tokenVersion: 1 } },
      );
      return toUserRecord(await requireDocById(userId));
    },

    /**
     * Bumps tokenVersion, revoking every previously issued JWT for this user.
     * Backs the "log out all sessions" action; the caller re-mints a token for
     * the acting device so it stays signed in.
     */
    async incrementTokenVersion(userId: string): Promise<UserRecord> {
      const user = await requireDocById(userId);
      await users.updateOne(
        { _id: user._id },
        { $set: { updatedAt: new Date() }, $inc: { tokenVersion: 1 } },
      );
      return toUserRecord(await requireDocById(userId));
    },

    /** Grants or revokes admin privileges for a user. */
    async setAdmin(userId: string, isAdmin: boolean): Promise<UserRecord> {
      const user = await requireDocById(userId);
      user.isAdmin = isAdmin;
      await persist(user, { isAdmin: user.isAdmin });
      return toUserRecord(user);
    },

    async beginPasswordReset(userId: string): Promise<UserRecord> {
      const user = await requireDocById(userId);
      user.passwordResetCode = generateVerificationCode();
      user.passwordResetExpires = new Date(Date.now() + CODE_TTL_MS);
      user.passwordResetAttempts = 0;
      await persist(user, {
        passwordResetCode: user.passwordResetCode,
        passwordResetExpires: user.passwordResetExpires,
        passwordResetAttempts: user.passwordResetAttempts,
      });
      return toUserRecord(user);
    },

    /**
     * Records a failed password-reset code submission and returns the new count.
     * The route uses this to spend a code after MAX_CODE_ATTEMPTS bad guesses.
     */
    async recordPasswordResetAttempt(userId: string): Promise<number> {
      const result = await users.findOneAndUpdate(
        { _id: new ObjectId(userId) },
        { $inc: { passwordResetAttempts: 1 }, $set: { updatedAt: new Date() } },
        { returnDocument: 'after', projection: { passwordResetAttempts: 1 } },
      );
      return result?.passwordResetAttempts ?? 0;
    },

    /**
     * Sets the new password, clears the reset code, and bumps tokenVersion (so
     * any token stolen before the reset is revoked) in one write.
     */
    async completePasswordReset(userId: string, newPassword: string): Promise<UserRecord> {
      const user = await requireDocById(userId);
      user.password = await hashPassword(newPassword);
      await users.updateOne(
        { _id: user._id },
        {
          $set: {
            password: user.password,
            passwordResetCode: '',
            passwordResetExpires: new Date(0),
            passwordResetAttempts: 0,
            updatedAt: new Date(),
          },
          $inc: { tokenVersion: 1 },
        },
      );
      return toUserRecord(await requireDocById(userId));
    },

    /** Marks the user's email as verified by clearing the verification code. */
    async markEmailVerified(userId: string): Promise<UserRecord> {
      const user = await requireDocById(userId);
      user.emailVerificationCode = '';
      user.emailVerificationExpires = new Date(0);
      user.emailVerificationAttempts = 0;
      await persist(user, {
        emailVerificationCode: user.emailVerificationCode,
        emailVerificationExpires: user.emailVerificationExpires,
        emailVerificationAttempts: user.emailVerificationAttempts,
      });
      return toUserRecord(user);
    },

    /**
     * Hands an unverified account to whoever just proved they own its email
     * through Google: links Google, marks the email verified, and drops the
     * password and every session, which may belong to someone who signed up
     * with an address they don't own.
     */
    async claimUnverifiedAccount(userId: string, googleId: string): Promise<UserRecord> {
      await users.updateOne(
        { _id: new ObjectId(userId) },
        {
          $set: {
            googleId,
            password: null,
            emailVerificationCode: '',
            emailVerificationExpires: new Date(0),
            emailVerificationAttempts: 0,
            updatedAt: new Date(),
          },
          $inc: { tokenVersion: 1 },
        },
      );
      return toUserRecord(await requireDocById(userId));
    },

    async findUnverifiedCreatedBefore(cutoff: Date): Promise<UserRecord[]> {
      const found = await users.find({
        emailVerificationCode: { $ne: '' },
        googleId: null,
        createdAt: { $lt: cutoff },
      }).toArray();
      return found.map(toUserRecord);
    },

    /** Records a failed email-verification code submission; returns the new count. */
    async recordEmailVerificationAttempt(userId: string): Promise<number> {
      const result = await users.findOneAndUpdate(
        { _id: new ObjectId(userId) },
        { $inc: { emailVerificationAttempts: 1 }, $set: { updatedAt: new Date() } },
        { returnDocument: 'after', projection: { emailVerificationAttempts: 1 } },
      );
      return result?.emailVerificationAttempts ?? 0;
    },

    async beginEmailUpdate(userId: string, newEmail: string): Promise<UserRecord> {
      const user = await requireDocById(userId);
      // Allow any user to request to change their email address to any
      // other email address -- if they don't own that other email address,
      // they simply won't be able to take control of it.
      user.newEmail = newEmail.toLowerCase();
      user.newEmailVerificationCode = generateVerificationCode();
      user.newEmailVerificationExpires = new Date(Date.now() + CODE_TTL_MS);
      user.newEmailVerificationAttempts = 0;
      await persist(user, {
        newEmail: user.newEmail,
        newEmailVerificationCode: user.newEmailVerificationCode,
        newEmailVerificationExpires: user.newEmailVerificationExpires,
        newEmailVerificationAttempts: user.newEmailVerificationAttempts,
      });
      return toUserRecord(user);
    },

    /** Records a failed change-email code submission; returns the new count. */
    async recordNewEmailVerificationAttempt(userId: string): Promise<number> {
      const result = await users.findOneAndUpdate(
        { _id: new ObjectId(userId) },
        { $inc: { newEmailVerificationAttempts: 1 }, $set: { updatedAt: new Date() } },
        { returnDocument: 'after', projection: { newEmailVerificationAttempts: 1 } },
      );
      return result?.newEmailVerificationAttempts ?? 0;
    },

    async cancelEmailUpdate(userId: string): Promise<void> {
      const user = await requireDocById(userId);
      user.newEmail = null;
      user.newEmailVerificationCode = '';
      user.newEmailVerificationExpires = new Date(0);
      user.newEmailVerificationAttempts = 0;
      await persist(user, {
        newEmail: user.newEmail,
        newEmailVerificationCode: user.newEmailVerificationCode,
        newEmailVerificationExpires: user.newEmailVerificationExpires,
        newEmailVerificationAttempts: user.newEmailVerificationAttempts,
      });
    },

    /**
     * Applies the pending email change: archives the old email, promotes
     * newEmail, and clears the verification fields.
     */
    async completeEmailUpdate(userId: string): Promise<UserRecord> {
      const user = await requireDocById(userId);
      user.oldEmails.push(user.email);
      user.email = user.newEmail as string;
      user.newEmail = null;
      user.newEmailVerificationCode = '';
      user.newEmailVerificationExpires = new Date(0);
      user.newEmailVerificationAttempts = 0;
      user.googleId = null;
      try {
        await persist(user, {
          oldEmails: user.oldEmails,
          email: user.email,
          newEmail: user.newEmail,
          newEmailVerificationCode: user.newEmailVerificationCode,
          newEmailVerificationExpires: user.newEmailVerificationExpires,
          newEmailVerificationAttempts: user.newEmailVerificationAttempts,
          googleId: user.googleId,
        });
      }
      catch (error) {
        // The route checks for an existing user before completing, but a
        // concurrent change could still claim the address first; the unique
        // index is the authoritative guard.
        if (isDuplicateKeyError(error)) {
          throw new ValidationError([{ code: ApiErrorDetailCode.EmailInUse, field: null }]);
        }
        throw error;
      }
      return toUserRecord(user);
    },

    async resendEmailVerification(userId: string): Promise<UserRecord> {
      const user = await requireDocById(userId);
      user.emailVerificationCode = generateVerificationCode();
      user.emailVerificationExpires = new Date(Date.now() + CODE_TTL_MS);
      user.emailVerificationCodeLastSentAt = new Date();
      user.emailVerificationAttempts = 0;
      await persist(user, {
        emailVerificationCode: user.emailVerificationCode,
        emailVerificationExpires: user.emailVerificationExpires,
        emailVerificationCodeLastSentAt: user.emailVerificationCodeLastSentAt,
        emailVerificationAttempts: user.emailVerificationAttempts,
      });
      return toUserRecord(user);
    },

    async recordExistingAccountNotice(userId: string): Promise<void> {
      const user = await requireDocById(userId);
      user.existingAccountNoticeLastSentAt = new Date();
      await persist(user, {
        existingAccountNoticeLastSentAt: user.existingAccountNoticeLastSentAt,
      });
    },

    async linkGoogleAccount(userId: string, googleId: string): Promise<void> {
      const user = await requireDocById(userId);
      user.googleId = googleId;
      await persist(user, { googleId: user.googleId });
    },

    /**
     * Records that this user was seen on `platform` running `appVersion`:
     * refreshes `lastSeenAt`/`appVersion` and sets `firstSeenAt` only if it's
     * not already earlier. Leaves every other platform entry untouched, and
     * deliberately does not bump `updatedAt` (activity isn't a profile edit).
     * Callers are expected to pass an already-validated value from
     * `ALLOWED_PLATFORMS` (`api/http/helpers/platform.ts`).
     */
    async recordClientActivity(userId: string, platform: string, appVersion: string | null, now = new Date()): Promise<void> {
      await users.updateOne(
        { _id: new ObjectId(userId) },
        {
          $set: {
            [`platforms.${platform}.lastSeenAt`]: now,
            [`platforms.${platform}.appVersion`]: appVersion,
          },
          $min: { [`platforms.${platform}.firstSeenAt`]: now },
        },
      );
    },

    async updateSettings(userId: string, patch: Partial<UserSettingsRecord>): Promise<UserSettingsRecord> {
      const set: Record<string, string | number | boolean> = {};
      for (const key of USER_SETTINGS_KEYS) {
        if (typeof patch[key] !== 'undefined') {
          set[`settings.${key}`] = patch[key] as string | number | boolean;
        }
      }

      // If nothing to change, return current settings
      if (Object.keys(set).length === 0) {
        const user = await requireDocById(userId);
        return toUserSettingsRecord(user.settings);
      }

      // Values are already validated by zod in the route handler.
      await users.updateOne({ _id: new ObjectId(userId) }, { $set: { ...set, updatedAt: new Date() } });
      const updated = await requireDocById(userId);
      return toUserSettingsRecord(updated.settings);
    },

    async deleteById(id: string): Promise<boolean> {
      const result = await users.deleteOne({ _id: new ObjectId(id) });
      return result.deletedCount > 0;
    },

    async countCreatedBetween(start: Date, end: Date): Promise<number> {
      return users.countDocuments({
        createdAt: {
          $gte: start,
          $lte: end,
        },
      });
    },

    /**
     * New-account counts for `[start, end]`, broken down by the platform
     * recorded against each user (see `recordClientActivity`/`ALLOWED_PLATFORMS`).
     * `trackClientActivity` runs immediately after `users.create`, so a new user
     * normally has exactly one platform entry at this point — but a user
     * who registered and then logged in from a second platform before `end`
     * will be counted under both, so the per-platform counts can sum to more
     * than the plain `countCreatedBetween` total.
     */
    async countCreatedBetweenByPlatform(start: Date, end: Date): Promise<Record<Platform, number>> {
      const counts = await Promise.all(
        ALLOWED_PLATFORMS.map((platform) => users.countDocuments({
          createdAt: { $gte: start, $lte: end },
          [`platforms.${platform}`]: { $exists: true },
        })),
      );
      return Object.fromEntries(ALLOWED_PLATFORMS.map((platform, i) => [platform, counts[i]])) as Record<Platform, number>;
    },

    async listAdminUsers(query: AdminUserListQuery): Promise<{ users: AdminUserListItem[]; total: number }> {
      const filterQuery: Record<string, unknown> = {}; // all users

      if (query.searchText) {
        // Escape special regex characters to prevent injection
        const escapedSearchText = query.searchText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filterQuery.email = { $regex: escapedSearchText, $options: 'i' };
      }

      for (const platform of query.platforms) {
        filterQuery[`platforms.${platform}`] = { $exists: true };
      }
      if (query.platformsExact) {
        for (const platform of ALLOWED_PLATFORMS) {
          if (!query.platforms.includes(platform)) {
            filterQuery[`platforms.${platform}`] = { $exists: false };
          }
        }
      }

      if (query.locale) {
        filterQuery['settings.locale'] = query.locale;
      }

      if (query.signupPlatform) {
        // Evaluated per document, but cheap next to the in-memory createdAt/email
        // sort this list already does over every matching user.
        filterQuery.$expr = {
          $eq: [signupPlatformExpr, query.signupPlatform === 'unknown' ? null : query.signupPlatform],
        };
      }

      const sortQuery: Record<string, 1 | -1> = {
        [query.sortOn]: query.sortDirection,
      };

      const results = await users
        .aggregate<AdminUserListItem & { id: ObjectId }>([
          { $match: filterQuery },
          { $sort: sortQuery },
          { $skip: query.offset },
          { $limit: query.limit },
          {
            $addFields: {
              id: '$_id',
              hasLocalAccount: { $ne: ['$password', null] },
              platforms: { $ifNull: ['$platforms', {}] },
              signupPlatform: signupPlatformExpr,
            },
          },
          {
            $project: {
              _id: 0,
              __v: 0,
              emailVerificationCode: 0,
              newEmailVerificationCode: 0,
              newEmailVerificationExpires: 0,
              password: 0,
              passwordResetCode: 0,
              passwordResetExpires: 0,
            },
          },
        ])
        .toArray();

      // Count the total number of results for all applied filters
      const total = await users.countDocuments(filterQuery);

      return {
        users: results.map((user) => ({ ...user, id: String(user.id) })),
        total,
      };
    },

    /**
     * Counts every user by locale, by platform, and by exact platform
     * combination split by signup platform, in one aggregation pass.
     *
     * This necessarily reads the whole collection, so it projects down to the
     * few fields it needs before anything else, and is capped by `maxTimeMS`;
     * callers are expected to cache the result (see the admin handler) rather
     * than run it per page view.
     */
    async getPlatformReport({ maxTimeMS = 15_000 }: { maxTimeMS?: number } = {}): Promise<AdminUserPlatformReport> {
      type ComboRow = { _id: { platforms: Platform[]; signupPlatform: Platform | null }; count: number };
      type Facets = {
        total: { count: number }[];
        byLocale: { _id: string | null; count: number }[];
        byCombination: ComboRow[];
      };

      const [facets] = await users
        .aggregate<Facets>(
          [
            {
              $project: {
                _id: 0,
                locale: '$settings.locale',
                platforms: recordedPlatformsExpr,
                signupPlatform: signupPlatformExpr,
              },
            },
            {
              $facet: {
                total: [{ $count: 'count' }],
                byLocale: [{ $group: { _id: '$locale', count: { $sum: 1 } } }],
                // Per-platform totals are derived from these rows in JS, which
                // saves a third pass over the projected documents.
                byCombination: [
                  { $group: { _id: { platforms: '$platforms', signupPlatform: '$signupPlatform' }, count: { $sum: 1 } } },
                ],
              },
            },
          ],
          { maxTimeMS },
        )
        .toArray();

      const byPlatform = Object.fromEntries(ALLOWED_PLATFORMS.map((p) => [p, 0])) as Record<Platform, number>;
      let noPlatform = 0;
      const combinations = new Map<string, AdminUserPlatformReport['byCombination'][number]>();
      for (const { _id, count } of facets?.byCombination ?? []) {
        if (_id.platforms.length === 0) {
          noPlatform += count;
        }
        for (const platform of _id.platforms) {
          byPlatform[platform] += count;
        }
        const key = _id.platforms.join('+');
        const combo = combinations.get(key) ?? { platforms: _id.platforms, count: 0, bySignupPlatform: {} };
        const signup = _id.signupPlatform ?? 'unknown';
        combo.count += count;
        combo.bySignupPlatform[signup] = (combo.bySignupPlatform[signup] ?? 0) + count;
        combinations.set(key, combo);
      }

      return {
        generatedAt: new Date(),
        totalUsers: facets?.total[0]?.count ?? 0,
        byLocale: (facets?.byLocale ?? [])
          .map(({ _id, count }) => ({ locale: _id ?? 'unknown', count }))
          .sort((a, b) => b.count - a.count || a.locale.localeCompare(b.locale)),
        byPlatform,
        noPlatform,
        byCombination: [...combinations.values()].sort((a, b) => b.count - a.count),
      };
    },

    /** Returns the email addresses of every admin account. */
    async listAdminEmails(): Promise<string[]> {
      const admins = await users.find({ isAdmin: true }, { projection: { email: 1 } }).toArray();
      return admins.map((admin) => admin.email);
    },

    /**
     * Returns the minimal `{ _id, email }` shape the admin user detail
     * endpoint has always responded with.
     */
    async getAdminUserSummary(email: string): Promise<{ _id: string; email: string } | null> {
      const user = await users.findOne({ email: email.toLowerCase() }, { projection: { email: 1 } });
      if (!user) {
        return null;
      }
      return { _id: user._id.toString(), email: user.email };
    },
  };
};

export type UserRepository = ReturnType<typeof createUserRepository>;
