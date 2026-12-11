import { describe, expect, it } from 'vitest';
import { BibleApps, BibleVersions, getAppReadingUrl } from './apps.ts';
import { defaultLocaleBibleVersions } from './translations.ts';

describe('getAppReadingUrl - Logos (ref.ly)', () => {
  // Book indices: Romans = 45, 1 Corinthians = 46, Song of Songs = 22.
  it('builds a ref.ly URL with the version suffix', () => {
    const url = getAppReadingUrl(BibleApps.LOGOS, BibleVersions.NIV, 45, 8);
    expect(url).toBe('https://ref.ly/Romans%208;NIV');
  });

  it('space-encodes numbered book names', () => {
    const url = getAppReadingUrl(BibleApps.LOGOS, BibleVersions.ESV, 46, 15);
    expect(url).toBe('https://ref.ly/1%20Corinthians%2015;ESV');
  });

  it('space-encodes multi-word book names', () => {
    const url = getAppReadingUrl(BibleApps.LOGOS, BibleVersions.NIV, 22, 2);
    expect(url).toBe('https://ref.ly/Song%20of%20Songs%202;NIV');
  });

  it('maps the internal version key to the Logos code', () => {
    const url = getAppReadingUrl(BibleApps.LOGOS, BibleVersions.NASB1995, 45, 8);
    expect(url).toBe('https://ref.ly/Romans%208;NASB95');
  });

  it('falls back to the default version code for an unknown version key', () => {
    const url = getAppReadingUrl(BibleApps.LOGOS, 'BOGUS' as keyof typeof BibleVersions, 45, 8);
    // default version is NASB2020 -> Logos code 'NASB'
    expect(url).toBe('https://ref.ly/Romans%208;NASB');
  });
});

describe('getAppReadingUrl - YouVersion App', () => {
  it('builds a youversion:// deep link', () => {
    const url = getAppReadingUrl(BibleApps.YOUVERSIONAPP, BibleVersions.NIV, 45, 8);
    expect(url).toBe('youversion://bible?reference=ROM.8.NIV');
  });

  it('falls back to the default version for an unknown version key', () => {
    const url = getAppReadingUrl(BibleApps.YOUVERSIONAPP, 'BOGUS' as keyof typeof BibleVersions, 1, 1);
    // default version is NASB2020
    expect(url).toBe('youversion://bible?reference=GEN.1.NASB2020');
  });
});

describe('getAppReadingUrl - Bible.com', () => {
  it('builds a bible.com URL with version id and code', () => {
    const url = getAppReadingUrl(BibleApps.BIBLECOM, BibleVersions.NIV, 45, 8);
    expect(url).toBe('https://www.bible.com/bible/111/ROM.8.NIV');
  });

  it('falls back to the default version for an unknown version key', () => {
    const url = getAppReadingUrl(BibleApps.BIBLECOM, 'BOGUS' as keyof typeof BibleVersions, 1, 1);
    expect(url).toBe('https://www.bible.com/bible/2692/GEN.1.NASB2020');
  });
});

describe('getAppReadingUrl - Blue Letter Bible', () => {
  it('builds a blueletterbible.org URL', () => {
    const url = getAppReadingUrl(BibleApps.BLUELETTERBIBLE, BibleVersions.NIV, 45, 8);
    expect(url).toBe('https://www.blueletterbible.org/niv/Rom/8/1');
  });

  it('falls back to the default version code for an unknown version key', () => {
    const url = getAppReadingUrl(BibleApps.BLUELETTERBIBLE, 'BOGUS' as keyof typeof BibleVersions, 1, 1);
    expect(url).toBe('https://www.blueletterbible.org/nasb20/Gen/1/1');
  });
});

describe('getAppReadingUrl - Bible Gateway (default)', () => {
  it('builds a biblegateway.com URL', () => {
    const url = getAppReadingUrl(BibleApps.BIBLEGATEWAY, BibleVersions.NIV, 45, 8);
    expect(url).toBe('https://www.biblegateway.com/passage/?version=NIV&search=Romans%208');
  });

  it('falls back to the default version code for an unknown version key', () => {
    const url = getAppReadingUrl(BibleApps.BIBLEGATEWAY, 'BOGUS' as keyof typeof BibleVersions, 1, 1);
    // default version is NASB2020 -> Bible Gateway code 'NASB'
    expect(url).toBe('https://www.biblegateway.com/passage/?version=NASB&search=Genesis%201');
  });

  it('falls back to Bible Gateway for an unrecognized app key', () => {
    const url = getAppReadingUrl('BOGUS' as keyof typeof BibleApps, BibleVersions.NIV, 45, 8);
    expect(url).toBe('https://www.biblegateway.com/passage/?version=NIV&search=Romans%208');
  });
});

