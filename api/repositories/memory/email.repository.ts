import { ObjectId } from 'mongodb';
import type { EmailDocument } from '../../mongo/documents';
import {
  DEFAULT_RECENT_LIMIT,
  EMAIL_STATUSES,
  escapeRegExp,
  toEmailRecord,
  type EmailRepository,
} from '../email.repository';
import type { EmailCreateInput, EmailRecord } from '../helpers/types';
import { compareValues, type MemoryStore } from './store';

export const createMemoryEmailRepository = ({ emails }: MemoryStore): EmailRepository => {
  return {
    async create(input: EmailCreateInput): Promise<EmailRecord> {
      if (!input.text && !input.html) {
        throw new Error('Text or HTML required');
      }
      if (!EMAIL_STATUSES.includes(input.status)) {
        throw new Error(`${input.status} is not a valid email status`);
      }
      const now = new Date();
      const doc: EmailDocument = {
        _id: new ObjectId(),
        from: input.from,
        to: input.to,
        replyTo: input.replyTo ?? null,
        headers: { ...input.headers },
        subject: input.subject,
        text: input.text ?? null,
        html: input.html ?? null,
        status: input.status,
        createdAt: now,
        updatedAt: now,
      };
      emails.push(doc);
      return toEmailRecord(doc);
    },

    async findRecentByRecipient(to: string, opts: { subject?: string; limit?: number } = {}): Promise<EmailRecord[]> {
      const recipient = to.toLowerCase();
      const subjectPattern = opts.subject ? new RegExp(escapeRegExp(opts.subject), 'i') : null;
      return emails
        .filter((doc) => doc.to === recipient && (!subjectPattern || subjectPattern.test(doc.subject)))
        .sort((a, b) => compareValues(b.createdAt, a.createdAt))
        .slice(0, opts.limit ?? DEFAULT_RECENT_LIMIT)
        .map(toEmailRecord);
    },
  };
};
