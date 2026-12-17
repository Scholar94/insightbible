export interface DictionaryItem {
  id: string;
  term: string;
  category:
    | 'People'
    | 'Places'
    | 'Events'
    | 'Festivals'
    | 'Customs & Traditions'
    | 'Measurements & Currency'
    | 'Objects & Symbols'
    | 'Plants & Animals';
  meaningOfName?: string;
  summary: string;
  familyOrLocation?: string;
  historicalContext: string;
  biblicalSignificance: string;
  majorEvents?: string[];
  relatedEntities?: string[];
  lessons?: string[];
  refs: string[];
  mapCoords?: { x: number; y: number };
  citation: string;
}

export const DICTIONARY_ENTRIES: DictionaryItem[] = [
  {
    id: 'person_abraham',
    term: 'Abraham (Abram)',
    category: 'People',
    meaningOfName: 'Abram: "Exalted Father"; Abraham: "Father of a Multitude" (Gen 17:5)',
    summary: 'Patriarch of Israel and spiritual father of all who believe across Jewish, Christian, and biblical covenantal history.',
    familyOrLocation: 'Son of Terah; born in Ur of the Chaldeans; lived in Haran, Canaan, and Hebron; husband of Sarah; father of Ishmael and Isaac.',
    historicalContext: 'Set in the Middle Bronze Age (~2100–1800 BCE approximate chronological window), reflecting Ancient Near Eastern pastoral-nomadic migration along the Fertile Crescent.',
    biblicalSignificance: 'Called by God to leave Ur and receive the Abrahamic Covenant (land, offspring, and blessing to all nations). Credited as righteous through faith (Gen 15:6).',
    majorEvents: ['Call from Ur & Haran', 'Covenant of the Pieces (Gen 15)', 'Birth of Isaac', 'Testing on Mount Moriah (Gen 22)'],
    relatedEntities: ['Sarah', 'Lot', 'Melchizedek', 'Isaac', 'Ishmael'],
    lessons: ['Obedience before seeing the destination (Heb 11:8)', 'Justification by trusting God’s promise (Rom 4:3)'],
    refs: ['GEN.12.1', 'GEN.15.6', 'GEN.17.5', 'GEN.22.1', 'ROM.4.3', 'HEB.11.8'],
    citation: 'Biblical text: Genesis 11:26–25:10; NT commentary: Romans 4, Galatians 3, Hebrews 11.',
  },
  {
    id: 'person_moses',
    term: 'Moses',
    category: 'People',
    meaningOfName: 'Hebrew Mosheh ("drawn out", Exod 2:10); also parallels Egyptian ms ("child/born of")',
    summary: 'Prophet, deliverer, and lawgiver through whom God redeemed Israel from Egypt and mediated the Sinai Covenant.',
    familyOrLocation: 'Tribe of Levi; son of Amram and Jochebed; brother of Miriam and Aaron; husband of Zipporah; educated in Egypt, shepherded in Midian.',
    historicalContext: 'Chronologies vary between an early Exodus (~1446 BCE, 1 Ki 6:1) and a Ramesside setting (~1275 BCE).',
    biblicalSignificance: 'Spoke with God "face to face" (Exod 33:11), received the Torah and Tabernacle pattern, and foretold a greater Prophet like himself (Deut 18:15).',
    majorEvents: ['Burning Bush at Horeb', 'Ten Plagues & Passover', 'Red Sea Crossing', 'Sinai Covenant', 'Death on Mount Nebo'],
    relatedEntities: ['Aaron', 'Miriam', 'Joshua', 'Jethro'],
    lessons: ['Intercession for a rebellious people', 'Meekness combined with steadfast courage (Num 12:3)'],
    refs: ['EXO.3.14', 'EXO.14.13', 'EXO.33.11', 'DEU.18.15', 'DEU.34.10', 'HEB.3.5'],
    citation: 'Biblical text: Exodus–Deuteronomy; NT reflection: Acts 7:20–44; Hebrews 3 & 11.',
  },
  {
    id: 'person_david',
    term: 'David',
    category: 'People',
    meaningOfName: '"Beloved" (Hebrew Dawid)',
    summary: 'Shepherd of Bethlehem, psalmist of Israel, and second king of the United Monarchy to whom God promised an everlasting dynasty.',
    familyOrLocation: 'Youngest son of Jesse of Bethlehem (Tribe of Judah); great-grandson of Ruth and Boaz; father of Solomon.',
    historicalContext: 'Reigned ~1010–970 BCE (approximate conventional chronology). Extrabiblical Tel Dan Stele (9th c. BCE) references the "House of David".',
    biblicalSignificance: 'Established Jerusalem as capital, brought the Ark to Zion, composed numerous Psalms, and received the Davidic Covenant (2 Sam 7) pointing to Messiah Jesus.',
    majorEvents: ['Anointing by Samuel', 'Defeat of Goliath', 'Capture of Jerusalem', 'Davidic Covenant', 'Bathsheba & Repentance (Ps 51)'],
    relatedEntities: ['Samuel', 'Jonathan', 'Saul', 'Nathan', 'Solomon'],
    lessons: ['Wholehearted worship and honest repentance after grievous sin', 'Trusting God rather than human stature'],
    refs: ['1SA.16.7', '1SA.17.45', '2SA.7.12', 'PSA.23.1', 'PSA.51.10', 'ACT.13.22'],
    citation: 'Biblical text: 1 Samuel 16–1 Kings 2; 1 Chronicles 11–29; Psalms.',
  },
  {
    id: 'person_paul',
    term: 'Paul of Tarsus (Saul)',
    category: 'People',
    meaningOfName: 'Hebrew Sha’ul ("Asked for"); Roman cognomen Paulus ("Small/Humble")',
    summary: 'Pharisee turned Apostle to the Gentiles whose missionary journeys and epistles shaped Christian theology across the Roman Empire.',
    familyOrLocation: 'Tribe of Benjamin; born in Tarsus of Cilicia; Roman citizen; trained in Jerusalem under Gamaliel.',
    historicalContext: 'Active ~33–67 CE during the reigns of Tiberius, Claudius, and Nero; Gallio inscription at Delphi (~51–52 CE) anchors Acts 18:12 chronologically.',
    biblicalSignificance: 'Authored 13 canonical epistles, championed salvation by grace through faith for both Jew and Gentile, and carried the gospel from Jerusalem to Rome.',
    majorEvents: ['Damascus Road Encounter', 'Antioch Commissioning', 'Three Missionary Journeys', 'Jerusalem Council', 'Imprisonment & Appeal to Caesar'],
    relatedEntities: ['Barnabas', 'Silas', 'Timothy', 'Luke', 'Peter', 'Priscilla & Aquila'],
    lessons: ['No past hostility is beyond transforming grace (1 Tim 1:15)', 'Strength perfected in human weakness (2 Cor 12:9)'],
    refs: ['ACT.9.1', 'ACT.13.2', 'ACT.17.22', 'ROM.1.16', 'GAL.2.20', '2TI.4.7'],
    citation: 'Biblical text: Acts 7:58–28:31; Pauline Epistles.',
  },
  {
    id: 'person_mary',
    term: 'Mary of Nazareth',
    category: 'People',
    meaningOfName: 'Greek Mariam / Hebrew Miryam ("Beloved" or "Rebellion/Bitterness" — etymology debated)',
    summary: 'Young Galilean woman chosen to bear Jesus the Messiah by the power of the Holy Spirit.',
    familyOrLocation: 'Lived in Nazareth of Galilee; betrothed to Joseph of the house of David; relative of Elizabeth.',
    historicalContext: 'Late Second Temple Judea under Roman client rule of Herod the Great.',
    biblicalSignificance: 'Modeled humble faith ("Let it be to me according to your word"), sang the Magnificat echoing Hannah’s song, and stood faithfully at the cross and Pentecost.',
    majorEvents: ['Annunciation by Gabriel', 'Visitation to Elizabeth', 'Nativity in Bethlehem', 'Wedding at Cana', 'Cross & Upper Room'],
    relatedEntities: ['Jesus', 'Joseph', 'Elizabeth', 'John the Apostle'],
    lessons: ['Treasuring God’s word and pondering it in the heart (Luke 2:19)', 'Surrendered availability to God’s purpose'],
    refs: ['LUK.1.26', 'LUK.1.38', 'LUK.1.46', 'LUK.2.19', 'JHN.19.25', 'ACT.1.14'],
    citation: 'Biblical text: Matthew 1–2; Luke 1–2; John 2, 19; Acts 1:14.',
  },
  {
    id: 'place_jerusalem',
    term: 'Jerusalem (Zion)',
    category: 'Places',
    summary: 'Ancient hilltop city in Judea serving as David’s royal capital, site of Solomon’s Temple, Jesus’ crucifixion and resurrection, and symbol of the New Creation.',
    familyOrLocation: 'Judean hill country (~750m elevation), situated on the watershed ridge between the Mediterranean and the Dead Sea.',
    historicalContext: 'Known in Amarna Letters (14th c. BCE) as Urusalim; captured by David (~1000 BCE); destroyed by Babylon (586 BCE) and Rome (70 CE).',
    biblicalSignificance: 'Site of Abraham’s near-sacrifice on Moriah (2 Chr 3:1), the Temple, Jesus’ Passion and Empty Tomb, Pentecost, and the eschatological New Jerusalem.',
    refs: ['2SA.5.7', '2CH.3.1', 'PSA.48.2', 'PSA.122.6', 'LUK.19.41', 'REV.21.2'],
    mapCoords: { x: 42, y: 58 },
    citation: 'Biblical text & historical geography: 2 Samuel 5; Psalms 48, 122; Luke 19–24; Revelation 21.',
  },
  {
    id: 'place_galilee',
    term: 'Sea of Galilee (Gennesaret / Tiberias)',
    category: 'Places',
    summary: 'Freshwater lake in northern Israel around which Jesus conducted most of His public teaching and healing ministry.',
    familyOrLocation: 'Jordan Rift Valley (~210m below sea level), bordered by Capernaum, Bethsaida, Magdala, and Tiberias.',
    historicalContext: 'Thriving fishing and trade basin in 1st-century Galilee under Herod Antipas.',
    biblicalSignificance: 'Setting for calling Peter, Andrew, James, and John; Sermon on the Mount nearby; calming the storm; walking on water; and post-resurrection breakfast.',
    refs: ['MAT.4.18', 'MRK.4.39', 'LUK.5.1', 'JHN.6.1', 'JHN.21.1'],
    mapCoords: { x: 45, y: 40 },
    citation: 'Biblical text: Matthew 4, 8, 14; Mark 4; Luke 5; John 6, 21.',
  },
  {
    id: 'place_bethlehem',
    term: 'Bethlehem (Ephrathah)',
    category: 'Places',
    meaningOfName: 'Hebrew Beit Lechem ("House of Bread")',
    summary: 'Hilltop Judean town 9 km south of Jerusalem; home of Ruth and Boaz, birthplace of King David and Jesus the Messiah.',
    familyOrLocation: 'Judean hills, ~6 miles south of Jerusalem.',
    historicalContext: 'Small agricultural village in Judah mentioned from the patriarchal period onward.',
    biblicalSignificance: 'Prophesied by Micah 5:2 as the birthplace of Israel’s eternal ruler; location of the Nativity and angelic proclamation to shepherds.',
    refs: ['GEN.35.19', 'RUT.1.19', '1SA.16.1', 'MIC.5.2', 'MAT.2.1', 'LUK.2.4'],
    mapCoords: { x: 41, y: 61 },
    citation: 'Biblical text: Ruth 1–4; 1 Samuel 16; Micah 5:2; Matthew 2; Luke 2.',
  },
  {
    id: 'festival_passover',
    term: 'Passover (Pesach) & Unleavened Bread',
    category: 'Festivals',
    summary: 'Spring pilgrimage festival commemorating Israel’s deliverance from Egypt when the angel of judgment passed over blood-marked homes.',
    historicalContext: 'Celebrated on 14 Nisan (March/April) in Hebrew lunar calendar.',
    biblicalSignificance: 'Instituted in Exodus 12; transformed by Jesus at the Last Supper as the New Covenant memorial of His sacrificial death ("Christ, our Passover lamb, has been sacrificed").',
    refs: ['EXO.12.1', 'LEV.23.5', 'LUK.22.15', 'JHN.1.29', '1CO.5.7'],
    citation: 'Biblical text: Exodus 12; Leviticus 23:4–8; Luke 22; 1 Corinthians 5:7.',
  },
  {
    id: 'festival_pentecost',
    term: 'Feast of Weeks (Shavuot / Pentecost)',
    category: 'Festivals',
    summary: 'Harvest festival celebrated 50 days after Passover; in Christian history, the day the Holy Spirit was poured out on the Church.',
    historicalContext: 'Held 50 days (Greek pentekoste) after the Passover Sabbath; one of three annual Jerusalem pilgrimage feasts.',
    biblicalSignificance: 'Marked wheat harvest firstfruits in Torah and later Jewish commemoration of Sinai Torah; in Acts 2, fulfilled Joel 2:28 with the birth of the multi-lingual Church.',
    refs: ['EXO.23.16', 'LEV.23.15', 'DEU.16.9', 'ACT.2.1', 'ACT.20.16'],
    citation: 'Biblical text: Leviticus 23:15–21; Acts 2:1–41.',
  },
  {
    id: 'measure_weights',
    term: 'Biblical Weights, Measures & Currencies',
    category: 'Measurements & Currency',
    summary: 'Reference guide to ancient Israelite and Greco-Roman units mentioned in Scripture (approximate modern equivalents).',
    historicalContext: 'Weights and capacities shifted slightly across Bronze/Iron Age Israel, Persian, and Greco-Roman periods.',
    biblicalSignificance: 'Understanding units illuminates parables (talents vs. denarii in Matt 18 & 25), Temple proportions (cubits), and generosity (widow’s two lepta).',
    lessons: [
      'Cubit (Ammah): ~45 cm / 18 inches (forearm length)',
      'Ephah (dry): ~22 liters; Bath (liquid): ~22 liters',
      'Shekel: ~11.4 grams of silver (~4 days’ wages)',
      'Denarius: 1 Roman silver coin = 1 day’s laborer wage (Matt 20:2)',
      'Talent: ~34 kg (~6,000 denarii = ~20 years of wages)',
      'Lepton ("mite"): smallest bronze coin, 1/128 of a denarius (Mark 12:42)',
    ],
    refs: ['GEN.6.15', 'EXO.30.13', 'MAT.18.24', 'MAT.20.2', 'MRK.12.42'],
    citation: 'Historical metrology synthesized from Biblical texts and Ancient Near Eastern / Greco-Roman archaeology.',
  },
  {
    id: 'custom_covenant',
    term: 'Ancient Covenant Making (Berit / Diatheke)',
    category: 'Customs & Traditions',
    summary: 'Solemn binding pact enacted with oaths, signs, and often sacrifice, forming the backbone of God’s relationship with humanity.',
    historicalContext: 'Parallels Ancient Near Eastern royal-grant and suzerain-vassal treaties (2nd–1st millennia BCE).',
    biblicalSignificance: 'Hebrew "cut a covenant" (karat berit) reflects passing between divided animal pieces (Gen 15; Jer 34:18), culminating in Christ’s blood of the New Covenant.',
    refs: ['GEN.15.9', 'EXO.24.8', 'JER.31.31', 'LUK.22.20', 'HEB.9.15'],
    citation: 'Biblical text: Genesis 15, Exodus 24, Jeremiah 31, Hebrews 8–9.',
  },
  {
    id: 'symbol_lampstand',
    term: 'Menorah (Golden Lampstand) & Light',
    category: 'Objects & Symbols',
    summary: 'Seven-branched pure gold lampstand in the Tabernacle and Temple symbolizing God’s perpetual light, wisdom, and presence.',
    historicalContext: 'Crafted from one talent of pure gold with almond-blossom cups (Exod 25:31–40).',
    biblicalSignificance: 'Connected to Zechariah’s vision ("Not by might... but by My Spirit") and Revelation 1:12–20 where seven lampstands represent the seven churches.',
    refs: ['EXO.25.31', 'ZEC.4.2', 'JHN.8.12', 'REV.1.12', 'REV.1.20'],
    citation: 'Biblical text: Exodus 25:31–40; Zechariah 4; Revelation 1:12–20.',
  },
  {
    id: 'plant_olive',
    term: 'Olive Tree & Anointing Oil',
    category: 'Plants & Animals',
    summary: 'Resilient Mediterranean evergreen whose crushed fruit supplied lamp fuel, culinary oil, medicine, and royal/priestly anointing.',
    historicalContext: 'Thrives on rocky Judean and Galilean hillsides for centuries; Gethsemane means "Olive Press" (Gat Shemanim).',
    biblicalSignificance: 'Noah’s dove brought an olive leaf (peace/renewal); Romans 11 compares Gentiles to wild olive shoots grafted into Israel’s cultivated olive tree.',
    refs: ['GEN.8.11', 'PSA.52.8', 'ZEC.4.11', 'MAT.26.36', 'ROM.11.17'],
    citation: 'Biblical text: Genesis 8:11; Psalm 52:8; Matthew 26:36; Romans 11:17–24.',
  },
  {
    id: 'event_exodus',
    term: 'The Exodus & Red Sea Deliverance',
    category: 'Events',
    summary: 'Foundational Old Testament redemptive act in which God freed Israel from Egyptian bondage and formed them as His covenant people.',
    historicalContext: 'Chronological proposals center on either the 15th c. BCE (~1446) or 13th c. BCE (~1275); scholars note absence of direct Egyptian royal monuments naming Israel’s departure.',
    biblicalSignificance: 'Pattern for all later biblical redemption—from Babylonian return ("New Exodus" in Isaiah 40–55) to Christ’s "exodus" (Greek exodon, Luke 9:31) accomplished at Jerusalem.',
    refs: ['EXO.12.40', 'EXO.14.21', 'PSA.114.1', 'ISA.43.16', 'LUK.9.31', '1CO.10.1'],
    citation: 'Biblical text: Exodus 1–15; Isaiah 43; Luke 9:31; 1 Corinthians 10:1–4.',
  },
  {
    id: 'event_pentecost_church',
    term: 'Pentecost & Birth of the Early Church',
    category: 'Events',
    summary: 'Outpouring of the Holy Spirit on the disciples in Jerusalem fifty days after Christ’s resurrection, inaugurating global witness.',
    historicalContext: 'Occurred during the Jewish Feast of Weeks (~30 or 33 CE) with Diaspora Jews gathered from across the Mediterranean and Mesopotamia.',
    biblicalSignificance: 'Reversed Babel’s linguistic confusion into unified praise of God’s mighty works and brought ~3,000 believers into fellowship, breaking of bread, and prayer.',
    refs: ['JOL.2.28', 'ACT.1.8', 'ACT.2.1', 'ACT.2.38', 'ACT.2.42'],
    citation: 'Biblical text: Acts 2:1–47; Joel 2:28–32.',
  },
];

