import { ObjectId } from 'mongodb';
import type { UserDocument } from '../../mongo/documents';
import { ApiErrorDetailCode } from '../../http/errors/error-codes';
import { NotFoundError } from '../../http/errors/http-errors';
import { ValidationError } from '../../http/errors/validation-errors';
import { ALLOWED_PLATFORMS, type Platform } from '../../http/helpers/platform';
import { hashPassword } from '../helpers/user-auth';
import { buildDefaultUserSettings } from '../helpers/user-settings';
import { CODE_TTL_MS, generateVerificationCode } from '../helpers/verification-codes';
import { SIGNUP_PLATFORM_WINDOW_MS } from '../helpers/platform-expressions';
import {
  DUMMY_PASSWORD_HASH,
  USER_SETTINGS_KEYS,
  comparePassword,
  emailInUseError,
  toUserRecord,
  toUserSettingsRecord,
  type UserRepository,
} from '../user.repository';
import type {
  AdminUserListItem,
  AdminUserListQuery,
  AdminUserPlatformReport,
  UserCreateInput,
  UserRecord,
  UserSettingsRecord,
} from '../helpers/types';
import { compareValues, oid, removeWhere, sameId, type MemoryStore } from './store';

// Fields the Mongo admin listing excludes with its `$project` stage.
const ADMIN_LIST_EXCLUDED_FIELDS = new Set([
  '_id',
  '__v',
  'emailVerificationCode',
  'newEmailVerificationCode',
  'newEmailVerificationExpires',
  'password',
  'passwordResetCode',
  'passwordResetExpires',
]);

/** JS twin of `recordedPlatformsExpr`. */
const recordedPlatforms = (user: UserDocument): Platform[] =>
  ALLOWED_PLATFORMS.filter((platform) => user.platforms?.[platform] !== undefined);

/** JS twin of `signupPlatformExpr`. */
const signupPlatform = (user: UserDocument): Platform | null => {
  let earliest: { platform: Platform; firstSeenAt: Date } | null = null;
  for (const platform of recordedPlatforms(user)) {
    const { firstSeenAt } = user.platforms![platform]!;
    if (!earliest || firstSeenAt < earliest.firstSeenAt) {
      earliest = { platform, firstSeenAt };
    }
  }
  return earliest && earliest.firstSeenAt.getTime() <= user.createdAt.getTime() + SIGNUP_PLATFORM_WINDOW_MS
    ? earliest.platform
    : null;
};

const matchesAdminFilters = (user: UserDocument, query: AdminUserListQuery): boolean => {
  const recorded = recordedPlatforms(user);
  if (!query.platforms.every((platform) => recorded.includes(platform))) {
    return false;
  }
  if (query.platformsExact && recorded.some((platform) => !query.platforms.includes(platform))) {
    return false;
  }
  if (query.locale && user.settings.locale !== query.locale) {
    return false;
  }
  if (query.signupPlatform && signupPlatform(user) !== (query.signupPlatform === 'unknown' ? null : query.signupPlatform)) {
    return false;
  }
  return true;
};

// Records must not alias the stored document's nested mutable objects.
const toRecord = (user: UserDocument): UserRecord => {
  const record = toUserRecord(user);
  record.platforms = Object.fromEntries(
    Object.entries(record.platforms).map(([platform, activity]) => [platform, { ...activity }]),
  );
  return record;
};

