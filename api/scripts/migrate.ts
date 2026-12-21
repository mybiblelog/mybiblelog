// This is an evergreen migration script, meant to update MongoDB data to the latest schema.

import dayjs from 'dayjs';
import { Collection, Document } from 'mongodb';
import useCollections, { closeConnection } from '../mongo/useCollections';
import { CODE_LENGTH } from '../repositories/helpers/verification-codes';
import { type PlatformActivityDocument } from '../mongo/documents';
import { ALLOWED_PLATFORMS } from '../http/helpers/platform';
import { isISODate } from '@mybiblelog/shared';

// Main — intentionally left uninvoked; uncomment the `main()` call at the bottom to run.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const main = async (): Promise<void> => {
  const collections = await useCollections();
  // The migration touches legacy/non-conforming documents, so it works against
  // the untyped collection shape rather than the current document interfaces.
  const users = collections.users as unknown as Collection<Document>;
  const dailyReminders = collections.dailyReminders as unknown as Collection<Document>;
  const feedback = collections.feedback as unknown as Collection<Document>;

  // users without a locale need 'en' locale (original default)
  const usersWithoutLocale = await users.find({ 'settings.locale': { $exists: false } }).toArray();
  for (const user of usersWithoutLocale) {
    console.log(`Migrating user ${user.email} to 'en' locale...`);
    await users.updateOne({ _id: user._id }, { $set: { 'settings.locale': 'en' } });
  }

  // users without a preferred Bible version need 'NASB2020' (original default)
  const usersWithoutPreferredBibleVersion = await users.find({ 'settings.preferredBibleVersion': { $exists: false } }).toArray();
  for (const user of usersWithoutPreferredBibleVersion) {
    console.log(`Migrating user ${user.email} to 'NASB2020' preferred Bible version...`);
    await users.updateOne({ _id: user._id }, { $set: { 'settings.preferredBibleVersion': 'NASB2020' } });
  }

  // users without a start page need 'today' start page (original behavior)
  const usersWithoutStartPage = await users.find({ 'settings.startPage': { $exists: false } }).toArray();
  for (const user of usersWithoutStartPage) {
    console.log(`Migrating user ${user.email} to 'today' start page...`);
    await users.updateOne({ _id: user._id }, { $set: { 'settings.startPage': 'today' } });
  }

  // users without includeDeuterocanonical need false (common books only, the original canon)
  const usersWithoutIncludeDeuterocanonical = await users.find({ 'settings.includeDeuterocanonical': { $exists: false } }).toArray();
  for (const user of usersWithoutIncludeDeuterocanonical) {
    console.log(`Migrating user ${user.email} to common-books-only canon...`);
    await users.updateOne({ _id: user._id }, { $set: { 'settings.includeDeuterocanonical': false } });
  }

  // users with invalid lookBackDate need to have the format fixed
  const usersWithInvalidLookBackDate = await users.find({ 'settings.lookBackDate': { $not: /^\d\d\d\d-\d\d-\d\d$/ } }).toArray();
  for (const user of usersWithInvalidLookBackDate) {
    console.log(`Migrating user ${user.email} to valid lookBackDate format...`);
    const justDate = (user.settings?.lookBackDate ?? '').split('T')[0];
    const fixed = justDate && isISODate(justDate) ? justDate : dayjs().format('YYYY-MM-DD');
    await users.updateOne({ _id: user._id }, { $set: { 'settings.lookBackDate': fixed } });
  }

  // users with null verification codes or expiration dates need to use empty strings and dates in the past
  const usersWithNullVerificationCodesOrExpirationDates = await users.find({ $or: [
    { 'emailVerificationCode': null },
    { 'emailVerificationExpires': null },
    { 'newEmailVerificationCode': null },
    { 'newEmailVerificationExpires': null },
    { 'passwordResetCode': null },
    { 'passwordResetExpires': null },
  ] }).toArray();
  for (const user of usersWithNullVerificationCodesOrExpirationDates) {
    console.log(`User ${user.email} has at least one null verification code or expiration date...`);
    const set: Record<string, string | Date> = {};
    if (user.emailVerificationCode === null) {
      console.log(`  emailVerificationCode is null, setting to empty string...`);
      set.emailVerificationCode = '';
    }
    if (user.emailVerificationExpires === null) {
      console.log(`  emailVerificationExpires is null, setting to date in the past...`);
      set.emailVerificationExpires = new Date(0);
    }
    if (user.newEmailVerificationCode === null) {
      console.log(`  newEmailVerificationCode is null, setting to empty string...`);
      set.newEmailVerificationCode = '';
    }
    if (user.newEmailVerificationExpires === null) {
      console.log(`  newEmailVerificationExpires is null, setting to date in the past...`);
      set.newEmailVerificationExpires = new Date(0);
    }
    if (user.passwordResetCode === null) {
      console.log(`  passwordResetCode is null, setting to empty string...`);
      set.passwordResetCode = '';
    }
    if (user.passwordResetExpires === null) {
      console.log(`  passwordResetExpires is null, setting to date in the past...`);
      set.passwordResetExpires = new Date(0);
    }
    await users.updateOne({ _id: user._id }, { $set: set });
  }

  // DailyReminder: rename legacy field unsubscribeCode -> publicToken (run this migration before deploying API code that only queries publicToken)
  const remindersWithLegacyField = await dailyReminders.countDocuments({ unsubscribeCode: { $exists: true } });
  if (remindersWithLegacyField === 0) {
    console.log('DailyReminder unsubscribeCode -> publicToken: already migrated (no legacy field).');
  }
  else {
    console.log(`DailyReminder: renaming unsubscribeCode to publicToken on ${remindersWithLegacyField} document(s)...`);
    const result = await dailyReminders.updateMany(
      {},
      { $rename: { unsubscribeCode: 'publicToken' } },
    );
    console.log(`DailyReminder rename complete (matched ${result.matchedCount}, modified ${result.modifiedCount}).`);
  }

  // Feedback: resolved/archived booleans replaced by a single `status` enum ('open' | 'resolved' | 'archived')
  const feedbackNeedingStatus = await feedback.find({ status: { $exists: false } }).toArray();
  for (const item of feedbackNeedingStatus) {
    const status = item.archived ? 'archived' : item.resolved ? 'resolved' : 'open';
    console.log(`Migrating feedback ${item._id} to status: '${status}'...`);
    await feedback.updateOne(
      { _id: item._id },
      { $set: { status }, $unset: { resolved: '', archived: '' } },
    );
  }

  // Feedback: __v (Mongoose version key) is no longer written or returned; strip it from existing documents
  const feedbackWithVersionKey = await feedback.countDocuments({ __v: { $exists: true } });
  if (feedbackWithVersionKey === 0) {
    console.log('Feedback __v removal: already migrated (no documents with __v).');
  }
  else {
    console.log(`Feedback: removing __v from ${feedbackWithVersionKey} document(s)...`);
    const result = await feedback.updateMany({}, { $unset: { __v: '' } });
    console.log(`Feedback __v removal complete (matched ${result.matchedCount}, modified ${result.modifiedCount}).`);
  }

  // DailyReminder: replace legacy lastEmailEngagementAt timestamp with emailsSentSinceLastEngagement counter
  const remindersWithLegacyEngagementField = await dailyReminders.countDocuments({ lastEmailEngagementAt: { $exists: true } });
  if (remindersWithLegacyEngagementField === 0) {
    console.log('DailyReminder lastEmailEngagementAt -> emailsSentSinceLastEngagement: already migrated (no legacy field).');
  }
  else {
    console.log(`DailyReminder: migrating lastEmailEngagementAt to emailsSentSinceLastEngagement on ${remindersWithLegacyEngagementField} document(s)...`);
    const result = await dailyReminders.updateMany(
      {},
      { $set: { emailsSentSinceLastEngagement: 0 }, $unset: { lastEmailEngagementAt: '' } },
    );
    console.log(`DailyReminder engagement migration complete (matched ${result.matchedCount}, modified ${result.modifiedCount}).`);
  }

  // Short numeric verification codes: default the new per-code attempt counters
  // to 0 on legacy documents.
  const attemptFields = ['emailVerificationAttempts', 'newEmailVerificationAttempts', 'passwordResetAttempts'];
  for (const field of attemptFields) {
    const result = await users.updateMany({ [field]: { $exists: false } }, { $set: { [field]: 0 } });
    if (result.modifiedCount > 0) {
      console.log(`Set ${field}=0 on ${result.modifiedCount} user(s).`);
    }
  }

  // Clear any in-flight legacy long (128-char hex) verification codes. Those were
  // only ever delivered as links WITHOUT the `&email=` the new email-scoped
  // endpoints require, so they can no longer be redeemed; clearing them forces a
  // (cheap) re-request. Freshly issued short codes match /^\d{CODE_LENGTH}$/ and
  // are left untouched.
  const shortCode = new RegExp(`^\\d{${CODE_LENGTH}}$`);
  const codeFieldGroups = [
    { code: 'emailVerificationCode', expires: 'emailVerificationExpires', attempts: 'emailVerificationAttempts' },
    { code: 'newEmailVerificationCode', expires: 'newEmailVerificationExpires', attempts: 'newEmailVerificationAttempts' },
    { code: 'passwordResetCode', expires: 'passwordResetExpires', attempts: 'passwordResetAttempts' },
  ];
  for (const { code, expires, attempts } of codeFieldGroups) {
    const legacy = await users.find({ [code]: { $nin: ['', null], $not: shortCode } }).toArray();
    for (const user of legacy) {
      console.log(`Clearing legacy ${code} for user ${user.email}...`);
      await users.updateOne(
        { _id: user._id },
        { $set: { [code]: '', [expires]: new Date(0), [attempts]: 0 } },
      );
    }
  }

  // Users without a platforms map get one, defaulting to web (the original
  // client before platform tracking existed). Boolean entries from the
  // pre-activity shape (`platforms: { web: true }`) are converted too. Seeding
  // `lastSeenAt` with `createdAt` keeps these users out of "recently active"
  // queries until they're actually seen again.
  const usersToMigratePlatforms = await users.find({
    $or: [
      { platforms: { $exists: false } },
      ...ALLOWED_PLATFORMS.map(platform => ({ [`platforms.${platform}`]: true })),
    ],
  }).toArray();
  for (const user of usersToMigratePlatforms) {
    const legacy = (user.platforms ?? { web: true }) as Record<string, unknown>;
    const seenAt = user.createdAt;
    const platforms: Record<string, PlatformActivityDocument> = {};
    for (const [platform, value] of Object.entries(legacy)) {
      platforms[platform] = value === true
        ? { firstSeenAt: seenAt, lastSeenAt: seenAt, appVersion: null }
        : value as PlatformActivityDocument;
    }
    console.log(`Migrating platforms for user ${user.email}: ${Object.keys(platforms).join(', ')}...`);
    await users.updateOne({ _id: user._id }, { $set: { platforms } });
  }

  // Google sign-in proves the address. Accounts linked before linking also
  // verified the email would otherwise hit the unverified-account gate.
  const unverifiedGoogleUsers = await users.updateMany(
    { googleId: { $nin: [null, ''] }, emailVerificationCode: { $ne: '' } },
    { $set: { emailVerificationCode: '', emailVerificationExpires: new Date(0), emailVerificationAttempts: 0 } },
  );
  console.log(`Marked ${unverifiedGoogleUsers.modifiedCount} Google-linked users verified...`);

  // close connection
  await closeConnection();
};

console.log('This operation will modify data.');
console.log('You must uncomment the script manually to enable this script.');
// main();
