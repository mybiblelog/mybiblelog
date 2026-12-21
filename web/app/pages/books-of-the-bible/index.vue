<template>
  <main role="main">
    <article class="content-column mbl-content">
      <h1>{{ t('h1') }}</h1>
      <p>
        {{ t('intro_1', {
          books: booksText(books.length),
          ot: booksText(groups[0]!.books.length),
          nt: booksText(groups[1]!.books.length),
          chapters: chaptersText(totalChapters),
          verses: versesText(totalVerses),
          hours: t('hours_count', { n: formatNumber(totalHours) }, totalHours),
        }) }}
      </p>
      <i18n-t keypath="intro_2" tag="p">
        <template #link>
          <NuxtLink :to="localePath({ name: 'about-slug', params: { slug: 'guide--how-long-does-it-take-to-read-the-bible' } })">
            {{ t('intro_2_link') }}
          </NuxtLink>
        </template>
      </i18n-t>

      <section v-for="group in groups" :key="group.testament">
        <h2>{{ t('testament_heading', { testament: group.label, books: booksText(group.books.length) }) }}</h2>
        <template v-for="section in group.sections" :key="section.name">
          <h3>{{ t(`section.${section.name}`) }}</h3>
          <div class="mbl-box">
            <div class="mbl-table-wrap">
              <table class="mbl-table mbl-table--striped">
                <thead>
                  <tr>
                    <th>{{ t('table.book') }}</th>
                    <th>{{ t('table.chapters') }}</th>
                    <th>{{ t('table.verses') }}</th>
                    <th>{{ t('table.reading_time') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="book in section.books" :key="book.index">
                    <td>
                      <NuxtLink :to="book.path">
                        {{ book.name }}
                      </NuxtLink>
                    </td>
                    <td>{{ book.chapters }}</td>
                    <td>{{ formatNumber(book.verses) }}</td>
                    <td>{{ book.readingTime }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>
        <content-app-callout
          v-if="group.testament === 'old'"
          :title="t('callout.title')"
          :description="t('callout.description')"
          :list="[t('callout.item_1'), t('callout.item_2'), t('callout.item_3')]"
          :button-text="t('callout.button')"
          :note="t('callout.note')"
          image-src="/screenshots/en/sc7-bible-progress.webp"
          :image-alt="t('callout.image_alt')"
        />
      </section>

      <h2>{{ t('dc_heading', { books: booksText(dcBooks.length) }) }}</h2>
      <p>{{ t('dc_intro') }}</p>
      <div class="mbl-box">
        <div class="mbl-table-wrap">
          <table class="mbl-table mbl-table--striped">
            <thead>
              <tr>
                <th>{{ t('table.book') }}</th>
                <th>{{ t('table.chapters') }}</th>
                <th>{{ t('table.verses') }}</th>
                <th>{{ t('table.reading_time') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="book in dcBooks" :key="book.index">
                <td>
                  <NuxtLink :to="book.path">
                    {{ book.name }}
                  </NuxtLink>
                </td>
                <td>{{ book.chapters }}</td>
                <td>{{ formatNumber(book.verses) }}</td>
                <td>{{ book.readingTime }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <h2>{{ t('paper_heading') }}</h2>
      <i18n-t keypath="paper_text" tag="p">
        <template #link>
          <NuxtLink :to="localePath('resources-printable-bible-reading-tracker')">
            {{ t('paper_link') }}
          </NuxtLink>
        </template>
      </i18n-t>

      <p class="books-footnote">
        {{ t('footnote', { wpm: WORDS_PER_MINUTE, chapterMinutes: MINUTES_PER_CHAPTER }) }}
      </p>
    </article>
    <content-page-footer />
  </main>
</template>

<script setup lang="ts">
import { Bible } from '@mybiblelog/shared';
import ContentPageFooter from '~/components/content/PageFooter.vue';
import ContentAppCallout from '~/components/content/ContentAppCallout.vue';
import { getBookGuide } from '~/helpers/bible-book-content';
import {
  MINUTES_PER_CHAPTER,
  WORDS_PER_MINUTE,
  formatReadingTime,
  getBookReadingMinutes,
  getTotalReadingMinutes,
} from '~/helpers/bible-reading-time';

definePageMeta({ contentPage: true });

const { t, locale } = useI18n();
const localePath = useLocalePath();
const config = useRuntimeConfig();

// 'always' keeps the separator on 4-digit numbers (Spanish would otherwise print 1533, unlike the rest of the site)
const formatNumber = (n: number) => n.toLocaleString(locale.value, { useGrouping: 'always' });
const booksText = (n: number) => t('books_count', { n: formatNumber(n) }, n);
const chaptersText = (n: number) => t('chapters_count', { n: formatNumber(n) }, n);
const versesText = (n: number) => t('verses_count', { n: formatNumber(n) }, n);

const units = { hour: t('units.hour'), minute: t('units.minute'), separator: locale.value === 'ko' ? '' : ' ' };

const books = Bible.getBooks().map(book => ({
  index: book.bibleOrder,
  name: Bible.getBookName(book.bibleOrder, locale.value),
  path: localePath({ name: 'books-of-the-bible-book', params: { book: Bible.getBookSlug(book.bibleOrder) } }),
  chapters: book.chapterCount,
  verses: Bible.getBookVerseCount(book.bibleOrder),
  readingTime: formatReadingTime(getBookReadingMinutes(book.bibleOrder), units),
  section: getBookGuide(book.bibleOrder)!.section,
  newTestament: book.newTestament,
}));

const groupBySection = (list: typeof books) => {
  const sections: { name: string; books: typeof books }[] = [];
  for (const book of list) {
    const last = sections[sections.length - 1];
    if (last && last.name === book.section) {
      last.books.push(book);
    }
    else {
      sections.push({ name: book.section, books: [book] });
    }
  }
  return sections;
};

const groups = [
  { testament: 'old', label: t('testament_old'), books: books.filter(b => !b.newTestament) },
  { testament: 'new', label: t('testament_new'), books: books.filter(b => b.newTestament) },
].map(group => ({ ...group, sections: groupBySection(group.books) }));

const dcBooks = Bible.getBooksForCanon(true)
  .filter(book => book.deuterocanonical)
  .map(book => ({
    index: book.bibleOrder,
    name: Bible.getBookName(book.bibleOrder, locale.value),
    path: localePath({ name: 'books-of-the-bible-book', params: { book: Bible.getBookSlug(book.bibleOrder) } }),
    chapters: book.chapterCount,
    verses: Bible.getBookVerseCount(book.bibleOrder),
    readingTime: formatReadingTime(getBookReadingMinutes(book.bibleOrder), units),
  }));

const totalChapters = books.reduce((sum, b) => sum + b.chapters, 0);
const totalVerses = Bible.getTotalVerseCount();
const totalHours = Math.round(getTotalReadingMinutes() / 60);

const siteUrl = config.public.siteUrl as string;
const localeSegment = locale.value === 'en' ? '' : `/${locale.value}`;
const seoTitle = t('seo.title');
const seoDescription = t('seo.description');

useContentSeo({
  path: '/books-of-the-bible',
  locale,
  seoTitle,
  seoDescription,
  ogTitle: seoTitle,
  ogDescription: seoDescription,
  structuredData: [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: t('home'), item: `${siteUrl}${localeSegment || '/'}` },
        { '@type': 'ListItem', position: 2, name: t('list_name'), item: `${siteUrl}${localeSegment}/books-of-the-bible` },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: t('list_name'),
      numberOfItems: books.length,
      itemListElement: books.map(book => ({
        '@type': 'ListItem',
        position: book.index,
        name: book.name,
        url: `${siteUrl}${book.path}`,
      })),
    },
  ],
});
</script>

<style scoped>
.books-footnote {
  margin-top: var(--mbl-space-2xl);
  font-size: 0.85rem;
  color: var(--mbl-text-muted);
}
</style>

<i18n lang="json">
{
  "en": {
    "h1": "Books of the Bible: All 66 Books Plus the Deuterocanon, with Chapters, Verses & Reading Time",
    "intro_1": "Christian Bibles share a common core of {books}: {ot} in the Old Testament and {nt} in the New Testament. Together they have {chapters} and {verses}. At an average reading speed, with a short pause after each chapter, reading all 66 takes about {hours}.",
    "intro_2": "Choose a book below to see its chapters, verse counts, reading time, and a short overview. Or learn {link} at different paces.",
    "intro_2_link": "how long it takes to read the Bible",
    "books_count": "{n} book | {n} books",
    "chapters_count": "{n} chapter | {n} chapters",
    "verses_count": "{n} verse | {n} verses",
    "hours_count": "{n} hour | {n} hours",
    "testament_old": "Old Testament",
    "testament_new": "New Testament",
    "testament_heading": "{testament} ({books})",
    "table": {
      "book": "Book",
      "chapters": "Chapters",
      "verses": "Verses",
      "reading_time": "Reading time*"
    },
    "callout": {
      "title": "Track every book you read",
      "description": "My Bible Log is a free Bible reading tracker. Log the chapters you read from any plan, sermon, or small group, and see your progress across all 66 books, plus the deuterocanonical books if your Bible includes them.",
      "item_1": "Check off chapters in any order",
      "item_2": "Set a daily goal and see when you will finish",
      "item_3": "Take notes and organize them with tags",
      "image_alt": "My Bible Log showing reading progress across every book of the Bible",
      "button": "Start Tracking Free",
      "note": "Completely free. No ads. Sign up with email or Google."
    },
    "dc_heading": "Deuterocanonical Books ({books})",
    "dc_intro": "Catholic and Orthodox Bibles also include the deuterocanonical books, placed among the Old Testament books. My Bible Log can track them too: turn them on in your reading settings.",
    "paper_heading": "Prefer paper?",
    "paper_text": "Download the free {link} with a checkbox for every chapter of the Bible.",
    "paper_link": "printable Bible reading tracker",
    "footnote": "* Reading times are estimates based on word counts from the Berean Standard Bible (public domain), an English translation, at {wpm} words per minute, the average adult silent reading speed for English non-fiction, plus {chapterMinutes} min per chapter to pause and reflect. Deuterocanonical books use word counts from the King James Version 1611 Apocrypha (public domain). Your pace, language, and translation will vary.",
    "units": {
      "hour": "hr",
      "minute": "min"
    },
    "seo": {
      "title": "Books of the Bible: 66 Books + Deuterocanon, Chapters & Reading Time",
      "description": "A complete list of the 66 books of the Bible in order, plus the deuterocanonical books of Catholic and Orthodox Bibles, with the number of chapters and verses in each book, estimated reading times, and a short overview of every book."
    },
    "list_name": "Books of the Bible",
    "home": "Home",
    "section": {
      "law": "Law",
      "history": "History",
      "poetry_wisdom": "Poetry & Wisdom",
      "major_prophets": "Major Prophets",
      "minor_prophets": "Minor Prophets",
      "gospels": "Gospels",
      "letters_of_paul": "Letters of Paul",
      "general_letters": "General Letters",
      "prophecy": "Prophecy"
    }
  },
  "de": {
    "h1": "Bücher der Bibel: Alle 66 Bücher plus die deuterokanonischen Bücher, mit Kapiteln, Versen & Lesezeit",
    "intro_1": "Christliche Bibeln haben einen gemeinsamen Kern von {books}: {ot} im Alten Testament und {nt} im Neuen Testament. Zusammen haben sie {chapters} und {verses}. Bei durchschnittlicher Lesegeschwindigkeit und einer kurzen Pause nach jedem Kapitel dauert es etwa {hours}, alle 66 zu lesen.",
    "intro_2": "Wählen Sie unten ein Buch aus, um Kapitel, Verszahlen, Lesezeit und einen kurzen Überblick zu sehen. Oder erfahren Sie, {link} – bei verschiedenen Lesetempi.",
    "intro_2_link": "wie lange es dauert, die Bibel zu lesen",
    "books_count": "{n} Buch | {n} Bücher",
    "chapters_count": "{n} Kapitel",
    "verses_count": "{n} Vers | {n} Verse",
    "hours_count": "{n} Stunde | {n} Stunden",
    "testament_old": "Altes Testament",
    "testament_new": "Neues Testament",
    "testament_heading": "{testament} ({books})",
    "table": {
      "book": "Buch",
      "chapters": "Kapitel",
      "verses": "Verse",
      "reading_time": "Lesezeit*"
    },
    "callout": {
      "title": "Halten Sie fest, welche Bücher Sie gelesen haben",
      "description": "My Bible Log ist ein kostenloser Bibellese-Tracker. Tragen Sie die Kapitel ein, die Sie lesen – aus jedem Plan, jeder Predigt oder Gruppe – und sehen Sie Ihren Fortschritt durch alle 66 Bücher – und die deuterokanonischen, falls Ihre Bibel sie enthält.",
      "item_1": "Kapitel in beliebiger Reihenfolge abhaken",
      "item_2": "Ein Tagesziel setzen und sehen, wann Sie fertig sind",
      "item_3": "Notizen machen und mit Tags ordnen",
      "image_alt": "My Bible Log zeigt den Lesefortschritt durch alle Bücher der Bibel",
      "button": "Kostenlos loslegen",
      "note": "Völlig kostenlos. Keine Werbung. Mit E-Mail oder Google anmelden."
    },
    "dc_heading": "Deuterokanonische Bücher ({books})",
    "dc_intro": "Katholische und orthodoxe Bibeln enthalten außerdem die deuterokanonischen Bücher, die zwischen den Büchern des Alten Testaments stehen. My Bible Log kann auch diese verfolgen: Aktivieren Sie sie in Ihren Leseeinstellungen.",
    "paper_heading": "Lieber auf Papier?",
    "paper_text": "Laden Sie den kostenlosen {link} mit einem Kästchen für jedes Kapitel der Bibel herunter.",
    "paper_link": "druckbaren Bibellese-Tracker",
    "footnote": "* Die Lesezeiten sind Schätzungen auf Grundlage der Wortzahlen der Berean Standard Bible (gemeinfrei), einer englischen Übersetzung, bei {wpm} Wörtern pro Minute – der durchschnittlichen stillen Lesegeschwindigkeit Erwachsener bei englischen Sachtexten, zuzüglich {chapterMinutes} Min. Pause zum Nachdenken pro Kapitel. Für die deuterokanonischen Bücher stammen die Wortzahlen aus den Apokryphen der King-James-Bibel von 1611 (gemeinfrei). Ihr Tempo, Ihre Sprache und Ihre Übersetzung können abweichen.",
    "units": {
      "hour": "Std.",
      "minute": "Min."
    },
    "seo": {
      "title": "Bücher der Bibel: 66 Bücher + Deuterokanon, Kapitel & Lesezeit",
      "description": "Die vollständige Liste der 66 Bücher der Bibel in der richtigen Reihenfolge, dazu die deuterokanonischen Bücher katholischer und orthodoxer Bibeln – mit Kapitel- und Verszahl, geschätzter Lesezeit und einem kurzen Überblick über jedes Buch."
    },
    "list_name": "Bücher der Bibel",
    "home": "Startseite",
    "section": {
      "law": "Gesetz",
      "history": "Geschichtsbücher",
      "poetry_wisdom": "Poesie & Weisheit",
      "major_prophets": "Große Propheten",
      "minor_prophets": "Kleine Propheten",
      "gospels": "Evangelien",
      "letters_of_paul": "Briefe des Paulus",
      "general_letters": "Allgemeine Briefe",
      "prophecy": "Prophetie"
    }
  },
  "es": {
    "h1": "Libros de la Biblia: los 66 libros y los deuterocanónicos, con capítulos, versículos y tiempo de lectura",
    "intro_1": "Las Biblias cristianas comparten un núcleo común de {books}: {ot} en el Antiguo Testamento y {nt} en el Nuevo Testamento. Entre todos suman {chapters} y {verses}. A una velocidad de lectura media, con una breve pausa tras cada capítulo, leer los 66 lleva unas {hours}.",
    "intro_2": "Elige un libro para ver sus capítulos, el número de versículos, el tiempo de lectura y un breve resumen. O descubre {link} a distintos ritmos.",
    "intro_2_link": "cuánto se tarda en leer la Biblia",
    "books_count": "{n} libro | {n} libros",
    "chapters_count": "{n} capítulo | {n} capítulos",
    "verses_count": "{n} versículo | {n} versículos",
    "hours_count": "{n} hora | {n} horas",
    "testament_old": "Antiguo Testamento",
    "testament_new": "Nuevo Testamento",
    "testament_heading": "{testament} ({books})",
    "table": {
      "book": "Libro",
      "chapters": "Capítulos",
      "verses": "Versículos",
      "reading_time": "Tiempo de lectura*"
    },
    "callout": {
      "title": "Registra cada libro que lees",
      "description": "My Bible Log es un registro gratuito de lectura bíblica. Anota los capítulos que lees de cualquier plan, sermón o grupo pequeño y mira tu avance por los 66 libros, y por los deuterocanónicos si tu Biblia los incluye.",
      "item_1": "Marca capítulos en el orden que quieras",
      "item_2": "Fija una meta diaria y mira cuándo terminarás",
      "item_3": "Toma notas y organízalas con etiquetas",
      "image_alt": "My Bible Log mostrando el avance de lectura por todos los libros de la Biblia",
      "button": "Empieza gratis",
      "note": "Totalmente gratis. Sin anuncios. Regístrate con correo o con Google."
    },
    "dc_heading": "Libros deuterocanónicos ({books})",
    "dc_intro": "Las Biblias católicas y ortodoxas incluyen además los libros deuterocanónicos, situados entre los libros del Antiguo Testamento. My Bible Log también puede registrarlos: actívalos en tu configuración de lectura.",
    "paper_heading": "¿Prefieres el papel?",
    "paper_text": "Descarga gratis el {link} con una casilla para cada capítulo de la Biblia.",
    "paper_link": "registro de lectura bíblica imprimible",
    "footnote": "* Los tiempos de lectura son estimaciones basadas en el número de palabras de la Berean Standard Bible (dominio público), una traducción al inglés, a {wpm} palabras por minuto, la velocidad media de lectura silenciosa de un adulto con textos no literarios en inglés, más {chapterMinutes} min de pausa para reflexionar por capítulo. Para los libros deuterocanónicos se usan los apócrifos de la King James Version de 1611 (dominio público). Tu ritmo, tu idioma y tu traducción pueden variar.",
    "units": {
      "hour": "h",
      "minute": "min"
    },
    "seo": {
      "title": "Libros de la Biblia: 66 libros + deuterocanónicos, capítulos y tiempo de lectura",
      "description": "Lista completa de los 66 libros de la Biblia en orden, más los libros deuterocanónicos de las Biblias católicas y ortodoxas, con el número de capítulos y versículos de cada uno, el tiempo de lectura estimado y un breve resumen de cada libro."
    },
    "list_name": "Libros de la Biblia",
    "home": "Inicio",
    "section": {
      "law": "La Ley",
      "history": "Libros históricos",
      "poetry_wisdom": "Poesía y sabiduría",
      "major_prophets": "Profetas mayores",
      "minor_prophets": "Profetas menores",
      "gospels": "Evangelios",
      "letters_of_paul": "Cartas de Pablo",
      "general_letters": "Cartas generales",
      "prophecy": "Profecía"
    }
  },
  "fr": {
    "h1": "Livres de la Bible : les 66 livres et les deutérocanoniques, avec chapitres, versets et durée de lecture",
    "intro_1": "Les Bibles chrétiennes ont en commun {books} : {ot} dans l'Ancien Testament et {nt} dans le Nouveau Testament. Ensemble, ils totalisent {chapters} et {verses}. À une vitesse de lecture moyenne, avec une courte pause après chaque chapitre, lire les 66 prend environ {hours}.",
    "intro_2": "Choisissez un livre ci-dessous pour voir ses chapitres, son nombre de versets, sa durée de lecture et un bref aperçu. Ou découvrez {link} selon différents rythmes.",
    "intro_2_link": "combien de temps il faut pour lire la Bible",
    "books_count": "{n} livre | {n} livres",
    "chapters_count": "{n} chapitre | {n} chapitres",
    "verses_count": "{n} verset | {n} versets",
    "hours_count": "{n} heure | {n} heures",
    "testament_old": "Ancien Testament",
    "testament_new": "Nouveau Testament",
    "testament_heading": "{testament} ({books})",
    "table": {
      "book": "Livre",
      "chapters": "Chapitres",
      "verses": "Versets",
      "reading_time": "Durée de lecture*"
    },
    "callout": {
      "title": "Suivez chaque livre que vous lisez",
      "description": "My Bible Log est un suivi de lecture biblique gratuit. Notez les chapitres lus, quel que soit le plan, la prédication ou le groupe, et voyez votre progression dans les 66 livres, et dans les deutérocanoniques si votre Bible les contient.",
      "item_1": "Cochez les chapitres dans l'ordre de votre choix",
      "item_2": "Fixez un objectif quotidien et voyez quand vous aurez terminé",
      "item_3": "Prenez des notes et organisez-les avec des étiquettes",
      "image_alt": "My Bible Log affichant la progression de lecture dans tous les livres de la Bible",
      "button": "Commencer gratuitement",
      "note": "Entièrement gratuit. Sans publicité. Inscription par e-mail ou avec Google."
    },
    "dc_heading": "Livres deutérocanoniques ({books})",
    "dc_intro": "Les Bibles catholiques et orthodoxes comprennent aussi les livres deutérocanoniques, placés parmi les livres de l'Ancien Testament. My Bible Log peut aussi les suivre : activez-les dans vos paramètres de lecture.",
    "paper_heading": "Vous préférez le papier ?",
    "paper_text": "Téléchargez gratuitement le {link} avec une case à cocher pour chaque chapitre de la Bible.",
    "paper_link": "suivi de lecture biblique imprimable",
    "footnote": "* Les durées de lecture sont des estimations fondées sur le nombre de mots de la Berean Standard Bible (domaine public), une traduction anglaise, à {wpm} mots par minute, la vitesse moyenne de lecture silencieuse d'un adulte pour un texte non littéraire en anglais, plus {chapterMinutes} min de pause pour méditer par chapitre. Pour les livres deutérocanoniques, le nombre de mots provient des apocryphes de la King James Version de 1611 (domaine public). Votre rythme, votre langue et votre traduction peuvent différer.",
    "units": {
      "hour": "h",
      "minute": "min"
    },
    "seo": {
      "title": "Livres de la Bible : 66 livres + deutérocanoniques, chapitres et durée de lecture",
      "description": "La liste complète des 66 livres de la Bible dans l'ordre, ainsi que des livres deutérocanoniques des Bibles catholiques et orthodoxes, avec le nombre de chapitres et de versets de chacun, la durée de lecture estimée et un bref aperçu de chaque livre."
    },
    "list_name": "Livres de la Bible",
    "home": "Accueil",
    "section": {
      "law": "La Loi",
      "history": "Livres historiques",
      "poetry_wisdom": "Poésie et sagesse",
      "major_prophets": "Grands prophètes",
      "minor_prophets": "Petits prophètes",
      "gospels": "Évangiles",
      "letters_of_paul": "Lettres de Paul",
      "general_letters": "Lettres générales",
      "prophecy": "Prophétie"
    }
  },
  "pt": {
    "h1": "Livros da Bíblia: os 66 livros e os deuterocanônicos, com capítulos, versículos e tempo de leitura",
    "intro_1": "As Bíblias cristãs compartilham um núcleo comum de {books}: {ot} no Antigo Testamento e {nt} no Novo Testamento. Juntos, somam {chapters} e {verses}. Em uma velocidade média de leitura, com uma breve pausa após cada capítulo, ler os 66 leva cerca de {hours}.",
    "intro_2": "Escolha um livro abaixo para ver seus capítulos, o número de versículos, o tempo de leitura e um breve resumo. Ou descubra {link} em diferentes ritmos.",
    "intro_2_link": "quanto tempo leva para ler a Bíblia",
    "books_count": "{n} livro | {n} livros",
    "chapters_count": "{n} capítulo | {n} capítulos",
    "verses_count": "{n} versículo | {n} versículos",
    "hours_count": "{n} hora | {n} horas",
    "testament_old": "Antigo Testamento",
    "testament_new": "Novo Testamento",
    "testament_heading": "{testament} ({books})",
    "table": {
      "book": "Livro",
      "chapters": "Capítulos",
      "verses": "Versículos",
      "reading_time": "Tempo de leitura*"
    },
    "callout": {
      "title": "Registre cada livro que você lê",
      "description": "O My Bible Log é um registro gratuito de leitura da Bíblia. Anote os capítulos que você lê, de qualquer plano, sermão ou pequeno grupo, e veja seu progresso pelos 66 livros, e pelos deuterocanônicos se a sua Bíblia os incluir.",
      "item_1": "Marque capítulos na ordem que quiser",
      "item_2": "Defina uma meta diária e veja quando você termina",
      "item_3": "Faça anotações e organize-as com etiquetas",
      "image_alt": "My Bible Log mostrando o progresso de leitura em todos os livros da Bíblia",
      "button": "Comece grátis",
      "note": "Totalmente grátis. Sem anúncios. Cadastre-se com e-mail ou Google."
    },
    "dc_heading": "Livros deuterocanônicos ({books})",
    "dc_intro": "As Bíblias católicas e ortodoxas também incluem os livros deuterocanônicos, situados entre os livros do Antigo Testamento. O My Bible Log também pode acompanhá-los: ative-os nas suas configurações de leitura.",
    "paper_heading": "Prefere papel?",
    "paper_text": "Baixe grátis o {link} com uma caixinha para cada capítulo da Bíblia.",
    "paper_link": "registro de leitura da Bíblia para imprimir",
    "footnote": "* Os tempos de leitura são estimativas baseadas na contagem de palavras da Berean Standard Bible (domínio público), uma tradução em inglês, a {wpm} palavras por minuto, a velocidade média de leitura silenciosa de um adulto em textos não literários em inglês, mais {chapterMinutes} min de pausa para refletir por capítulo. Para os livros deuterocanônicos, a contagem vem dos apócrifos da King James Version de 1611 (domínio público). Seu ritmo, seu idioma e sua tradução podem variar.",
    "units": {
      "hour": "h",
      "minute": "min"
    },
    "seo": {
      "title": "Livros da Bíblia: 66 livros + deuterocanônicos, capítulos e tempo de leitura",
      "description": "Lista completa dos 66 livros da Bíblia em ordem, além dos livros deuterocanônicos das Bíblias católicas e ortodoxas, com o número de capítulos e versículos de cada um, o tempo de leitura estimado e um breve resumo de cada livro."
    },
    "list_name": "Livros da Bíblia",
    "home": "Início",
    "section": {
      "law": "A Lei",
      "history": "Livros históricos",
      "poetry_wisdom": "Poesia e sabedoria",
      "major_prophets": "Profetas maiores",
      "minor_prophets": "Profetas menores",
      "gospels": "Evangelhos",
      "letters_of_paul": "Cartas de Paulo",
      "general_letters": "Cartas gerais",
      "prophecy": "Profecia"
    }
  },
  "uk": {
    "h1": "Книги Біблії: усі 66 книг і второканонічні, з розділами, віршами та часом читання",
    "intro_1": "Християнські Біблії мають спільне ядро з {books}: {ot} у Старому Заповіті та {nt} у Новому Заповіті. Разом це {chapters} і {verses}. За середньої швидкості читання з короткою паузою після кожного розділу, щоб прочитати всі 66, потрібно приблизно {hours}.",
    "intro_2": "Оберіть книгу нижче, щоб побачити її розділи, кількість віршів, час читання та короткий огляд. Або дізнайтеся, {link} за різного темпу.",
    "intro_2_link": "скільки часу потрібно, щоб прочитати Біблію",
    "books_count": "{n} книга | {n} книги | {n} книг",
    "chapters_count": "{n} розділ | {n} розділи | {n} розділів",
    "verses_count": "{n} вірш | {n} вірші | {n} віршів",
    "hours_count": "{n} година | {n} години | {n} годин",
    "testament_old": "Старий Заповіт",
    "testament_new": "Новий Заповіт",
    "testament_heading": "{testament} ({books})",
    "table": {
      "book": "Книга",
      "chapters": "Розділи",
      "verses": "Вірші",
      "reading_time": "Час читання*"
    },
    "callout": {
      "title": "Відстежуйте кожну прочитану книгу",
      "description": "My Bible Log — безкоштовний трекер читання Біблії. Записуйте прочитані розділи з будь-якого плану, проповіді чи малої групи та спостерігайте за своїм поступом у всіх 66 книгах, а також у второканонічних, якщо вони є у вашій Біблії.",
      "item_1": "Позначайте розділи в будь-якому порядку",
      "item_2": "Ставте щоденну мету й дізнавайтеся, коли завершите",
      "item_3": "Робіть нотатки та впорядковуйте їх за допомогою тегів",
      "image_alt": "My Bible Log показує поступ читання в усіх книгах Біблії",
      "button": "Почати безкоштовно",
      "note": "Цілком безкоштовно. Без реклами. Реєстрація через пошту або Google."
    },
    "dc_heading": "Второканонічні книги ({books})",
    "dc_intro": "Католицькі та православні Біблії також містять второканонічні книги, розміщені серед книг Старого Заповіту. My Bible Log може відстежувати й їх: увімкніть їх у налаштуваннях читання.",
    "paper_heading": "Віддаєте перевагу паперу?",
    "paper_text": "Завантажте безкоштовний {link} із віконцем для кожного розділу Біблії.",
    "paper_link": "трекер читання Біблії для друку",
    "footnote": "* Час читання — це оцінка на основі кількості слів у Berean Standard Bible (суспільне надбання), англійському перекладі, за {wpm} слів на хвилину — середньої швидкості мовчазного читання дорослого під час читання англомовних нехудожніх текстів, плюс {chapterMinutes} хв паузи для роздумів на кожен розділ. Для девтероканонічних книг кількість слів взято з апокрифів Біблії короля Якова 1611 року (суспільне надбання). Ваш темп, мова та переклад можуть відрізнятися.",
    "units": {
      "hour": "год",
      "minute": "хв"
    },
    "seo": {
      "title": "Книги Біблії: 66 книг + второканонічні, розділи та час читання",
      "description": "Повний перелік 66 книг Біблії по порядку, а також второканонічних книг католицьких і православних Біблій: кількість розділів і віршів у кожній книзі, орієнтовний час читання та короткий огляд кожної книги."
    },
    "list_name": "Книги Біблії",
    "home": "Головна",
    "section": {
      "law": "Закон",
      "history": "Історичні книги",
      "poetry_wisdom": "Поезія та мудрість",
      "major_prophets": "Великі пророки",
      "minor_prophets": "Малі пророки",
      "gospels": "Євангелії",
      "letters_of_paul": "Послання Павла",
      "general_letters": "Соборні послання",
      "prophecy": "Пророцтво"
    }
  },
  "ko": {
    "h1": "성경 66권과 제2경전: 장 수, 절 수, 읽는 시간 한눈에 보기",
    "intro_1": "기독교 성경은 공통으로 구약 {ot}과 신약 {nt}, 모두 {books}을 담고 있습니다. 전체 분량은 {chapters}, {verses}이며, 성인 평균 읽기 속도에 장마다 잠깐의 묵상 시간을 더하면 66권 전체를 읽는 데 약 {hours}이 걸립니다.",
    "intro_2": "아래에서 책을 선택하면 장 수와 절 수, 읽는 시간, 간단한 소개를 볼 수 있습니다. 또는 읽는 속도별로 {link}도 확인해 보세요.",
    "intro_2_link": "성경을 다 읽는 데 얼마나 걸리는지",
    "books_count": "{n}권",
    "chapters_count": "{n}장",
    "verses_count": "{n}절",
    "hours_count": "{n}시간",
    "testament_old": "구약",
    "testament_new": "신약",
    "testament_heading": "{testament} ({books})",
    "table": {
      "book": "책",
      "chapters": "장 수",
      "verses": "절 수",
      "reading_time": "읽는 시간*"
    },
    "callout": {
      "title": "읽은 책을 모두 기록하세요",
      "description": "My Bible Log는 무료 성경읽기 기록 서비스입니다. 어떤 읽기 계획이든, 설교나 소그룹에서 읽은 내용이든 장별로 기록하고, 66권 전체(성경에 포함된 경우 제2경전까지)의 진도를 확인해 보세요.",
      "item_1": "읽은 장을 순서에 상관없이 체크할 수 있습니다",
      "item_2": "하루 목표를 정하고 완독 시점을 확인할 수 있습니다",
      "item_3": "메모를 남기고 태그로 정리할 수 있습니다",
      "image_alt": "성경 모든 책의 읽기 진도를 보여 주는 My Bible Log 화면",
      "button": "무료로 시작하기",
      "note": "완전 무료입니다. 광고가 없습니다. 이메일 또는 Google로 가입하세요."
    },
    "dc_heading": "제2경전 ({books})",
    "dc_intro": "가톨릭과 정교회 성경에는 구약 책들 사이에 제2경전도 들어 있습니다. My Bible Log에서도 기록할 수 있습니다. 읽기 설정에서 켜 보세요.",
    "paper_heading": "종이가 더 편하신가요?",
    "paper_text": "성경 모든 장마다 체크 칸이 있는 무료 {link}를 내려받으세요.",
    "paper_link": "인쇄용 성경 읽기 추적표",
    "footnote": "* 읽는 시간은 영어 번역본인 Berean Standard Bible(퍼블릭 도메인)의 단어 수를 바탕으로, 영어 비문학 텍스트를 읽는 성인의 평균 묵독 속도인 분당 {wpm}단어에 장마다 묵상을 위한 {chapterMinutes}분을 더해 계산한 추정치입니다. 제2경전의 단어 수는 1611년 킹제임스 성경 외경(퍼블릭 도메인)을 기준으로 했습니다. 읽는 속도와 언어, 번역본에 따라 달라질 수 있습니다.",
    "units": {
      "hour": "시간",
      "minute": "분"
    },
    "seo": {
      "title": "성경 66권과 제2경전: 장 수와 읽는 시간 한눈에 보기",
      "description": "성경 66권과 가톨릭·정교회 성경의 제2경전을 순서대로 정리한 전체 목록입니다. 각 책의 장 수와 절 수, 예상 읽는 시간, 간단한 소개를 확인해 보세요."
    },
    "list_name": "성경 66권",
    "home": "홈",
    "section": {
      "law": "율법서",
      "history": "역사서",
      "poetry_wisdom": "시가서",
      "major_prophets": "대예언서",
      "minor_prophets": "소예언서",
      "gospels": "복음서",
      "letters_of_paul": "바울 서신",
      "general_letters": "일반 서신",
      "prophecy": "예언서"
    }
  }
}
</i18n>