export interface TopicalStudyItem {
  id: string;
  topic: string;
  definition: string;
  originalTerms: { word: string; translit: string; strong: string; gloss: string }[];
  keyRefs: string[];
  supportingRefs: string[];
  relatedTopics: string[];
  studyOverview: string;
}

export const TOPICAL_LIBRARY: TopicalStudyItem[] = [
  {
    id: 'faith', topic: 'Faith',
    definition: 'Steadfast trust, conviction, and loyal reliance upon God and His promises, rather than mere intellectual assent.',
    originalTerms: [
      { word: 'אֱמוּנָה', translit: 'emunah', strong: 'H530', gloss: 'firmness, faithfulness, trust' },
      { word: 'πίστις', translit: 'pistis', strong: 'G4102', gloss: 'faith, trust, faithfulness' },
    ],
    keyRefs: ['GEN.15.6', 'HAB.2.4', 'ROM.1.17', 'EPH.2.8', 'HEB.11.1', 'HEB.11.6'],
    supportingRefs: ['MAT.17.20', 'ROM.10.17', 'GAL.2.20', 'JAS.2.17'],
    relatedTopics: ['Grace', 'Justification', 'Obedience', 'Salvation'],
    studyOverview: 'Biblical faith unites personal reliance on God’s character (Hebrews 11) with visible faithfulness in life (James 2).',
  },
  {
    id: 'love', topic: 'Love',
    definition: 'Self-giving covenant devotion rooted in God’s own nature, expressed both in loyal affection (hesed) and selfless goodwill (agape).',
    originalTerms: [
      { word: 'חֶסֶד', translit: 'hesed', strong: 'H2617', gloss: 'steadfast covenant love, mercy' },
      { word: 'ἀγάπη', translit: 'agape', strong: 'G26', gloss: 'self-giving love' },
    ],
    keyRefs: ['DEU.6.5', 'PSA.136.1', 'JHN.3.16', 'JHN.13.34', '1CO.13.4', '1JN.4.8'],
    supportingRefs: ['MAT.22.37', 'ROM.5.8', 'ROM.8.38', '1JN.4.19'],
    relatedTopics: ['Grace', 'Mercy', 'Fruit of the Spirit', 'Forgiveness'],
    studyOverview: 'Scripture anchors love not in fleeting emotion but in God’s initiative at the cross and our answering love for neighbor and enemy.',
  },
  {
    id: 'grace', topic: 'Grace',
    definition: 'Unmerited favor, kindness, and empowering divine gift bestowed freely upon the undeserving.',
    originalTerms: [
      { word: 'חֵן', translit: 'chen', strong: 'H2580', gloss: 'favor, grace' },
      { word: 'χάρις', translit: 'charis', strong: 'G5485', gloss: 'grace, unmerited favor, gift' },
    ],
    keyRefs: ['EXO.34.6', 'JHN.1.14', 'ROM.3.24', '2CO.12.9', 'EPH.2.8', 'TIT.2.11'],
    supportingRefs: ['ROM.5.20', 'ROM.6.14', 'HEB.4.16', '1PE.5.10'],
    relatedTopics: ['Mercy', 'Salvation', 'Justification', 'Faith'],
    studyOverview: 'Grace both pardons sin through Christ and trains believers to live godly lives in the present age (Titus 2:11–12).',
  },
  {
    id: 'mercy', topic: 'Mercy',
    definition: 'Compassionate withholding of deserved judgment and active relief toward those in distress.',
    originalTerms: [
      { word: 'רַחֲמִים', translit: 'rachamim', strong: 'H7356', gloss: 'tender compassion, womb-like mercy' },
      { word: 'ἔλεος', translit: 'eleos', strong: 'G1656', gloss: 'mercy, pity, compassion' },
    ],
    keyRefs: ['EXO.34.6', 'PSA.103.8', 'LAM.3.22', 'MIC.6.8', 'MAT.5.7', 'EPH.2.4'],
    supportingRefs: ['LUK.6.36', 'LUK.10.37', 'TIT.3.5', 'JAS.2.13'],
    relatedTopics: ['Grace', 'Love', 'Forgiveness'],
    studyOverview: 'God’s mercies are "new every morning" (Lam 3:23), and recipients of divine mercy become merciful agents in the world.',
  },
  {
    id: 'salvation', topic: 'Salvation',
    definition: 'Deliverance from sin, death, and bondage into wholeness, reconciliation, and eternal life with God.',
    originalTerms: [
      { word: 'יְשׁוּעָה', translit: 'yeshuah', strong: 'H3444', gloss: 'salvation, deliverance' },
      { word: 'σωτηρία', translit: 'soteria', strong: 'G4991', gloss: 'salvation, rescue, preservation' },
    ],
    keyRefs: ['EXO.15.2', 'PSA.27.1', 'ISA.12.2', 'ACT.4.12', 'ROM.1.16', 'ROM.10.9'],
    supportingRefs: ['JHN.3.17', 'EPH.2.8', 'TIT.3.5', 'HEB.2.3'],
    relatedTopics: ['Redemption', 'Justification', 'Grace', 'Eternal Life'],
    studyOverview: 'Spans physical rescue in Israel’s history and full spiritual rescue through Christ—past (justification), present (sanctification), and future (glorification).',
  },
  {
    id: 'redemption', topic: 'Redemption',
    definition: 'Buying back or liberating someone from slavery, debt, or captivity through the payment of a ransom price.',
    originalTerms: [
      { word: 'גָּאַל', translit: 'ga’al', strong: 'H1350', gloss: 'to redeem, act as kinsman-redeemer' },
      { word: 'ἀπολύτρωσις', translit: 'apolutrosis', strong: 'G629', gloss: 'redemption, release on ransom' },
    ],
    keyRefs: ['EXO.6.6', 'RUT.4.14', 'JOB.19.25', 'MRK.10.45', 'EPH.1.7', '1PE.1.18'],
    supportingRefs: ['PSA.130.7', 'ROM.3.24', 'GAL.3.13', 'REV.5.9'],
    relatedTopics: ['Salvation', 'Covenant', 'Grace'],
    studyOverview: 'Rooted in the Passover Exodus and Kinsman-Redeemer (Ruth), culminating in Christ giving His life as a ransom for many.',
  },
  {
    id: 'justification', topic: 'Justification',
    definition: 'God’s gracious forensic declaration that a believing sinner stands righteous before Him on the basis of Christ’s righteousness.',
    originalTerms: [
      { word: 'צָדַק', translit: 'tsadaq', strong: 'H6663', gloss: 'to be righteous, declare right' },
      { word: 'δικαιόω', translit: 'dikaioo', strong: 'G1344', gloss: 'to justify, pronounce righteous' },
    ],
    keyRefs: ['GEN.15.6', 'ISA.53.11', 'ROM.3.28', 'ROM.5.1', 'GAL.2.16', 'TIT.3.7'],
    supportingRefs: ['ROM.4.5', 'ROM.8.33', '2CO.5.21'],
    relatedTopics: ['Faith', 'Grace', 'Salvation', 'Sanctification'],
    studyOverview: 'Produces immediate peace with God (Rom 5:1) and frees believers from condemnation (Rom 8:1).',
  },
  {
    id: 'sanctification', topic: 'Sanctification',
    definition: 'Being set apart for God’s sacred purpose and progressively transformed into the moral likeness of Christ.',
    originalTerms: [
      { word: 'קָדַשׁ', translit: 'qadash', strong: 'H6942', gloss: 'to consecrate, set apart as holy' },
      { word: 'ἁγιασμός', translit: 'hagiasmos', strong: 'G38', gloss: 'sanctification, holiness' },
    ],
    keyRefs: ['LEV.20.7', 'JHN.17.17', '1CO.1.30', '1TH.4.3', '1TH.5.23', 'HEB.12.14'],
    supportingRefs: ['ROM.6.22', '2CO.3.18', '1PE.1.15'],
    relatedTopics: ['Holiness', 'The Holy Spirit', 'Obedience'],
    studyOverview: 'Unites positional consecration in Christ with ongoing renewal by the Holy Spirit and truth of Scripture.',
  },
  {
    id: 'holiness', topic: 'Holiness',
    definition: 'God’s utter transcendence and moral purity, shared derivatively with His consecrated people.',
    originalTerms: [
      { word: 'קֹדֶשׁ', translit: 'qodesh', strong: 'H6944', gloss: 'holiness, sacredness' },
      { word: 'ἅγιος', translit: 'hagios', strong: 'G40', gloss: 'holy, sacred, set apart' },
    ],
    keyRefs: ['EXO.15.11', 'LEV.11.44', 'ISA.6.3', '1PE.1.16', 'REV.4.8'],
    supportingRefs: ['PSA.99.9', 'HEB.12.10', '2CO.7.1'],
    relatedTopics: ['Sanctification', 'Worship', 'Obedience'],
    studyOverview: 'Isaiah’s trisagion ("Holy, holy, holy") reveals holiness as the radiant core of God’s being and the calling of His Church.',
  },
  {
    id: 'prayer', topic: 'Prayer',
    definition: 'Personal communion with God involving adoration, thanksgiving, confession, intercession, and listening.',
    originalTerms: [
      { word: 'תְּפִלָּה', translit: 'tephillah', strong: 'H8605', gloss: 'prayer, intercession' },
      { word: 'προσευχή', translit: 'proseuche', strong: 'G4335', gloss: 'prayer addressed to God' },
    ],
    keyRefs: ['PSA.145.18', 'MAT.6.9', 'LUK.18.1', 'PHP.4.6', '1TH.5.17', 'JAS.5.16'],
    supportingRefs: ['2CH.7.14', 'JER.33.3', 'JHN.15.7', 'HEB.4.16'],
    relatedTopics: ['Fasting', 'Worship', 'Faith'],
    studyOverview: 'Jesus modeled constant dependence on the Father and gave the Lord’s Prayer as a pattern for kingdom petition.',
  },
  {
    id: 'fasting', topic: 'Fasting',
    definition: 'Voluntary abstention from food for a season of intensified prayer, humility, repentance, and seeking God’s guidance.',
    originalTerms: [
      { word: 'צוֹם', translit: 'tsom', strong: 'H6685', gloss: 'fasting' },
      { word: 'νηστεία', translit: 'nesteia', strong: 'G3521', gloss: 'fasting, abstinence' },
    ],
    keyRefs: ['ISA.58.6', 'JOL.2.12', 'MAT.6.16', 'ACT.13.2', 'ACT.14.23'],
    supportingRefs: ['EST.4.16', 'DAN.9.3', 'MAT.4.2'],
    relatedTopics: ['Prayer', 'Holiness', 'Obedience'],
    studyOverview: 'Prophets and Jesus warn against performative fasting divorced from justice and secret devotion.',
  },
  {
    id: 'wisdom', topic: 'Wisdom',
    definition: 'God-given skill in discerning truth and living righteously in reverence toward the Creator.',
    originalTerms: [
      { word: 'חָכְמָה', translit: 'chokmah', strong: 'H2451', gloss: 'wisdom, skill' },
      { word: 'σοφία', translit: 'sophia', strong: 'G4678', gloss: 'wisdom' },
    ],
    keyRefs: ['JOB.28.28', 'PSA.111.10', 'PRO.1.7', 'PRO.9.10', '1CO.1.24', 'JAS.1.5'],
    supportingRefs: ['1KI.3.9', 'PRO.3.13', 'COL.2.3', 'JAS.3.17'],
    relatedTopics: ['Knowledge', 'Understanding', 'Obedience'],
    studyOverview: 'Begins with the fear of the LORD and culminates in Christ, in whom are hidden all treasures of wisdom and knowledge.',
  },
  {
    id: 'knowledge', topic: 'Knowledge',
    definition: 'Relational and experiential acquaintance with God and His revealed truth, beyond detached facts.',
    originalTerms: [
      { word: 'דַּעַת', translit: 'da’at', strong: 'H1847', gloss: 'knowledge, discernment' },
      { word: 'γνῶσις', translit: 'gnosis', strong: 'G1108', gloss: 'knowledge' },
    ],
    keyRefs: ['PRO.1.7', 'HOS.4.6', 'HOS.6.6', 'PHP.3.8', '2PE.1.5', '2PE.3.18'],
    supportingRefs: ['ISA.11.9', 'JHN.17.3', '1CO.8.1'],
    relatedTopics: ['Wisdom', 'Understanding', 'Faith'],
    studyOverview: 'Scripture warns that mere intellectual knowledge puffs up unless joined to love and covenant obedience.',
  },
  {
    id: 'understanding', topic: 'Understanding',
    definition: 'Spiritual insight that grasps connections, perceives God’s will, and applies wisdom to concrete choices.',
    originalTerms: [
      { word: 'בִּינָה', translit: 'binah', strong: 'H998', gloss: 'understanding, discernment' },
      { word: 'σύνεσις', translit: 'sunesis', strong: 'G4907', gloss: 'comprehension, insight' },
    ],
    keyRefs: ['PRO.3.5', 'PRO.4.7', 'LUK.24.45', 'EPH.1.18', 'COL.1.9', '2TI.2.7'],
    supportingRefs: ['1CH.12.32', 'PSA.119.34', 'PRO.2.6'],
    relatedTopics: ['Wisdom', 'Knowledge', 'The Holy Spirit'],
    studyOverview: 'Opened by the risen Christ and illuminated by the Spirit when studying Scripture.',
  },
  {
    id: 'holy_spirit', topic: 'The Holy Spirit',
    definition: 'The third Person of the Triune God who regenerates, indwells, teaches, empowers, and sanctifies believers.',
    originalTerms: [
      { word: 'רוּחַ', translit: 'ruach', strong: 'H7307', gloss: 'Spirit, breath, wind' },
      { word: 'πνεῦμα', translit: 'pneuma', strong: 'G4151', gloss: 'Spirit, breath' },
    ],
    keyRefs: ['GEN.1.2', 'JOL.2.28', 'JHN.14.26', 'JHN.16.13', 'ACT.1.8', 'ROM.8.11'],
    supportingRefs: ['2CO.3.17', 'GAL.5.16', 'EPH.1.13'],
    relatedTopics: ['Spiritual Gifts', 'Fruit of the Spirit', 'Sanctification'],
    studyOverview: 'Active from Creation (Gen 1:2) through Pentecost and the New Creation, testifying to Christ and forming Christlike character.',
  },
  {
    id: 'spiritual_gifts', topic: 'Spiritual Gifts',
    definition: 'Gracious Spirit-imparted abilities given to every member of Christ’s Body for mutual building up and service.',
    originalTerms: [
      { word: 'χάρισμα', translit: 'charisma', strong: 'G5486', gloss: 'gracious endowment, spiritual gift' },
    ],
    keyRefs: ['ROM.12.6', '1CO.12.4', '1CO.14.12', 'EPH.4.11', '1PE.4.10'],
    supportingRefs: ['1CO.12.27', '1CO.13.1', '2TI.1.6'],
    relatedTopics: ['The Holy Spirit', 'Love', 'Leadership'],
    studyOverview: 'Diverse in expression yet united by one Spirit and governed by love (1 Corinthians 12–14).',
  },
  {
    id: 'fruit_of_spirit', topic: 'Fruit of the Spirit',
    definition: 'Ninefold Christlike character—love, joy, peace, patience, kindness, goodness, faithfulness, gentleness, self-control—produced by walking in the Spirit.',
    originalTerms: [
      { word: 'καρπός', translit: 'karpos', strong: 'G2590', gloss: 'fruit, moral harvest' },
    ],
    keyRefs: ['GAL.5.22', 'GAL.5.23', 'JHN.15.5', 'EPH.5.9', 'PHP.1.11'],
    supportingRefs: ['PSA.1.3', 'MAT.7.16', 'COL.1.10'],
    relatedTopics: ['The Holy Spirit', 'Sanctification', 'Love'],
    studyOverview: 'Contrasted with the works of the flesh; singular "fruit" indicates an organic cluster growing out of abiding in Christ.',
  },
  {
    id: 'angels', topic: 'Angels',
    definition: 'Created spiritual messengers and heavenly worshippers who serve God’s throne and minister to the heirs of salvation.',
    originalTerms: [
      { word: 'מַלְאָךְ', translit: 'mal’ak', strong: 'H4397', gloss: 'messenger, angel' },
      { word: 'ἄγγελος', translit: 'aggelos', strong: 'G32', gloss: 'messenger, angel' },
    ],
    keyRefs: ['PSA.91.11', 'PSA.103.20', 'ISA.6.2', 'LUK.2.13', 'HEB.1.14', 'REV.5.11'],
    supportingRefs: ['GEN.28.12', 'DAN.6.22', 'MAT.18.10'],
    relatedTopics: ['Spiritual Warfare', 'Worship', 'Prophecy'],
    studyOverview: 'Refuse human worship (Rev 22:8–9) and direct all glory to God and the Lamb.',
  },
  {
    id: 'spiritual_warfare', topic: 'Spiritual Warfare',
    definition: 'The believer’s steadfast stand in Christ against spiritual deception, temptation, and unseen powers of darkness.',
    originalTerms: [
      { word: 'πανοπλία', translit: 'panoplia', strong: 'G3833', gloss: 'full armor' },
    ],
    keyRefs: ['2CO.10.4', 'EPH.6.11', 'EPH.6.12', 'JAS.4.7', '1PE.5.8', 'REV.12.11'],
    supportingRefs: ['ZEC.4.6', 'MAT.4.1', 'ROM.8.37', '1JN.4.4'],
    relatedTopics: ['Prayer', 'Angels', 'Faith'],
    studyOverview: 'Waged not with physical violence but with truth, righteousness, the gospel of peace, faith, salvation, God’s Word, and prayer.',
  },
  {
    id: 'prophecy', topic: 'Prophecy',
    definition: 'Divinely inspired proclamation declaring God’s covenant will, calling to repentance, and unveiling His redemptive future.',
    originalTerms: [
      { word: 'נָבִיא', translit: 'navi', strong: 'H5030', gloss: 'spokesperson, prophet' },
      { word: 'προφητεία', translit: 'propheteia', strong: 'G4394', gloss: 'prophetic utterance' },
    ],
    keyRefs: ['DEU.18.18', 'AMO.3.7', '2PE.1.21', '1CO.14.3', 'REV.19.10'],
    supportingRefs: ['ISA.46.10', 'LUK.24.44', '1TH.5.20'],
    relatedTopics: ['Covenant', 'The Second Coming of Christ', 'Kingdom of God'],
    studyOverview: 'Both forthtelling moral truth in the present and foretelling God’s saving work fulfilled in Jesus.',
  },
  {
    id: 'covenant', topic: 'Covenant',
    definition: 'Solemn divine commitment establishing relationship, promises, and obligations between God and His people.',
    originalTerms: [
      { word: 'בְּרִית', translit: 'berit', strong: 'H1285', gloss: 'covenant, pact' },
      { word: 'διαθήκη', translit: 'diatheke', strong: 'G1242', gloss: 'covenant, testament' },
    ],
    keyRefs: ['GEN.9.13', 'GEN.17.7', 'EXO.19.5', '2SA.7.16', 'JER.31.31', 'HEB.8.6'],
    supportingRefs: ['LUK.22.20', '2CO.3.6', 'HEB.13.20'],
    relatedTopics: ['Redemption', 'Love', 'Kingdom of God'],
    studyOverview: 'Unifies Scripture across Noahic, Abrahamic, Mosaic, Davidic, and the New Covenant sealed in Christ’s blood.',
  },
  {
    id: 'forgiveness', topic: 'Forgiveness',
    definition: 'Releasing guilt, debt, and resentment—granted freely by God in Christ and extended by believers to others.',
    originalTerms: [
      { word: 'סָלַח', translit: 'salach', strong: 'H5545', gloss: 'to pardon, forgive' },
      { word: 'ἄφεσις', translit: 'aphesis', strong: 'G859', gloss: 'release, remission, forgiveness' },
    ],
    keyRefs: ['PSA.103.12', 'ISA.1.18', 'MAT.6.14', 'EPH.4.32', 'COL.3.13', '1JN.1.9'],
    supportingRefs: ['MAT.18.21', 'LUK.23.34', 'ACT.10.43'],
    relatedTopics: ['Mercy', 'Grace', 'Love'],
    studyOverview: 'Rooted in divine pardon ("as far as the east is from the west") and practiced daily in Christian community.',
  },
  {
    id: 'obedience', topic: 'Obedience',
    definition: 'Attentive hearing that issues in willing action aligned with God’s revealed word.',
    originalTerms: [
      { word: 'שָׁמַע', translit: 'shama', strong: 'H8085', gloss: 'to hear, heed, obey' },
      { word: 'ὑπακοή', translit: 'hupakoe', strong: 'G5218', gloss: 'listening under, obedience' },
    ],
    keyRefs: ['1SA.15.22', 'DEU.6.4', 'JHN.14.15', 'ACT.5.29', 'PHP.2.8', 'JAS.1.22'],
    supportingRefs: ['ROM.1.5', 'HEB.5.8', '1JN.2.3'],
    relatedTopics: ['Faith', 'Love', 'Covenant'],
    studyOverview: 'In both Hebrew and Greek, obedience stems from listening attentively; in John 14, love is the motive for keeping Christ’s word.',
  },
  {
    id: 'worship', topic: 'Worship',
    definition: 'Reverent homage, adoration, and whole-life offering directed to God alone in spirit and truth.',
    originalTerms: [
      { word: 'שָׁחָה', translit: 'shachah', strong: 'H7812', gloss: 'to bow down, prostrate in worship' },
      { word: 'προσκυνέω', translit: 'proskuneo', strong: 'G4352', gloss: 'to bow before, worship' },
    ],
    keyRefs: ['PSA.95.6', 'PSA.100.2', 'JHN.4.24', 'ROM.12.1', 'HEB.12.28', 'REV.4.11'],
    supportingRefs: ['EXO.20.3', 'PSA.29.2', 'COL.3.16'],
    relatedTopics: ['Holiness', 'Prayer', 'Stewardship'],
    studyOverview: 'Encompasses gathered liturgical praise and the daily presentation of our bodies as a living sacrifice.',
  },
  {
    id: 'giving', topic: 'Giving & Generosity',
    definition: 'Cheerful, sacrificial sharing of material resources in imitation of God’s generosity in Christ.',
    originalTerms: [
      { word: 'נְדָבָה', translit: 'nedavah', strong: 'H5071', gloss: 'freewill offering' },
      { word: 'κοινωνία', translit: 'koinonia', strong: 'G2842', gloss: 'fellowship, shared contribution' },
    ],
    keyRefs: ['PRO.11.24', 'MAL.3.10', 'MAT.6.3', 'ACT.20.35', '2CO.8.9', '2CO.9.7'],
    supportingRefs: ['LUK.6.38', 'LUK.21.1', '1TI.6.18'],
    relatedTopics: ['Stewardship', 'Wealth', 'Love'],
    studyOverview: 'Measured not by amount alone (the widow’s two coins) but by willing heart and reflection of Christ’s self-impoverishing grace.',
  },
  {
    id: 'leadership', topic: 'Biblical Leadership',
    definition: 'Shepherding and servant-hearted stewardship exercised with integrity, humility, and accountability to the Chief Shepherd.',
    originalTerms: [
      { word: 'רָעָה', translit: 'ra’ah', strong: 'H7462', gloss: 'to shepherd, tend' },
      { word: 'διάκονος', translit: 'diakonos', strong: 'G1249', gloss: 'servant, minister' },
    ],
    keyRefs: ['PSA.78.72', 'EZK.34.2', 'MRK.10.42', 'JHN.13.14', '1TI.3.1', '1PE.5.2'],
    supportingRefs: ['EXO.18.21', 'JOS.1.7', 'TIT.1.7'],
    relatedTopics: ['Obedience', 'Stewardship', 'Wisdom'],
    studyOverview: 'Jesus decisively overturned worldly domination models by washing His disciples’ feet.',
  },
  {
    id: 'marriage', topic: 'Marriage',
    definition: 'Lifelong one-flesh covenant between husband and wife reflecting Christ’s faithful love for the Church.',
    originalTerms: [
      { word: 'דָּבַק', translit: 'davaq', strong: 'H1692', gloss: 'to cleave, hold fast' },
    ],
    keyRefs: ['GEN.2.24', 'PRO.18.22', 'MAL.2.14', 'MAT.19.5', 'EPH.5.25', 'HEB.13.4'],
    supportingRefs: ['1CO.7.3', 'COL.3.18', '1PE.3.7'],
    relatedTopics: ['Family', 'Covenant', 'Love'],
    studyOverview: 'Grounded in Genesis 2:24 and elevated in Ephesians 5 as a living parable of gospel love and mutual honor.',
  },
  {
    id: 'family', topic: 'Family',
    definition: 'Household community ordered by mutual honor, nurture in the Lord, and multi-generational faith transmission.',
    originalTerms: [
      { word: 'בַּיִת', translit: 'bayit', strong: 'H1004', gloss: 'house, household, family' },
      { word: 'οἶκος', translit: 'oikos', strong: 'G3624', gloss: 'house, household' },
    ],
    keyRefs: ['DEU.6.7', 'JOS.24.15', 'PSA.127.1', 'EPH.6.1', '1TI.5.8'],
    supportingRefs: ['PRO.22.6', 'COL.3.20', '2TI.1.5'],
    relatedTopics: ['Marriage', 'Children', 'Love'],
    studyOverview: 'Scripture calls households to pass God’s deeds to the next generation while welcoming believers into God’s spiritual family.',
  },
  {
    id: 'children', topic: 'Children',
    definition: 'Cherished heritage from the LORD and models of humble trust required to enter God’s kingdom.',
    originalTerms: [
      { word: 'בֵּן', translit: 'ben', strong: 'H1121', gloss: 'son, child' },
      { word: 'παιδίον', translit: 'paidion', strong: 'G3813', gloss: 'young child' },
    ],
    keyRefs: ['PSA.127.3', 'PRO.22.6', 'MAT.18.3', 'MRK.10.14', 'EPH.6.4'],
    supportingRefs: ['DEU.11.19', 'LUK.18.16', '2TI.3.15'],
    relatedTopics: ['Family', 'Kingdom of God'],
    studyOverview: 'Jesus blessed children and warned sternly against causing little ones to stumble.',
  },
  {
    id: 'wealth', topic: 'Wealth & Contentment',
    definition: 'Material resources viewed as temporary tools entrusted by God, testing the heart’s allegiance between God and Mammon.',
    originalTerms: [
      { word: 'עֹשֶׁר', translit: 'osher', strong: 'H6239', gloss: 'wealth, riches' },
      { word: 'πλοῦτος', translit: 'ploutos', strong: 'G4149', gloss: 'riches, abundance' },
    ],
    keyRefs: ['DEU.8.18', 'PRO.30.8', 'MAT.6.24', 'LUK.12.15', '1TI.6.10', '1TI.6.17'],
    supportingRefs: ['ECC.5.10', 'PHP.4.11', 'HEB.13.5'],
    relatedTopics: ['Stewardship', 'Giving & Generosity', 'Wisdom'],
    studyOverview: 'Scripture condemns not material goods themselves, but greed, injustice, and trusting uncertain riches instead of the living God.',
  },
  {
    id: 'stewardship', topic: 'Stewardship',
    definition: 'Faithful management of life, time, creation, truth, and resources on behalf of the rightful Owner—God.',
    originalTerms: [
      { word: 'οἰκονόμος', translit: 'oikonomos', strong: 'G3623', gloss: 'household manager, steward' },
    ],
    keyRefs: ['GEN.1.28', 'PSA.24.1', 'MAT.25.14', 'LUK.16.10', '1CO.4.2', '1PE.4.10'],
    supportingRefs: ['COL.3.23', 'TIT.1.7'],
    relatedTopics: ['Wealth & Contentment', 'Giving & Generosity', 'Leadership'],
    studyOverview: 'Because the earth is the LORD’s, faithfulness in "very little" prepares believers for eternal trust.',
  },
  {
    id: 'eternal_life', topic: 'Eternal Life',
    definition: 'Knowing the only true God and Jesus Christ whom He has sent—unending fellowship in the age to come begun already now.',
    originalTerms: [
      { word: 'ζωὴ αἰώνιος', translit: 'zoe aionios', strong: 'G2222', gloss: 'life of the age to come, eternal life' },
    ],
    keyRefs: ['DAN.12.2', 'JHN.3.16', 'JHN.10.28', 'JHN.17.3', 'ROM.6.23', '1JN.5.11'],
    supportingRefs: ['JHN.5.24', '1TI.6.12', 'REV.21.4'],
    relatedTopics: ['Resurrection', 'Salvation', 'Kingdom of God'],
    studyOverview: 'Both qualitative (fellowship with the living God) and quantitative (everlasting life beyond death).',
  },
  {
    id: 'resurrection', topic: 'Resurrection',
    definition: 'God’s decisive victory over death demonstrated in Jesus’ bodily rising and promised to all His people at His return.',
    originalTerms: [
      { word: 'ἀνάστασις', translit: 'anastasis', strong: 'G386', gloss: 'rising up, resurrection' },
    ],
    keyRefs: ['JOB.19.25', 'ISA.26.19', 'JHN.11.25', '1CO.15.3', '1CO.15.20', 'PHP.3.10'],
    supportingRefs: ['MAT.28.6', 'ROM.6.5', '1TH.4.14', 'REV.20.6'],
    relatedTopics: ['Eternal Life', 'Salvation', 'The Second Coming of Christ'],
    studyOverview: 'Central anchor of apostolic preaching (1 Cor 15:14): Christ is the "firstfruits" guaranteeing cosmic renewal.',
  },
  {
    id: 'kingdom_of_god', topic: 'The Kingdom of God',
    definition: 'God’s dynamic royal reign breaking into history through Jesus Christ and reaching universal fullness at His return.',
    originalTerms: [
      { word: 'מַלְכוּת', translit: 'malkut', strong: 'H4438', gloss: 'kingship, royal rule' },
      { word: 'βασιλεία', translit: 'basileia', strong: 'G932', gloss: 'kingdom, reign' },
    ],
    keyRefs: ['PSA.145.13', 'DAN.7.14', 'MAT.6.33', 'MRK.1.15', 'LUK.17.21', 'REV.11.15'],
    supportingRefs: ['MAT.13.31', 'ROM.14.17', 'COL.1.13'],
    relatedTopics: ['The Second Coming of Christ', 'Prophecy', 'Covenant'],
    studyOverview: 'Already inaugurated in Jesus’ ministry and Spirit, yet still awaited in visible consummation.',
  },
  {
    id: 'second_coming', topic: 'The Second Coming of Christ',
    definition: 'The blessed hope of Jesus Christ’s visible, glorious return to judge evil, raise the dead, and renew creation.',
    originalTerms: [
      { word: 'παρουσία', translit: 'parousia', strong: 'G3952', gloss: 'royal arrival, presence, coming' },
    ],
    keyRefs: ['MAT.24.30', 'ACT.1.11', '1TH.4.16', 'TIT.2.13', '2PE.3.13', 'REV.22.20'],
    supportingRefs: ['JHN.14.3', 'HEB.9.28', '1JN.3.2'],
    relatedTopics: ['Kingdom of God', 'Resurrection', 'Prophecy'],
    studyOverview: 'Promised with sober encouragement to watchfulness, holiness, and comfort—without speculative date-setting (Matt 24:36).',
  },
];

