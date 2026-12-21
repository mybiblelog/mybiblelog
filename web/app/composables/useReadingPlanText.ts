import { Bible, displayDaysSince, type ReadingSuggestionContext } from '@mybiblelog/shared';

/** Plan ids use `-`; message keys use `_` so they stay plain dotted paths. */
export const planMessageKey = (planId: string): string => planId.replace(/-/g, '_');

const capitalize = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

/**
 * Display text that lives in the global message catalogue (`i18n/locales`):
 * catalogue plan titles and descriptions, the Bible tracker's name, and the
 * reason a tracker suggestion is offered.
 */
export function useReadingPlanText() {
  const { t, locale } = useI18n({ useScope: 'global' });

  const planTitle = (planId: string): string => t(`reading_plan.${planMessageKey(planId)}.title`);
  const planDescription = (planId: string): string => t(`reading_plan.${planMessageKey(planId)}.description`);
  const trackerTitle = (): string => t('bible_tracker');

  const suggestionContext = (context: ReadingSuggestionContext): string => {
    if (context.kind === 'continue') {
      return capitalize(t('reading_suggestion.date_you_read_passage', {
        display_date: displayDaysSince(context.lastRead.date, locale.value),
        passage: Bible.displayVerseRange(context.lastRead.startVerseId, context.lastRead.endVerseId, locale.value),
      }));
    }
    switch (context.path) {
    case 'nt': return t('reading_suggestion.new_testament');
    case 'ot': return t('reading_suggestion.old_testament');
    case 'wisdom': return t('reading_suggestion.wisdom');
    }
  };

  return { planTitle, planDescription, trackerTitle, suggestionContext };
}
