import { CANONICAL_BOOKS } from './canonicalBooks';
import type { MemoryVerseRecord, ReadingPlan, ReadingPlanDay } from '../types';

function buildSequentialPlanDays(
  booksSubset: typeof CANONICAL_BOOKS,
  totalDays: number
): ReadingPlanDay[] {
  const allChapters: { bookId: string; bookName: string; ch: number }[] = [];
  for (const bk of booksSubset) {
    for (let ch = 1; ch <= bk.chapters; ch++) {
      allChapters.push({ bookId: bk.id, bookName: bk.name, ch });
    }
  }
  const days: ReadingPlanDay[] = [];
  let cursor = 0;
  for (let d = 1; d <= totalDays; d++) {
    const remainingDays = totalDays - d + 1;
    const remainingChs = allChapters.length - cursor;
    const count = Math.max(1, Math.ceil(remainingChs / remainingDays));
    const slice = allChapters.slice(cursor, cursor + count);
    cursor += count;
    if (slice.length === 0) break;
    const first = slice[0];
    const last = slice[slice.length - 1];
    const label =
      slice.length === 1
        ? `${first.bookName} ${first.ch}`
        : first.bookId === last.bookId
        ? `${first.bookName} ${first.ch}–${last.ch}`
        : `${first.bookName} ${first.ch} – ${last.bookName} ${last.ch}`;
    days.push({
      day: d,
      readings: slice.map((s) => `${s.bookId}.${s.ch}`),
      label,
    });
  }
  return days;
}

const OT_BOOKS = CANONICAL_BOOKS.filter((b) => b.testament === 'OT');
const NT_BOOKS = CANONICAL_BOOKS.filter((b) => b.testament === 'NT');
const GOSPELS = CANONICAL_BOOKS.filter((b) => ['MAT', 'MRK', 'LUK', 'JHN'].includes(b.id));
const PSALMS_PROVERBS = CANONICAL_BOOKS.filter((b) => ['PSA', 'PRO'].includes(b.id));

// Chronological ordering of canonical books for historical-flow reading
const CHRONO_ORDER_IDS = [
  'GEN', 'JOB', 'EXO', 'LEV', 'NUM', 'DEU', 'JOS', 'JDG', 'RUT', '1SA', '2SA', 'PSA',
  '1KI', 'PRO', 'ECC', 'SNG', '2KI', '1CH', '2CH', 'JOL', 'JON', 'AMO', 'HOS', 'ISA',
  'MIC', 'NAH', 'ZEP', 'HAB', 'JER', 'LAM', 'OBA', 'EZK', 'DAN', 'EZR', 'HAG', 'ZEC',
  'EST', 'NEH', 'MAL', 'LUK', 'MAT', 'MRK', 'JHN', 'ACT', 'JAS', 'GAL', '1TH', '2TH',
  '1CO', '2CO', 'ROM', 'EPH', 'COL', 'PHM', 'PHP', '1TI', 'TIT', '1PE', '2TI', '2PE',
  'HEB', 'JUD', '1JN', '2JN', '3JN', 'REV',
];
const CHRONO_BOOKS = CHRONO_ORDER_IDS.map((id) => CANONICAL_BOOKS.find((b) => b.id === id)!).filter(Boolean);

