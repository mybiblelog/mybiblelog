import { describe, it, expect, vi, beforeEach } from 'vitest';
import validChapter from '~/middleware/valid-chapter';

type Route = { params: Record<string, string> };
const runMiddleware = validChapter as unknown as (to: Route) => unknown;

let navigateToMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  navigateToMock = vi.fn(target => target);
  vi.stubGlobal('navigateTo', navigateToMock);
});

describe('valid-chapter middleware', () => {
  it.each(['1', '21'])('lets John %s through', (chapter) => {
    expect(runMiddleware({ params: { book: '43', chapter } })).toBeUndefined();
    expect(navigateToMock).not.toHaveBeenCalled();
  });

  it.each(['0', '22', 'abc', '3.5', '-1', ''])('sends John "%s" to the book page', (chapter) => {
    runMiddleware({ params: { book: '43', chapter } });
    expect(navigateToMock).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(navigateToMock.mock.calls[0]![0])).toContain('43');
  });
});
