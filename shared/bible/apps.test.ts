import { describe, expect, it } from 'vitest';
import {
  BibleApps,
  BibleVersions,
  bibleApps,
  getAppReadingUrl,
  getDefaultBibleApp,
  getReadingLink,
  getSupportedVersions,
  isVersionSupportedByApp,
  resolveReadingTarget,
  type BibleApp,
  type BibleVersion,
  type ReadingPlatform,
} from './apps.ts';
import { bibleVersions, defaultLocaleBibleVersions } from './translations.ts';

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
});

describe('getAppReadingUrl - YouVersion App', () => {
  it('builds a youversion:// deep link', () => {
    const url = getAppReadingUrl(BibleApps.YOUVERSIONAPP, BibleVersions.NIV, 45, 8);
    expect(url).toBe('youversion://bible?reference=ROM.8.NIV');
  });
});

describe('getAppReadingUrl - Bible.com', () => {
  it('builds a bible.com URL with version id and code', () => {
    const url = getAppReadingUrl(BibleApps.BIBLECOM, BibleVersions.NIV, 45, 8);
    expect(url).toBe('https://www.bible.com/bible/111/ROM.8.NIV');
  });
});

describe('getAppReadingUrl - Blue Letter Bible', () => {
  it('builds a blueletterbible.org URL', () => {
    const url = getAppReadingUrl(BibleApps.BLUELETTERBIBLE, BibleVersions.NIV, 45, 8);
    expect(url).toBe('https://www.blueletterbible.org/niv/Rom/8/1');
  });
});

