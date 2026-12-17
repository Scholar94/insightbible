import type { BibleBookMeta } from '../types';

const source: Array<[string, string, string, number, string]> = [
  ['GEN','Genesis','Gen',50,'Pentateuch'],['EXO','Exodus','Exod',40,'Pentateuch'],['LEV','Leviticus','Lev',27,'Pentateuch'],['NUM','Numbers','Num',36,'Pentateuch'],['DEU','Deuteronomy','Deut',34,'Pentateuch'],
  ['JOS','Joshua','Josh',24,'Historical'],['JDG','Judges','Judg',21,'Historical'],['RUT','Ruth','Ruth',4,'Historical'],['1SA','1 Samuel','1 Sam',31,'Historical'],['2SA','2 Samuel','2 Sam',24,'Historical'],['1KI','1 Kings','1 Kgs',22,'Historical'],['2KI','2 Kings','2 Kgs',25,'Historical'],['1CH','1 Chronicles','1 Chr',29,'Historical'],['2CH','2 Chronicles','2 Chr',36,'Historical'],['EZR','Ezra','Ezra',10,'Historical'],['NEH','Nehemiah','Neh',13,'Historical'],['EST','Esther','Esth',10,'Historical'],
  ['JOB','Job','Job',42,'Wisdom'],['PSA','Psalms','Ps',150,'Wisdom'],['PRO','Proverbs','Prov',31,'Wisdom'],['ECC','Ecclesiastes','Eccl',12,'Wisdom'],['SNG','Song of Solomon','Song',8,'Wisdom'],
  ['ISA','Isaiah','Isa',66,'Major Prophets'],['JER','Jeremiah','Jer',52,'Major Prophets'],['LAM','Lamentations','Lam',5,'Major Prophets'],['EZK','Ezekiel','Ezek',48,'Major Prophets'],['DAN','Daniel','Dan',12,'Major Prophets'],
  ['HOS','Hosea','Hos',14,'Minor Prophets'],['JOL','Joel','Joel',3,'Minor Prophets'],['AMO','Amos','Amos',9,'Minor Prophets'],['OBA','Obadiah','Obad',1,'Minor Prophets'],['JON','Jonah','Jonah',4,'Minor Prophets'],['MIC','Micah','Mic',7,'Minor Prophets'],['NAM','Nahum','Nah',3,'Minor Prophets'],['HAB','Habakkuk','Hab',3,'Minor Prophets'],['ZEP','Zephaniah','Zeph',3,'Minor Prophets'],['HAG','Haggai','Hag',2,'Minor Prophets'],['ZEC','Zechariah','Zech',14,'Minor Prophets'],['MAL','Malachi','Mal',4,'Minor Prophets'],
  ['MAT','Matthew','Matt',28,'Gospels'],['MRK','Mark','Mark',16,'Gospels'],['LUK','Luke','Luke',24,'Gospels'],['JHN','John','John',21,'Gospels'],['ACT','Acts','Acts',28,'History'],
  ['ROM','Romans','Rom',16,'Pauline Epistles'],['1CO','1 Corinthians','1 Cor',16,'Pauline Epistles'],['2CO','2 Corinthians','2 Cor',13,'Pauline Epistles'],['GAL','Galatians','Gal',6,'Pauline Epistles'],['EPH','Ephesians','Eph',6,'Pauline Epistles'],['PHP','Philippians','Phil',4,'Pauline Epistles'],['COL','Colossians','Col',4,'Pauline Epistles'],['1TH','1 Thessalonians','1 Thess',5,'Pauline Epistles'],['2TH','2 Thessalonians','2 Thess',3,'Pauline Epistles'],['1TI','1 Timothy','1 Tim',6,'Pastoral Epistles'],['2TI','2 Timothy','2 Tim',4,'Pastoral Epistles'],['TIT','Titus','Titus',3,'Pastoral Epistles'],['PHM','Philemon','Phlm',1,'Pauline Epistles'],
  ['HEB','Hebrews','Heb',13,'General Epistles'],['JAS','James','Jas',5,'General Epistles'],['1PE','1 Peter','1 Pet',5,'General Epistles'],['2PE','2 Peter','2 Pet',3,'General Epistles'],['1JN','1 John','1 John',5,'General Epistles'],['2JN','2 John','2 John',1,'General Epistles'],['3JN','3 John','3 John',1,'General Epistles'],['JUD','Jude','Jude',1,'General Epistles'],['REV','Revelation','Rev',22,'Prophecy'],
];