export const READY_READING_PLANS: ReadingPlan[] = [
  {
    id: 'plan_365',
    title: 'Bible in One Year (365 Days)',
    description: 'Read all 1,189 chapters from Genesis to Revelation across 365 balanced daily portions.',
    durationDays: 365,
    category: 'Whole Bible',
    days: buildSequentialPlanDays(CANONICAL_BOOKS, 365),
  },
  {
    id: 'plan_180',
    title: 'Bible in 180 Days',
    description: 'Complete the entire 66-book Scripture library in six months (~6–7 chapters daily).',
    durationDays: 180,
    category: 'Whole Bible',
    days: buildSequentialPlanDays(CANONICAL_BOOKS, 180),
  },
  {
    id: 'plan_90',
    title: 'Bible in 90 Days',
    description: 'Intensive 3-month immersion across the full Old and New Testaments (~13 chapters daily).',
    durationDays: 90,
    category: 'Whole Bible',
    days: buildSequentialPlanDays(CANONICAL_BOOKS, 90),
  },
  {
    id: 'plan_30',
    title: 'Bible in 30 Days (Panorama Sprint)',
    description: 'High-pace 30-day panoramic read-through of the entire Bible (~40 chapters daily).',
    durationDays: 30,
    category: 'Whole Bible',
    days: buildSequentialPlanDays(CANONICAL_BOOKS, 30),
  },
  {
    id: 'plan_nt_30',
    title: 'New Testament in 30 Days',
    description: 'Read all 260 chapters from Matthew through Revelation in one month (~8–9 chapters daily).',
    durationDays: 30,
    category: 'New Testament',
    days: buildSequentialPlanDays(NT_BOOKS, 30),
  },
  {
    id: 'plan_psalms_proverbs',
    title: 'Psalms & Proverbs (60 Days)',
    description: 'Daily worship and practical wisdom through all 150 Psalms and 31 Proverbs.',
    durationDays: 60,
    category: 'Wisdom & Worship',
    days: buildSequentialPlanDays(PSALMS_PROVERBS, 60),
  },
  {
    id: 'plan_chronological',
    title: 'Chronological Bible Reading (365 Days)',
    description: 'Experience Scripture ordered by historical period—from Genesis and Job through the Prophets, Gospels, and Epistles.',
    durationDays: 365,
    category: 'Chronological',
    days: buildSequentialPlanDays(CHRONO_BOOKS, 365),
  },
  {
    id: 'plan_life_of_jesus',
    title: 'Life & Teachings of Jesus (45 Days)',
    description: 'Harmonized journey across all four Gospels—Matthew, Mark, Luke, and John.',
    durationDays: 45,
    category: 'Gospels',
    days: buildSequentialPlanDays(GOSPELS, 45),
  },
  {
    id: 'plan_prayer_fasting',
    title: 'Prayer & Fasting (21 Days)',
    description: 'Focused passages on intercession, humility, spiritual renewal, and waiting on God.',
    durationDays: 21,
    category: 'Spiritual Disciplines',
    days: [
      { day: 1, readings: ['PSA.51'], label: 'Psalm 51 · Clean Heart' },
      { day: 2, readings: ['ISA.58'], label: 'Isaiah 58 · True Fasting' },
      { day: 3, readings: ['MAT.6'], label: 'Matthew 6 · Secret Prayer & Fasting' },
      { day: 4, readings: ['JOL.2'], label: 'Joel 2 · Rend Your Heart' },
      { day: 5, readings: ['DAN.9'], label: 'Daniel 9 · Intercessory Confession' },
      { day: 6, readings: ['NEH.1'], label: 'Nehemiah 1 · Burden & Repentance' },
      { day: 7, readings: ['2CH.20'], label: '2 Chronicles 20 · Seeking the LORD Together' },
      { day: 8, readings: ['PSA.63'], label: 'Psalm 63 · Thirsting for God' },
      { day: 9, readings: ['LUK.11'], label: 'Luke 11 · Ask, Seek, Knock' },
      { day: 10, readings: ['LUK.18'], label: 'Luke 18 · Persistent Prayer' },
      { day: 11, readings: ['JHN.15'], label: 'John 15 · Abiding in the Vine' },
      { day: 12, readings: ['JHN.17'], label: 'John 17 · High Priestly Prayer' },
      { day: 13, readings: ['ACT.4'], label: 'Acts 4 · Boldness in the Spirit' },
      { day: 14, readings: ['ACT.13'], label: 'Acts 13 · Worship, Fasting & Sending' },
      { day: 15, readings: ['ROM.8'], label: 'Romans 8 · Spirit-Led Intercession' },
      { day: 16, readings: ['EPH.3'], label: 'Ephesians 3 · Fullness of God' },
      { day: 17, readings: ['EPH.6'], label: 'Ephesians 6 · Praying in the Spirit' },
      { day: 18, readings: ['PHP.4'], label: 'Philippians 4 · Peace Guarding Hearts' },
      { day: 19, readings: ['COL.1'], label: 'Colossians 1 · Spiritual Wisdom' },
      { day: 20, readings: ['JAS.5'], label: 'James 5 · Prayer of Faith' },
      { day: 21, readings: ['PSA.103'], label: 'Psalm 103 · Thanksgiving & Praise' },
    ],
  },
  {
    id: 'plan_beginners',
    title: 'Bible for Beginners (30 Days)',
    description: 'Essential chapters introducing Creation, Covenant, Psalms, Jesus, and the Gospel.',
    durationDays: 30,
    category: 'Foundations',
    days: [
      { day: 1, readings: ['GEN.1'], label: 'Genesis 1 · Creation' },
      { day: 2, readings: ['GEN.3'], label: 'Genesis 3 · The Fall & Promise' },
      { day: 3, readings: ['GEN.12'], label: 'Genesis 12 · Call of Abraham' },
      { day: 4, readings: ['EXO.12'], label: 'Exodus 12 · Passover' },
      { day: 5, readings: ['EXO.20'], label: 'Exodus 20 · Ten Commandments' },
      { day: 6, readings: ['PSA.1'], label: 'Psalm 1 · Two Ways' },
      { day: 7, readings: ['PSA.23'], label: 'Psalm 23 · Good Shepherd' },
      { day: 8, readings: ['PRO.3'], label: 'Proverbs 3 · Trusting God' },
      { day: 9, readings: ['ISA.53'], label: 'Isaiah 53 · Suffering Servant' },
      { day: 10, readings: ['JHN.1'], label: 'John 1 · Word Made Flesh' },
      { day: 11, readings: ['JHN.3'], label: 'John 3 · Born Again' },
      { day: 12, readings: ['JHN.10'], label: 'John 10 · Door & Shepherd' },
      { day: 13, readings: ['JHN.14'], label: 'John 14 · Way, Truth, Life' },
      { day: 14, readings: ['MAT.5'], label: 'Matthew 5 · Beatitudes' },
      { day: 15, readings: ['MAT.6'], label: 'Matthew 6 · Lord’s Prayer' },
      { day: 16, readings: ['LUK.15'], label: 'Luke 15 · Lost & Found' },
      { day: 17, readings: ['LUK.24'], label: 'Luke 24 · Resurrection' },
      { day: 18, readings: ['ACT.2'], label: 'Acts 2 · Pentecost' },
      { day: 19, readings: ['ROM.3'], label: 'Romans 3 · Righteousness by Faith' },
      { day: 20, readings: ['ROM.5'], label: 'Romans 5 · Peace with God' },
      { day: 21, readings: ['ROM.8'], label: 'Romans 8 · Life in the Spirit' },
      { day: 22, readings: ['ROM.12'], label: 'Romans 12 · Living Sacrifice' },
      { day: 23, readings: ['1CO.13'], label: '1 Corinthians 13 · Way of Love' },
      { day: 24, readings: ['1CO.15'], label: '1 Corinthians 15 · Resurrection Hope' },
      { day: 25, readings: ['GAL.5'], label: 'Galatians 5 · Fruit of the Spirit' },
      { day: 26, readings: ['EPH.2'], label: 'Ephesians 2 · Saved by Grace' },
      { day: 27, readings: ['PHP.2'], label: 'Philippians 2 · Humility of Christ' },
      { day: 28, readings: ['HEB.11'], label: 'Hebrews 11 · Heroes of Faith' },
      { day: 29, readings: ['1JN.4'], label: '1 John 4 · God is Love' },
      { day: 30, readings: ['REV.21'], label: 'Revelation 21 · New Creation' },
    ],
  },
  {
    id: 'plan_topical_grace',
    title: 'Topical: Grace, Faith & Redemption (14 Days)',
    description: 'Two-week theological track tracing covenant grace from Genesis and Isaiah through Romans and Ephesians.',
    durationDays: 14,
    category: 'Topical',
    days: [
      { day: 1, readings: ['GEN.15'], label: 'Genesis 15 · Faith Counted as Righteousness' },
      { day: 2, readings: ['EXO.34'], label: 'Exodus 34 · Gracious & Merciful Name' },
      { day: 3, readings: ['PSA.32'], label: 'Psalm 32 · Blessedness of Forgiveness' },
      { day: 4, readings: ['ISA.55'], label: 'Isaiah 55 · Come Without Money' },
      { day: 5, readings: ['JER.31'], label: 'Jeremiah 31 · New Covenant' },
      { day: 6, readings: ['JHN.1'], label: 'John 1 · Grace Upon Grace' },
      { day: 7, readings: ['ROM.3'], label: 'Romans 3 · Justified Freely' },
      { day: 8, readings: ['ROM.4'], label: 'Romans 4 · Promise to Abraham' },
      { day: 9, readings: ['ROM.5'], label: 'Romans 5 · Grace Reigns' },
      { day: 10, readings: ['2CO.5'], label: '2 Corinthians 5 · New Creation' },
      { day: 11, readings: ['GAL.3'], label: 'Galatians 3 · Heirs According to Promise' },
      { day: 12, readings: ['EPH.1'], label: 'Ephesians 1 · Redemption Through His Blood' },
      { day: 13, readings: ['EPH.2'], label: 'Ephesians 2 · Workmanship in Christ' },
      { day: 14, readings: ['TIT.2'], label: 'Titus 2 · Grace Training Us' },
    ],
  },
];