export interface BiblicalMapPlace {
  id: string;
  name: string;
  region: string;
  x: number; // SVG 0..1000
  y: number; // SVG 0..640
  significance: string;
  refs: string[];
  routeTags: string[];
}

export const MAP_PLACES: BiblicalMapPlace[] = [
  { id: 'rome', name: 'Rome', region: 'Italy', x: 75, y: 120, significance: 'Imperial capital where Paul preached under house arrest and wrote Prison Epistles.', refs: ['ACT.28.16', 'ROM.1.7'], routeTags: ['paul_rome'] },
  { id: 'philippi', name: 'Philippi', region: 'Macedonia', x: 255, y: 140, significance: 'First European city where Paul planted a church (Lydia, Philippian jailer).', refs: ['ACT.16.12', 'PHP.1.1'], routeTags: ['paul_2', 'paul_3'] },
  { id: 'athens', name: 'Athens', region: 'Achaia (Greece)', x: 250, y: 235, significance: 'Philosophical center where Paul addressed the Areopagus on the Unknown God.', refs: ['ACT.17.22'], routeTags: ['paul_2'] },
  { id: 'corinth', name: 'Corinth', region: 'Achaia (Greece)', x: 222, y: 245, significance: 'Port crossroads where Paul ministered 18 months and wrote Romans & Thessalonians.', refs: ['ACT.18.1', '1CO.1.2'], routeTags: ['paul_2', 'paul_3'] },
  { id: 'ephesus', name: 'Ephesus', region: 'Asia Minor', x: 325, y: 235, significance: 'Major Asian hub; First of the Seven Churches of Revelation; John & Timothy’s ministry.', refs: ['ACT.19.1', 'EPH.1.1', 'REV.2.1'], routeTags: ['paul_2', 'paul_3', 'seven_churches'] },
  { id: 'smyrna', name: 'Smyrna', region: 'Asia Minor', x: 318, y: 215, significance: 'Persecuted yet faithful church praised in Revelation 2:8–11.', refs: ['REV.2.8'], routeTags: ['seven_churches'] },
  { id: 'pergamum', name: 'Pergamum', region: 'Asia Minor', x: 320, y: 188, significance: 'Seat of Roman imperial cult in Asia; addressed in Revelation 2:12–17.', refs: ['REV.2.12'], routeTags: ['seven_churches'] },
  { id: 'thyatira', name: 'Thyatira', region: 'Asia Minor', x: 344, y: 196, significance: 'Trade guild city, home of Lydia; addressed in Revelation 2:18–29.', refs: ['ACT.16.14', 'REV.2.18'], routeTags: ['seven_churches'] },
  { id: 'sardis', name: 'Sardis', region: 'Asia Minor', x: 355, y: 218, significance: 'Once-wealthy Lydian capital warned to wake up (Revelation 3:1–6).', refs: ['REV.3.1'], routeTags: ['seven_churches'] },
  { id: 'philadelphia', name: 'Philadelphia', region: 'Asia Minor', x: 374, y: 224, significance: 'Faithful church promised an "open door" (Revelation 3:7–13).', refs: ['REV.3.7'], routeTags: ['seven_churches'] },
  { id: 'laodicea', name: 'Laodicea', region: 'Asia Minor', x: 382, y: 245, significance: 'Lukewarm church near Colossae counselled to buy gold refined by fire (Rev 3:14–22).', refs: ['COL.4.16', 'REV.3.14'], routeTags: ['seven_churches'] },
  { id: 'tarsus', name: 'Tarsus', region: 'Cilicia', x: 470, y: 248, significance: 'Birthplace of the Apostle Paul.', refs: ['ACT.9.11', 'ACT.21.39'], routeTags: ['paul_2', 'paul_3'] },
  { id: 'antioch', name: 'Antioch (Syria)', region: 'Syria', x: 515, y: 268, significance: 'Believers first called Christians; launchpad for Paul’s three missionary journeys.', refs: ['ACT.11.26', 'ACT.13.1'], routeTags: ['paul_1', 'paul_2', 'paul_3'] },
  { id: 'galilee', name: 'Sea of Galilee & Capernaum', region: 'Galilee', x: 495, y: 378, significance: 'Center of Jesus’ Galilean teaching, healings, and calling of the Twelve.', refs: ['MAT.4.13', 'MRK.1.21'], routeTags: ['jesus', 'tribes'] },
  { id: 'nazareth', name: 'Nazareth', region: 'Galilee', x: 476, y: 386, significance: 'Hometown of Jesus where He grew up and preached in the synagogue.', refs: ['LUK.1.26', 'LUK.4.16'], routeTags: ['jesus', 'tribes'] },
  { id: 'samaria', name: 'Samaria / Sychar', region: 'Samaria', x: 478, y: 416, significance: 'Capital of Northern Israel; Jacob’s Well where Jesus spoke of living water.', refs: ['1KI.16.24', 'JHN.4.5'], routeTags: ['jesus', 'tribes'] },
  { id: 'jerusalem', name: 'Jerusalem', region: 'Judea', x: 478, y: 446, significance: 'City of David, Solomon’s Temple, Crucifixion, Resurrection, and Pentecost.', refs: ['2SA.5.7', 'LUK.24.47', 'ACT.2.1'], routeTags: ['jesus', 'tribes', 'paul_1', 'paul_rome'] },
  { id: 'bethlehem', name: 'Bethlehem', region: 'Judea', x: 472, y: 458, significance: 'City of David; birthplace of Jesus the Messiah.', refs: ['MIC.5.2', 'LUK.2.4'], routeTags: ['jesus', 'tribes'] },
  { id: 'jordan', name: 'Jordan River', region: 'Rift Valley', x: 496, y: 424, significance: 'Crossed under Joshua; site of John’s baptism and Jesus’ baptism.', refs: ['JOS.3.17', 'MAT.3.13'], routeTags: ['exodus', 'jesus', 'tribes'] },
  { id: 'egypt', name: 'Egypt (Goshen / Nile)', region: 'North Africa', x: 345, y: 515, significance: 'Land of Israel’s sojourn, slavery, Exodus plagues, and Holy Family’s refuge.', refs: ['GEN.46.3', 'EXO.12.40', 'MAT.2.14'], routeTags: ['exodus', 'jesus', 'ancient'] },
  { id: 'sinai', name: 'Mount Sinai (Horeb)', region: 'Sinai Peninsula', x: 420, y: 585, significance: 'Mountain where God revealed the Burning Bush and gave the Torah Covenant.', refs: ['EXO.3.1', 'EXO.19.18'], routeTags: ['exodus', 'ancient'] },
  { id: 'assyria', name: 'Nineveh (Assyria)', region: 'Upper Tigris', x: 760, y: 240, significance: 'Assyrian capital visited by Jonah; later fell in 612 BCE as foretold by Nahum.', refs: ['JON.3.3', 'NAM.1.1'], routeTags: ['ancient'] },
  { id: 'babylon', name: 'Babylon', region: 'Mesopotamia', x: 815, y: 405, significance: 'Capital of Neo-Babylonian Empire; site of Jewish Exile, Daniel, and Ezekiel.', refs: ['2KI.25.1', 'PSA.137.1', 'DAN.1.1'], routeTags: ['ancient'] },
];