describe('getAppReadingUrl - Bible Gateway (default)', () => {
  it('builds a biblegateway.com URL', () => {
    const url = getAppReadingUrl(BibleApps.BIBLEGATEWAY, BibleVersions.NIV, 45, 8);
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

const allApps = Object.keys(BibleApps) as BibleApp[];
const allVersions = Object.keys(BibleVersions) as BibleVersion[];
const allPlatforms: ReadingPlatform[] = ['web-desktop', 'web-mobile', 'android', 'ios'];

describe('app and translation support', () => {
  it('builds a URL for every supported pair and refuses every unsupported one', () => {
    for (const app of allApps) {
      for (const version of allVersions) {
        if (isVersionSupportedByApp(app, version)) {
          expect(() => getAppReadingUrl(app, version, 43, 3), `${app} ${version}`).not.toThrow();
        }
        else {
          expect(() => getAppReadingUrl(app, version, 43, 3), `${app} ${version}`).toThrow();
        }
      }
    }
  });

  it('gives every translation its own Bible.com id', () => {
    const ids = allVersions.map(v => bibleVersions[v].apps.bibleComVersionId).filter(id => id !== undefined);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('accepts any translation for apps that open a single edition or choose it in-app', () => {
    for (const app of [BibleApps.JWORG, BibleApps.USCCB, BibleApps.OLIVETREE]) {
      expect(getSupportedVersions(app)).toEqual(allVersions);
    }
  });

  it('doesn\'t offer translations an app lacks', () => {
    expect(isVersionSupportedByApp(BibleApps.BLUELETTERBIBLE, BibleVersions.NABRE)).toBe(false);
    expect(isVersionSupportedByApp(BibleApps.BIBLEGATEWAY, BibleVersions.TPT)).toBe(false);
    expect(isVersionSupportedByApp(BibleApps.BIBLEGATEWAY, BibleVersions.NABRE)).toBe(true);
    expect(isVersionSupportedByApp('BOGUS', BibleVersions.NIV)).toBe(false);
    expect(isVersionSupportedByApp(BibleApps.BIBLEGATEWAY, 'BOGUS')).toBe(false);
  });

  it('lets every translation open in some website, except the ones listed here', () => {
    const webApps = allApps.filter(app => bibleApps[app].versionMode === 'selectable' && bibleApps[app].platforms.includes('web-desktop'));
    const unlinked = allVersions.filter(version => !webApps.some(app => isVersionSupportedByApp(app, version)));
    // TECH-DEBT(bible-com-version-ids): Turkonyak has no confirmed code on any site yet.
    expect(unlinked).toEqual([BibleVersions.TURK]);
  });
});

describe('getDefaultBibleApp', () => {
  it('prefers the YouVersion app on Android and Bible Gateway elsewhere', () => {
    expect(getDefaultBibleApp('android')).toBe(BibleApps.YOUVERSIONAPP);
    expect(getDefaultBibleApp('web-desktop')).toBe(BibleApps.BIBLEGATEWAY);
    expect(getDefaultBibleApp('ios')).toBe(BibleApps.BIBLEGATEWAY);
  });

  it('picks an app that offers the translation', () => {
    // Bible Gateway has no KRV, Bible.com does.
    expect(getDefaultBibleApp('web-desktop', BibleVersions.KRV)).toBe(BibleApps.BIBLECOM);
    expect(getDefaultBibleApp('web-desktop', BibleVersions.NIV)).toBe(BibleApps.BIBLEGATEWAY);
  });
});

describe('resolveReadingTarget', () => {
  it('keeps a supported pair as it is', () => {
    expect(resolveReadingTarget(BibleApps.BLUELETTERBIBLE, BibleVersions.NIV, 'web-desktop'))
      .toEqual({ app: BibleApps.BLUELETTERBIBLE, version: BibleVersions.NIV });
  });

  it('keeps the translation and switches site, saying why, when the app lacks it', () => {
    expect(resolveReadingTarget(BibleApps.BLUELETTERBIBLE, BibleVersions.NABRE, 'web-desktop')).toEqual({
      app: BibleApps.BIBLEGATEWAY,
      version: BibleVersions.NABRE,
      substitution: { reason: 'version-unsupported', requestedApp: BibleApps.BLUELETTERBIBLE, requestedVersion: BibleVersions.NABRE },
    });
  });

  it('opens a native app\'s website on desktop', () => {
    expect(resolveReadingTarget(BibleApps.YOUVERSIONAPP, BibleVersions.NIV, 'web-desktop')).toEqual({
      app: BibleApps.BIBLECOM,
      version: BibleVersions.NIV,
      substitution: { reason: 'app-unavailable-on-platform', requestedApp: BibleApps.YOUVERSIONAPP, requestedVersion: BibleVersions.NIV },
    });
    expect(resolveReadingTarget(BibleApps.OLIVETREE, BibleVersions.NIV, 'web-desktop').app).toBe(BibleApps.BIBLEGATEWAY);
    expect(resolveReadingTarget(BibleApps.OLIVETREE, BibleVersions.NIV, 'android')).toEqual({ app: BibleApps.OLIVETREE, version: BibleVersions.NIV });
  });

  it('uses the defaults, without a substitution, for unset or unknown settings', () => {
    expect(resolveReadingTarget(undefined, undefined, 'web-desktop')).toEqual({ app: BibleApps.BIBLEGATEWAY, version: BibleVersions.NASB2020 });
    expect(resolveReadingTarget('BOGUS', BibleVersions.KRV, 'web-desktop')).toEqual({ app: BibleApps.BIBLECOM, version: BibleVersions.KRV });
  });

  it('never changes the translation while some site here offers it', () => {
    for (const platform of allPlatforms) {
      for (const app of allApps) {
        for (const version of allVersions) {
          const target = resolveReadingTarget(app, version, platform);
          expect(isVersionSupportedByApp(target.app, target.version)).toBe(true);
          expect(bibleApps[target.app].platforms).toContain(platform);
          if (target.substitution?.reason !== 'version-unavailable') {
            expect(target.version).toBe(version);
          }
          if (target.app !== app || target.version !== version) {
            expect(target.substitution).toBeDefined();
          }
        }
      }
    }
  });

  it('says so when no site offers the translation', () => {
    const target = resolveReadingTarget(BibleApps.BIBLEGATEWAY, BibleVersions.TURK, 'web-desktop');
    expect(target.version).toBe(BibleVersions.UKR);
    expect(target.substitution?.reason).toBe('version-unavailable');
  });
});

describe('getReadingLink', () => {
  it('returns the resolved URL with its substitution', () => {
    const link = getReadingLink(BibleApps.BLUELETTERBIBLE, BibleVersions.NABRE, 43, 3, 'web-desktop');
    expect(link.url).toBe('https://www.biblegateway.com/passage/?version=NABRE&search=John%203');
    expect(link.substitution?.reason).toBe('version-unsupported');
  });

  it('doesn\'t report a substitution for deuterocanonical chapters, which open in a fixed edition', () => {
    const link = getReadingLink(BibleApps.BLUELETTERBIBLE, BibleVersions.NABRE, 67, 1, 'web-desktop');
    expect(link.substitution).toBeUndefined();
    expect(link.url).toBe('https://www.biblegateway.com/passage/?version=NRSVA&search=Tobit%201');
  });
});
