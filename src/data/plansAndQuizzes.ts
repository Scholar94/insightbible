import type { MemoryVerseRecord, ReadingPlan } from '../types';

export const READY_READING_PLANS: ReadingPlan[] = [
  {id:'plan_bible_year',title:'The Bible in One Year',description:'A steady whole-Bible reading journey, moving through the canon in sequence.',durationDays:365,category:'Whole Bible',days:Array.from({length:365},(_,i)=>({day:i+1,readings:[`GEN.${Math.min(50,Math.floor(i*50/365)+1)}`],label:`Day ${i+1} · Old Testament reading`}))},
  {id:'plan_new_testament',title:'New Testament in 90 Days',description:'A focused journey through the life of Jesus, the early church, and the letters.',durationDays:90,category:'New Testament',days:Array.from({length:90},(_,i)=>({day:i+1,readings:[`MAT.${(i%28)+1}`],label:`Day ${i+1} · New Testament`}))},
  {id:'plan_psalms',title:'Psalms: 30 Days of Prayer',description:'Read, reflect, and pray through selected Psalms.',durationDays:30,category:'Prayer',days:Array.from({length:30},(_,i)=>({day:i+1,readings:[`PSA.${i+1}`],label:`Psalm ${i+1}`}))},
  {id:'plan_proverbs',title:'Wisdom from Proverbs',description:'A month of practical wisdom and godly character.',durationDays:31,category:'Wisdom',days:Array.from({length:31},(_,i)=>({day:i+1,readings:[`PRO.${i+1}`],label:`Proverbs ${i+1}`}))},
  {id:'plan_gospels',title:'Meet Jesus in the Gospels',description:'Explore the four Gospel accounts and the ministry of Jesus.',durationDays:28,category:'Gospels',days:Array.from({length:28},(_,i)=>({day:i+1,readings:[`JHN.${(i%21)+1}`],label:`Gospel reading ${i+1}`}))},
  {id:'plan_faith',title:'Growing in Faith',description:'Selected passages about trusting God and living by faith.',durationDays:14,category:'Discipleship',days:Array.from({length:14},(_,i)=>({day:i+1,readings:[['HEB.11','ROM.4','JAS.2','EPH.2'][i%4]],label:`Faith study ${i+1}`}))},
  {id:'plan_prayer',title:'14 Days of Prayer',description:'Build a consistent prayer life through Scripture.',durationDays:14,category:'Prayer',days:Array.from({length:14},(_,i)=>({day:i+1,readings:[['MAT.6','PHP.4','PSA.51','1TH.5'][i%4]],label:`Prayer focus ${i+1}`}))},
  {id:'plan_gods_promises',title:'Promises of God',description:'Reflect on God’s promises and faithfulness.',durationDays:21,category:'Encouragement',days:Array.from({length:21},(_,i)=>({day:i+1,readings:[['GEN.12','JOS.1','ISA.41','ROM.8'][i%4]],label:`Promise ${i+1}`}))},
  {id:'plan_character',title:'Character of Christ',description:'Study the character and teaching of Jesus.',durationDays:14,category:'Discipleship',days:Array.from({length:14},(_,i)=>({day:i+1,readings:[['MAT.5','MAT.6','MAT.7','JHN.13'][i%4]],label:`Christlike living ${i+1}`}))},
  {id:'plan_family',title:'Family Bible Reading',description:'Short shared readings for families.',durationDays:7,category:'Family',isFamily:true,days:Array.from({length:7},(_,i)=>({day:i+1,readings:[['PSA.23','PRO.3','LUK.15','1CO.13'][i%4]],label:`Family reading ${i+1}`}))},
  {id:'plan_new_believer',title:'Foundations of Christian Faith',description:'A starter plan for exploring the central truths of Christian faith.',durationDays:21,category:'Foundations',days:Array.from({length:21},(_,i)=>({day:i+1,readings:[['JHN.3','ROM.5','EPH.2','1JN.1'][i%4]],label:`Foundation ${i+1}`}))},
];

