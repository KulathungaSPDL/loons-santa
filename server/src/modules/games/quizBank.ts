/** Christmas trivia. `answer` is the index of the correct option; it never leaves the server before grading. */
export const QUIZ_BANK: { q: string; options: [string, string, string, string]; answer: number }[] = [
  { q: 'In which country did the tradition of the Christmas tree begin?', options: ['England', 'Germany', 'Norway', 'Canada'], answer: 1 },
  { q: 'What is the name of the reindeer with the red nose?', options: ['Dasher', 'Comet', 'Rudolph', 'Blitzen'], answer: 2 },
  { q: 'How many gifts are given in total in “The Twelve Days of Christmas”?', options: ['78', '144', '364', '12'], answer: 2 },
  { q: 'Which plant is traditionally hung for people to kiss under?', options: ['Holly', 'Ivy', 'Poinsettia', 'Mistletoe'], answer: 3 },
  { q: 'In “Home Alone”, where are the McCallisters flying to?', options: ['Paris', 'London', 'Rome', 'Miami'], answer: 0 },
  { q: 'What colour are mistletoe berries?', options: ['Red', 'White', 'Green', 'Purple'], answer: 1 },
  { q: 'Which Christmas drink is also called “milk punch”?', options: ['Mulled wine', 'Eggnog', 'Wassail', 'Hot toddy'], answer: 1 },
  { q: 'Who wrote “A Christmas Carol”?', options: ['Charles Dickens', 'Mark Twain', 'Jane Austen', 'Leo Tolstoy'], answer: 0 },
  { q: 'What is the name of the Grinch’s dog?', options: ['Max', 'Buddy', 'Rex', 'Scout'], answer: 0 },
  { q: 'Which shape is a classic candy cane?', options: ['S', 'J', 'O', 'L'], answer: 1 },
  { q: 'In Sri Lanka, which festive sweet made with semolina is popular at Christmas?', options: ['Kokis', 'Love cake', 'Kavum', 'Aluwa'], answer: 1 },
  { q: 'What do people traditionally put on top of a Christmas tree?', options: ['A bell', 'A star or angel', 'A bow', 'A candle'], answer: 1 },
  { q: 'How many reindeer pull Santa’s sleigh, including Rudolph?', options: ['6', '8', '9', '12'], answer: 2 },
  { q: 'Which country gave the USA the poinsettia as a Christmas flower?', options: ['Mexico', 'Spain', 'Brazil', 'Peru'], answer: 0 },
  { q: 'What are Santa’s helpers usually called?', options: ['Gnomes', 'Elves', 'Fairies', 'Pixies'], answer: 1 },
  { q: 'In “Frosty the Snowman”, what brings Frosty to life?', options: ['A scarf', 'A magic hat', 'A carrot', 'Snowflakes'], answer: 1 },
  { q: 'Which month is Christmas celebrated in by most Orthodox churches?', options: ['November', 'December', 'January', 'February'], answer: 2 },
  { q: 'What is a “yule log” today usually made of?', options: ['Oak wood', 'Chocolate cake', 'Candles', 'Pine cones'], answer: 1 },
  { q: 'Which fruit is traditionally left in Christmas stockings?', options: ['Apple', 'Orange', 'Banana', 'Pear'], answer: 1 },
  { q: 'Silent Night was first performed in which country?', options: ['Austria', 'Italy', 'France', 'Ireland'], answer: 0 },
  { q: 'What do you call a group of carol singers going house to house?', options: ['Wassailers', 'Mummers', 'Busker band', 'Choristers'], answer: 0 },
  { q: 'What is the traditional Christmas gift-bringer called in Italy?', options: ['Befana', 'Krampus', 'Sinterklaas', 'Ded Moroz'], answer: 0 },
];

export const QUIZ_LENGTH = 5;