const introductions: Record<string, Partial<BibleBookMeta>> = {
  GEN:{author:'Traditionally attributed to Moses',dateContext:'Ancient origins; traditionally associated with the second millennium BC',audience:'Israel',purpose:'Introduces creation, humanity, covenant, and the beginnings of Israel.',themes:['Creation','Covenant','Promise','Providence'],keyEvents:['Creation','Fall','Flood','Abrahamic covenant','Joseph in Egypt'],keyCharacters:['Adam and Eve','Noah','Abraham','Isaac','Jacob','Joseph'],keyVerses:['Genesis 1:1','Genesis 12:1-3','Genesis 50:20'],connections:['Creation is developed in John 1:1-3.','The promise to Abraham is central to Galatians 3.']},
  EXO:{author:'Traditionally attributed to Moses',purpose:'Records Israel’s deliverance from Egypt, covenant at Sinai, and the tabernacle.',themes:['Deliverance','Covenant','Worship','God’s presence'],keyEvents:['The Exodus','Passover','Crossing the sea','Sinai covenant','Tabernacle'],keyCharacters:['Moses','Aaron','Miriam','Pharaoh'],keyVerses:['Exodus 3:14','Exodus 12:13','Exodus 20:1-17']},
  PSA:{author:'Multiple worship leaders, including David',purpose:'A collection of prayers, praises, laments, and wisdom for worship.',themes:['Praise','Prayer','Trust','Kingship','Wisdom'],keyEvents:['Worship and prayer across Israel’s life'],keyCharacters:['David','Asaph','Sons of Korah'],keyVerses:['Psalm 23','Psalm 51','Psalm 119:105']},
  PRO:{author:'Traditionally associated with Solomon and other wisdom teachers',purpose:'Forms wise, disciplined living rooted in reverence for the Lord.',themes:['Wisdom','Discipline','Speech','Justice'],keyVerses:['Proverbs 1:7','Proverbs 3:5-6','Proverbs 31:10-31']},
  ISA:{author:'Isaiah',purpose:'Calls Judah to faithfulness and announces judgement, hope, and the coming Servant.',themes:['Holiness','Judgement','Messianic hope','Restoration'],keyVerses:['Isaiah 6:1-8','Isaiah 7:14','Isaiah 53']},
  MAT:{author:'Traditionally attributed to Matthew',purpose:'Presents Jesus as Messiah and King and records his teaching and mission.',themes:['Kingdom of heaven','Messiah','Discipleship','Fulfilment'],keyVerses:['Matthew 5–7','Matthew 16:16','Matthew 28:18-20']},
  JHN:{author:'Traditionally attributed to John the apostle',purpose:'Presents signs and testimony so readers may believe Jesus is the Christ and have life in his name.',themes:['Belief','Life','Word','Love','Witness'],keyVerses:['John 1:1-14','John 3:16','John 20:30-31']},
  ROM:{author:'Paul the apostle',purpose:'Explains the gospel, righteousness by faith, life in the Spirit, and practical Christian living.',themes:['Grace','Faith','Justification','Spirit','Unity'],keyVerses:['Romans 1:16-17','Romans 5:1','Romans 8:1-39']},
  REV:{author:'John, writing from Patmos',purpose:'Encourages faithful endurance through a vision of Christ’s victory and the renewal of creation.',themes:['Worship','Endurance','Judgement','New creation'],keyVerses:['Revelation 1:1-8','Revelation 21:1-5','Revelation 22:1-5']},
};
export const CANONICAL_BOOKS: BibleBookMeta[] = source.map(([id,name,shortName,chapters,category], index) => {
  const extra = introductions[id] || {};
  const testament = index < 39 ? 'OT' : 'NT';
  return {
    id, num:index+1, name, shortName, testament, chapters, category,
    author:extra.author || (testament === 'OT' ? 'Traditional attribution varies by book; see scholarly introduction.' : 'Traditional attribution varies by book; see scholarly introduction.'),
    authorNotes:extra.author ? 'Traditional attribution is noted; authorship and composition are discussed in biblical scholarship.' : 'Authorship and composition are discussed differently across Jewish and Christian traditions.',
    dateContext:extra.dateContext || 'Date and setting are discussed in historical and biblical scholarship.',
    audience:extra.audience || (testament === 'OT' ? 'Ancient Israel and later readers' : 'Early Christian communities and later readers'),
    purpose:extra.purpose || `Presents the message, history, poetry, prophecy, or teaching associated with ${name}.`,
    themes:extra.themes || ['Faithfulness','Covenant','God’s work','Wisdom'],
    structure:extra.structure || ['Opening context and setting','Main message and development','Conclusion and theological significance'],
    keyEvents:extra.keyEvents || ['Major events and teachings recorded in the book'],
    keyCharacters:extra.keyCharacters || ['Key biblical figures named in the text'],
    keyVerses:extra.keyVerses || [`${name} 1:1`],
    connections:extra.connections || ['Read alongside the wider biblical narrative and related canonical passages.'],
  };
});
export const BOOK_MAP = new Map(CANONICAL_BOOKS.map((book) => [book.id, book]));

