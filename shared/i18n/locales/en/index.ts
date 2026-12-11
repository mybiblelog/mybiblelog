import admin from './admin.json' with { type: 'json' };
import auth from './auth.json' with { type: 'json' };
import bible from './bible.json' with { type: 'json' };
import calendar from './calendar.json' with { type: 'json' };
import common from './common.json' with { type: 'json' };
import content from './content.json' with { type: 'json' };
import errors from './errors.json' with { type: 'json' };
import feedback from './feedback.json' with { type: 'json' };
import insights from './insights.json' with { type: 'json' };
import layout from './layout.json' with { type: 'json' };
import log from './log.json' with { type: 'json' };
import notes from './notes.json' with { type: 'json' };
import progress from './progress.json' with { type: 'json' };
import reading from './reading.json' with { type: 'json' };
import settings from './settings.json' with { type: 'json' };
import today from './today.json' with { type: 'json' };

// The English catalog defines the namespace set and key tree (`Resources`);
// every other locale's index must match it (enforced by `satisfies Resources`).
export default { admin, auth, bible, calendar, common, content, errors, feedback, insights, layout, log, notes, progress, reading, settings, today };
