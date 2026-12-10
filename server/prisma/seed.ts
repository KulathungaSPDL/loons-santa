/**
 * Demo data for local development. Safe to run repeatedly.
 * Every account uses SEED_PASSWORD (default below). Never run this against production.
 */
import 'dotenv/config';
import { prisma } from '../src/db.js';
import { hashPassword } from '../src/modules/auth/service.js';

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed demo accounts in production.');
  process.exit(1);
}

const PASSWORD = process.env.SEED_PASSWORD ?? 'LoonsSanta2026!';
const WELCOME_BONUS = 100;

const people = [
  { email: 'santa@loons.test', name: 'Nick Claus', title: 'Head of Festivities', team: 'Leadership', role: 'SUPER_ADMIN', avatarColor: '#B93643', bonus: 1250 },
  { email: 'admin@loons.test', name: 'Holly Berry', title: 'People Operations', team: 'People', role: 'ADMIN', avatarColor: '#D8AE61', bonus: 640 },
  { email: 'elf@loons.test', name: 'Jingle Perera', title: 'Community Lead', team: 'Culture', role: 'MODERATOR', avatarColor: '#21524A', bonus: 820 },
  { email: 'explorer@loons.test', name: 'Loons Explorer', title: 'Software Engineer', team: 'Product Engineering', role: 'EMPLOYEE', avatarColor: '#3B5BA5', bonus: 1150 },
  { email: 'ivy@loons.test', name: 'Ivy Fernando', title: 'UX Designer', team: 'Design', role: 'EMPLOYEE', avatarColor: '#7A4E9E', bonus: 930 },
  { email: 'rudy@loons.test', name: 'Rudy Silva', title: 'QA Engineer', team: 'Product Engineering', role: 'EMPLOYEE', avatarColor: '#C46A2D', bonus: 410 },
  { email: 'snow@loons.test', name: 'Snow Jayasinghe', title: 'Data Analyst', team: 'Insights', role: 'EMPLOYEE', avatarColor: '#5FA88A', bonus: 275 },
] as const;

async function main() {
  const passwordHash = await hashPassword(PASSWORD);
  for (const { bonus, ...p } of people) {
    const user = await prisma.user.upsert({
      where: { email: p.email },
      update: {},
      create: { ...p, passwordHash },
    });
    // Idempotency keys make the point awards safe to re-run.
    for (const [key, amount, reason] of [
      [`welcome:${user.id}`, WELCOME_BONUS, 'Welcome to the village'],
      [`seed-activity:${user.id}`, bonus - WELCOME_BONUS, 'Early festive activity'],
    ] as const) {
      await prisma.pointTransaction.upsert({ where: { idempotencyKey: key }, update: {}, create: { userId: user.id, amount, reason, idempotencyKey: key } });
    }
  }
  await seedCatalogue();
  await seedStarterContent();
  console.log(`Seeded ${people.length} demo accounts. Password for all: ${PASSWORD}`);
  console.table(people.map(({ email, role }) => ({ email, role })));
}