const aliases = new Map<string,string>();
for (const b of CANONICAL_BOOKS) {
  const forms = [b.id,b.name,b.shortName,b.name.replace(/\s+/g,''),b.name.replace(/\s+/g,' ')];
  for (const form of forms) aliases.set(form.toLowerCase().replace(/[.\s]/g,''), b.id);
}
const extraAliases: Record<string,string> = {
  psalm:'PSA',psalms:'PSA',songofsongs:'SNG',canticles:'SNG',revelations:'REV',
  '1sam':'1SA','2sam':'2SA','1kgs':'1KI','2kgs':'2KI','1chron':'1CH','2chron':'2CH',
  '1cor':'1CO','2cor':'2CO','1thess':'1TH','2thess':'2TH','1tim':'1TI','2tim':'2TI',
  '1pet':'1PE','2pet':'2PE','1john':'1JN','2john':'2JN','3john':'3JN','phlm':'PHM',
};
for (const [key,value] of Object.entries(extraAliases)) aliases.set(key.replace(/[.\s]/g,''),value);

export interface ParsedBibleReference { bookId:string; chapter:number; verse:number; endVerse?:number; }
export function parseRefString(input: string): ParsedBibleReference | null {
  const value = input.trim().replace(/[–—]/g,'-');
  const dotted = value.match(/^([A-Za-z0-9]+)\.(\d+)(?:\.(\d+))?$/);
  if (dotted) {
    const id = aliases.get(dotted[1].toLowerCase().replace(/[.\s]/g,'')) || (BOOK_MAP.has(dotted[1].toUpperCase()) ? dotted[1].toUpperCase() : undefined);
    const chapter=Number(dotted[2]), verse=Number(dotted[3] || 1), book=id ? BOOK_MAP.get(id) : undefined;
    return book && chapter>=1 && chapter<=book.chapters && verse>=1 ? {bookId:id!,chapter,verse} : null;
  }
  const m = value.match(/^(.+?)\s+(\d+)(?::(\d+)(?:\s*[-–]\s*(\d+))?)?$/);
  if (!m) return null;
  const key=m[1].toLowerCase().replace(/[.\s]/g,'');
  const id=aliases.get(key);
  const book=id ? BOOK_MAP.get(id) : undefined;
  const chapter=Number(m[2]), verse=Number(m[3] || 1), endVerse=m[4] ? Number(m[4]) : undefined;
  if (!book || chapter<1 || chapter>book.chapters || verse<1 || (endVerse!==undefined && endVerse<verse)) return null;
  return {bookId:id!,chapter,verse,...(endVerse!==undefined?{endVerse}:{})};
}
export function formatRef(bookId:string, chapter:number, verse?:number, endVerse?:number): string {
  const book=BOOK_MAP.get(bookId);
  if (!book) return `${bookId} ${chapter}${verse ? `:${verse}` : ''}`;
  return `${book.name} ${chapter}${verse ? `:${verse}${endVerse && endVerse!==verse ? `-${endVerse}` : ''}` : ''}`;
}