export interface MapRouteOverlay {
  id: string;
  label: string;
  description: string;
  color: string;
  placeIds: string[];
}

export const MAP_ROUTES: MapRouteOverlay[] = [
  { id: 'ancient', label: 'Ancient Near East Empires', description: 'Egypt, Sinai, Canaan, Assyria (Nineveh), and Babylon.', color: '#9A7020', placeIds: ['egypt', 'sinai', 'jerusalem', 'assyria', 'babylon'] },
  { id: 'exodus', label: 'The Exodus Journey', description: 'Traditional southern route from Goshen in Egypt through Sinai to the Jordan.', color: '#B45309', placeIds: ['egypt', 'sinai', 'jordan'] },
  { id: 'tribes', label: 'Twelve Tribes & Heartland', description: 'Galilee (Naphtali/Zebulun), Samaria (Ephraim/Manasseh), Jordan, and Judah (Jerusalem/Bethlehem).', color: '#15803D', placeIds: ['galilee', 'nazareth', 'samaria', 'jordan', 'jerusalem', 'bethlehem'] },
  { id: 'jesus', label: 'Ministry of Jesus', description: 'Bethlehem, Egypt refuge, Nazareth, Capernaum/Galilee, Samaria, Jordan, and Jerusalem.', color: '#1E40AF', placeIds: ['bethlehem', 'egypt', 'nazareth', 'galilee', 'samaria', 'jordan', 'jerusalem'] },
  { id: 'paul_2', label: "Paul's 2nd & 3rd Journeys", description: 'Antioch through Tarsus, Ephesus, Philippi, Athens, and Corinth.', color: '#7E22CE', placeIds: ['antioch', 'tarsus', 'ephesus', 'philippi', 'athens', 'corinth'] },
  { id: 'paul_rome', label: 'Paul to Rome', description: 'Jerusalem appeal to Caesar ending in Rome (Acts 27–28).', color: '#B91C1C', placeIds: ['jerusalem', 'rome'] },
  { id: 'seven_churches', label: 'Seven Churches of Revelation', description: 'Postal circuit in Roman Asia: Ephesus, Smyrna, Pergamum, Thyatira, Sardis, Philadelphia, Laodicea.', color: '#0F766E', placeIds: ['ephesus', 'smyrna', 'pergamum', 'thyatira', 'sardis', 'philadelphia', 'laodicea'] },
];