/** Award categories and Gift Shop rewards: real configuration, upserted by slug. */
async function seedCatalogue() {
  const categories = [
    ['bug-slayer', 'Bug Slayer', 'Fixed the bug nobody else could find.', 'bug'],
    ['coffee-legend', 'Coffee Legend', 'Keeps the team running, one cup at a time.', 'coffee'],
    ['festive-spirit', 'Most Festive Spirit', 'Brings the Christmas cheer every single day.', 'sparkles'],
    ['team-player', 'Team Player of the Year', 'Always the first to help a teammate.', 'handshake'],
    ['rising-star', 'Rising Star', 'Joined recently and already shining bright.', 'star'],
    ['meme-lord', 'Chief Meme Officer', 'The reason the team chat is never boring.', 'laugh'],
    ['calm-captain', 'Calm in the Storm', 'Keeps everyone steady when deadlines hit.', 'anchor'],
    ['idea-elf', 'Idea Elf', 'Comes up with the ideas that make us better.', 'lightbulb'],
  ];
  for (const [i, [slug, title, description, icon]] of categories.entries()) {
    await prisma.awardCategory.upsert({ where: { slug }, update: { title, description, icon, sortOrder: i }, create: { slug, title, description, icon, sortOrder: i } });
  }

  const rewards = [
    ['coffee-voucher', 'Coffee voucher', 'A hot drink of your choice from the café downstairs.', 'coffee', 300, null],
    ['late-start', 'Late-start morning', 'Start two hours later on a day you choose (with your lead’s OK).', 'alarm-clock-off', 900, null],
    ['desk-plant', 'Desk plant', 'A little green friend for your desk.', 'sprout', 500, 15],
    ['team-pizza', 'Team pizza lunch', 'Pizza for your whole team, on Santa.', 'pizza', 2500, 3],
    ['loons-hoodie', 'Loons Lab hoodie', 'The limited Christmas-edition hoodie.', 'shirt', 1500, 10],
    ['charity-gift', 'Gift to charity', 'We donate on your behalf to the children’s charity of the year.', 'heart-handshake', 400, null],
    ['book-voucher', 'Book voucher', 'A voucher for the bookshop of your choice.', 'book-open', 700, 20],
    ['golden-ornament', 'Golden ornament', 'A real golden ornament with your name, for your own tree.', 'gem', 1100, 8],
  ] as const;
  for (const [i, [slug, title, description, icon, cost, stock]] of rewards.entries()) {
    await prisma.reward.upsert({ where: { slug }, update: { title, description, icon, cost, stock, sortOrder: i }, create: { slug, title, description, icon, cost, stock, sortOrder: i } });
  }
}