describe('getAppReadingUrl - Olive Tree', () => {
  it('builds an olivetree:// deep link', () => {
    const url = getAppReadingUrl(BibleApps.OLIVETREE, BibleVersions.NIV, 45, 8);
    expect(url).toBe('olivetree://bible/45.8.1');
  });
});

describe('getAppReadingUrl - JW.org', () => {
  it('builds a jw.org finder URL with zero-padded book and chapter', () => {
    const url = getAppReadingUrl(BibleApps.JWORG, BibleVersions.NIV, 43, 3);
    expect(url).toBe('https://www.jw.org/finder?wtlocale=E&pub=nwtsty&bible=43003000');
  });

  it.each([
    ['en', 'E'],
    ['es', 'S'],
    ['fr', 'F'],
    ['de', 'X'],
    ['pt', 'T'],
    ['ko', 'KO'],
    ['uk', 'K'],
  ] as const)('uses wtlocale for the %s default version', (locale, wtlocale) => {
    const url = getAppReadingUrl(BibleApps.JWORG, defaultLocaleBibleVersions[locale], 1, 1);
    expect(url).toContain(`wtlocale=${wtlocale}&`);
  });

  it('falls back to English for an unknown version key', () => {
    const url = getAppReadingUrl(BibleApps.JWORG, 'BOGUS' as keyof typeof BibleVersions, 19, 119);
    expect(url).toBe('https://www.jw.org/finder?wtlocale=E&pub=nwtsty&bible=19119000');
  });
});

describe('getAppReadingUrl - USCCB', () => {
  it('builds a bible.usccb.org URL, ignoring the version', () => {
    expect(getAppReadingUrl(BibleApps.USCCB, BibleVersions.NIV, 43, 3)).toBe('https://bible.usccb.org/bible/john/3');
    expect(getAppReadingUrl(BibleApps.USCCB, BibleVersions.KJV, 43, 3)).toBe('https://bible.usccb.org/bible/john/3');
  });

  it('strips spaces from numbered and multi-word book names', () => {
    expect(getAppReadingUrl(BibleApps.USCCB, BibleVersions.NIV, 9, 1)).toBe('https://bible.usccb.org/bible/1samuel/1');
    expect(getAppReadingUrl(BibleApps.USCCB, BibleVersions.NIV, 22, 2)).toBe('https://bible.usccb.org/bible/songofsongs/2');
  });
});