export const DAILY_DEVOTIONALS = [
  {dayIndex:1,title:'Trusting God One Day at a Time',scriptureRef:'Proverbs 3:5-6',reflection:'Trust grows as we bring our decisions, fears, and plans before God. Biblical trust is active: it listens, obeys, and depends on God rather than on our limited understanding.',studyQuestion:'Where do you need to acknowledge God in your decisions today?',application:'Pray over one decision and take the next wise, faithful step.',prayerPoint:'Lord, guide my steps and teach me to trust Your wisdom.',supportingRefs:['Psalm 37:5','Isaiah 26:3']},
  {dayIndex:2,title:'Strength for the Journey',scriptureRef:'Isaiah 40:31',reflection:'Scripture presents renewed strength as a gift received by those who wait on the Lord. Waiting is not inactivity; it is hopeful dependence.',studyQuestion:'What would it look like to wait on God with hope today?',application:'Set aside time to pray before reacting to a difficult situation.',prayerPoint:'Father, renew my strength and help me walk faithfully.',supportingRefs:['Psalm 27:14','2 Corinthians 12:9']},
  {dayIndex:3,title:'The Light of God’s Word',scriptureRef:'Psalm 119:105',reflection:'God’s Word gives direction for the next step and wisdom for the road ahead.',studyQuestion:'Which instruction from Scripture can shape your choices today?',application:'Read a short passage slowly and write down one action it calls you to take.',prayerPoint:'Open my heart to Your Word and guide my decisions.',supportingRefs:['Joshua 1:8','2 Timothy 3:16-17']},
  {dayIndex:4,title:'Love That Serves',scriptureRef:'John 13:34-35',reflection:'Jesus makes love the identifying mark of His disciples. Christian love is visible in humble, practical service.',studyQuestion:'Who can you encourage or serve without seeking recognition?',application:'Perform one thoughtful act of service today.',prayerPoint:'Jesus, shape my heart to love others as You have loved me.',supportingRefs:['1 Corinthians 13:4-7','1 John 4:7-12']},
];

export const STARTER_MEMORY_VERSES: MemoryVerseRecord[] = [
  {id:'mem_jhn_316',ref:'JHN.3.16',collection:'Foundations',masteryLevel:0,reviewCount:0,nextReviewDate:new Date().toISOString()},
  {id:'mem_psa_231',ref:'PSA.23.1',collection:'Encouragement',masteryLevel:0,reviewCount:0,nextReviewDate:new Date().toISOString()},
  {id:'mem_pro_356',ref:'PRO.3.5',collection:'Wisdom',masteryLevel:0,reviewCount:0,nextReviewDate:new Date().toISOString()},
  {id:'mem_rom_828',ref:'ROM.8.28',collection:'Promises',masteryLevel:0,reviewCount:0,nextReviewDate:new Date().toISOString()},
  {id:'mem_php_413',ref:'PHP.4.13',collection:'Strength',masteryLevel:0,reviewCount:0,nextReviewDate:new Date().toISOString()},
];

export interface QuizQuestion {id:string;category:string;difficulty:'Beginner'|'Intermediate'|'Advanced'|'Expert';question:string;options:string[];correctIndex:number;explanation:string;ref:string;}
export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {id:'q1',category:'Creation',difficulty:'Beginner',question:'According to Genesis, what did God create on the first day?',options:['Light','The sun and moon','Animals','Humanity'],correctIndex:0,explanation:'Genesis 1 describes God calling light into being on the first day.',ref:'Genesis 1:3'},
  {id:'q2',category:'Gospels',difficulty:'Beginner',question:'Where was Jesus born?',options:['Nazareth','Bethlehem','Jerusalem','Capernaum'],correctIndex:1,explanation:'Matthew 2 and Luke 2 identify Bethlehem as Jesus’ birthplace.',ref:'Luke 2:4-7'},
  {id:'q3',category:'Prayer',difficulty:'Intermediate',question:'Which prayer did Jesus teach His disciples?',options:['The Song of Moses','The Lord’s Prayer','The Magnificat','The Shema only'],correctIndex:1,explanation:'Jesus taught the model prayer recorded in Matthew 6:9-13.',ref:'Matthew 6:9-13'},
  {id:'q4',category:'Faith',difficulty:'Intermediate',question:'Which chapter is commonly called the “faith chapter”?',options:['Romans 8','Hebrews 11','John 1','Psalm 1'],correctIndex:1,explanation:'Hebrews 11 gives examples of faith from biblical history.',ref:'Hebrews 11:1'},
  {id:'q5',category:'Acts & Church',difficulty:'Advanced',question:'On which day did the Holy Spirit come upon the gathered disciples in Acts 2?',options:['Passover','Pentecost','A Sabbath in winter','The Day of Atonement'],correctIndex:1,explanation:'Acts 2 opens with the disciples gathered on the day of Pentecost.',ref:'Acts 2:1-4'},
  {id:'q6',category:'Bible Knowledge',difficulty:'Expert',question:'Which New Testament letter begins by describing Jesus as the radiance of God’s glory?',options:['James','Hebrews','Jude','Philemon'],correctIndex:1,explanation:'Hebrews 1:3 describes the Son as the radiance of God’s glory.',ref:'Hebrews 1:3'},
];

export const SERMON_TEMPLATES = [
  {name:'Expository Sermon',category:'Expository',defaultHeading:'Main truth of the passage'},
  {name:'Topical Sermon',category:'Topical',defaultHeading:'Biblical foundation and key principle'},
  {name:'Textual Sermon',category:'Textual',defaultHeading:'Meaning and message of the text'},
  {name:'Evangelistic Message',category:'Evangelism',defaultHeading:'The good news of Jesus Christ'},
  {name:'Teaching Outline',category:'Bible Teaching',defaultHeading:'Central teaching and application'},
  {name:'Prayer Meeting',category:'Prayer',defaultHeading:'Prayer focus from Scripture'},
];