/** A little life in the village on first run. Only added when those areas are still empty. */
async function seedStarterContent() {
  const byEmail = Object.fromEntries((await prisma.user.findMany()).map((u) => [u.email, u.id]));
  const id = (local: string) => byEmail[`${local}@loons.test`];
  const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000);

  if ((await prisma.wish.count()) === 0) {
    const wishes = [
      ['ivy', 'THANKS', 'Huge thanks to Rudy for staying late to help me ship the new onboarding screens. You’re a star! ⭐', false, 30],
      ['snow', 'WISH', 'I wish for a dashboard that never times out… and snow in Colombo just once.', false, 20],
      ['elf', 'MEMORY', 'Remember the office karaoke night when the projector died and we sang from memory? Best night of the year.', false, 12],
      ['rudy', 'GOAL', 'Next year: zero flaky tests. Hold me to it, everyone.', false, 6],
      ['admin', 'WISH', 'Wishing every Loon a restful break and a very merry Christmas! 🎄', false, 3],
      ['santa', 'THANKS', 'To whoever keeps refilling the biscuit tin: you are the real Santa.', true, 1],
    ] as const;
    for (const [who, kind, body, anonymous, h] of wishes) {
      await prisma.wish.create({ data: { authorId: id(who), kind, body, anonymous, createdAt: ago(h) } });
    }
    const all = await prisma.wish.findMany();
    const reactors = ['explorer', 'ivy', 'rudy', 'snow', 'elf'];
    for (const [i, w] of all.entries()) {
      for (const [j, who] of reactors.entries()) {
        if ((i + j) % 2 === 0 && id(who) !== w.authorId) await prisma.wishReaction.create({ data: { wishId: w.id, userId: id(who), type: ['LOVE', 'SANTA', 'SPIRIT', 'FUNNY'][(i + j) % 4] } });
      }
    }
  }

  if ((await prisma.ornament.count()) === 0) {
    const ornaments = [
      ['santa', 'star', '#D8AE61', 'Merry Christmas, Loons!'],
      ['admin', 'heart', '#B93643', 'Grateful for this team'],
      ['elf', 'snowflake', '#E9EFF7', 'Let it snow!'],
      ['ivy', 'ball', '#7A4E9E', 'More design reviews with cake'],
      ['rudy', 'bell', '#D8AE61', 'Green builds for all'],
      ['snow', 'ball', '#5FB6D9', 'Data, joy and dumplings'],
      ['santa', 'ball', '#B93643', ''],
      ['admin', 'snowflake', '#5FB6D9', 'Rest well this holiday'],
    ] as const;
    for (const [slot, [who, shape, color, message]] of ornaments.entries()) {
      await prisma.ornament.create({ data: { userId: id(who), shape, color, message, slot, createdAt: ago(10 - slot) } });
    }
  }

  if ((await prisma.secretSantaEvent.count()) === 0) {
    const event = await prisma.secretSantaEvent.create({
      data: { name: 'Loons Secret Santa 2026', budget: 'LKR 5,000', exchangeDate: new Date(new Date().getFullYear(), 11, 23, 15, 0, 0), createdById: id('admin') },
    });
    const wishes: Record<string, string> = {
      ivy: 'Anything for my desk plants 🌱, nice notebooks, dark chocolate.',
      rudy: 'Board games, coffee beans, funny socks. No candles please!',
      snow: 'Puzzles, tea, anything with cats on it.',
      elf: 'Christmas sweaters, karaoke mic, sweets.',
    };
    for (const who of ['santa', 'admin', 'elf', 'explorer', 'ivy', 'rudy', 'snow']) {
      await prisma.secretSantaParticipant.create({ data: { eventId: event.id, userId: id(who), wishes: wishes[who] ?? '' } });
    }
  }

  // Demo delivery details (fictional). Only fills blanks, so real entries are never overwritten.
  const demoDelivery: Record<string, [string, string]> = {
    santa: ['North Pole Office, 1 Reindeer Lane, Colombo 03', '+94 77 000 0001'],
    admin: ['No. 24, Holly Gardens, Colombo 05', '+94 77 000 0002'],
    elf: ['No. 7, Jingle Mews, Nugegoda', '+94 77 000 0003'],
    explorer: ['No. 12, Snowflake Avenue, Rajagiriya', '+94 77 000 0004'],
    ivy: ['No. 45, Evergreen Road, Dehiwala', '+94 77 000 0005'],
    rudy: ['No. 3, Candy Cane Close, Battaramulla', '+94 77 000 0006'],
    snow: ['No. 18, Frost Street, Kandy', '+94 77 000 0007'],
  };
  for (const [who, [address, phone]] of Object.entries(demoDelivery)) {
    await prisma.secretSantaParticipant.updateMany({ where: { userId: id(who), address: '' }, data: { address } });
    await prisma.secretSantaParticipant.updateMany({ where: { userId: id(who), phone: '' }, data: { phone } });
    await prisma.user.updateMany({ where: { id: id(who), address: '' }, data: { address } });
    await prisma.user.updateMany({ where: { id: id(who), phone: '' }, data: { phone } });
  }

  if ((await prisma.letter.count()) === 0) {
    const letters = [
      ['ivy', 'explorer', 'GOLD', true, 'You always make stand-ups feel lighter. Thank you for being such a kind teammate this year. Merry Christmas! 🎄'],
      ['santa', 'explorer', 'RUBY', false, 'Ho ho ho! Thanks for everything you shipped this year, Explorer. Enjoy the village and take a proper rest over the holidays.'],
      ['explorer', 'rudy', 'PINE', true, 'Your test reports saved us more than once. Secret Santa says: you’re a legend.'],
    ] as const;
    for (const [i, [from, to, envelope, anonymous, body]] of letters.entries()) {
      await prisma.letter.create({ data: { senderId: id(from), recipientId: id(to), envelope, anonymous, body, createdAt: ago(5 - i) } });
      await prisma.notification.create({ data: { userId: id(to), title: '💌 A letter arrived for you', body: anonymous ? 'Someone left you a secret letter in Santa’s House.' : 'You have a new letter in Santa’s House.', link: '/village/santa-room', createdAt: ago(5 - i) } });
    }
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