export interface TimelineItem {
  id: string;
  era: string;
  title: string;
  dateLabel: string;
  chronologyNote: string;
  summary: string;
  location: string;
  refs: string[];
}

export const TIMELINE_EVENTS: TimelineItem[] = [
  {
    id: 'creation', era: 'Primeval Narrative', title: 'Creation, Eden, Flood & Babel',
    dateLabel: 'Primeval / Undated Literary Horizon',
    chronologyNote: 'Genesis 1–11 presents theological origins without anchor dates to extrabiblical calendars; young-earth and ancient-horizon interpretations differ.',
    summary: 'God speaks the cosmos into ordered existence, creates humanity in His image, judges corruption through the Flood, and preserves Noah.',
    location: 'Eden / Ancient Near East', refs: ['GEN.1.1', 'GEN.3.15', 'GEN.6.9', 'GEN.11.9'],
  },
  {
    id: 'patriarchs', era: 'Patriarchal Period', title: 'Abraham, Isaac, Jacob & Joseph',
    dateLabel: 'c. 2100–1700 BCE (Approximate)',
    chronologyNote: 'Approximate Middle Bronze Age setting; dates vary across scholarly and Ussher-style reconstructions.',
    summary: 'God covenants with Abraham, renews His oath to Isaac and Jacob (Israel), and preserves the family in Egypt through Joseph.',
    location: 'Ur · Haran · Canaan · Egypt', refs: ['GEN.12.1', 'GEN.26.3', 'GEN.32.28', 'GEN.50.20'],
  },
  {
    id: 'exodus_sinai', era: 'Exodus & Wilderness', title: 'Moses, Passover, Sinai Covenant & Conquest',
    dateLabel: 'c. 1446 BCE (Early) or c. 1275 BCE (Late)',
    chronologyNote: 'Two major scholarly chronologies exist: 15th-century (based on 1 Ki 6:1) and 13th-century (Ramesside archaeological correlation).',
    summary: 'Israel is delivered from Egypt, receives the Torah at Sinai, journeys 40 years, and enters Canaan under Joshua.',
    location: 'Egypt · Sinai · Moab · Canaan', refs: ['EXO.12.13', 'EXO.20.1', 'JOS.1.8'],
  },
  {
    id: 'judges', era: 'Period of the Judges', title: 'Deborah, Gideon, Samson & Samuel',
    dateLabel: 'c. 1370–1050 BCE (Approximate)',
    chronologyNote: 'Judges narratives likely overlap regionally rather than strictly sequentially.',
    summary: 'Tribal confederation cycles through apostasy, oppression, crying out, and deliverance until Samuel anoints Israel’s first kings.',
    location: 'Canaan / Tribal Territories', refs: ['JDG.2.16', 'RUT.1.16', '1SA.3.10'],
  },
  {
    id: 'monarchy', era: 'United Monarchy', title: 'Saul, David & Solomon’s Temple',
    dateLabel: 'c. 1050–930 BCE (Approximate)',
    chronologyNote: 'Standard archaeological and biblical correlation dates Solomon’s Temple dedication around 960 BCE.',
    summary: 'David unites Israel, makes Jerusalem capital, and receives the eternal dynastic promise; Solomon builds the First Temple.',
    location: 'Jerusalem · Judah · Israel', refs: ['1SA.16.13', '2SA.7.12', '1KI.8.27'],
  },
  {
    id: 'divided', era: 'Divided Kingdoms & Prophets', title: 'Israel & Judah; Elijah, Isaiah, Amos, Hosea',
    dateLabel: 'c. 930–586 BCE',
    chronologyNote: 'Synchronized with Assyrian and Babylonian royal annals (Fall of Samaria 722 BCE; Fall of Jerusalem 586 BCE).',
    summary: 'Kingdom divides into North (Israel) and South (Judah). Prophets warn against idolatry and injustice until Assyrian and Babylonian conquests.',
    location: 'Samaria · Jerusalem · Nineveh', refs: ['1KI.12.16', '2KI.17.6', 'ISA.6.1', 'AMO.5.24'],
  },
  {
    id: 'exile', era: 'Babylonian Exile', title: 'Jerusalem’s Fall, Ezekiel & Daniel',
    dateLabel: '586–538 BCE',
    chronologyNote: 'Firmly anchored in Babylonian Chronicles (597 BCE deportation, 586 BCE destruction, 539 BCE fall of Babylon).',
    summary: 'Deported Judahites wrestle with lament and covenant hope; Ezekiel prophesies a new heart and Daniel testifies in imperial courts.',
    location: 'Babylon · Kebar Canal', refs: ['2KI.25.8', 'JER.29.11', 'EZK.37.1', 'DAN.7.13'],
  },
  {
    id: 'return', era: 'Return & Restoration', title: 'Cyrus’s Decree, Ezra, Nehemiah & Post-Exilic Prophets',
    dateLabel: '538–c. 430 BCE',
    chronologyNote: 'Anchored to Persian kings Cyrus II, Darius I (Second Temple completed 516 BCE), and Artaxerxes I.',
    summary: 'Exiles return in waves under Zerubbabel, Ezra, and Nehemiah to rebuild the Temple, Jerusalem’s walls, and Torah life.',
    location: 'Jerusalem · Susa', refs: ['EZR.1.1', 'NEH.8.8', 'HAG.2.9', 'MAL.3.1'],
  },
  {
    id: 'jesus', era: 'Life & Ministry of Jesus', title: 'Incarnation, Cross & Resurrection',
    dateLabel: 'c. 6–4 BCE to c. 30 or 33 CE',
    chronologyNote: 'Herod the Great died ~4 BCE; Pilate governed Judea 26–36 CE (both 30 CE and 33 CE crucifixion dates are defended by historians).',
    summary: 'Jesus proclaims the Kingdom of God in Galilee and Judea, is crucified under Pontius Pilate, and rises bodily on the third day.',
    location: 'Bethlehem · Nazareth · Galilee · Jerusalem', refs: ['LUK.2.1', 'MAT.5.1', 'JHN.19.30', 'LUK.24.6'],
  },
  {
    id: 'apostolic', era: 'Early Church & Apostolic Period', title: 'Pentecost, Paul’s Missions & Revelation',
    dateLabel: 'c. 30–95 CE',
    chronologyNote: 'Anchored by Acts 18:12 (Gallio ~51–52 CE), Jerusalem destruction (70 CE), and Domitianic/Neronian horizons for Revelation.',
    summary: 'The Spirit empowers the Church at Pentecost; the Gospel spreads from Jerusalem to Antioch, Greece, and Rome, and the NT canon is written.',
    location: 'Jerusalem · Antioch · Asia Minor · Rome · Patmos', refs: ['ACT.2.1', 'ACT.13.2', 'ROM.1.16', 'REV.1.9'],
  },
];