void OT_BOOKS;

export interface QuizQuestion {
  id: string;
  category:
    | 'Old Testament'
    | 'New Testament'
    | 'Bible Characters'
    | 'Biblical History'
    | 'Geography'
    | 'Prophecies'
    | 'Parables'
    | 'Teachings of Jesus'
    | 'Books of the Bible'
    | 'Biblical Events';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  ref: string;
}

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1', category: 'Old Testament', difficulty: 'Beginner',
    question: 'In the opening verse of Genesis, what did God create "in the beginning"?',
    options: ['The heaven and the earth', 'The sun and the moon', 'The garden of Eden', 'The sea creatures'],
    correctIndex: 0,
    explanation: 'Genesis 1:1 declares: "In the beginning God created the heaven and the earth."',
    ref: 'GEN.1.1',
  },
  {
    id: 'q2', category: 'New Testament', difficulty: 'Beginner',
    question: 'How does the Gospel of John describe the Word (Logos) in John 1:1?',
    options: ['A created angel', 'Was with God, and the Word was God', 'Written on stone tablets', 'A parable of the kingdom'],
    correctIndex: 1,
    explanation: 'John 1:1 states: "In the beginning was the Word, and the Word was with God, and the Word was God."',
    ref: 'JHN.1.1',
  },
  {
    id: 'q3', category: 'Bible Characters', difficulty: 'Beginner',
    question: 'Who led the Israelites across the Jordan River into Canaan after Moses died?',
    options: ['Aaron', 'Caleb', 'Joshua', 'Gideon'],
    correctIndex: 2,
    explanation: 'Joshua son of Nun succeeded Moses and led Israel across the Jordan (Joshua 1 & 3).',
    ref: 'JOS.1.1',
  },
  {
    id: 'q4', category: 'Parables', difficulty: 'Beginner',
    question: 'In Luke 15, what did the father do when his younger ("prodigal") son was still a great way off?',
    options: ['Sent servants to lock the gate', 'Had compassion, ran, fell on his neck, and kissed him', 'Demanded repayment first', 'Ignored him until morning'],
    correctIndex: 1,
    explanation: 'Luke 15:20 portrays the father’s overflowing compassion as he ran to embrace his returning son.',
    ref: 'LUK.15.20',
  },
  {
    id: 'q5', category: 'Teachings of Jesus', difficulty: 'Intermediate',
    question: 'Which Old Testament book does Jesus quote three times when resisting temptation in Matthew 4?',
    options: ['Leviticus', 'Deuteronomy', 'Proverbs', 'Daniel'],
    correctIndex: 1,
    explanation: 'Jesus cites Deuteronomy 8:3, Deuteronomy 6:16, and Deuteronomy 6:13.',
    ref: 'MAT.4.4',
  },
  {
    id: 'q6', category: 'Prophecies', difficulty: 'Intermediate',
    question: 'Which prophet foretold that Bethlehem Ephrathah would bring forth the ruler of Israel whose goings forth are from everlasting?',
    options: ['Micah', 'Amos', 'Obadiah', 'Joel'],
    correctIndex: 0,
    explanation: 'Micah 5:2 specifies Bethlehem Ephrathah, quoted by the chief priests in Matthew 2:5–6.',
    ref: 'MIC.5.2',
  },
  {
    id: 'q7', category: 'Geography', difficulty: 'Intermediate',
    question: 'Which city in Asia Minor received the letter in Revelation warning it was neither cold nor hot?',
    options: ['Ephesus', 'Smyrna', 'Laodicea', 'Philadelphia'],
    correctIndex: 2,
    explanation: 'Revelation 3:14–16 addresses the church in Laodicea regarding its lukewarmness.',
    ref: 'REV.3.14',
  },
  {
    id: 'q8', category: 'Biblical History', difficulty: 'Intermediate',
    question: 'Which Persian king issued the decree permitting the exiled Jews to return and rebuild the Temple in Jerusalem?',
    options: ['Nebuchadnezzar', 'Cyrus', 'Belshazzar', 'Sennacherib'],
    correctIndex: 1,
    explanation: '2 Chronicles 36:22–23 and Ezra 1:1–4 record Cyrus king of Persia issuing the proclamation.',
    ref: 'EZR.1.1',
  },
  {
    id: 'q9', category: 'Books of the Bible', difficulty: 'Advanced',
    question: 'Which two Old Testament books contain substantial sections written in Biblical Aramaic rather than Hebrew?',
    options: ['Isaiah and Jeremiah', 'Ezra and Daniel', 'Job and Ecclesiastes', 'Ezekiel and Malachi'],
    correctIndex: 1,
    explanation: 'Daniel 2:4b–7:28 and Ezra 4:8–6:18, 7:12–26 are written in Biblical Aramaic (plus Jer 10:11 and two words in Gen 31:47).',
    ref: 'DAN.2.4',
  },
  {
    id: 'q10', category: 'Biblical Events', difficulty: 'Advanced',
    question: 'On the Day of Pentecost in Acts 2, which Old Testament prophet did the Apostle Peter quote to explain the outpouring of the Spirit?',
    options: ['Joel', 'Hosea', 'Zechariah', 'Habakkuk'],
    correctIndex: 0,
    explanation: 'Peter quoted Joel 2:28–32 ("I will pour out of my Spirit upon all flesh") in Acts 2:16–21.',
    ref: 'ACT.2.16',
  },
  {
    id: 'q11', category: 'New Testament', difficulty: 'Expert',
    question: 'Which New Testament epistle preserves the earliest written quotation of the Aramaic watchword "Maranatha" ("Our Lord, come!")?',
    options: ['Revelation', '1 Corinthians', 'Hebrews', 'James'],
    correctIndex: 1,
    explanation: 'Paul closes 1 Corinthians 16:22 with "Maranatha" (compare Rev 22:20 in Greek).',
    ref: '1CO.16.22',
  },
  {
    id: 'q12', category: 'Old Testament', difficulty: 'Expert',
    question: 'Which Old Testament book quotes Habakkuk 2:4? Trick check: Habakkuk 2:4 itself is quoted in THREE New Testament books—which three?',
    options: [
      'Matthew, Mark, and Luke',
      'Romans, Galatians, and Hebrews',
      'Acts, 1 Peter, and Jude',
      'Ephesians, Philippians, and Revelation',
    ],
    correctIndex: 1,
    explanation: '"The just shall live by faith" (Hab 2:4) is cited in Romans 1:17, Galatians 3:11, and Hebrews 10:38.',
    ref: 'HAB.2.4',
  },
];

