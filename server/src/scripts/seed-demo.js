import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDB } from '../config/db.js';
import { User, Event, Registration, Feedback } from '../models/index.js';

const DEMO_PASSWORD = 'Password@123';

const FIRST_NAMES = [
  'Aarav','Vivaan','Aditya','Vihaan','Arjun','Sai','Reyansh','Ayaan','Krishna','Ishaan',
  'Ananya','Diya','Saanvi','Aadhya','Myra','Aarohi','Pari','Anvi','Riya','Kavya',
  'Rohan','Siddharth','Karan','Varun','Nikhil','Pranav','Karthik','Harsha','Teja','Manoj',
  'Sneha','Pooja','Meghana','Nandini','Divya','Swathi','Lakshmi','Bhavana','Keerthi','Siri',
  'Rahul','Vikram','Surya','Akash','Tarun','Deepak','Sandeep','Ravi','Chaitanya','Goutham'
];
const LAST_NAMES = [
  'Reddy','Sharma','Verma','Naidu','Rao','Kumar','Patel','Gupta','Iyer','Nair',
  'Mehta','Joshi','Desai','Kapoor','Malhotra','Choudhary','Singh','Das','Bose','Menon'
];
const DEPTS = ['CSE', 'ECE', 'IT', 'EEE', 'MECH', 'AI&DS'];
const INTERESTS = ['Coding', 'Technical', 'Hackathons', 'AI/ML', 'Robotics', 'IoT', 'Cultural', 'Sports', 'Design', 'Puzzles', 'Workshops', 'Debate'];

async function upsertOrganizer({ name, email, role, department, clubName, passwordHash }) {
  let doc = await User.findOne({ email });
  if (!doc) {
    doc = await User.create({ name, email, role, department, clubName, passwordHash, isActive: true });
  }
  return doc;
}