export const createMemoryUserRepository = ({ users }: MemoryStore): UserRepository => {
  const findDocById = (id: string): UserDocument | undefined => {
    const _id = oid(id);
    return users.find((user) => sameId(user._id, _id));
  };

  const findDocByEmail = (email: string): UserDocument | undefined => {
    const normalized = email.toLowerCase();
    return users.find((user) => user.email === normalized);
  };

  const requireDocById = (id: string): UserDocument => {
    const user = findDocById(id);
    if (!user) {
      throw new NotFoundError();
    }
    return user;
  };

  const findRecord = (predicate: (user: UserDocument) => boolean): UserRecord | null => {
    const user = users.find(predicate);
    return user ? toRecord(user) : null;
  };

  // Applies fields and advances updatedAt, as the Mongo repository's persist() does.
  const persist = (user: UserDocument, fields: Partial<UserDocument>): void => {
    Object.assign(user, fields, { updatedAt: new Date() });
  };

  // Increments a failed-code counter; returns 0 for an unknown user like the Mongo version.
  const recordAttempt = (
    userId: string,
    field: 'passwordResetAttempts' | 'emailVerificationAttempts' | 'newEmailVerificationAttempts',
  ): number => {
    const user = findDocById(userId);
    if (!user) {
      return 0;
    }
    persist(user, { [field]: (user[field] ?? 0) + 1 });
    return user[field];
  };

  return {
    async findById(id: string) {
      const user = findDocById(id);
      return user ? toRecord(user) : null;
    },

    async findByEmail(email: string) {
      const user = findDocByEmail(email);
      return user ? toRecord(user) : null;
    },

    async findByEmailVerificationCode(emailVerificationCode: string) {
      return findRecord((user) => user.emailVerificationCode === emailVerificationCode);
    },

    async findByNewEmailVerificationCode(newEmailVerificationCode: string) {
      return findRecord((user) => user.newEmailVerificationCode === newEmailVerificationCode);
    },

    async findByPasswordResetCode(passwordResetCode: string) {
      return findRecord((user) => user.passwordResetCode === passwordResetCode);
    },

    async create(input: UserCreateInput): Promise<UserRecord> {
      const email = input.email.toLowerCase();
      if (findDocByEmail(email)) {
        throw emailInUseError();
      }

      const password = input.password ? await hashPassword(input.password) : null;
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

      // Re-check after the hashing await: stands in for the unique email index.
      if (findDocByEmail(email)) {
        throw emailInUseError();
      }
      users.push(user);
      return toRecord(user);
    },

    async verifyPassword(userId: string, password: string): Promise<boolean> {
      const user = findDocById(userId);
      return comparePassword(password, user?.password || DUMMY_PASSWORD_HASH);
    },

    async verifyLogin(email: string, password: string): Promise<UserRecord | null> {
      const user = findDocByEmail(email);
      const passwordValid = await comparePassword(password, user?.password || DUMMY_PASSWORD_HASH);
      if (!user || !passwordValid) {
        return null;
      }
      return toRecord(user);
    },

    async setPassword(userId: string, newPassword: string): Promise<UserRecord> {
      const user = requireDocById(userId);
      const password = await hashPassword(newPassword);
      persist(user, { password, tokenVersion: (user.tokenVersion ?? 0) + 1 });
      return toRecord(user);
    },

    async incrementTokenVersion(userId: string): Promise<UserRecord> {
      const user = requireDocById(userId);
      persist(user, { tokenVersion: (user.tokenVersion ?? 0) + 1 });
      return toRecord(user);
    },

    async setAdmin(userId: string, isAdmin: boolean): Promise<UserRecord> {
      const user = requireDocById(userId);
      persist(user, { isAdmin });
      return toRecord(user);
    },

    async beginPasswordReset(userId: string): Promise<UserRecord> {
      const user = requireDocById(userId);
      persist(user, {
        passwordResetCode: generateVerificationCode(),
        passwordResetExpires: new Date(Date.now() + CODE_TTL_MS),
        passwordResetAttempts: 0,
      });
      return toRecord(user);
    },

    async recordPasswordResetAttempt(userId: string): Promise<number> {
      return recordAttempt(userId, 'passwordResetAttempts');
    },

    async completePasswordReset(userId: string, newPassword: string): Promise<UserRecord> {
      const user = requireDocById(userId);
      const password = await hashPassword(newPassword);
      persist(user, {
        password,
        passwordResetCode: '',
        passwordResetExpires: new Date(0),
        passwordResetAttempts: 0,
        tokenVersion: (user.tokenVersion ?? 0) + 1,
      });
      return toRecord(user);
    },

    async markEmailVerified(userId: string): Promise<UserRecord> {
      const user = requireDocById(userId);
      persist(user, {
        emailVerificationCode: '',
        emailVerificationExpires: new Date(0),
        emailVerificationAttempts: 0,
      });
      return toRecord(user);
    },

    async claimUnverifiedAccount(userId: string, googleId: string): Promise<UserRecord> {
      const user = requireDocById(userId);
      persist(user, {
        googleId,
        password: null,
        emailVerificationCode: '',
        emailVerificationExpires: new Date(0),
        emailVerificationAttempts: 0,
        tokenVersion: (user.tokenVersion ?? 0) + 1,
      });
      return toRecord(user);
    },

    async findUnverifiedCreatedBefore(cutoff: Date): Promise<UserRecord[]> {
      return users
        .filter((user) => user.emailVerificationCode !== '' && !user.googleId && user.createdAt < cutoff)
        .map(toRecord);
    },

    async recordEmailVerificationAttempt(userId: string): Promise<number> {
      return recordAttempt(userId, 'emailVerificationAttempts');
    },

    async beginEmailUpdate(userId: string, newEmail: string): Promise<UserRecord> {
      const user = requireDocById(userId);
      persist(user, {
        newEmail: newEmail.toLowerCase(),
        newEmailVerificationCode: generateVerificationCode(),
        newEmailVerificationExpires: new Date(Date.now() + CODE_TTL_MS),
        newEmailVerificationAttempts: 0,
      });
      return toRecord(user);
    },

    async recordNewEmailVerificationAttempt(userId: string): Promise<number> {
      return recordAttempt(userId, 'newEmailVerificationAttempts');
    },

    async cancelEmailUpdate(userId: string): Promise<void> {
      const user = requireDocById(userId);
      persist(user, {
        newEmail: null,
        newEmailVerificationCode: '',
        newEmailVerificationExpires: new Date(0),
        newEmailVerificationAttempts: 0,
      });
    },

    async completeEmailUpdate(userId: string): Promise<UserRecord> {
      const user = requireDocById(userId);
      const email = user.newEmail as string;
      // Stands in for the unique email index the Mongo version relies on here.
      if (users.some((other) => other !== user && other.email === email)) {
        throw new ValidationError([{ code: ApiErrorDetailCode.EmailInUse, field: null }]);
      }
      persist(user, {
        oldEmails: [...user.oldEmails, user.email],
        email,
        newEmail: null,
        newEmailVerificationCode: '',
        newEmailVerificationExpires: new Date(0),
        newEmailVerificationAttempts: 0,
        googleId: null,
      });
      return toRecord(user);
    },

    async resendEmailVerification(userId: string): Promise<UserRecord> {
      const user = requireDocById(userId);
      persist(user, {
        emailVerificationCode: generateVerificationCode(),
        emailVerificationExpires: new Date(Date.now() + CODE_TTL_MS),
        emailVerificationCodeLastSentAt: new Date(),
        emailVerificationAttempts: 0,
      });
      return toRecord(user);
    },

    async recordExistingAccountNotice(userId: string): Promise<void> {
      const user = requireDocById(userId);
      persist(user, { existingAccountNoticeLastSentAt: new Date() });
    },

    async linkGoogleAccount(userId: string, googleId: string): Promise<void> {
      const user = requireDocById(userId);
      persist(user, { googleId });
    },

    // Deliberately does not bump updatedAt (activity isn't a profile edit).
    async recordClientActivity(userId: string, platform: string, appVersion: string | null, now = new Date()): Promise<void> {
      const user = findDocById(userId);
      if (!user) {
        return;
      }
      user.platforms ??= {};
      const existing = user.platforms[platform];
      const firstSeenAt = existing?.firstSeenAt && existing.firstSeenAt < now ? existing.firstSeenAt : now;
      user.platforms[platform] = { ...existing, firstSeenAt, lastSeenAt: now, appVersion };
    },

    async updateSettings(userId: string, patch: Partial<UserSettingsRecord>): Promise<UserSettingsRecord> {
      const user = requireDocById(userId);
      const changes: Partial<UserSettingsRecord> = {};
      for (const key of USER_SETTINGS_KEYS) {
        if (typeof patch[key] !== 'undefined') {
          (changes as Record<string, unknown>)[key] = patch[key];
        }
      }
      if (Object.keys(changes).length > 0) {
        persist(user, { settings: { ...user.settings, ...changes } });
      }
      return toUserSettingsRecord(user.settings);
    },

    async deleteById(id: string): Promise<boolean> {
      const _id = oid(id);
      return removeWhere(users, (user) => sameId(user._id, _id)) > 0;
    },

    async countCreatedBetween(start: Date, end: Date): Promise<number> {
      return users.filter((user) => user.createdAt >= start && user.createdAt <= end).length;
    },

    async countCreatedBetweenByPlatform(start: Date, end: Date): Promise<Record<Platform, number>> {
      const created = users.filter((user) => user.createdAt >= start && user.createdAt <= end);
      return Object.fromEntries(ALLOWED_PLATFORMS.map((platform) => [
        platform,
        created.filter((user) => user.platforms && platform in user.platforms).length,
      ])) as Record<Platform, number>;
    },

    async listAdminUsers(query: AdminUserListQuery): Promise<{ users: AdminUserListItem[]; total: number }> {
      const search = query.searchText.toLowerCase();
      const matching = users.filter((user) =>
        (!search || user.email.toLowerCase().includes(search)) && matchesAdminFilters(user, query));
      const sortKey = query.sortOn as keyof UserDocument;
      const page = [...matching]
        .sort((a, b) => query.sortDirection * compareValues(a[sortKey] as Date | string, b[sortKey] as Date | string))
        .slice(query.offset, query.offset + query.limit);

      // Mirror the aggregation's $addFields/$project shape: every stored field
      // except the excluded ones, plus `id`, `hasLocalAccount` and `signupPlatform`.
      const items = page.map((user) => {
        const item = Object.fromEntries(
          Object.entries(structuredClone({ ...user, _id: undefined }))
            .filter(([key]) => !ADMIN_LIST_EXCLUDED_FIELDS.has(key)),
        );
        return {
          ...item,
          platforms: item.platforms ?? {},
          id: user._id.toString(),
          hasLocalAccount: user.password !== null,
          signupPlatform: signupPlatform(user),
        } as AdminUserListItem;
      });

      return { users: items, total: matching.length };
    },

    async getPlatformReport(): Promise<AdminUserPlatformReport> {
      const byLocale = new Map<string, number>();
      const byPlatform = Object.fromEntries(ALLOWED_PLATFORMS.map((p) => [p, 0])) as Record<Platform, number>;
      let noPlatform = 0;
      const combinations = new Map<string, AdminUserPlatformReport['byCombination'][number]>();
      for (const user of users) {
        const locale = user.settings?.locale ?? 'unknown';
        byLocale.set(locale, (byLocale.get(locale) ?? 0) + 1);
        const platforms = recordedPlatforms(user);
        if (platforms.length === 0) {
          noPlatform++;
        }
        for (const platform of platforms) {
          byPlatform[platform]++;
        }
        const key = platforms.join('+');
        const combo = combinations.get(key) ?? { platforms, count: 0, bySignupPlatform: {} };
        const signup = signupPlatform(user) ?? 'unknown';
        combo.count++;
        combo.bySignupPlatform[signup] = (combo.bySignupPlatform[signup] ?? 0) + 1;
        combinations.set(key, combo);
      }
      return {
        generatedAt: new Date(),
        totalUsers: users.length,
        byLocale: [...byLocale].map(([locale, count]) => ({ locale, count }))
          .sort((a, b) => b.count - a.count || a.locale.localeCompare(b.locale)),
        byPlatform,
        noPlatform,
        byCombination: [...combinations.values()].sort((a, b) => b.count - a.count),
      };
    },

    async listAdminEmails(): Promise<string[]> {
      return users.filter((user) => user.isAdmin).map((user) => user.email);
    },

    async getAdminUserSummary(email: string): Promise<{ _id: string; email: string } | null> {
      const user = findDocByEmail(email);
      return user ? { _id: user._id.toString(), email: user.email } : null;
    },
  };
};