export interface DevotionalDay {
  dayIndex: number; // 1..14 rotating
  title: string;
  scriptureRef: string;
  reflection: string;
  studyQuestion: string;
  application: string;
  prayerPoint: string;
  supportingRefs: string[];
}

export const DAILY_DEVOTIONALS: DevotionalDay[] = [
  {
    dayIndex: 1,
    title: 'In the Beginning: The Eternal Word',
    scriptureRef: 'JHN.1.1-5',
    reflection: 'John opens his Gospel with the very words of Genesis 1:1 ("In the beginning"). Before anything was made, the Word (Logos) already existed in face-to-face fellowship with God. Creation, life, and light all flow from Him—and the darkness has never overcome His light.',
    studyQuestion: 'How does knowing that Jesus is both the Creator Logos and the Light of humanity reshape your outlook on a dark or uncertain situation today?',
    application: 'Begin your day by reading John 1:1–14 slowly, thanking Christ for being the true Light guiding every step.',
    prayerPoint: 'Lord Jesus, eternal Word and Light of the world, shine into every corner of my mind and daily work today.',
    supportingRefs: ['GEN.1.1', 'COL.1.16', 'HEB.1.2'],
  },
  {
    dayIndex: 2,
    title: 'The Shepherd Who Walks Beside Us',
    scriptureRef: 'PSA.23.1-6',
    reflection: 'David does not merely write "The LORD is a shepherd"; he confesses, "The LORD is my shepherd." Even in the valley of deep shadow, the Shepherd does not shout instructions from afar—He walks alongside His flock with rod and staff.',
    studyQuestion: 'What does it mean practically to lack no good thing when the LORD is your Shepherd?',
    application: 'Name one anxiety you are carrying and entrust it deliberately to the Shepherd’s care today.',
    prayerPoint: 'Good Shepherd, restore my soul, lead me in paths of righteousness, and quiet my fears with Your presence.',
    supportingRefs: ['JHN.10.11', 'HEB.13.20', '1PE.2.25'],
  },
  {
    dayIndex: 3,
    title: 'Steadfast Mercies Every Morning',
    scriptureRef: 'LAM.3.22-26',
    reflection: 'Written amid the rubble of Jerusalem in 586 BCE, Lamentations 3 refuses shallow optimism yet anchors hope in the character of God: His covenant love (hesed) never ceases, and His compassions (rachamim) are fresh at dawn.',
    studyQuestion: 'Why does biblical hope thrive even in the middle of honest grief?',
    application: 'Encourage someone going through a difficult week with a sincere word or Scripture message today.',
    prayerPoint: 'Faithful Father, Your mercies never come to an end. Teach my heart to wait quietly for Your salvation.',
    supportingRefs: ['EXO.34.6', 'PSA.30.5', 'ROM.15.4'],
  },
  {
    dayIndex: 4,
    title: 'Workmanship Created for Good Works',
    scriptureRef: 'EPH.2.8-10',
    reflection: 'Salvation is wholly God’s gift ("not of works"), eliminating boasting. Yet grace never leaves us idle: we are God’s poiema—His crafted poem/workmanship—prepared in Christ Jesus for meaningful acts of love.',
    studyQuestion: 'How do grace and good works relate without contradicting each other?',
    application: 'Look for one quiet, practical act of kindness you can perform today as a response to grace.',
    prayerPoint: 'God of all grace, thank You for saving me freely in Christ; guide my hands into the good works You prepared.',
    supportingRefs: ['TIT.2.11', 'JAS.2.17', '2CO.5.17'],
  },
  {
    dayIndex: 5,
    title: 'Rooted Like a Tree by Living Streams',
    scriptureRef: 'PSA.1.1-3',
    reflection: 'The Psalter opens by contrasting rootless chaff with a deeply watered tree. Delighting in God’s Word day and night does not isolate us from hardship—it anchors our roots so our leaf does not wither.',
    studyQuestion: 'What daily voices shape your counsel, and how can Scripture hold the central place?',
    application: 'Choose one verse from today’s reading to meditate on throughout your work or studies.',
    prayerPoint: 'LORD, give me delight in Your Word so my life bears steady fruit in every season.',
    supportingRefs: ['JOS.1.8', 'JER.17.7', 'JHN.15.5'],
  },
  {
    dayIndex: 6,
    title: 'Peace Beyond Understanding',
    scriptureRef: 'PHP.4.4-9',
    reflection: 'Paul wrote Philippians from Roman custody, yet urged believers to replace anxious burdening with prayerful thanksgiving. God’s peace acts like a garrison soldier ("shall keep/guard") around heart and mind.',
    studyQuestion: 'What shift happens when petition is joined with thanksgiving?',
    application: 'Turn three recurring worries into specific prayers of gratitude today.',
    prayerPoint: 'Prince of Peace, guard my heart and thoughts in Christ Jesus and fix my mind on whatever is true and lovely.',
    supportingRefs: ['ISA.26.3', 'JHN.14.27', '1PE.5.7'],
  },
  {
    dayIndex: 7,
    title: 'Do Justice, Love Mercy, Walk Humbly',
    scriptureRef: 'MIC.6.6-8',
    reflection: 'When people ask what extravagant sacrifice will please God, Micah points away from empty ritual toward relational faithfulness: acting justly, cherishing steadfast love (hesed), and walking humbly with God.',
    studyQuestion: 'Which of those three callings—justice, mercy, or humility—requires deliberate growth in your life right now?',
    application: 'Examine your daily decisions today through the lens of fairness, compassion, and humility.',
    prayerPoint: 'Righteous God, align my worship with my daily integrity toward neighbors and strangers alike.',
    supportingRefs: ['AMO.5.24', 'MAT.23.23', 'JAS.1.27'],
  },
];