describe('getAppReadingUrl - deuterocanonical books', () => {
  const tobit = 67;
  const sirach = 72;
  const baruch = 73;
  const additionsToEsther = 74;
  const susanna = 76;

  it('opens Bible.com and YouVersion in KJV with Apocrypha, whatever the version', () => {
    expect(getAppReadingUrl(BibleApps.BIBLECOM, BibleVersions.NIV, tobit, 3))
      .toBe('https://www.bible.com/bible/546/TOB.3.KJVAAE');
    expect(getAppReadingUrl(BibleApps.YOUVERSIONAPP, BibleVersions.NIV, tobit, 3))
      .toBe('youversion://bible?reference=TOB.3.KJVAAE');
  });

  it('uses KJVAAE chapter codes for Sirach 1, Susanna and the Esther additions', () => {
    expect(getAppReadingUrl(BibleApps.BIBLECOM, BibleVersions.NIV, sirach, 1)).toBe('https://www.bible.com/bible/546/SIR.1_2.KJVAAE');
    expect(getAppReadingUrl(BibleApps.BIBLECOM, BibleVersions.NIV, sirach, 2)).toBe('https://www.bible.com/bible/546/SIR.2.KJVAAE');
    expect(getAppReadingUrl(BibleApps.BIBLECOM, BibleVersions.NIV, susanna, 1)).toBe('https://www.bible.com/bible/546/SUS.1_1.KJVAAE');
    // Addition A is KJV Esther 11:2-12:6; addition F is 10:4-11:1.
    expect(getAppReadingUrl(BibleApps.BIBLECOM, BibleVersions.NIV, additionsToEsther, 1)).toBe('https://www.bible.com/bible/546/ESG.2_1.KJVAAE');
    expect(getAppReadingUrl(BibleApps.BIBLECOM, BibleVersions.NIV, additionsToEsther, 6)).toBe('https://www.bible.com/bible/546/ESG.1_1.KJVAAE');
  });

  it('opens Bible Gateway in the NRSV with Apocrypha', () => {
    expect(getAppReadingUrl(BibleApps.BIBLEGATEWAY, BibleVersions.NASB2020, sirach, 51))
      .toBe('https://www.biblegateway.com/passage/?version=NRSVA&search=Sirach%2051');
    expect(getAppReadingUrl(BibleApps.BIBLEGATEWAY, BibleVersions.NASB2020, additionsToEsther, 2))
      .toBe('https://www.biblegateway.com/passage/?version=NRSVA&search=Greek%20Esther%203');
    // Addition D: NRSVA prints it in Greek Esther 4, NRSVue in Greek Esther 5.
    expect(getAppReadingUrl(BibleApps.BIBLEGATEWAY, BibleVersions.NASB2020, additionsToEsther, 4))
      .toBe('https://www.biblegateway.com/passage/?version=NRSVA&search=Greek%20Esther%204');
    expect(getAppReadingUrl(BibleApps.BIBLEGATEWAY, BibleVersions.NASB2020, baruch, 6))
      .toBe('https://www.biblegateway.com/passage/?version=NRSVA&search=Letter%20of%20Jeremiah%201');
  });

  it('falls back to Bible Gateway for Blue Letter Bible, Olive Tree and JW.org', () => {
    const gateway = 'https://www.biblegateway.com/passage/?version=NRSVA&search=Tobit%201';
    expect(getAppReadingUrl(BibleApps.BLUELETTERBIBLE, BibleVersions.KJV, tobit, 1)).toBe(gateway);
    expect(getAppReadingUrl(BibleApps.OLIVETREE, BibleVersions.KJV, tobit, 1)).toBe(gateway);
    expect(getAppReadingUrl(BibleApps.JWORG, BibleVersions.KJV, tobit, 1)).toBe(gateway);
  });

  it('opens USCCB in the NABRE, with the Esther and Daniel additions in their chapters', () => {
    expect(getAppReadingUrl(BibleApps.USCCB, BibleVersions.NIV, tobit, 3)).toBe('https://bible.usccb.org/bible/tobit/3');
    expect(getAppReadingUrl(BibleApps.USCCB, BibleVersions.NIV, 69, 2)).toBe('https://bible.usccb.org/bible/1maccabees/2');
    expect(getAppReadingUrl(BibleApps.USCCB, BibleVersions.NIV, baruch, 6)).toBe('https://bible.usccb.org/bible/baruch/6');
    expect(getAppReadingUrl(BibleApps.USCCB, BibleVersions.NIV, additionsToEsther, 1)).toBe('https://bible.usccb.org/bible/esther/1');
    expect(getAppReadingUrl(BibleApps.USCCB, BibleVersions.NIV, additionsToEsther, 4)).toBe('https://bible.usccb.org/bible/esther/5');
    expect(getAppReadingUrl(BibleApps.USCCB, BibleVersions.NIV, additionsToEsther, 6)).toBe('https://bible.usccb.org/bible/esther/10');
    expect(getAppReadingUrl(BibleApps.USCCB, BibleVersions.NIV, 75, 1)).toBe('https://bible.usccb.org/bible/daniel/3');
    expect(getAppReadingUrl(BibleApps.USCCB, BibleVersions.NIV, susanna, 1)).toBe('https://bible.usccb.org/bible/daniel/13');
    expect(getAppReadingUrl(BibleApps.USCCB, BibleVersions.NIV, 77, 1)).toBe('https://bible.usccb.org/bible/daniel/14');
  });

  it('opens Logos in the NRSV', () => {
    expect(getAppReadingUrl(BibleApps.LOGOS, BibleVersions.NIV, tobit, 14)).toBe('https://ref.ly/Tobit%2014;NRSV');
    expect(getAppReadingUrl(BibleApps.LOGOS, BibleVersions.NIV, baruch, 6)).toBe('https://ref.ly/Letter%20of%20Jeremiah;NRSV');
    expect(getAppReadingUrl(BibleApps.LOGOS, BibleVersions.NIV, additionsToEsther, 4)).toBe('https://ref.ly/Greek%20Esther%205;NRSV');
  });
});
