import { QUIZ_BANK } from '../modules/games/quizBank.js';

type Q = { q: string; options: [string, string, string, string]; answer: number };

/** Extra party questions for the live game (fun, fast, a bit silly). Combined with the daily quiz bank. */
const PARTY: Q[] = [
  { q: 'What do elves learn at school?', options: ['The elf-abet', 'Gift wrapping', 'Toy maths', 'Sleigh driving'], answer: 0 },
  { q: 'Which of these is NOT one of Santa’s reindeer?', options: ['Prancer', 'Vixen', 'Rudolfo', 'Cupid'], answer: 2 },
  { q: 'How many points does a snowflake usually have?', options: ['4', '5', '6', '8'], answer: 2 },
  { q: 'What do snowmen eat for breakfast?', options: ['Frosted flakes', 'Ice cream', 'Snow cones', 'Chilly beans'], answer: 0 },
  { q: 'Which country is famous for sending Christmas trees to London every year?', options: ['Sweden', 'Norway', 'Finland', 'Denmark'], answer: 1 },
  { q: 'What is a baby reindeer called?', options: ['A fawn', 'A calf', 'A kid', 'A cub'], answer: 1 },
  { q: 'Which drink’s 1930s adverts helped make the red-suited Santa famous?', options: ['Coca-Cola', 'Pepsi', 'Nescafé', 'Lipton'], answer: 0 },
  { q: 'What does “Feliz Navidad” mean?', options: ['Happy New Year', 'Merry Christmas', 'Good night', 'Season’s greetings'], answer: 1 },
  { q: 'In the song, what did my true love give me on the first day of Christmas?', options: ['Two turtle doves', 'A partridge in a pear tree', 'Five gold rings', 'Three French hens'], answer: 1 },
  { q: 'Which famous ship sank in a film that’s often watched at Christmas?', options: ['Titanic', 'Black Pearl', 'Poseidon', 'Nautilus'], answer: 0 },
  { q: 'What colour are Santa’s boots usually?', options: ['Red', 'Brown', 'Black', 'Green'], answer: 2 },
  { q: 'Which sweet is shaped like a shepherd’s crook?', options: ['Lollipop', 'Candy cane', 'Gingerbread', 'Toffee'], answer: 1 },
  { q: 'What do you call Santa’s helpers who are scared of heights?', options: ['Low-elves', 'Shelf elves', 'Ground elves', 'Small fries'], answer: 0 },
  { q: 'How do you say “Merry Christmas” in Sinhala?', options: ['Suba Nathal', 'Suba Aluth Avuruddak', 'Ayubowan', 'Suba Udesanak'], answer: 0 },
  { q: 'Which month has the shortest day of the year in the northern hemisphere?', options: ['November', 'December', 'January', 'February'], answer: 1 },
];

/** Random selection of live questions, no repeats within one game. */
export function pickLiveQuestions(count: number): Q[] {
  const pool = [...PARTY, ...QUIZ_BANK].sort(() => Math.random() - 0.5);
  return pool.slice(0, Math.min(count, pool.length));
}