export const SERMON_TEMPLATES = [
  { name: 'Sunday Expository Sermon', category: 'Sunday Sermons', defaultHeading: 'Textual Context & Central Proposition' },
  { name: 'Midweek Bible Study', category: 'Midweek Bible Studies', defaultHeading: 'Passage Walkthrough & Discussion' },
  { name: 'Youth Teaching Outline', category: 'Youth Teachings', defaultHeading: 'Core Truth & Real-World Challenge' },
  { name: 'Prayer Meeting Devotion', category: 'Prayer Meetings', defaultHeading: 'Scripture Promise & Focused Intercession' },
  { name: 'Evangelism Message', category: 'Evangelism', defaultHeading: 'The Gospel Invitation' },
  { name: 'Discipleship Workshop', category: 'Discipleship', defaultHeading: 'Following Christ Daily' },
  { name: 'Leadership Training', category: 'Leadership Training', defaultHeading: 'Servant Leadership Principle' },
  { name: 'Christian Education Lesson', category: 'Christian Education', defaultHeading: 'Biblical Foundation & Key Takeaways' },
];

export const STARTER_MEMORY_VERSES: MemoryVerseRecord[] = [
  { id: 'mv_1', ref: 'JHN.3.16', collection: 'Core Gospel', masteryLevel: 2, reviewCount: 3, nextReviewDate: new Date().toISOString().slice(0, 10) },
  { id: 'mv_2', ref: 'PSA.23.1', collection: 'Comfort & Trust', masteryLevel: 3, reviewCount: 4, nextReviewDate: new Date().toISOString().slice(0, 10) },
  { id: 'mv_3', ref: 'PRO.3.5', collection: 'Wisdom', masteryLevel: 1, reviewCount: 1, nextReviewDate: new Date().toISOString().slice(0, 10) },
  { id: 'mv_4', ref: 'ROM.8.28', collection: 'Promises of God', masteryLevel: 1, reviewCount: 1, nextReviewDate: new Date().toISOString().slice(0, 10) },
  { id: 'mv_5', ref: 'EPH.2.8', collection: 'Core Gospel', masteryLevel: 1, reviewCount: 1, nextReviewDate: new Date().toISOString().slice(0, 10) },
  { id: 'mv_6', ref: 'PHP.4.6', collection: 'Peace & Prayer', masteryLevel: 0, reviewCount: 0, nextReviewDate: new Date().toISOString().slice(0, 10) },
  { id: 'mv_7', ref: '2TI.3.16', collection: 'Scripture', masteryLevel: 0, reviewCount: 0, nextReviewDate: new Date().toISOString().slice(0, 10) },
];
