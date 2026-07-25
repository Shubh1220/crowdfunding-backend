// Populates the database with demo users and projects so the frontend
// has real data to render immediately. Run with: npm run seed
require('dotenv').config();
const connectDB = require('./config/db');
const User = require('./models/User');
const Project = require('./models/Project');
const Comment = require('./models/Comment');
const Donation = require('./models/Donation');

const run = async () => {
  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    Project.deleteMany({}),
    Comment.deleteMany({}),
    Donation.deleteMany({}),
  ]);

  await Project.collection.dropIndexes().catch(() => {});

  const creators = await User.create([
    { name: 'Priya Sharma', email: 'priya@example.com', password: 'password123', role: 'creator' },
    { name: 'James Okafor', email: 'james@example.com', password: 'password123', role: 'creator' },
    { name: 'Mei Tanaka', email: 'mei@example.com', password: 'password123', role: 'creator' },
  ]);

  const backer = await User.create({
    name: 'Demo Backer',
    email: 'backer@example.com',
    password: 'password123',
    role: 'backer',
  });

  const projectsData = [
    {
      title: 'EcoWatch – Solar-Powered Smart Monitor',
      category: 'Tech',
      emoji: '🌱',
      creator: creators[0]._id,
      raisedAmount: 84200,
      goalAmount: 100000,
      backersCount: 1243,
      description:
        'A revolutionary solar-powered environmental monitoring device that tracks air quality, temperature, and more in real-time.',
      tags: ['Sustainable', 'IoT', 'Environment'],
      featured: true,
      milestones: [
        { label: 'Prototype Ready', percentage: 25, done: true },
        { label: 'Beta Testing', percentage: 50, done: true },
        { label: 'Manufacturing', percentage: 75, done: false },
        { label: 'Shipping', percentage: 100, done: false },
      ],
    },
    {
      title: 'Luminary – AI Composition Tool for Musicians',
      category: 'Music',
      emoji: '🎵',
      creator: creators[1]._id,
      raisedAmount: 47800,
      goalAmount: 60000,
      backersCount: 892,
      description:
        'Let AI be your creative partner. Luminary analyzes your musical style and generates compositions that sound just like you.',
      tags: ['AI', 'Music', 'Creativity'],
      featured: true,
      milestones: [
        { label: 'Alpha Release', percentage: 33, done: true },
        { label: 'Beta & Feedback', percentage: 66, done: false },
        { label: 'Launch', percentage: 100, done: false },
      ],
    },
    {
      title: 'The Last Glacier – Documentary Film',
      category: 'Film',
      emoji: '🎬',
      creator: creators[2]._id,
      raisedAmount: 31000,
      goalAmount: 50000,
      backersCount: 576,
      description:
        "A breathtaking documentary following the world's last remaining glaciers before climate change erases them forever.",
      tags: ['Documentary', 'Climate', 'Cinema'],
      milestones: [
        { label: 'Pre-Production', percentage: 40, done: true },
        { label: 'Filming', percentage: 70, done: false },
        { label: 'Post-Production', percentage: 100, done: false },
      ],
    },
  ];

  const projects = await Project.create(
    projectsData.map((p) => ({
      ...p,
      deadline: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000),
      rewards: [
        { label: 'Supporter', amount: 10, description: 'Digital thank-you card + name in credits' },
        { label: 'Backer', amount: 50, description: 'All above + early access beta' },
        { label: 'Champion', amount: 150, description: 'All above + limited merchandise pack' },
        { label: 'Founder', amount: 500, description: 'All above + 1:1 call with creator + lifetime license' },
      ],
    }))
  );

  await Comment.create([
    { project: projects[0]._id, user: backer._id, text: 'This is exactly what we need! Backed at Champion level 🏆' },
    { project: projects[0]._id, user: creators[0]._id, text: 'How does the milestone release system work exactly?' },
  ]);

  console.log('✅ Seed complete');
  console.log(`   Users: ${creators.length + 1} (login with password123)`);
  console.log(`   Projects: ${projects.length}`);
  process.exit(0);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