async function seed() {
  await connectDB();
  console.log('Connected to database. Seeding demo data...');

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // 1. Organizers: CSE, ECE, Coding Club
  const cse = await upsertOrganizer({
    name: 'CSE Department',
    email: 'cse@eventnest.edu',
    role: 'department',
    department: 'CSE',
    passwordHash
  });
  const ece = await upsertOrganizer({
    name: 'ECE Department',
    email: 'ece@eventnest.edu',
    role: 'department',
    department: 'ECE',
    passwordHash
  });
  const codingClub = await upsertOrganizer({
    name: 'Coding Club',
    email: 'codingclub@eventnest.edu',
    role: 'club',
    clubName: 'Coding Club',
    passwordHash
  });

  // 2. 100 Demo Students with the same password
  const students = [];
  for (let i = 1; i <= 100; i++) {
    const email = `student${String(i).padStart(3, '0')}@eventnest.edu`;
    const first = FIRST_NAMES[(i - 1) % FIRST_NAMES.length];
    const last = LAST_NAMES[Math.floor((i - 1) / 5) % LAST_NAMES.length];
    const dept = DEPTS[(i - 1) % DEPTS.length];
    const year = ((i - 1) % 4) + 1;
    const studentInterests = [
      INTERESTS[(i - 1) % INTERESTS.length],
      INTERESTS[(i + 2) % INTERESTS.length],
      INTERESTS[(i + 5) % INTERESTS.length]
    ];
    let st = await User.findOne({ email });
    if (!st) {
      st = await User.create({
        name: `${first} ${last}`,
        email,
        passwordHash,
        role: 'student',
        studentId: `23CS${String(1000 + i)}`,
        department: dept,
        branch: dept,
        year,
        interests: studentInterests,
        credits: 0
      });
    }
    students.push(st);
  }
  console.log(`Ready: ${students.length} demo students (password: ${DEMO_PASSWORD})`);

  // 3. Events across genres using CSE, ECE, Coding Club accounts
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const eventDefs = [
    // Past completed events (for attendance %, reports, feedback & visualizations)
    {
      title: 'AI & ML Bootcamp',
      description: 'Hands-on workshop on neural networks, model deployment, and Python notebooks.',
      type: 'department',
      tags: ['AI/ML', 'Technical', 'Workshops'],
      organizer: cse._id,
      organizerName: 'CSE Department',
      venue: 'CSE Seminar Hall A',
      startsAt: new Date(now - 14 * day),
      endsAt: new Date(now - 14 * day + 4 * 3600000),
      capacity: 60,
      baseCredits: 5,
      status: 'completed',
      resultsPublishedAt: new Date(now - 13 * day)
    },
    {
      title: 'CodeSprint 24h Hackathon',
      description: 'Fast-paced coding hackathon solving real-world campus challenges in teams.',
      type: 'club',
      tags: ['Coding', 'Hackathons', 'Technical'],
      organizer: codingClub._id,
      organizerName: 'Coding Club',
      venue: 'Innovation Center',
      startsAt: new Date(now - 10 * day),
      endsAt: new Date(now - 9 * day),
      capacity: 50,
      registrationMode: 'team',
      teamSizeMin: 2,
      teamSizeMax: 4,
      baseCredits: 10,
      status: 'completed',
      resultsPublishedAt: new Date(now - 8 * day)
    },
    {
      title: 'Embedded Systems & IoT Expo',
      description: 'Showcase of smart sensors, Arduino prototypes, and wireless communication builds.',
      type: 'department',
      tags: ['IoT', 'Robotics', 'Technical'],
      organizer: ece._id,
      organizerName: 'ECE Department',
      venue: 'ECE Lab Block B',
      startsAt: new Date(now - 7 * day),
      endsAt: new Date(now - 7 * day + 5 * 3600000),
      capacity: 45,
      baseCredits: 6,
      status: 'completed',
      resultsPublishedAt: new Date(now - 6 * day)
    },
    // Upcoming published events across different genres
    {
      title: 'Algorithmic Puzzle Rush',
      description: 'Compete in speed coding and logic puzzles designed by senior club leads.',
      type: 'club',
      tags: ['Puzzles', 'Coding', 'Technical'],
      organizer: codingClub._id,
      organizerName: 'Coding Club',
      venue: 'Auditorium Annex',
      startsAt: new Date(now + 4 * day),
      endsAt: new Date(now + 4 * day + 3 * 3600000),
      registrationDeadline: new Date(now + 3 * day),
      capacity: 80,
      baseCredits: 4,
      status: 'published'
    },
    {
      title: 'Cloud & DevOps Summit',
      description: 'Deep dive into Docker, Kubernetes, CI/CD pipelines, and scalable architecture.',
      type: 'department',
      tags: ['Technical', 'Workshops', 'Coding'],
      organizer: cse._id,
      organizerName: 'CSE Department',
      venue: 'Main Auditorium',
      startsAt: new Date(now + 8 * day),
      endsAt: new Date(now + 8 * day + 4 * 3600000),
      registrationDeadline: new Date(now + 7 * day),
      capacity: 100,
      baseCredits: 5,
      status: 'published'
    },
    {
      title: 'VLSI & Chip Design Symposium',
      description: 'Guest talks and panel discussions on semiconductor design and verification.',
      type: 'department',
      tags: ['Technical', 'Workshops', 'Robotics'],
      organizer: ece._id,
      organizerName: 'ECE Department',
      venue: 'ECE Conference Hall',
      startsAt: new Date(now + 12 * day),
      endsAt: new Date(now + 12 * day + 3 * 3600000),
      registrationDeadline: new Date(now + 10 * day),
      capacity: 60,
      baseCredits: 4,
      status: 'published'
    },
    {
      title: 'UI/UX & Creative Jam',
      description: 'Design sprint focused on accessible web interfaces and campus product concepts.',
      type: 'club',
      tags: ['Design', 'Cultural', 'Workshops'],
      organizer: codingClub._id,
      organizerName: 'Coding Club',
      venue: 'Design Studio 204',
      startsAt: new Date(now + 16 * day),
      endsAt: new Date(now + 16 * day + 4 * 3600000),
      registrationDeadline: new Date(now + 14 * day),
      capacity: 50,
      baseCredits: 3,
      status: 'published'
    }
  ];

  const createdEvents = [];
  for (const def of eventDefs) {
    let ev = await Event.findOne({ title: def.title, organizer: def.organizer });
    if (!ev) {
      ev = await Event.create(def);
    }
    createdEvents.push(ev);
  }
  console.log(`Ready: ${createdEvents.length} events across CSE, ECE, and Coding Club.`);

  // 4. Seed registrations, attendance, results & feedback for completed events
  const comments = [
    'Well organized session and very practical examples!',
    'Loved the mentors and hands-on lab exercises.',
    'Great peer energy — would definitely attend again.',
    'Clear pacing and useful takeaways for our projects.',
    'Venue and timing were great; more Q&A time would be awesome!'
  ];

  for (const [evIdx, ev] of createdEvents.entries()) {
    const isCompleted = ev.status === 'completed';
    const count = isCompleted ? 35 : 18;
    for (let i = 0; i < count; i++) {
      const student = students[(evIdx * 11 + i) % students.length];
      const existing = await Registration.findOne({ event: ev._id, student: student._id });
      if (existing) continue;

      const attended = isCompleted && i < Math.round(count * 0.78);
      const result = !attended ? 'participant' : i === 0 ? 'first' : i === 1 ? 'second' : i === 2 ? 'third' : 'participant';
      const bonus = result === 'first' ? 10 : result === 'second' ? 6 : result === 'third' ? 3 : 0;
      const creditsAwarded = attended ? (ev.baseCredits || 0) + bonus : 0;

      await Registration.create({
        event: ev._id,
        student: student._id,
        status: 'registered',
        teamName: ev.registrationMode === 'team' ? `Team ${Math.floor(i / 2) + 1}` : undefined,
        participationStatus: attended ? 'success' : 'not_marked',
        result,
        creditsAwarded,
        certificateIssued: attended
      });

      if (creditsAwarded > 0) {
        await User.findByIdAndUpdate(student._id, { $inc: { credits: creditsAwarded } });
      }

      if (attended && i % 3 === 0) {
        const hasFb = await Feedback.findOne({ event: ev._id, student: student._id });
        if (!hasFb) {
          await Feedback.create({
            event: ev._id,
            student: student._id,
            rating: (i % 2 === 0) ? 5 : 4,
            comment: comments[i % comments.length]
          });
        }
      }
    }
  }

  console.log('Demo seed complete!');
  console.log('-------------------------------------------');
  console.log('Organizer Accounts (Password: Password@123):');
  console.log('  CSE Dept:    cse@eventnest.edu');
  console.log('  ECE Dept:    ece@eventnest.edu');
  console.log('  Coding Club: codingclub@eventnest.edu');
  console.log('Student Accounts (Password: Password@123):');
  console.log('  student001@eventnest.edu ... student100@eventnest.edu');
  console.log('-------------------------------------------');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
